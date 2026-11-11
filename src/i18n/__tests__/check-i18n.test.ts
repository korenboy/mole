import {
  checkUsedKeys,
  checkValues,
  compareLocales,
  flatten,
  interpolationVars,
  scanSource,
} from '../../../scripts/check-i18n';

describe('check-i18n', () => {
  it('flattens nested keys', () => {
    expect(flatten({ a: { b: 'x', c: { d: 'y' } } })).toEqual({ 'a.b': 'x', 'a.c.d': 'y' });
  });

  it('extracts interpolation vars', () => {
    expect(interpolationVars('{{b}} and {{ a }} {{b}}')).toEqual(['a', 'b']);
  });

  it('detects missing keys both ways', () => {
    const errs = compareLocales({ a: 'A', b: 'B' }, { a: 'א', c: 'ג' });
    expect(errs).toContain('missing in he: b');
    expect(errs).toContain('missing in en: c');
  });

  it('handles plural families', () => {
    const en = { n_one: '{{count}} x', n_other: '{{count}} xs' };
    expect(
      compareLocales(en, { n_one: '{{count}} א', n_two: 'ב', n_other: '{{count}} ג' }),
    ).toEqual([]);
    expect(compareLocales(en, { n_one: 'א' }).join()).toContain('requires _other');
    expect(compareLocales(en, { z: 'א' }).join()).toContain('plural family "n" missing in he');
    expect(compareLocales({ n_one: 'a' }, en).join()).toContain('requires _other');
  });

  it('detects interpolation mismatch', () => {
    expect(compareLocales({ a: 'Hi {{name}}' }, { a: 'שלום' }).join()).toContain(
      'interpolation mismatch',
    );
    expect(
      compareLocales(
        { n_one: '{{count}}', n_other: '{{count}}' },
        { n_one: 'א', n_other: 'ב' },
      ).join(),
    ).toContain('interpolation mismatch');
  });

  it('validates values', () => {
    const errs = checkValues(
      { a: '', b: 'שלום', c: 'ok', d: 'ok‏' },
      { a: 'א', b: 'א', c: 'english', d: 'א', e: 'Mole', f: '{{count}}', g: 'a@b.co' },
    );
    expect(errs.join('\n')).toContain('empty value: en:a');
    expect(errs.join('\n')).toContain('Hebrew letters in English value: b');
    expect(errs.join('\n')).toContain('no Hebrew letters: c');
    expect(errs.join('\n')).toContain('bidi control character: en:d');
    expect(errs.join('\n')).not.toContain(': e ');
    expect(errs.join('\n')).not.toContain('no Hebrew letters: f');
    expect(errs.join('\n')).not.toContain('no Hebrew letters: g');
  });

  it('scans and checks used keys', () => {
    const src = `t('a.b'); t("n", { count: 2 }); <Trans i18nKey="x.y" />; i18n.t('zzz'); const dt = 1;\nfoo.format('q')`;
    const used = scanSource(src, 'f.tsx');
    expect(used.map((u) => u.key)).toEqual(['a.b', 'n', 'zzz', 'x.y']);
    expect(used.find((u) => u.key === 'n')?.plural).toBe(true);
    const errs = checkUsedKeys(used, { 'a.b': 'A', n_one: '1', n_other: '2', 'x.y': 'X' });
    expect(errs).toEqual(['f.tsx:1 uses unknown key "zzz"']);
  });
});
