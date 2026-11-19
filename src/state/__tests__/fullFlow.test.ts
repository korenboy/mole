import { createRng } from '../../engine';
import { settings } from '../../engine/__tests__/fixtures';
import type { GameSettings, Vote } from '../../engine';
import { clearAnonId, clearDiagnostics } from '../../analytics';
import { __setGameRng, resetAllData, useGameStore, useHistoryStore, useStatsStore } from '..';

/* eslint-disable @typescript-eslint/no-require-imports */
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('../../words', () => ({
  getWordBank: () => require('../../engine/__tests__/fixtures').BANK,
}));
jest.mock('../../analytics', () => {
  const handler = { get: (t: Record<string, jest.Mock>, k: string) => (t[k] ??= jest.fn()) };
  return { ev: new Proxy({}, handler), clearDiagnostics: jest.fn(), clearAnonId: jest.fn() };
});

const g = () => useGameStore.getState();
const names = (n: number) => Array.from({ length: n }, (_, i) => `P${i + 1}`);
const mk = (n: number, over: Partial<GameSettings> = {}) =>
  settings({ playerNames: names(n), ...over });

beforeEach(() => {
  g().endGame();
  resetAllData();
  __setGameRng(createRng(2024));
});
afterAll(() => __setGameRng(null));

describe('full flow', () => {
  it('revealIndex is monotonic and revealCard fails after hideCard', () => {
    expect(g().startGame(mk(5)).ok).toBe(true);
    const seen: number[] = [];
    for (let i = 0; i < 5; i++) {
      seen.push(g().revealIndex);
      expect(g().revealCard()).toBe(true);
      expect(g().revealCard()).toBe(false);
      g().hideCard();
      g().hideCard(); // no-op: nothing visible
      if (i < 4) expect(g().revealIndex).toBe(i + 1);
    }
    expect(seen).toEqual([0, 1, 2, 3, 4]);
    expect(g().phase).toBe('discussion');
    expect(g().revealCard()).toBe(false);
  });

  it.each([3, 5, 12])('%i players: every outcome scores and records stats', (n) => {
    expect(g().startGame(mk(n, { spyMode: 'manual', manualSpyCount: 1 })).ok).toBe(true);
    const play = (vote: (spy: number, reg: number) => Vote, guess?: string | 'right'): void => {
      revealAllCards(n);
      g().startVote(false);
      const spy = g().round!.spyIndices[0]!;
      const reg = g().round!.roles.findIndex((r) => r === 'regular');
      g().submitVote(vote(spy, reg));
      if (g().pendingLastChance) {
        g().openLastChance();
        g().submitSpyGuess(guess === 'right' ? g().round!.word.text : 'zzzz-wrong', 'typed');
      }
      g().goToScoreboard();
    };
    const total = () => g().sessionScores.reduce((a, b) => a + b, 0);

    // 1. spy escapes (regular accused): spy +1
    play((_s, r) => ({ kind: 'player', playerIndex: r }));
    expect(total()).toBe(1);
    expect(g().sessionScores[g().round!.spyIndices[0]!]).toBe(1);
    g().startNextRound();

    // 2. skip: spy +1
    play(() => ({ kind: 'skip' }));
    expect(total()).toBe(2);
    g().startNextRound();

    // 3. caught, spy guesses right: spy +2
    const before = total();
    play((s) => ({ kind: 'player', playerIndex: s }), 'right');
    expect(total() - before).toBe(2);
    g().startNextRound();

    // 4. caught, wrong guess: every regular +1
    const b4 = total();
    play((s) => ({ kind: 'player', playerIndex: s }), 'wrong');
    expect(total() - b4).toBe(n - 1);

    expect(g().roundsPlayed).toBe(4);
    const stats = useStatsStore.getState().players;
    expect(Object.keys(stats)).toHaveLength(n);
    for (const p of Object.values(stats)) {
      expect(p.gamesPlayed).toBe(1);
      expect(p.roundsAsSpy + p.roundsAsRegular).toBe(4);
    }
    const pts = Object.values(stats).reduce((a, p) => a + p.totalPoints, 0);
    expect(pts).toBe(total());
    expect(useHistoryStore.getState().recent.en.length).toBeGreaterThan(0);
    g().endGame();
    expect(g().phase).toBe('idle');
  });

  it('zero spies (random mode may produce them): nobody is correct', () => {
    // manual 1..n-2 never yields zero; find a seed where random yields zero
    let found = false;
    for (let seed = 1; seed < 400 && !found; seed++) {
      __setGameRng(createRng(seed));
      g().endGame();
      g().startGame(mk(5, { spyMode: 'random' }));
      if (g().round!.spyIndices.length === 0) found = true;
    }
    expect(found).toBe(true);
    revealAllCards(5);
    g().startVote(false);
    g().submitVote({ kind: 'skip' });
    g().goToScoreboard();
    expect(g().sessionScores).toEqual([1, 1, 1, 1, 1]);
  });

  it('two spies for 12 players in auto mode; partner gets +1 on correct guess', () => {
    g().startGame(mk(12));
    expect(g().round!.spyIndices).toHaveLength(2);
    revealAllCards(12);
    g().startVote(false);
    const [s1, s2] = g().round!.spyIndices as [number, number];
    g().submitVote({ kind: 'player', playerIndex: s1 });
    g().openLastChance();
    expect(g().guessOptions.length).toBeGreaterThanOrEqual(4);
    g().submitSpyGuess(g().round!.word.text, 'option');
    expect(g().sessionScores[s1]).toBe(2);
    expect(g().sessionScores[s2]).toBe(1);
  });

  it('cannot go back: phase actions out of order are ignored', () => {
    g().startGame(mk(3));
    expect(g().startVote()).toBeUndefined();
    expect(g().phase).toBe('reveal');
    revealAllCards(3);
    g().submitVote({ kind: 'skip' }); // not in vote phase
    expect(g().vote).toBeNull();
  });
});

/** Reveals every card in order, asserting the index only ever increases. */
function revealAllCards(n: number): void {
  let prev = -1;
  for (let i = 0; i < n; i++) {
    expect(g().revealIndex).toBeGreaterThan(prev);
    prev = g().revealIndex;
    expect(g().revealCard()).toBe(true);
    expect(g().revealCard()).toBe(false); // double reveal
    g().hideCard();
    expect(g().revealIndex).toBeGreaterThanOrEqual(prev);
  }
  expect(g().phase).toBe('discussion');
  expect(g().revealCard()).toBe(false);
}

describe('resetAllData', () => {
  it('also clears the local diagnostics log', () => {
    (clearDiagnostics as jest.Mock).mockClear();
    resetAllData();
    expect(clearDiagnostics).toHaveBeenCalledTimes(1);
  });
  it('also deletes the anonymous install ID', () => {
    (clearAnonId as jest.Mock).mockClear();
    resetAllData();
    expect(clearAnonId).toHaveBeenCalledTimes(1);
  });
});
