/**
 * Central tracking entry point. Sanitizes against EVENT_SCHEMA, writes local
 * diagnostics, Sentry breadcrumbs and (when enabled) the analytics provider.
 * Never throws.
 */
import { getAppEnvironment } from './env';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Application from 'expo-application';
import * as Device from 'expo-device';
import { randomUUID } from 'expo-crypto';
import { Platform } from 'react-native';
import { EVENT_SCHEMA, type EventName, type EventProps, type PropKind } from './events';
import { addDiagnostic } from './diagnostics';
import { addEventBreadcrumb, setSentryEnabled } from './sentry';
import {
  DEFAULT_POSTHOG_HOST,
  createPostHogProvider,
  noopProvider,
  type AnalyticsProvider,
  type Props,
  type PropValue,
} from './providers';

export const ANON_ID_KEY = 'mole.analytics.anonId';
const DEV_KEY_RE = /^[A-Za-z0-9_.:-]{1,80}$/;

/** Events kept locally even when analytics is disabled (health / crash related). */
const CRASH_EVENTS: ReadonlySet<EventName> = new Set<EventName>(['error_shown', 'storage_error']);

let provider: AnalyticsProvider = noopProvider;
/**
 * Fail-closed: nothing is sent until the persisted opt-in/opt-out choice has been read and applied
 * through setAnalyticsEnabled(). The first call also marks the consent as resolved.
 */
let enabled = false;
let consentResolved = false;
let consentWaiters: (() => void)[] = [];
let enabledCallbacks: (() => void)[] = [];
let superProps: Props = {};
let anonId: string | null = null;
/** True once initTracking() has run: only then does a late opt-in create the ID and client itself. */
let trackingInitialized = false;
let language: string | undefined;

function sanitizeValue(kind: PropKind, value: unknown): PropValue | undefined {
  switch (kind.t) {
    case 'num':
      return typeof value === 'number' && Number.isFinite(value)
        ? Math.round(value * 1000) / 1000
        : undefined;
    case 'bool':
      return typeof value === 'boolean' ? value : undefined;
    case 'enum':
      return typeof value === 'string' && kind.values.includes(value) ? value : undefined;
    case 'enumList':
      return Array.isArray(value)
        ? value.filter((v): v is string => typeof v === 'string' && kind.values.includes(v))
        : undefined;
    case 'devKey':
      return typeof value === 'string' && DEV_KEY_RE.test(value) ? value : undefined;
    default:
      return undefined;
  }
}

/** Keep only schema-declared props with valid values. */
export function sanitize(name: string, props: unknown): Props {
  const out: Props = {};
  const schema = (EVENT_SCHEMA as Record<string, Record<string, PropKind> | undefined>)[name];
  if (!schema || !props || typeof props !== 'object') return out;
  const input = props as Record<string, unknown>;
  for (const key of Object.keys(schema)) {
    if (!Object.prototype.hasOwnProperty.call(input, key)) continue;
    const kind = schema[key];
    if (!kind) continue;
    const v = sanitizeValue(kind, input[key]);
    if (v !== undefined) out[key] = v;
  }
  return out;
}

export function track<E extends EventName>(name: E, props?: EventProps<E>): void {
  try {
    if (!(name in EVENT_SCHEMA)) return;
    const clean = sanitize(name, props ?? {});
    if (enabled || CRASH_EVENTS.has(name)) addDiagnostic('event', name, clean);
    if (!enabled) return;
    addEventBreadcrumb(name, clean);
    try {
      provider.capture(name, clean);
    } catch {
      // provider failures must never surface
    }
  } catch {
    // never throw
  }
}

export function isAnalyticsEnabled(): boolean {
  return enabled;
}

/** True once the stored consent choice has been applied (either way). */
export function isConsentResolved(): boolean {
  return consentResolved;
}

/** Resolves when setAnalyticsEnabled() has been called for the first time. */
export function whenConsentResolved(): Promise<void> {
  if (consentResolved) return Promise.resolve();
  return new Promise((resolve) => consentWaiters.push(resolve));
}

/** Runs `cb` once, as soon as analytics is (or becomes) enabled. Never runs for a decliner. */
export function onceAnalyticsEnabled(cb: () => void): void {
  if (enabled) cb();
  else enabledCallbacks.push(cb);
}

