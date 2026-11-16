import { normalizeGuess, normalizeText } from './normalize';
import { shuffle } from './rng';
import { CUSTOM_CATEGORY_ID, DIFFICULTIES } from './types';
import type {
  CustomWord,
  DifficultySetting,
  Lang,
  Rng,
  SelectableCategoryId,
  WordBank,
  WordEntry,
} from './types';

export function buildWordPool(
  bank: WordBank,
  customWords: readonly CustomWord[],
  categoryIds: readonly SelectableCategoryId[],
  difficulty: DifficultySetting,
  lang: Lang,
): WordEntry[] {
  const selected = new Set<string>(categoryIds);
  const difficulties = difficulty === 'mixed' ? DIFFICULTIES : [difficulty];
  const seen = new Set<string>();
  const pool: WordEntry[] = [];
  const add = (entry: WordEntry) => {
    const key = normalizeText(entry.text);
    if (!key || seen.has(key)) return;
    seen.add(key);
    pool.push(entry);
  };
  for (const cat of bank.categories) {
    if (!selected.has(cat.id)) continue;
    for (const d of difficulties) {
      for (const text of cat.words[d] ?? []) {
        add({ text, categoryId: cat.id, difficulty: d });
      }
    }
  }
  if (selected.has(CUSTOM_CATEGORY_ID)) {
    for (const cw of customWords) {
      if (cw.lang === lang) {
        add({ text: cw.text.trim(), categoryId: CUSTOM_CATEGORY_ID, difficulty: 'custom' });
      }
    }
  }
  return pool;
}

/**
 * `recent` is most-recent-first. Prefers words not in `recent`; if all are recent, returns the
 * least recently used one (ties broken randomly).
 */
export function pickWord(
  pool: readonly WordEntry[],
  recent: readonly string[],
  rng: Rng,
): WordEntry | null {
  if (pool.length === 0) return null;
  const recentIndex = new Map<string, number>();
  recent.forEach((w, i) => {
    const k = normalizeText(w);
    if (!recentIndex.has(k)) recentIndex.set(k, i);
  });
  const fresh = pool.filter((w) => !recentIndex.has(normalizeText(w.text)));
  if (fresh.length > 0) return fresh[Math.floor(rng() * fresh.length)] as WordEntry;
  let oldest = -1;
  let candidates: WordEntry[] = [];
  for (const w of pool) {
    const idx = recentIndex.get(normalizeText(w.text)) as number;
    if (idx > oldest) {
      oldest = idx;
      candidates = [w];
    } else if (idx === oldest) {
      candidates.push(w);
    }
  }
  return candidates[Math.floor(rng() * candidates.length)] as WordEntry;
}

/** Most-recent-first, de-duplicated (normalized), bounded by `max`. */
export function pushRecent(recent: readonly string[], word: string, max: number): string[] {
  const k = normalizeText(word);
  return [word, ...recent.filter((w) => normalizeText(w) !== k)].slice(0, Math.max(0, max));
}

/**
 * A decoy is "too similar" when one text's words are all contained in the other's
 * (e.g. "Park" vs "Central Park", "תפוח" vs "תפוח אדמה"). Offering both would make the
 * spy's last-chance guess ambiguous or unfair.
 */
function tooSimilar(a: string, b: string): boolean {
  const ta = normalizeGuess(a).split(' ').filter(Boolean);
  const tb = normalizeGuess(b).split(' ').filter(Boolean);
  if (ta.length === 0 || tb.length === 0) return false;
  const [small, big] = ta.length <= tb.length ? [ta, tb] : [tb, ta];
  return small.every((t) => big.includes(t));
}

export function buildGuessOptions(
  word: WordEntry,
  bank: WordBank,
  pool: readonly WordEntry[],
  rng: Rng,
  count = 6,
): string[] {
  const used = new Set<string>([normalizeText(word.text)]);
  const decoys: string[] = [];
  const target = Math.max(1, count) - 1;
  const take = (texts: readonly string[]) => {
    for (const t of shuffle(texts, rng)) {
      if (decoys.length >= target) return;
      const k = normalizeText(t);
      if (!k || used.has(k) || tooSimilar(t, word.text)) continue;
      used.add(k);
      decoys.push(t);
    }
  };
  const sameCat = bank.categories
    .filter((c) => c.id === word.categoryId)
    .flatMap((c) => DIFFICULTIES.flatMap((d) => c.words[d] ?? []));
  take(sameCat);
  take(pool.map((e) => e.text));
  take(bank.categories.flatMap((c) => DIFFICULTIES.flatMap((d) => c.words[d] ?? [])));
  return shuffle([word.text, ...decoys], rng);
}
