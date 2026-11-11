/**
 * Word bank validator. CLI: `npx tsx src/words/validate.ts [he|en]` (default: both).
 * `validateBank` is pure and used by the Jest tests.
 */
import { CATEGORY_IDS, DIFFICULTIES } from '../engine/types';
import type { Lang, WordBank } from '../engine/types';

export const MIN_WORDS = 25;
export const MAX_CHARS = 30;
export const MAX_WORD_COUNT = 3;

export interface ValidationResult {
  errors: string[];
  warnings: string[];
  counts: Record<string, Record<string, number>>;
}

const FINALS: Record<string, string> = { ך: 'כ', ם: 'מ', ן: 'נ', ף: 'פ', ץ: 'צ' };
const HEBREW_RE = /[א-ת]/;
const NIQQUD_RE = /[֑-ׇ]/;
const LATIN_RE = /[A-Za-z]/;
const ANY_HEBREW_RE = /[֐-׿]/;
const BIDI_RE = /[‎‏‪-‮⁦-⁩]/;
const ZERO_WIDTH_RE = /[​‌‍⁠﻿]/;
const CONTROL_RE = /[\t\n\r\u0000-\u001F\u007F]/;

export function normalizeWord(word: string): string {
  return word
    .trim()
    .toLowerCase()
    .replace(/[ךםןףץ]/g, (c) => FINALS[c] ?? c)
    .replace(/\s+/g, ' ');
}

function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(
        prev[j]! + 1,
        cur[j - 1]! + 1,
        prev[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
    }
    prev = cur;
  }
  return prev[b.length]!;
}

function isNearDuplicate(a: string, b: string): boolean {
  if (a === b) return false;
  if (a + 's' === b || b + 's' === a || a + 'es' === b || b + 'es' === a) return true;
  return Math.min(a.length, b.length) >= 5 && levenshtein(a, b) <= 1;
}

function checkWord(word: unknown, lang: Lang, where: string, errors: string[]): word is string {
  if (typeof word !== 'string') {
    errors.push(`${where}: word is not a string`);
    return false;
  }
  const label = `${where}: "${word}"`;
  if (word.trim() === '') {
    errors.push(`${where}: empty or whitespace-only word`);
    return false;
  }
  if (word !== word.trim()) errors.push(`${label} has leading/trailing whitespace`);
  if (BIDI_RE.test(word)) errors.push(`${label} contains bidi control characters`);
  if (ZERO_WIDTH_RE.test(word)) errors.push(`${label} contains zero-width characters`);
  if (CONTROL_RE.test(word)) errors.push(`${label} contains tab/newline/control characters`);
  if (word.length > MAX_CHARS) errors.push(`${label} is longer than ${MAX_CHARS} characters`);
  if (word.trim().split(/\s+/).length > MAX_WORD_COUNT) {
    errors.push(`${label} has more than ${MAX_WORD_COUNT} words`);
  }
  if (/\s{2,}/.test(word)) errors.push(`${label} has repeated spaces`);
  if (lang === 'he') {
    if (!HEBREW_RE.test(word)) errors.push(`${label} has no Hebrew letters`);
    if (LATIN_RE.test(word)) errors.push(`${label} contains Latin letters`);
    if (NIQQUD_RE.test(word)) errors.push(`${label} contains niqqud/cantillation marks`);
  } else if (ANY_HEBREW_RE.test(word)) {
    errors.push(`${label} contains Hebrew characters`);
  }
  return true;
}

