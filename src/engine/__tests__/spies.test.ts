import { assignRoles, autoSpyCount, createRng, maxManualSpies, resolveSpyCount } from '..';
import { randInt, shuffle } from '../rng';

describe('createRng', () => {
  it('is deterministic when seeded and in [0,1)', () => {
    const a = createRng(42);
    const b = createRng(42);
    for (let i = 0; i < 100; i++) {
      const x = a();
      expect(x).toBe(b());
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThan(1);
    }
    expect(createRng(1)()).not.toBe(createRng(2)());
  });
  it('uses Math.random when unseeded', () => {
    expect(createRng()).toBe(Math.random);
  });
  it('randInt and shuffle', () => {
    const rng = createRng(3);
    for (let i = 0; i < 200; i++) {
      const n = randInt(rng, 2, 4);
      expect(n).toBeGreaterThanOrEqual(2);
      expect(n).toBeLessThanOrEqual(4);
    }
    const src = [1, 2, 3, 4, 5];
    const out = shuffle(src, rng);
    expect(out).not.toBe(src);
    expect([...out].sort()).toEqual(src);
  });
});

describe('spy counts', () => {
  it('auto', () => {
    expect([3, 5, 6].map(autoSpyCount)).toEqual([1, 1, 1]);
    expect([7, 12].map(autoSpyCount)).toEqual([2, 2]);
  });
  it('max manual = players - 2', () => {
    expect(maxManualSpies(3)).toBe(1);
    expect(maxManualSpies(12)).toBe(10);
  });
  it('throws on invalid player counts', () => {
    expect(() => autoSpyCount(2)).toThrow(RangeError);
    expect(() => autoSpyCount(13)).toThrow(RangeError);
    expect(() => maxManualSpies(4.5)).toThrow(RangeError);
  });
  it.each([3, 5, 6, 7, 12])('manual clamps for %i players', (p) => {
    const rng = createRng(1);
    expect(resolveSpyCount(p, 'manual', 0, rng)).toBe(1);
    expect(resolveSpyCount(p, 'manual', 99, rng)).toBe(p - 2);
    expect(resolveSpyCount(p, 'manual', 2.4, rng)).toBe(Math.min(2, p - 2));
    expect(resolveSpyCount(p, 'manual', NaN, rng)).toBe(1);
    expect(resolveSpyCount(p, 'auto', 5, rng)).toBe(autoSpyCount(p));
  });
  it.each([3, 5, 6, 7, 12])('random for %i players: bounded, zero occurs', (p) => {
    const rng = createRng(p);
    const seen = new Set<number>();
    for (let i = 0; i < 3000; i++) {
      const n = resolveSpyCount(p, 'random', 1, rng);
      seen.add(n);
      expect(n).toBeGreaterThanOrEqual(0);
      expect(n).toBeLessThanOrEqual(p - 2);
      expect(n).toBeLessThanOrEqual(autoSpyCount(p) + 1);
    }
    expect(seen.has(0)).toBe(true);
    expect(seen.has(1)).toBe(true);
    if (p >= 5) expect(seen.has(autoSpyCount(p) + 1)).toBe(true);
  });
  it('random zero rate is about 10%', () => {
    const rng = createRng(77);
    let zero = 0;
    const n = 20000;
    for (let i = 0; i < n; i++) if (resolveSpyCount(8, 'random', 1, rng) === 0) zero++;
    expect(zero / n).toBeGreaterThan(0.08);
    expect(zero / n).toBeLessThan(0.12);
  });
});

describe('assignRoles', () => {
  it('produces the right number of spies, sorted indices', () => {
    const { roles, spyIndices } = assignRoles(8, 3, createRng(5));
    expect(roles).toHaveLength(8);
    expect(spyIndices).toHaveLength(3);
    expect([...spyIndices].sort((a, b) => a - b)).toEqual(spyIndices);
    spyIndices.forEach((i) => expect(roles[i]).toBe('spy'));
    expect(roles.filter((r) => r === 'spy')).toHaveLength(3);
  });
  it('clamps spy count and supports zero', () => {
    expect(assignRoles(3, 9, createRng(1)).spyIndices).toHaveLength(1);
    expect(assignRoles(5, -2, createRng(1)).spyIndices).toHaveLength(0);
    expect(assignRoles(5, 0, createRng(1)).roles.every((r) => r === 'regular')).toBe(true);
  });
  it.each([
    [3, 1],
    [5, 1],
    [7, 2],
    [12, 3],
  ])('is fair across seats (%i players, %i spies)', (players, spies) => {
    const rng = createRng(2024);
    const runs = 20000;
    const counts = new Array<number>(players).fill(0);
    for (let r = 0; r < runs; r++) {
      for (const i of assignRoles(players, spies, rng).spyIndices) counts[i] = (counts[i] ?? 0) + 1;
    }
    const expected = spies / players;
    for (const c of counts) expect(Math.abs(c / runs - expected)).toBeLessThan(0.02);
  });
});
