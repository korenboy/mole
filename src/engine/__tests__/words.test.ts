import { buildGuessOptions, buildWordPool, createRng, createRound, pickWord, pushRecent } from '..';
import type { WordEntry } from '../types';
import { BANK, CUSTOM, settings } from './fixtures';

const texts = (p: WordEntry[]) => p.map((w) => w.text).sort();

describe('buildWordPool', () => {
  it('filters by category', () => {
    const p = buildWordPool(BANK, [], ['animals'], 'mixed', 'en');
    expect(p.every((w) => w.categoryId === 'animals')).toBe(true);
    expect(p).toHaveLength(6);
  });
  it.each([
    ['easy', 5],
    ['medium', 6],
    ['hard', 3],
    ['mixed', 14],
  ] as const)('difficulty %s', (d, n) => {
    const p = buildWordPool(BANK, [], ['food', 'animals'], d, 'en');
    expect(p).toHaveLength(n);
    if (d !== 'mixed') expect(p.every((w) => w.difficulty === d)).toBe(true);
  });
  it('custom only, trimmed, lang separated, deduped', () => {
    const en = buildWordPool(BANK, CUSTOM, ['custom'], 'easy', 'en');
    expect(texts(en)).toEqual(['Grandma', 'pizza']);
    expect(en.every((w) => w.difficulty === 'custom' && w.categoryId === 'custom')).toBe(true);
    const he = buildWordPool(BANK, CUSTOM, ['custom'], 'mixed', 'he');
    expect(texts(he)).toEqual(['סבתא']);
  });
  it('dedupes custom against bank (normalized)', () => {
    const p = buildWordPool(BANK, CUSTOM, ['food', 'custom'], 'easy', 'en');
    expect(p.filter((w) => w.text.trim().toLowerCase() === 'pizza')).toHaveLength(1);
  });
  it('custom not included unless selected; empty selection is empty', () => {
    expect(
      buildWordPool(BANK, CUSTOM, ['food'], 'mixed', 'en').some((w) => w.categoryId === 'custom'),
    ).toBe(false);
    expect(buildWordPool(BANK, CUSTOM, [], 'mixed', 'en')).toEqual([]);
  });
  it('skips blank words', () => {
    const bank = {
      ...BANK,
      categories: [{ ...BANK.categories[0]!, words: { easy: ['  ', 'x'], medium: [], hard: [] } }],
    };
    expect(buildWordPool(bank, [], ['food'], 'easy', 'en')).toHaveLength(1);
  });
});

describe('pickWord / pushRecent', () => {
  const pool = buildWordPool(BANK, [], ['sports'], 'mixed', 'en'); // Football, Tennis
  it('returns null on empty pool', () => {
    expect(pickWord([], [], createRng(1))).toBeNull();
  });
  it('avoids recent words (normalized)', () => {
    for (let s = 0; s < 30; s++) {
      expect(pickWord(pool, ['  FOOTBALL '], createRng(s))?.text).toBe('Tennis');
    }
  });
  it('falls back to least recently used when all recent', () => {
    // recent is most-recent-first: Football used most recently, Tennis oldest
    expect(pickWord(pool, ['football', 'tennis'], createRng(1))?.text).toBe('Tennis');
    expect(pickWord(pool, ['tennis', 'x', 'football', 'tennis'], createRng(1))?.text).toBe(
      'Football',
    );
  });
  it('picks uniformly among fresh words', () => {
    const p = buildWordPool(BANK, [], ['food'], 'easy', 'en');
    const rng = createRng(9);
    const seen = new Set<string>();
    for (let i = 0; i < 100; i++) seen.add(pickWord(p, [], rng)!.text);
    expect(seen.size).toBe(3);
  });
  it('pushRecent keeps MRU first, dedupes and bounds', () => {
    expect(pushRecent(['b', 'a'], 'c', 5)).toEqual(['c', 'b', 'a']);
    expect(pushRecent(['b', 'a'], 'A', 5)).toEqual(['A', 'b']);
    expect(pushRecent(['c', 'b', 'a'], 'd', 3)).toEqual(['d', 'c', 'b']);
    expect(pushRecent(['a'], 'b', 0)).toEqual([]);
  });
});

