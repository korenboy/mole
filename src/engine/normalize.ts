const FINALS: Record<string, string> = { ך: 'כ', ם: 'מ', ן: 'נ', ף: 'פ', ץ: 'צ' };

/** Light normalization used for dedupe / recent comparisons. */
export function normalizeText(text: string): string {
  return text.trim().toLowerCase().replace(/\s+/g, ' ');
}

/** Full normalization used when comparing a guess with the secret word. */
export function normalizeGuess(text: string): string {
  let s = text
    .normalize('NFC')
    .toLowerCase()
    .replace(/[֑-ׇ]/g, '') // niqqud, cantillation, maqaf, etc.
    .replace(/[ךםןףץ]/g, (c) => FINALS[c] ?? c)
    .replace(/[\p{Pd}־]/gu, '') // hyphens
    .replace(/[^\p{L}\p{N}\s]/gu, '') // punctuation, quotes, geresh, gershayim
    .replace(/\s+/g, ' ')
    .trim();
  s = s.replace(/^(the|a|an) (?=\S)/, '');
  return s;
}

export function normalizeName(name: string): string {
  return name.trim().toLocaleLowerCase();
}

export function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (a.length === 0) return b.length;
  if (b.length === 0) return a.length;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      cur[j] = Math.min(
        (prev[j] as number) + 1,
        (cur[j - 1] as number) + 1,
        (prev[j - 1] as number) + cost,
      );
    }
    prev = cur;
  }
  return prev[b.length] as number;
}

/** Variants of a normalized string: itself and (if present) without a leading Hebrew "ה". */
function variants(s: string): string[] {
  return s.length > 1 && s.startsWith('ה') ? [s, s.slice(1)] : [s];
}

export function isGuessCorrect(guess: string, word: string): boolean {
  const g = normalizeGuess(guess);
  const w = normalizeGuess(word);
  if (g.length === 0 || w.length === 0) return false;
  for (const gv of variants(g)) {
    for (const wv of variants(w)) {
      if (gv === wv) return true;
      if (wv.length >= 5 && levenshtein(gv, wv) <= 1) return true;
    }
  }
  return false;
}
