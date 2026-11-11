import {
  isGuessCorrect,
  levenshtein,
  normalizeGuess,
  normalizeName,
  normalizeText,
  validatePlayerNames,
} from '..';

describe('normalize', () => {
  it('normalizeText / normalizeName', () => {
    expect(normalizeText('  Hello   World ')).toBe('hello world');
    expect(normalizeName('  Dana ')).toBe('dana');
  });
  it('strips niqqud and maps finals', () => {
    expect(normalizeGuess('שָׁלוֹם')).toBe('שלומ');
    expect(normalizeGuess('ספר')).toBe('ספר');
    expect(normalizeGuess('מלך')).toBe('מלכ');
    expect(normalizeGuess('פיל')).toBe('פיל');
    expect(normalizeGuess('ארץ')).toBe('ארצ');
    expect(normalizeGuess('חלון')).toBe('חלונ');
    expect(normalizeGuess('כף')).toBe('כפ');
  });
  it('strips punctuation, geresh, gershayim, hyphens, English articles', () => {
    expect(normalizeGuess("צ'יפס")).toBe('ציפס');
    expect(normalizeGuess('צה״ל')).toBe('צהל');
    expect(normalizeGuess('Spider-Man!')).toBe('spiderman');
    expect(normalizeGuess('The  Lion')).toBe('lion');
    expect(normalizeGuess('an apple')).toBe('apple');
    expect(normalizeGuess('A dog')).toBe('dog');
    expect(normalizeGuess('the')).toBe('the');
  });
  it('levenshtein', () => {
    expect(levenshtein('abc', 'abc')).toBe(0);
    expect(levenshtein('', 'abc')).toBe(3);
    expect(levenshtein('abc', '')).toBe(3);
    expect(levenshtein('kitten', 'sitting')).toBe(3);
    expect(levenshtein('abcde', 'abxde')).toBe(1);
  });
});

describe('isGuessCorrect', () => {
  it('exact, case, spaces', () => {
    expect(isGuessCorrect('  PIZZA ', 'pizza')).toBe(true);
    expect(isGuessCorrect('ice  cream', 'Ice Cream')).toBe(true);
    expect(isGuessCorrect('pasta', 'pizza')).toBe(false);
  });
  it('empty never matches', () => {
    expect(isGuessCorrect('', 'pizza')).toBe(false);
    expect(isGuessCorrect('pizza', '')).toBe(false);
    expect(isGuessCorrect('!!', '??')).toBe(false);
  });
  it('Hebrew final letters and niqqud', () => {
    expect(isGuessCorrect('מלכ', 'מלך')).toBe(true);
    expect(isGuessCorrect('שָׁלוֹם', 'שלום')).toBe(true);
    expect(isGuessCorrect('חלונ', 'חלון')).toBe(true);
  });
  it('Hebrew leading ה both ways', () => {
    expect(isGuessCorrect('הכלב', 'כלב')).toBe(true);
    expect(isGuessCorrect('כלב', 'הכלב')).toBe(true);
    expect(isGuessCorrect('הכלב', 'הכלב')).toBe(true);
    expect(isGuessCorrect('ה', 'כלב')).toBe(false);
  });
  it('English articles', () => {
    expect(isGuessCorrect('the lion', 'lion')).toBe(true);
    expect(isGuessCorrect('lion', 'The Lion')).toBe(true);
  });
  it('one typo tolerated only for length >= 5', () => {
    expect(isGuessCorrect('giraff', 'giraffe')).toBe(true);
    expect(isGuessCorrect('pinguim', 'penguin')).toBe(false); // two edits
    expect(isGuessCorrect('pengiun', 'penguin')).toBe(false); // transposition = 2 edits
    expect(isGuessCorrect('penguim', 'penguin')).toBe(true);
    expect(isGuessCorrect('cut', 'cat')).toBe(false);
    expect(isGuessCorrect('dags', 'dogs')).toBe(false);
    expect(isGuessCorrect('axxle', 'apple')).toBe(false);
    expect(isGuessCorrect('appl', 'apple')).toBe(true);
    expect(isGuessCorrect('פילים', 'פיל')).toBe(false);
  });
});

describe('validatePlayerNames', () => {
  it('ok', () => {
    expect(validatePlayerNames(['A', 'B', 'C'])).toEqual({ ok: true, errors: [null, null, null] });
  });
  it('empty and duplicates (normalized)', () => {
    const r = validatePlayerNames(['Dana', ' dana', '  ', 'Bob']);
    expect(r.ok).toBe(false);
    expect(r.errors).toEqual(['duplicate', 'duplicate', 'empty', null]);
  });
  it('multiple empties are empty not duplicate', () => {
    expect(validatePlayerNames(['', ' ']).errors).toEqual(['empty', 'empty']);
  });
});
