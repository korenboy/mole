import { useCallback, useRef } from 'react';

import { TAP_DEBOUNCE_MS } from '@/theme';

/**
 * Debounce for taps around screen transitions.
 * `tap(fn)` runs `fn` unless a previous tap was accepted within `ms`;
 * `block(ms)` ignores everything for a while (call right after a transition).
 */
export function useTapGuard(ms: number = TAP_DEBOUNCE_MS) {
  const until = useRef(0);
  const block = useCallback(
    (duration: number = ms) => {
      until.current = Date.now() + duration;
    },
    [ms],
  );
  const tap = useCallback(
    (fn: () => void) => {
      if (Date.now() < until.current) return;
      until.current = Date.now() + ms;
      fn();
    },
    [ms],
  );
  return { tap, block };
}