export function validateBank(bank: unknown, lang: Lang): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  const counts: Record<string, Record<string, number>> = {};
  const fail = (): ValidationResult => ({ errors, warnings, counts });

  if (typeof bank !== 'object' || bank === null) {
    errors.push(`[${lang}] bank is not an object`);
    return fail();
  }
  const b = bank as Partial<WordBank>;
  if (b.language !== lang) errors.push(`[${lang}] language field is "${String(b.language)}"`);
  if (!Array.isArray(b.categories)) {
    errors.push(`[${lang}] categories is not an array`);
    return fail();
  }

  const ids = b.categories.map((c) => (c as { id?: unknown })?.id);
  if (ids.length !== CATEGORY_IDS.length || ids.some((id, i) => id !== CATEGORY_IDS[i])) {
    errors.push(
      `[${lang}] category ids must be exactly [${CATEGORY_IDS.join(', ')}] in order; got [${ids.join(', ')}]`,
    );
  }

  const seen = new Map<string, string>();
  for (const cat of b.categories) {
    const id = String(cat?.id);
    counts[id] = {};
    if (typeof cat !== 'object' || cat === null) {
      errors.push(`[${lang}] category entry is not an object`);
      continue;
    }
    for (const l of ['he', 'en'] as const) {
      const n = cat.names?.[l];
      if (typeof n !== 'string' || n.trim() === '') {
        errors.push(`[${lang}] ${id}: names.${l} is missing or empty`);
      }
    }
    if (typeof cat.words !== 'object' || cat.words === null) {
      errors.push(`[${lang}] ${id}: words is missing`);
      continue;
    }
    const inCategory: string[] = [];
    for (const diff of DIFFICULTIES) {
      const list = cat.words[diff];
      if (!Array.isArray(list)) {
        errors.push(`[${lang}] ${id}.${diff}: not an array`);
        counts[id][diff] = 0;
        continue;
      }
      counts[id][diff] = list.length;
      if (list.length < MIN_WORDS) {
        errors.push(`[${lang}] ${id}.${diff}: only ${list.length} words (min ${MIN_WORDS})`);
      }
      for (const word of list) {
        const where = `[${lang}] ${id}.${diff}`;
        if (!checkWord(word, lang, where, errors)) continue;
        const norm = normalizeWord(word);
        if (norm === '') continue;
        const prior = seen.get(norm);
        if (prior) errors.push(`${where}: duplicate "${word}" (also in ${prior})`);
        else seen.set(norm, `${id}.${diff}`);
        for (const other of inCategory) {
          if (isNearDuplicate(norm, other)) {
            warnings.push(`${where}: "${word}" is a near-duplicate of "${other}"`);
          }
        }
        inCategory.push(norm);
      }
    }
  }
  return fail();
}

/** Cross-language structural check: same category ids in the same order. */
export function validateParity(en: WordBank, he: WordBank): string[] {
  const a = en.categories.map((c) => c.id).join(',');
  const c = he.categories.map((x) => x.id).join(',');
  return a === c ? [] : [`category ids differ between en (${a}) and he (${c})`];
}

function printSummary(lang: Lang, r: ValidationResult): void {
  console.log(`\n== ${lang} ==`);
  console.log(
    `${'category'.padEnd(16)}${'easy'.padStart(6)}${'medium'.padStart(8)}${'hard'.padStart(6)}`,
  );
  let total = 0;
  for (const [id, c] of Object.entries(r.counts)) {
    total += (c.easy ?? 0) + (c.medium ?? 0) + (c.hard ?? 0);
    console.log(
      `${id.padEnd(16)}${String(c.easy ?? 0).padStart(6)}${String(c.medium ?? 0).padStart(8)}${String(c.hard ?? 0).padStart(6)}`,
    );
  }
  console.log(`total words: ${total}`);
  r.warnings.forEach((w) => console.log(`WARN  ${w}`));
  r.errors.forEach((e) => console.log(`ERROR ${e}`));
}

function main(): void {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const fs = require('fs') as typeof import('fs');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const path = require('path') as typeof import('path');
  const arg = process.argv[2];
  const langs: Lang[] = arg === 'he' || arg === 'en' ? [arg] : ['en', 'he'];
  let failed = false;
  const banks: Partial<Record<Lang, WordBank>> = {};
  for (const lang of langs) {
    const file = path.join(__dirname, `${lang}.json`);
    if (!fs.existsSync(file)) {
      console.log(`ERROR ${file} does not exist`);
      failed = true;
      continue;
    }
    let raw: unknown;
    try {
      raw = JSON.parse(fs.readFileSync(file, 'utf8'));
    } catch (e) {
      console.log(`ERROR ${file} is not valid JSON: ${String(e)}`);
      failed = true;
      continue;
    }
    const result = validateBank(raw, lang);
    printSummary(lang, result);
    if (result.errors.length > 0) failed = true;
    banks[lang] = raw as WordBank;
  }
  if (banks.en && banks.he) {
    const parity = validateParity(banks.en, banks.he);
    parity.forEach((e) => console.log(`ERROR ${e}`));
    if (parity.length > 0) failed = true;
  }
  console.log(failed ? '\nFAILED' : '\nOK');
  if (failed) process.exit(1);
}

if (typeof require !== 'undefined' && typeof module !== 'undefined' && require.main === module) {
  main();
}
