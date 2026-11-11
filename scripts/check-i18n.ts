/**
 * i18n consistency checker. Run: npx tsx scripts/check-i18n.ts
 * Pure functions are exported for tests; the CLI only runs when executed directly.
 */
import * as fs from 'node:fs';
import * as path from 'node:path';

export type Flat = Record<string, string>;

export const PLURAL_SUFFIXES = ['zero', 'one', 'two', 'few', 'many', 'other'] as const;
const PLURAL_RE = /^(.*)_(zero|one|two|few|many|other)$/;

/** Hebrew values allowed to have no Hebrew letters (brands, symbols, numbers). */
export const HEBREW_ALLOWLIST_VALUES: RegExp[] = [
  /^Mole$/,
  /^\s*(\{\{\w+\}\}|[\d\p{P}\p{S}\s])+\s*$/u,
  /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
];
/** Keys whose Hebrew value may lack Hebrew letters. */
export const HEBREW_ALLOWLIST_KEYS: string[] = [];

const HEBREW_RE = /[֐-׿]/;
const BIDI_RE = /[‎‏‪-‮⁦-⁩؜]/;

export function flatten(obj: unknown, prefix = ''): Flat {
  const out: Flat = {};
  if (obj && typeof obj === 'object') {
    for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
      const key = prefix ? `${prefix}.${k}` : k;
      if (typeof v === 'string') out[key] = v;
      else if (v && typeof v === 'object') Object.assign(out, flatten(v, key));
      else out[key] = String(v);
    }
  }
  return out;
}

export function familyOf(key: string): { base: string; suffix: string } | null {
  const m = PLURAL_RE.exec(key);
  return m ? { base: m[1] as string, suffix: m[2] as string } : null;
}

/** base key -> set of plural suffixes. Non-plural keys map to null in `plain`. */
export function groupKeys(flat: Flat): { plain: Set<string>; families: Map<string, Set<string>> } {
  const plain = new Set<string>();
  const families = new Map<string, Set<string>>();
  for (const key of Object.keys(flat)) {
    const f = familyOf(key);
    if (f) {
      const s = families.get(f.base) ?? new Set<string>();
      s.add(f.suffix);
      families.set(f.base, s);
    } else plain.add(key);
  }
  return { plain, families };
}

export function interpolationVars(value: string): string[] {
  const set = new Set<string>();
  for (const m of value.matchAll(/\{\{\s*([^}\s,]+)[^}]*\}\}/g)) set.add(m[1] as string);
  return [...set].sort();
}

function familyVars(flat: Flat, base: string, suffixes: Set<string>): string[] {
  const all = new Set<string>();
  for (const s of suffixes)
    for (const v of interpolationVars(flat[`${base}_${s}`] ?? '')) all.add(v);
  return [...all].sort();
}

function isHebrewAllowlisted(key: string, value: string): boolean {
  if (HEBREW_ALLOWLIST_KEYS.includes(key)) return true;
  return HEBREW_ALLOWLIST_VALUES.some((re) => re.test(value));
}

export function compareLocales(en: Flat, he: Flat): string[] {
  const errors: string[] = [];
  const e = groupKeys(en);
  const h = groupKeys(he);

  for (const k of e.plain) if (!h.plain.has(k)) errors.push(`missing in he: ${k}`);
  for (const k of h.plain) if (!e.plain.has(k)) errors.push(`missing in en: ${k}`);

  const bases = new Set([...e.families.keys(), ...h.families.keys()]);
  for (const b of bases) {
    const es = e.families.get(b);
    const hs = h.families.get(b);
    if (!es) {
      errors.push(`plural family "${b}" missing in en`);
      continue;
    }
    if (!hs) {
      errors.push(`plural family "${b}" missing in he`);
      continue;
    }
    for (const [lang, set] of [
      ['en', es],
      ['he', hs],
    ] as const) {
      for (const need of ['one', 'other']) {
        if (!set.has(need)) errors.push(`plural family "${b}" in ${lang} requires _${need}`);
      }
    }
    const ev = familyVars(en, b, es);
    const hv = familyVars(he, b, hs);
    if (ev.join('|') !== hv.join('|')) {
      errors.push(`interpolation mismatch in plural family "${b}": en {${ev}} vs he {${hv}}`);
    }
  }

  for (const k of e.plain) {
    if (!h.plain.has(k)) continue;
    const ev = interpolationVars(en[k] as string);
    const hv = interpolationVars(he[k] as string);
    if (ev.join('|') !== hv.join('|')) {
      errors.push(`interpolation mismatch in "${k}": en {${ev}} vs he {${hv}}`);
    }
  }
  return errors;
}

