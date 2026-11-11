import { useCallback, useEffect, useRef } from 'react';
import { router, type Href } from 'expo-router';

import { useGameStore, type GamePhase } from '@/state';

const ROUTE_FOR_PHASE: Record<GamePhase, Href> = {
  idle: '/home',
  reveal: '/game/reveal',
  discussion: '/game/discussion',
  vote: '/game/vote',
  result: '/game/result',
  last_chance: '/game/last-chance',
  scoreboard: '/game/scoreboard',
};

/**
 * The game store is the source of truth for the phase. Game screens call this: when the store
 * phase differs from the screen's phase, we `router.replace` to the matching route (so actions
 * like submitVote navigate by themselves, and stale/deep-linked screens self-correct).
 * `ok` is false while redirecting: render nothing then.
 * `leaveTo(route, action)` runs a store action that intentionally leaves the flow (end game).
 */
export function useGamePhaseGuard(expected: GamePhase, suspended?: { current: boolean }) {
  const phase = useGameStore((s) => s.phase);
  const leaving = useRef(false);
  const ok = phase === expected;

  useEffect(() => {
    if (ok || leaving.current || suspended?.current) return;
    router.replace(ROUTE_FOR_PHASE[phase]);
  }, [ok, phase, suspended]);

  const leaveTo = useCallback((route: Href, action?: () => void) => {
    leaving.current = true;
    router.replace(route);
    action?.();
  }, []);

  return { ok, leaveTo };
}
