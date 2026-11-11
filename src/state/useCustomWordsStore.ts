import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { normalizeText } from '../engine';
import type { CustomWord, Lang } from '../engine';
import { createPersistStorage } from '../storage';
import { makeId } from './ids';

export const MAX_CUSTOM_WORD_LENGTH = 40;

export type AddWordResult =
  { ok: true; word: CustomWord } | { ok: false; error: 'empty' | 'too_long' | 'duplicate' };

interface CustomWordsState {
  words: CustomWord[];
  addWord: (text: string, lang: Lang) => AddWordResult;
  removeWord: (id: string) => void;
  wordsFor: (lang: Lang) => CustomWord[];
  reset: () => void;
}

export const useCustomWordsStore = create<CustomWordsState>()(
  persist(
    (set, get) => ({
      words: [],
      addWord: (text, lang) => {
        const clean = text.trim().replace(/\s+/g, ' ');
        if (!clean) return { ok: false, error: 'empty' };
        if (clean.length > MAX_CUSTOM_WORD_LENGTH) return { ok: false, error: 'too_long' };
        const key = normalizeText(clean);
        if (get().words.some((w) => w.lang === lang && normalizeText(w.text) === key)) {
          return { ok: false, error: 'duplicate' };
        }
        const word: CustomWord = { id: makeId(), text: clean, lang, createdAt: Date.now() };
        set((s) => ({ words: [...s.words, word] }));
        return { ok: true, word };
      },
      removeWord: (id) => set((s) => ({ words: s.words.filter((w) => w.id !== id) })),
      wordsFor: (lang) => get().words.filter((w) => w.lang === lang),
      reset: () => set({ words: [] }),
    }),
    {
      name: 'mole.customWords',
      version: 1,
      storage: createJSONStorage(() => createPersistStorage('custom_words')),
      partialize: (s) => ({ words: s.words }),
    },
  ),
);