export function checkValues(en: Flat, he: Flat): string[] {
  const errors: string[] = [];
  for (const [lang, flat] of [
    ['en', en],
    ['he', he],
  ] as const) {
    for (const [k, v] of Object.entries(flat)) {
      if (v.trim() === '') errors.push(`empty value: ${lang}:${k}`);
      if (BIDI_RE.test(v)) errors.push(`bidi control character: ${lang}:${k}`);
      if (lang === 'en' && HEBREW_RE.test(v)) errors.push(`Hebrew letters in English value: ${k}`);
      if (lang === 'he' && v.trim() !== '' && !HEBREW_RE.test(v) && !isHebrewAllowlisted(k, v)) {
        errors.push(`Hebrew value has no Hebrew letters: ${k} = "${v}"`);
      }
    }
  }
  return errors;
}

export interface UsedKey {
  key: string;
  file: string;
  line: number;
  plural: boolean;
}

const T_CALL_RE = /(?<![\w$])t\(\s*(['"])([A-Za-z0-9_.:-]+)\1\s*(,\s*\{([^}]*)\})?/g;
const I18N_KEY_RE = /i18nKey=(?:(["'])([A-Za-z0-9_.:-]+)\1|\{\s*(["'])([A-Za-z0-9_.:-]+)\3\s*\})/g;

export function scanSource(source: string, file = '<inline>'): UsedKey[] {
  const out: UsedKey[] = [];
  const lineOf = (idx: number) => source.slice(0, idx).split('\n').length;
  for (const m of source.matchAll(T_CALL_RE)) {
    const opts = m[4] ?? '';
    out.push({
      key: m[2] as string,
      file,
      line: lineOf(m.index ?? 0),
      plural: /\bcount\b/.test(opts),
    });
  }
  for (const m of source.matchAll(I18N_KEY_RE)) {
    out.push({
      key: (m[2] ?? m[4]) as string,
      file,
      line: lineOf(m.index ?? 0),
      plural: false,
    });
  }
  return out;
}

export function checkUsedKeys(used: UsedKey[], en: Flat): string[] {
  const { plain, families } = groupKeys(en);
  const errors: string[] = [];
  for (const u of used) {
    const key = u.key.replace(/^translation:/, '');
    const ok = u.plural ? families.has(key) || plain.has(key) : plain.has(key) || families.has(key);
    if (!ok) errors.push(`${u.file}:${u.line} uses unknown key "${u.key}"`);
  }
  return errors;
}

function walk(dir: string, acc: string[] = []): string[] {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === 'locales' || entry.name === '__tests__' || entry.name === 'node_modules')
        continue;
      walk(p, acc);
    } else if (/\.tsx?$/.test(entry.name) && !/\.(test|spec)\.tsx?$/.test(entry.name)) acc.push(p);
  }
  return acc;
}

export function run(root: string): { errors: string[]; keyCount: number; fileCount: number } {
  const dir = path.join(root, 'src/i18n/locales');
  const load = (f: string) => flatten(JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')));
  const en = load('en.json');
  const he = load('he.json');
  const errors = [...compareLocales(en, he), ...checkValues(en, he)];
  const files = walk(path.join(root, 'src'));
  const used: UsedKey[] = [];
  for (const f of files) {
    used.push(...scanSource(fs.readFileSync(f, 'utf8'), path.relative(root, f)));
  }
  errors.push(...checkUsedKeys(used, en));
  return { errors, keyCount: Object.keys(en).length, fileCount: files.length };
}

if (require.main === module) {
  const root = path.resolve(__dirname, '..');
  try {
    const { errors, keyCount, fileCount } = run(root);
    if (errors.length) {
      console.error(`check-i18n: ${errors.length} problem(s)\n`);
      for (const e of errors) console.error(`  - ${e}`);
      process.exit(1);
    }
    console.log(`check-i18n: OK (${keyCount} en keys, ${fileCount} source files scanned)`);
  } catch (e) {
    console.error(`check-i18n: failed to run: ${(e as Error).message}`);
    process.exit(1);
  }
}
