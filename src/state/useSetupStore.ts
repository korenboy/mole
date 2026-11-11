import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { CATEGORY_IDS, DEFAULT_PLAYERS, MAX_PLAYERS, MIN_PLAYERS, maxManualSpies } from '../engine';
import type { DifficultySetting, SelectableCategoryId, SpyMode, TimerMinutes } from '../engine';
import { createPersistStorage } from '../storage';

interface SetupData {
  playerCount: number;
  spyMode: SpyMode;
  manualSpyCount: number;
  categoryIds: SelectableCategoryId[];
  difficulty: DifficultySetting;
  timerMinutes: TimerMinutes;
}

interface SetupState extends SetupData {
  setPlayerCount: (n: number) => void;
  setSpyMode: (mode: SpyMode) => void;
  setManualSpyCount: (n: number) => void;
  setCategoryIds: (ids: SelectableCategoryId[]) => void;
  toggleCategory: (id: SelectableCategoryId) => void;
  setDifficulty: (d: DifficultySetting) => void;
  setTimerMinutes: (m: TimerMinutes) => void;
  reset: () => void;
}

const DEFAULTS: SetupData = {
  playerCount: DEFAULT_PLAYERS,
  spyMode: 'auto',
  manualSpyCount: 1,
  categoryIds: [...CATEGORY_IDS],
  difficulty: 'mixed',
  timerMinutes: 5,
};

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

export const useSetupStore = create<SetupState>()(
  persist(
    (set) => ({
      ...DEFAULTS,
      setPlayerCount: (n) =>
        set((s) => {
          const playerCount = clamp(Math.round(n), MIN_PLAYERS, MAX_PLAYERS);
          return {
            playerCount,
            manualSpyCount: clamp(s.manualSpyCount, 1, maxManualSpies(playerCount)),
          };
        }),
      setSpyMode: (spyMode) => set({ spyMode }),
      setManualSpyCount: (n) =>
        set((s) => ({ manualSpyCount: clamp(Math.round(n), 1, maxManualSpies(s.playerCount)) })),
      setCategoryIds: (categoryIds) => set({ categoryIds: [...new Set(categoryIds)] }),
      toggleCategory: (id) =>
        set((s) => ({
          categoryIds: s.categoryIds.includes(id)
            ? s.categoryIds.filter((c) => c !== id)
            : [...s.categoryIds, id],
        })),
      setDifficulty: (difficulty) => set({ difficulty }),
      setTimerMinutes: (timerMinutes) => set({ timerMinutes }),
      reset: () => set({ ...DEFAULTS, categoryIds: [...CATEGORY_IDS] }),
    }),
    {
      name: 'mole.setup',
      version: 1,
      storage: createJSONStorage(() => createPersistStorage('other')),
      partialize: (s): SetupData => ({
        playerCount: s.playerCount,
        spyMode: s.spyMode,
        manualSpyCount: s.manualSpyCount,
        categoryIds: s.categoryIds,
        difficulty: s.difficulty,
        timerMinutes: s.timerMinutes,
      }),
    },
  ),
);
