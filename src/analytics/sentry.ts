/**
 * Sentry setup. No-op when EXPO_PUBLIC_SENTRY_DSN is missing.
 * Sentry is gated by the same "Share anonymous usage" toggle as analytics (fail-closed): it is
 * started by setSentryEnabled(true) and closed by setSentryEnabled(false); nothing is initialised,
 * captured or added as a breadcrumb while the user is opted out or before consent is known.
 * Sentry RN installs global error + unhandled promise rejection handlers by
 * default (`enableCaptureFailedRequests`/ErrorUtils + promise rejection
 * tracking); we additionally install an ErrorUtils fallback if init was skipped
 * so errors still land in local diagnostics.
 */
import * as Sentry from '@sentry/react-native';
import * as Application from 'expo-application';
import { EVENT_SCHEMA } from './events';
import type { ScreenName } from './ids';
import { addDiagnostic } from './diagnostics';
import { getAppEnvironment } from './env';

export type ErrorCode =
  'render_error' | 'word_bank_empty' | 'storage' | 'reload_failed' | 'unknown';

let fallbackInstalled = false;
let sentryEnabled = false;

/** Allowed breadcrumb data keys: every prop name in the schema plus event/screen. */
const ALLOWED_DATA_KEYS: ReadonlySet<string> = new Set([
  'screen',
  'code',
  'pathname',
  ...Object.values(EVENT_SCHEMA).flatMap((props) => Object.keys(props)),
]);

type Crumb = { data?: Record<string, unknown>; message?: string; category?: string };

export function scrubBreadcrumb<T extends Crumb>(crumb: T): T {
  if (crumb.data) {
    const data: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(crumb.data)) {
      if (ALLOWED_DATA_KEYS.has(k)) data[k] = v;
    }
    crumb.data = data;
  }
  // Touch/UI breadcrumbs may carry component text; keep only our own categories.
  return crumb;
}

export function scrubEvent<T extends { user?: unknown; request?: unknown; breadcrumbs?: Crumb[] }>(
  event: T,
): T {
  delete event.user;
  delete event.request;
  if (event.breadcrumbs) event.breadcrumbs = event.breadcrumbs.map((b) => scrubBreadcrumb(b));
  return event;
}

function installGlobalHandlerFallback(): void {
  try {
    const eu = (
      globalThis as {
        ErrorUtils?: {
          getGlobalHandler: () => (e: unknown, fatal?: boolean) => void;
          setGlobalHandler: (h: (e: unknown, fatal?: boolean) => void) => void;
        };
      }
    ).ErrorUtils;
    if (!eu) return;
    const prev = eu.getGlobalHandler();
    eu.setGlobalHandler((error, fatal) => {
      try {
        addDiagnostic('error', 'global_error', {
          message: error instanceof Error ? error.message : 'unknown',
          fatal: !!fatal,
        });
      } catch {
        // never throw from handler
      }
      prev?.(error, fatal);
    });
  } catch {
    // ignore
  }
}

/** Installs the local-only global error fallback. Does NOT start Sentry (see setSentryEnabled). */
export function initSentry(): void {
  if (fallbackInstalled) return;
  fallbackInstalled = true;
  installGlobalHandlerFallback();
}

function startSentry(): void {
  if (sentryEnabled) return;
  const dsn = process.env.EXPO_PUBLIC_SENTRY_DSN;
  if (!dsn) return;
  try {
    Sentry.init({
      dsn,
      enabled: true,
      enableNative: true,
      environment: getAppEnvironment(),
      release: `${Application.applicationId ?? 'mole'}@${Application.nativeApplicationVersion ?? '0.0.0'}+${Application.nativeBuildVersion ?? '0'}`,
      dist: Application.nativeBuildVersion ?? undefined,
      sendDefaultPii: false,
      // Performance tracing is off: crash reports only.
      tracesSampleRate: 0,
      beforeSend: (event) => (sentryEnabled ? scrubEvent(event) : null),
      beforeBreadcrumb: (crumb) =>
        !sentryEnabled || crumb.category?.startsWith('ui.') ? null : scrubBreadcrumb(crumb),
    });
    sentryEnabled = true;
  } catch {
    sentryEnabled = false;
  }
}

function stopSentry(): void {
  if (!sentryEnabled) return;
  // Flip the flag first so beforeSend/breadcrumbs/captureError drop everything immediately.
  sentryEnabled = false;
  try {
    void Sentry.close().catch(() => {});
  } catch {
    // ignore
  }
}

/** Single switch driven by the user's analytics/crash-report consent. */
export function setSentryEnabled(on: boolean): void {
  if (on) startSentry();
  else stopSentry();
}

export function isSentryEnabled(): boolean {
  return sentryEnabled;
}

export function captureError(
  error: unknown,
  context: { screen?: ScreenName; code?: ErrorCode } = {},
): void {
  try {
    const message = error instanceof Error ? error.message : String(error);
    addDiagnostic('error', context.code ?? 'unknown', {
      screen: context.screen,
      message: message.slice(0, 300),
    });
    if (!sentryEnabled) return;
    Sentry.withScope((scope) => {
      if (context.screen) scope.setTag('screen', context.screen);
      if (context.code) scope.setTag('code', context.code);
      Sentry.captureException(error);
    });
  } catch {
    // never throw
  }
}

export function addEventBreadcrumb(name: string, data: Record<string, unknown>): void {
  if (!sentryEnabled) return;
  try {
    Sentry.addBreadcrumb({ category: 'event', message: name, data, level: 'info' });
  } catch {
    // ignore
  }
}

export function addNavigationBreadcrumb(pathname: string): void {
  if (!sentryEnabled) return;
  try {
    Sentry.addBreadcrumb({
      category: 'navigation',
      message: pathname,
      data: { pathname },
      level: 'info',
    });
  } catch {
    // ignore
  }
}

/** Wrap the root component with Sentry (touch-event tracing, app start). */
export function wrapRootComponent<C extends React.ComponentType<never>>(component: C): C {
  // Without a DSN Sentry is never initialised; wrapping would only log a warning.
  if (!process.env.EXPO_PUBLIC_SENTRY_DSN) return component;
  try {
    return Sentry.wrap(component as never) as unknown as C;
  } catch {
    return component;
  }
}
