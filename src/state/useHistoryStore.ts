import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { pushRecent } from '../engine';
import type { Lang } from '../engine';
import { createPersistStorage } from '../storage';

export const MAX_RECENT_WORDS = 60;

interface HistoryState {
  /** Most recently used first, per language. */
  recent: Record<Lang, string[]>;
  /** `max` defaults to 60; callers pass a smaller bound when the pool is small. */
  pushRecent: (lang: Lang, word: string, max?: number) => void;
  reset: () => void;
}

export const useHistoryStore = create<HistoryState>()(
  persist(
    (set) => ({
      recent: { he: [], en: [] },
      pushRecent: (lang, word, max = MAX_RECENT_WORDS) =>
        set((s) => ({
          recent: { ...s.recent, [lang]: pushRecent(s.recent[lang], word, max) },
        })),
      reset: () => set({ recent: { he: [], en: [] } }),
    }),
    {
      name: 'mole.history',
      version: 1,
      storage: createJSONStorage(() => createPersistStorage('history')),
      partialize: (s) => ({ recent: s.recent }),
    },
  ),
);
