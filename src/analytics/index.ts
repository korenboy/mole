import AsyncStorage from '@react-native-async-storage/async-storage';
import { EVENT_SCHEMA, type EventName, type EventProps } from './events';
import { loadDiagnostics } from './diagnostics';
import { initSentry } from './sentry';
import { getAnonId, initTracking, onceAnalyticsEnabled, track, whenConsentResolved } from './track';

type CamelCase<S extends string> = S extends `${infer H}_${infer T}`
  ? `${H}${Capitalize<CamelCase<T>>}`
  : S;

type EmptyProps = Record<string, never>;
type Helper<E extends EventName> = keyof EventProps<E> extends never
  ? (props?: EmptyProps) => void
  : (props: EventProps<E>) => void;

export type EventHelpers = { [E in EventName as CamelCase<E>]: Helper<E> };

export function camelCase(s: string): string {
  return s.replace(/_([a-z0-9])/g, (_, c: string) => c.toUpperCase());
}

/** One typed helper per EVENT_SCHEMA entry, generated so it can never drift. */
export const ev: EventHelpers = Object.fromEntries(
  (Object.keys(EVENT_SCHEMA) as EventName[]).map((name) => [
    camelCase(name),
    (props?: unknown) => track(name, (props ?? {}) as never),
  ]),
) as unknown as EventHelpers;

const FIRST_OPEN_KEY = 'mole.analytics.firstOpenDone';
let initPromise: Promise<void> | null = null;

async function sendOpenEvents(): Promise<void> {
  let first = false;
  try {
    first = (await AsyncStorage.getItem(FIRST_OPEN_KEY)) !== 'true';
    if (first) await AsyncStorage.setItem(FIRST_OPEN_KEY, 'true');
  } catch {
    first = false;
  }
  ev.appOpen({ cold_start: true });
  if (first) ev.appFirstOpen();
}

/**
 * Idempotent: init local diagnostics, PostHog, anon id; fires app_open (+ app_first_open once).
 * Fail-closed: waits until the stored consent has been applied via setAnalyticsEnabled(); the
 * app_open / app_first_open are sent only once analytics is on: right away for a returning opted-in
 * user, or at the moment the user agrees on the consent screen. A decliner never gets them, and the
 * first-open flag is only consumed then.
 */
export function initMonitoring(): Promise<void> {
  if (initPromise) return initPromise;
  initPromise = (async () => {
    try {
      initSentry();
      await loadDiagnostics();
      await whenConsentResolved();
      await initTracking();
      onceAnalyticsEnabled(() => void sendOpenEvents());
    } catch {
      // never throw
    }
  })();
  return initPromise;
}

/** Anonymous analytics install id (random UUID), or null before tracking init. */
export function getAnonymousId(): string | null {
  return getAnonId();
}

export {
  track,
  sanitize,
  setAnalyticsEnabled,
  setAnalyticsContext,
  clearAnonId,
  isAnalyticsEnabled,
} from './track';
export { captureError, addNavigationBreadcrumb, wrapRootComponent } from './sentry';
export { AppErrorBoundary, ScreenBoundary } from './ErrorBoundary';
export { useScreenTracking, useAppStateTracking, screenForPathname } from './useScreenTracking';
export {
  subscribe as subscribeDiagnostics,
  getDiagnostics,
  clearDiagnostics,
  exportDiagnostics,
  addDiagnostic,
} from './diagnostics';
export type { DiagnosticEntry, DiagnosticType } from './diagnostics';
export { EVENT_SCHEMA } from './events';
export type { EventName, EventProps } from './events';
export { SCREEN_NAMES, BUTTON_IDS } from './ids';
export type { ScreenName, ButtonId } from './ids';
