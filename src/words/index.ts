import { CATEGORY_IDS, DIFFICULTIES, LANGS } from '../engine/types';
import type { CategoryId, Lang, WordBank } from '../engine/types';

import en from './en.json';
import he from './he.json';

export const ALL_CATEGORY_IDS: readonly CategoryId[] = CATEGORY_IDS;

function isWordBank(value: unknown): value is WordBank {
  if (typeof value !== 'object' || value === null) return false;
  const bank = value as { language?: unknown; categories?: unknown };
  if (!LANGS.includes(bank.language as Lang) || !Array.isArray(bank.categories)) return false;
  return bank.categories.every((c: unknown) => {
    const cat = c as { id?: unknown; names?: unknown; words?: Record<string, unknown> };
    return (
      typeof cat === 'object' &&
      cat !== null &&
      typeof cat.id === 'string' &&
      typeof cat.names === 'object' &&
      typeof cat.words === 'object' &&
      cat.words !== null &&
      DIFFICULTIES.every((d) => Array.isArray(cat.words?.[d]))
    );
  });
}

function load(raw: unknown, lang: Lang): WordBank {
  if (!isWordBank(raw) || raw.language !== lang) {
    throw new Error(`Invalid word bank for language "${lang}"`);
  }
  return raw;
}

const BANKS: Record<Lang, WordBank> = {
  en: load(en, 'en'),
  he: load(he, 'he'),
};

export function getWordBank(lang: Lang): WordBank {
  return BANKS[lang];
}

export function getCategoryName(id: CategoryId, lang: Lang): string {
  const cat = BANKS[lang].categories.find((c) => c.id === id);
  return cat ? cat.names[lang] : id;
}
