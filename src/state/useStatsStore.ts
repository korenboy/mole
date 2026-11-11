import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { applyRoundToStats } from '../engine';
import type { PlayerStats, Role } from '../engine';
import { createPersistStorage } from '../storage';

interface StatsState {
  players: Record<string, PlayerStats>;
  applyRound: (
    names: string[],
    roles: Role[],
    winners: boolean[],
    points: number[],
    isFirstRoundOfGame: boolean,
    now?: number,
  ) => void;
  reset: () => void;
}

export const useStatsStore = create<StatsState>()(
  persist(
    (set) => ({
      players: {},
      applyRound: (names, roles, winners, points, isFirstRoundOfGame, now = Date.now()) =>
        set((s) => ({
          players: applyRoundToStats(
            s.players,
            names,
            roles,
            winners,
            points,
            isFirstRoundOfGame,
            now,
          ),
        })),
      reset: () => set({ players: {} }),
    }),
    {
      name: 'mole.stats',
      version: 1,
      storage: createJSONStorage(() => createPersistStorage('stats')),
      partialize: (s) => ({ players: s.players }),
    },
  ),
);
