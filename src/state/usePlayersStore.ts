import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { normalizeName } from '../engine';
import { createPersistStorage } from '../storage';

export const MAX_SAVED_NAMES = 40;

interface PlayersState {
  /** Most recently used first, max 40. */
  savedNames: string[];
  lastPlayers: string[];
  rememberNames: (names: string[]) => void;
  removeSavedName: (name: string) => void;
  reset: () => void;
}

export const usePlayersStore = create<PlayersState>()(
  persist(
    (set) => ({
      savedNames: [],
      lastPlayers: [],
      rememberNames: (names) =>
        set((s) => {
          const clean = names.map((n) => n.trim()).filter(Boolean);
          const keys = new Set(clean.map(normalizeName));
          // Names in the given order end up at the front (first name = most recent).
          const rest = s.savedNames.filter((n) => !keys.has(normalizeName(n)));
          const seen = new Set<string>();
          const front = clean.filter((n) => {
            const k = normalizeName(n);
            if (seen.has(k)) return false;
            seen.add(k);
            return true;
          });
          return { savedNames: [...front, ...rest].slice(0, MAX_SAVED_NAMES), lastPlayers: clean };
        }),
      removeSavedName: (name) =>
        set((s) => ({
          savedNames: s.savedNames.filter((n) => normalizeName(n) !== normalizeName(name)),
        })),
      reset: () => set({ savedNames: [], lastPlayers: [] }),
    }),
    {
      name: 'mole.players',
      version: 1,
      storage: createJSONStorage(() => createPersistStorage('players')),
      partialize: (s) => ({ savedNames: s.savedNames, lastPlayers: s.lastPlayers }),
    },
  ),
);