export function setAnalyticsEnabled(value: boolean): void {
  enabled = value;
  if (!consentResolved) {
    consentResolved = true;
    const waiters = consentWaiters;
    consentWaiters = [];
    waiters.forEach((w) => w());
  }
  setSentryEnabled(value);
  try {
    let r: void | Promise<void> | undefined;
    if (!value) r = provider.optOut();
    else if (trackingInitialized) {
      // Late opt-in (consent screen or Settings): the install ID is created now, never before.
      if (!anonId) anonId = createAnonId();
      r = provider.optIn(anonId);
    }
    // else: initTracking() has not run yet; it creates the ID and client if still opted in.
    if (r && typeof (r as Promise<void>).catch === 'function') (r as Promise<void>).catch(() => {});
  } catch {
    // ignore
  }
  if (value) {
    const cbs = enabledCallbacks;
    enabledCallbacks = [];
    cbs.forEach((cb) => {
      try {
        cb();
      } catch {
        // ignore
      }
    });
  }
}

export function setAnalyticsContext(ctx: { language?: string }): void {
  if (ctx.language) {
    language = ctx.language;
    superProps = { ...superProps, language };
    try {
      provider.setSuperProps({ language });
    } catch {
      // ignore
    }
  }
}

export function getSuperProps(): Props {
  return { ...superProps };
}

export function getAnonId(): string | null {
  return anonId;
}

export function setProvider(p: AnalyticsProvider): void {
  provider = p;
}

export function getProvider(): AnalyticsProvider {
  return provider;
}

/** Install-ID writes run strictly in call order (a reset's remove can never be overtaken by a set). */
let idWrites: Promise<void> = Promise.resolve();
function queueIdWrite(op: () => Promise<void>): Promise<void> {
  idWrites = idWrites.then(op).catch(() => {});
  return idWrites;
}
/** Bumped by clearAnonId() so an in-flight initTracking() can tell its loaded ID is stale. */
let idEpoch = 0;

/** New random install ID, persisted in the background. Only called once the user has agreed. */
function createAnonId(): string {
  const fresh = randomUUID();
  void queueIdWrite(() => AsyncStorage.setItem(ANON_ID_KEY, fresh));
  return fresh;
}

async function loadAnonId(): Promise<string> {
  try {
    const existing = await AsyncStorage.getItem(ANON_ID_KEY);
    if (existing) return existing;
  } catch {
    // A failed read must not overwrite a valid stored ID: use a one-off in-memory ID.
    return randomUUID();
  }
  return createAnonId();
}

/**
 * Forget the install ID everywhere (memory, storage, and the SDK's own persisted identity), e.g.
 * on "Reset data". A new one is made on re-consent.
 */
export async function clearAnonId(): Promise<void> {
  idEpoch++;
  anonId = null;
  try {
    provider.reset?.();
  } catch {
    // ignore
  }
  await queueIdWrite(() => AsyncStorage.removeItem(ANON_ID_KEY));
}

function buildSuperProps(): Props {
  const props: Props = {
    // The PostHog project is shared with the developer's other apps: always filter by `app`.
    app: 'mole',
    environment: getAppEnvironment(),
    app_version: Application.nativeApplicationVersion ?? 'unknown',
    build_number: Application.nativeBuildVersion ?? 'unknown',
    os: Platform.OS,
    os_version: String(Device.osVersion ?? Platform.Version ?? 'unknown'),
    device_model: Device.modelName ?? 'unknown',
    is_dev: typeof __DEV__ !== 'undefined' ? __DEV__ : false,
  };
  if (language) props.language = language;
  return props;
}

/** Load anon id, build super props and initialise the configured provider. */
export async function initTracking(): Promise<void> {
  try {
    // No install ID exists (or is read) before the user has agreed.
    const epoch = idEpoch;
    if (enabled) {
      const loaded = await loadAnonId();
      if (enabled && epoch === idEpoch) anonId = loaded; // else a reset ran meanwhile: drop it
    }
    superProps = buildSuperProps();
    const key = process.env.EXPO_PUBLIC_POSTHOG_KEY;
    if (key) {
      const host = process.env.EXPO_PUBLIC_POSTHOG_HOST || DEFAULT_POSTHOG_HOST;
      provider = createPostHogProvider(key, host);
    }
    // `enabled` is already the stored choice here (initMonitoring waits for consent), so an
    // opted-out install never identifies or captures anything.
    trackingInitialized = true;
    if (enabled && !anonId) anonId = createAnonId(); // reset ran during the load: start fresh
    await provider.init({ anonId, superProps, enabled });
    if (!enabled) await provider.optOut();
  } catch {
    provider = noopProvider;
  }
}

/** Test helper. */
export function __resetTrackingForTests(): void {
  provider = noopProvider;
  enabled = false;
  consentResolved = false;
  consentWaiters = [];
  enabledCallbacks = [];
  superProps = {};
  anonId = null;
  idEpoch = 0;
  trackingInitialized = false;
  language = undefined;
}