describe('buildGuessOptions', () => {
  const pool = buildWordPool(BANK, [], ['food', 'animals'], 'mixed', 'en');
  it('contains the real word, unique, 6 options, same category preferred', () => {
    const word = pool.find((w) => w.text === 'Pizza')!;
    for (let s = 0; s < 50; s++) {
      const o = buildGuessOptions(word, BANK, pool, createRng(s));
      expect(o).toHaveLength(6);
      expect(o).toContain('Pizza');
      expect(new Set(o.map((x) => x.toLowerCase())).size).toBe(6);
      const foodWords = BANK.categories[0]!.words;
      const all = [...foodWords.easy, ...foodWords.medium, ...foodWords.hard];
      o.forEach((x) => expect(all).toContain(x));
    }
  });
  it('is shuffled (real word not always first)', () => {
    const word = pool[0]!;
    const positions = new Set<number>();
    for (let s = 0; s < 60; s++)
      positions.add(buildGuessOptions(word, BANK, pool, createRng(s)).indexOf(word.text));
    expect(positions.size).toBeGreaterThan(2);
  });
  it('fills from the pool for custom words, then bank', () => {
    const customPool = buildWordPool(BANK, CUSTOM, ['custom'], 'mixed', 'en');
    const word = customPool[0]!;
    const o = buildGuessOptions(word, BANK, customPool, createRng(1));
    expect(o.length).toBeGreaterThanOrEqual(4);
    expect(o.length).toBeLessThanOrEqual(6);
    expect(o).toContain(word.text);
    expect(new Set(o.map((x) => x.trim().toLowerCase())).size).toBe(o.length);
  });
  it('respects count and small banks', () => {
    const word: WordEntry = { text: 'Tennis', categoryId: 'sports', difficulty: 'medium' };
    expect(buildGuessOptions(word, BANK, [word], createRng(1), 4)).toHaveLength(4);
    const tiny = { ...BANK, categories: [BANK.categories[2]!] };
    // only 2 words exist: result is just those
    expect(buildGuessOptions(word, tiny, [word], createRng(1))).toHaveLength(2);
    expect(buildGuessOptions(word, BANK, [word], createRng(1), 0)).toEqual(['Tennis']);
  });
  it('never offers a decoy that contains / is contained in the real word', () => {
    const bank = {
      ...BANK,
      categories: [
        {
          id: 'places',
          names: { he: 'מקומות', en: 'Places' },
          words: {
            easy: ['Park', 'Zoo', 'Beach', 'Museum', 'Library', 'School'],
            medium: ['Amusement park', 'Skate park'],
            hard: ['Central Park'],
          },
        },
      ],
    } as unknown as typeof BANK;
    const word: WordEntry = { text: 'Park', categoryId: 'places', difficulty: 'easy' };
    for (let s = 0; s < 50; s++) {
      const o = buildGuessOptions(word, bank, [word], createRng(s));
      expect(o).toContain('Park');
      expect(o.some((w) => /park/i.test(w) && w !== 'Park')).toBe(false);
    }
  });
  it('excludes the word from decoys case-insensitively', () => {
    const word: WordEntry = { text: 'pizza', categoryId: 'food', difficulty: 'easy' };
    const o = buildGuessOptions(word, BANK, pool, createRng(4));
    expect(o.filter((x) => x.toLowerCase() === 'pizza')).toHaveLength(1);
  });
});

describe('createRound', () => {
  const base = { bank: BANK, customWords: CUSTOM, recent: [], roundNumber: 1, now: 1234 };
  it('creates a valid round', () => {
    const r = createRound({ ...base, settings: settings(), rng: createRng(1) });
    if (!('round' in r)) throw new Error('expected round');
    expect(r.round.roundNumber).toBe(1);
    expect(r.round.startedAt).toBe(1234);
    expect(r.round.roles).toHaveLength(5);
    expect(r.round.spyIndices).toHaveLength(1);
  });
  it('returns empty_pool', () => {
    expect(
      createRound({ ...base, settings: settings({ categoryIds: [] }), rng: createRng(1) }),
    ).toEqual({ error: 'empty_pool' });
    expect(
      createRound({
        ...base,
        customWords: [],
        settings: settings({ categoryIds: ['custom'] }),
        rng: createRng(1),
      }),
    ).toEqual({ error: 'empty_pool' });
  });
  it('works for 3 and 12 players', () => {
    for (const n of [3, 12]) {
      const names = Array.from({ length: n }, (_, i) => `P${i}`);
      const r = createRound({
        ...base,
        settings: settings({ playerNames: names, spyMode: 'manual', manualSpyCount: 99 }),
        rng: createRng(n),
      });
      if (!('round' in r)) throw new Error('expected round');
      expect(r.round.spyIndices).toHaveLength(n - 2);
    }
  });
});
