import { randInt, shuffle } from './rng';
import { MAX_PLAYERS, MIN_PLAYERS } from './types';
import type { Rng, Role, SpyMode } from './types';

/**
 * Player counts outside [3, 12] (or non-integers) throw a RangeError: the setup screen
 * enforces the range, so reaching the engine with anything else is a programming error.
 */
function assertPlayers(players: number): void {
  if (!Number.isInteger(players) || players < MIN_PLAYERS || players > MAX_PLAYERS) {
    throw new RangeError(`players must be an integer in [${MIN_PLAYERS}, ${MAX_PLAYERS}]`);
  }
}

export function autoSpyCount(players: number): number {
  assertPlayers(players);
  return players <= 6 ? 1 : 2;
}

export function maxManualSpies(players: number): number {
  assertPlayers(players);
  return players - 2;
}

export function resolveSpyCount(
  players: number,
  mode: SpyMode,
  manualCount: number,
  rng: Rng,
): number {
  const max = maxManualSpies(players);
  switch (mode) {
    case 'auto':
      return autoSpyCount(players);
    case 'manual': {
      const n = Number.isFinite(manualCount) ? Math.round(manualCount) : 1;
      return Math.min(max, Math.max(1, n));
    }
    case 'random': {
      if (rng() < 0.1) return 0;
      return randInt(rng, 1, Math.min(autoSpyCount(players) + 1, max));
    }
  }
}

/** spyCount is clamped to [0, players − 2]. Unbiased: shuffles seats, first k are spies. */
export function assignRoles(
  players: number,
  spyCount: number,
  rng: Rng,
): { roles: Role[]; spyIndices: number[] } {
  const max = maxManualSpies(players);
  const k = Math.min(max, Math.max(0, Math.floor(spyCount)));
  const seats = shuffle(
    Array.from({ length: players }, (_, i) => i),
    rng,
  );
  const spyIndices = seats.slice(0, k).sort((a, b) => a - b);
  const roles: Role[] = Array.from({ length: players }, () => 'regular');
  for (const i of spyIndices) roles[i] = 'spy';
  return { roles, spyIndices };
}
