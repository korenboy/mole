import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';
import { usePathname } from 'expo-router';
import type { ScreenName } from './ids';
import { addDiagnostic } from './diagnostics';
import { addNavigationBreadcrumb } from './sentry';
import { isAnalyticsEnabled, track } from './track';

const ROUTE_TO_SCREEN: Record<string, ScreenName> = {
  '/onboarding/language': 'onboarding_language',
  '/onboarding/tutorial': 'onboarding_tutorial',
  '/onboarding/consent': 'onboarding_consent',
  '/home': 'home',
  '/howto': 'howto',
  '/setup': 'setup',
  '/custom-words': 'custom_words',
  '/game/reveal': 'reveal',
  '/game/discussion': 'discussion',
  '/game/vote': 'vote',
  '/game/result': 'result',
  '/game/last-chance': 'last_chance',
  '/game/scoreboard': 'scoreboard',
  '/stats': 'stats',
  '/settings': 'settings',
  '/debug': 'debug',
};

export function screenForPathname(pathname: string): ScreenName {
  const p = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  return ROUTE_TO_SCREEN[p] ?? 'unknown';
}

/**
 * Use once in the root layout. `ready` must be false until the stored analytics consent has been
 * applied (fail-closed), so no screen_viewed is emitted before that. The "/" index redirect is
 * skipped: it only forwards to the real first screen and would be logged as "unknown".
 */
export function useScreenTracking(ready: boolean): void {
  const pathname = usePathname();
  const last = useRef<string | null>(null);
  useEffect(() => {
    if (!ready || !pathname || pathname === '/' || last.current === pathname) return;
    last.current = pathname;
    if (!isAnalyticsEnabled()) return;
    const screen = screenForPathname(pathname);
    addNavigationBreadcrumb(pathname);
    addDiagnostic('nav', screen, { pathname });
    track('screen_viewed', { screen });
  }, [pathname, ready]);
}

/** Use once in the root layout. Fires app_background / app_foreground. */
export function useAppStateTracking(): void {
  const state = useRef<string | null | undefined>(AppState.currentState);
  const sessionStart = useRef(0);
  const backgroundAt = useRef<number | null>(null);
  useEffect(() => {
    sessionStart.current = Date.now();
    const sub = AppState.addEventListener('change', (next) => {
      const prev = state.current;
      state.current = next;
      const now = Date.now();
      if (prev === 'active' && (next === 'background' || next === 'inactive')) {
        if (backgroundAt.current === null) {
          backgroundAt.current = now;
          track('app_background', { session_duration_s: (now - sessionStart.current) / 1000 });
        }
      } else if (next === 'active' && backgroundAt.current !== null) {
        const away = (now - backgroundAt.current) / 1000;
        backgroundAt.current = null;
        sessionStart.current = now;
        track('app_foreground', { background_duration_s: away });
      }
    });
    return () => sub.remove();
  }, []);
}
