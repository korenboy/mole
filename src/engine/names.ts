import { normalizeName } from './normalize';

export type NameError = 'empty' | 'duplicate';

/** errors[i] is null when name i is valid. All members of a duplicate group are flagged. */
export function validatePlayerNames(names: readonly string[]): {
  ok: boolean;
  errors: (NameError | null)[];
} {
  const counts = new Map<string, number>();
  for (const n of names) {
    const k = normalizeName(n);
    if (k) counts.set(k, (counts.get(k) ?? 0) + 1);
  }
  const errors = names.map((n): NameError | null => {
    const k = normalizeName(n);
    if (!k) return 'empty';
    return (counts.get(k) ?? 0) > 1 ? 'duplicate' : null;
  });
  return { ok: errors.every((e) => e === null), errors };
}
