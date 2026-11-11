import fs from 'fs';
import path from 'path';

import { CATEGORY_IDS } from '../../engine/types';
import type { Lang, WordBank } from '../../engine/types';
import { normalizeWord, validateBank, validateParity } from '../validate';

const dir = path.join(__dirname, '..');

function loadBank(lang: Lang): unknown {
  const file = path.join(dir, `${lang}.json`);
  if (!fs.existsSync(file)) {
    throw new Error(`${lang}.json is missing: the ${lang} word bank has not been created yet`);
  }
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

/** Build a minimal valid bank with unique, mutually distant words. */
function fixture(lang: Lang): WordBank {
  const letters = 'אבגדהוזחטיכלמנסעפצקרשת';
  const heWord = (n: number): string =>
    letters.charAt(n % 22) +
    letters.charAt(Math.floor(n / 22) % 22) +
    letters.charAt(Math.floor(n / 484) % 22) +
    'א';
  let counter = 0;
  const list = (): string[] =>
    Array.from({ length: 25 }, () => {
      counter += 1;
      return lang === 'en'
        ? `Thing${'ABCDEFGHIJKLMNOPQRSTUVWXYZ'[counter % 26]}${counter * 7919}x`
        : heWord(counter * 37);
    });
  return {
    language: lang,
    categories: CATEGORY_IDS.map((id) => ({
      id,
      names: { he: 'שם', en: 'Name' },
      words: { easy: list(), medium: list(), hard: list() },
    })),
  };
}

function clone(b: WordBank): WordBank {
  return JSON.parse(JSON.stringify(b)) as WordBank;
}

function errorsOf(bank: unknown, lang: Lang): string[] {
  return validateBank(bank, lang).errors;
}

describe('shipped word banks', () => {
  it.each(['en', 'he'] as const)('%s.json has zero validation errors', (lang) => {
    const result = validateBank(loadBank(lang), lang);
    expect(result.errors).toEqual([]);
  });

  it('en and he have identical category ids in the same order', () => {
    expect(validateParity(loadBank('en') as WordBank, loadBank('he') as WordBank)).toEqual([]);
  });
});

describe('validateBank', () => {
  it('accepts the fixtures', () => {
    expect(errorsOf(fixture('en'), 'en')).toEqual([]);
    expect(errorsOf(fixture('he'), 'he')).toEqual([]);
  });

  it('rejects non-object input and bad shape', () => {
    expect(errorsOf(null, 'en').length).toBeGreaterThan(0);
    expect(errorsOf({ language: 'en', categories: 5 }, 'en').join()).toMatch(/not an array/);
  });

  it('catches wrong language field', () => {
    const b = fixture('en');
    b.language = 'he';
    expect(errorsOf(b, 'en').join()).toMatch(/language field/);
  });

  it('catches wrong category ids/order', () => {
    const b = fixture('en');
    b.categories.reverse();
    expect(errorsOf(b, 'en').join()).toMatch(/category ids must be exactly/);
    const c = fixture('en');
    c.categories.pop();
    expect(errorsOf(c, 'en').join()).toMatch(/category ids must be exactly/);
  });

  it('catches empty names', () => {
    const b = fixture('en');
    b.categories[0]!.names.en = '  ';
    expect(errorsOf(b, 'en').join()).toMatch(/names\.en/);
  });

  it('catches too few words', () => {
    const b = fixture('en');
    b.categories[0]!.words.easy.pop();
    expect(errorsOf(b, 'en').join()).toMatch(/only 24 words/);
  });

  it('catches empty and whitespace-padded words', () => {
    const b = fixture('en');
    b.categories[0]!.words.easy[0] = '   ';
    b.categories[0]!.words.easy[1] = ' Padded';
    const e = errorsOf(b, 'en').join('\n');
    expect(e).toMatch(/empty or whitespace-only/);
    expect(e).toMatch(/leading\/trailing whitespace/);
  });

  it('catches duplicates across categories, normalized', () => {
    const b = fixture('en');
    b.categories[0]!.words.easy[0] = 'Same Word';
    b.categories[3]!.words.hard[2] = 'same   word';
    expect(errorsOf(b, 'en').join()).toMatch(/duplicate/);
  });

  it('normalizes Hebrew final letters for duplicates', () => {
    expect(normalizeWord('שלום')).toBe(normalizeWord('שלומ'));
    const b = fixture('he');
    b.categories[0]!.words.easy[0] = 'שלום';
    b.categories[1]!.words.easy[0] = 'שלומ';
    expect(errorsOf(b, 'he').join()).toMatch(/duplicate/);
  });

  it('catches too long and too many words', () => {
    const b = fixture('en');
    b.categories[0]!.words.easy[0] = 'One Two Three Four';
    b.categories[0]!.words.easy[1] = 'Supercalifragilisticexpialidocious';
    const e = errorsOf(b, 'en').join('\n');
    expect(e).toMatch(/more than 3 words/);
    expect(e).toMatch(/longer than 30/);
  });

  it('warns (not errors) on near-duplicates in a category', () => {
    const b = fixture('en');
    b.categories[0]!.words.easy[0] = 'Apple';
    b.categories[0]!.words.easy[1] = 'Apples';
    b.categories[0]!.words.easy[2] = 'Cookie';
    b.categories[0]!.words.easy[3] = 'Cookia';
    const r = validateBank(b, 'en');
    expect(r.errors).toEqual([]);
    expect(r.warnings.length).toBe(2);
  });

  it('catches stray characters in English', () => {
    const b = fixture('en');
    b.categories[0]!.words.easy[0] = 'Hello שלום';
    expect(errorsOf(b, 'en').join()).toMatch(/Hebrew characters/);
  });

  it('catches stray characters in Hebrew', () => {
    const b = fixture('he');
    b.categories[0]!.words.easy[0] = 'abc';
    b.categories[0]!.words.easy[1] = 'שלוםabc';
    b.categories[0]!.words.easy[2] = 'שָלום';
    b.categories[0]!.words.easy[3] = '123';
    const e = errorsOf(b, 'he').join('\n');
    expect(e).toMatch(/Latin letters/);
    expect(e).toMatch(/niqqud/);
    expect(e).toMatch(/no Hebrew letters/);
  });

  it('catches bidi, zero-width and control characters', () => {
    const b = fixture('en');
    b.categories[0]!.words.easy[0] = 'Bidi‏word';
    b.categories[0]!.words.easy[1] = 'Zero​width';
    b.categories[0]!.words.easy[2] = 'Tab\tword';
    b.categories[0]!.words.easy[3] = 'New\nline';
    const e = errorsOf(b, 'en').join('\n');
    expect(e).toMatch(/bidi/);
    expect(e).toMatch(/zero-width/);
    expect(e).toMatch(/tab\/newline/);
  });

  it('catches non-string words', () => {
    const b = fixture('en') as unknown as { categories: { words: { easy: unknown[] } }[] };
    b.categories[0]!.words.easy[0] = 42;
    expect(errorsOf(b, 'en').join()).toMatch(/not a string/);
  });

  it('validateParity detects mismatched ids', () => {
    const en = fixture('en');
    const he = clone(fixture('he'));
    he.categories.reverse();
    expect(validateParity(en, he).length).toBe(1);
  });
});
