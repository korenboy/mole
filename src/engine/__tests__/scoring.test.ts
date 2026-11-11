import { SCORING, applyRoundToStats, needsLastChance, resolveOutcome, scoreRound } from '..';
import type { PlayerStats, Role, Vote } from '../types';

const R: Role = 'regular';
const S: Role = 'spy';
const one: Role[] = [R, S, R, R, R];
const two: Role[] = [R, S, R, S, R, R, R];
const none: Role[] = [R, R, R, R];
const p = (i: number): Vote => ({ kind: 'player', playerIndex: i });
const skip: Vote = { kind: 'skip' };

describe('needsLastChance / resolveOutcome', () => {
  it('last chance only when a spy is picked', () => {
    expect(needsLastChance(one, p(1))).toBe(true);
    expect(needsLastChance(one, p(0))).toBe(false);
    expect(needsLastChance(one, skip)).toBe(false);
    expect(needsLastChance(none, p(0))).toBe(false);
    expect(needsLastChance(two, p(3))).toBe(true);
  });
  it('outcomes', () => {
    expect(resolveOutcome(one, p(0), null)).toBe('spy_escaped');
    expect(resolveOutcome(one, skip, null)).toBe('spy_escaped');
    expect(resolveOutcome(one, p(1), true)).toBe('spy_caught_guessed');
    expect(resolveOutcome(one, p(1), false)).toBe('spy_caught_failed');
    expect(resolveOutcome(one, p(1), null)).toBe('spy_caught_failed');
    expect(resolveOutcome(none, skip, null)).toBe('no_spy_correct');
    expect(resolveOutcome(none, p(2), null)).toBe('no_spy_wrong');
  });
});

describe('scoreRound', () => {
  it('config values', () => {
    expect(SCORING).toEqual({
      spyEscaped: 1,
      spyCaughtGuessed: 2,
      spyCaughtGuessedPartner: 1,
      regularCatchesSpy: 1,
      noSpyCorrect: 1,
      noSpyWrong: 0,
    });
  });
  it('spy escaped (1 spy)', () => {
    expect(scoreRound(one, skip, 'spy_escaped')).toEqual({
      points: [0, 1, 0, 0, 0],
      winners: [false, true, false, false, false],
    });
  });
  it('spy escaped (2 spies, wrong person accused)', () => {
    expect(scoreRound(two, p(0), 'spy_escaped')).toEqual({
      points: [0, 1, 0, 1, 0, 0, 0],
      winners: [false, true, false, true, false, false, false],
    });
  });
  it('caught and guessed: 1 spy', () => {
    expect(scoreRound(one, p(1), 'spy_caught_guessed').points).toEqual([0, 2, 0, 0, 0]);
  });
  it('caught and guessed: 2 spies, partner gets 1', () => {
    const r = scoreRound(two, p(3), 'spy_caught_guessed');
    expect(r.points).toEqual([0, 1, 0, 2, 0, 0, 0]);
    expect(r.winners).toEqual([false, true, false, true, false, false, false]);
  });
  it('caught and failed', () => {
    for (const roles of [one, two]) {
      const spyIdx = roles.indexOf(S);
      const r = scoreRound(roles, p(spyIdx), 'spy_caught_failed');
      expect(r.points).toEqual(roles.map((x) => (x === R ? 1 : 0)));
      expect(r.winners).toEqual(roles.map((x) => x === R));
    }
  });
  it('zero spies', () => {
    expect(scoreRound(none, skip, 'no_spy_correct')).toEqual({
      points: [1, 1, 1, 1],
      winners: [true, true, true, true],
    });
    expect(scoreRound(none, p(0), 'no_spy_wrong')).toEqual({
      points: [0, 0, 0, 0],
      winners: [false, false, false, false],
    });
  });
  it('custom config', () => {
    const cfg = { ...SCORING, spyEscaped: 5 };
    expect(scoreRound(one, skip, 'spy_escaped', cfg).points[1]).toBe(5);
  });
});

describe('applyRoundToStats', () => {
  const names = ['Dana', 'Bob', 'Cy'];
  const roles: Role[] = [R, S, R];
  it('creates entries keyed by normalized name', () => {
    const s = applyRoundToStats({}, names, roles, [false, true, false], [0, 1, 0], true, 100);
    expect(Object.keys(s).sort()).toEqual(['bob', 'cy', 'dana']);
    expect(s.bob).toEqual({
      name: 'Bob',
      gamesPlayed: 1,
      roundsAsSpy: 1,
      roundsAsRegular: 0,
      winsAsSpy: 1,
      winsAsRegular: 0,
      totalPoints: 1,
      currentStreak: 1,
      bestStreak: 1,
      lastPlayedAt: 100,
    });
    expect(s.dana?.roundsAsRegular).toBe(1);
    expect(s.dana?.currentStreak).toBe(0);
  });
  it('does not mutate input; accumulates; display name latest; games only on first round', () => {
    const s1 = applyRoundToStats({}, names, roles, [true, false, true], [1, 0, 1], true, 1);
    const frozen = JSON.stringify(s1);
    const s2 = applyRoundToStats(
      s1,
      [' DANA ', 'Bob', 'Cy'],
      roles,
      [true, false, true],
      [1, 0, 1],
      false,
      2,
    );
    expect(JSON.stringify(s1)).toBe(frozen);
    expect(s2.dana).toMatchObject({
      name: 'DANA',
      gamesPlayed: 1,
      totalPoints: 2,
      currentStreak: 2,
      bestStreak: 2,
      winsAsRegular: 2,
      lastPlayedAt: 2,
    });
    const s3 = applyRoundToStats(s2, names, roles, [false, false, false], [0, 0, 0], false, 3);
    expect(s3.dana).toMatchObject({ currentStreak: 0, bestStreak: 2 });
    const s4 = applyRoundToStats(s3, names, roles, [true, false, false], [1, 0, 0], true, 4);
    expect(s4.dana).toMatchObject({ currentStreak: 1, bestStreak: 2, gamesPlayed: 2 });
  });
  it('missing winners/points default to loss/0', () => {
    const s: Record<string, PlayerStats> = applyRoundToStats({}, ['X'], [R], [], [], false, 5);
    expect(s.x).toMatchObject({ totalPoints: 0, currentStreak: 0, gamesPlayed: 0 });
  });
});
