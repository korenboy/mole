import { ev } from '../../analytics';
import { createRng } from '../../engine';
import { BANK, CUSTOM, settings } from '../../engine/__tests__/fixtures';
import type { GameSettings, Vote } from '../../engine';
import {
  __setGameRng,
  resetAllData,
  useCustomWordsStore,
  useGameStore,
  useHistoryStore,
  usePlayersStore,
  useSettingsStore,
  useSetupStore,
  useStatsStore,
} from '..';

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

const evm = ev as unknown as Record<string, jest.Mock>;
const g = () => useGameStore.getState();
const names = (n: number) => Array.from({ length: n }, (_, i) => `P${i + 1}`);

function mk(n: number, over: Partial<GameSettings> = {}): GameSettings {
  return settings({ playerNames: names(n), ...over });
}

function revealAll(): void {
  const n = g().settings!.playerNames.length;
  for (let i = 0; i < n; i++) {
    expect(g().revealCard()).toBe(true);
    g().hideCard();
  }
}
function toVote(): void {
  revealAll();
  expect(g().phase).toBe('discussion');
  g().startVote(true);
  expect(g().phase).toBe('vote');
}
const spyIdx = () => g().round!.spyIndices;
const regIdx = () => g().round!.roles.findIndex((r) => r === 'regular');

beforeEach(() => {
  g().endGame();
  resetAllData();
  Object.values(evm).forEach((m) => m.mockReset());
  __setGameRng(createRng(11));
});
afterAll(() => __setGameRng(null));

describe('startGame', () => {
  it.each([3, 5, 12])('starts with %i players', (n) => {
    const r = g().startGame(mk(n));
    expect(r).toEqual({ ok: true });
    expect(g().phase).toBe('reveal');
    expect(g().round!.roles).toHaveLength(n);
    expect(g().revealedOnce).toEqual(new Array(n).fill(false));
    expect(g().sessionScores).toEqual(new Array(n).fill(0));
    expect(evm.gameStarted).toHaveBeenCalledWith(expect.objectContaining({ players: n }));
    expect(evm.roundStarted).toHaveBeenCalled();
    expect(evm.revealStarted).toHaveBeenCalled();
  });
  it('remembers names and pushes word to history', () => {
    g().startGame(mk(4));
    expect(usePlayersStore.getState().savedNames).toEqual(names(4));
    expect(useHistoryStore.getState().recent.en).toEqual([g().round!.word.text]);
  });
  it('does not repeat words across games until the pool is exhausted', () => {
    const seen: string[] = [];
    for (let i = 0; i < 6; i++) {
      g().endGame();
      g().startGame(mk(4, { categoryIds: ['sports'] }));
      seen.push(g().round!.word.text);
    }
    expect(seen.slice(0, 2).sort()).toEqual(['Football', 'Tennis']);
    expect(seen[2]).toBe(seen[0]);
  });
  it('returns empty_pool and fires warning', () => {
    expect(g().startGame(mk(4, { categoryIds: [] }))).toEqual({ ok: false, error: 'empty_pool' });
    expect(g().phase).toBe('idle');
    expect(evm.wordBankEmptyWarning).toHaveBeenCalledWith({
      available_words: 0,
      categories_count: 0,
    });
    expect(g().startGame(mk(4, { categoryIds: ['custom'] }))).toEqual({
      ok: false,
      error: 'empty_pool',
    });
  });
  it('uses custom words of the language', () => {
    useCustomWordsStore.getState().addWord('Grandma', 'en');
    useCustomWordsStore.getState().addWord('סבתא', 'he');
    g().startGame(mk(4, { categoryIds: ['custom'] }));
    expect(g().round!.word.text).toBe('Grandma');
  });
  it('rejects invalid players', () => {
    expect(g().startGame(mk(2))).toEqual({ ok: false, error: 'invalid_players' });
    expect(g().startGame(mk(13))).toEqual({ ok: false, error: 'invalid_players' });
    expect(g().startGame(settings({ playerNames: ['A', 'a', 'B'] }))).toEqual({
      ok: false,
      error: 'invalid_players',
    });
    expect(g().startGame(settings({ playerNames: ['A', ' ', 'B'] }))).toEqual({
      ok: false,
      error: 'invalid_players',
    });
  });
  it('never puts names or words in analytics props', () => {
    g().startGame(mk(3));
    revealAll();
    g().startVote();
    g().submitVote({ kind: 'skip' });
    const blob = JSON.stringify(Object.values(evm).flatMap((m) => m.mock.calls));
    expect(blob).not.toMatch(/P1|P2|P3/);
    expect(blob).not.toContain(g().round!.word.text);
  });
});

describe('reveal security', () => {
  beforeEach(() => {
    g().startGame(mk(4));
  });
  it('cannot reveal twice or after hiding; index never goes back', () => {
    expect(g().revealCard()).toBe(true);
    expect(g().revealCard()).toBe(false); // already visible
    g().hideCard();
    expect(g().revealIndex).toBe(1);
    expect(g().revealedOnce[0]).toBe(true);
    expect(g().revealVisible).toBe(false);
    // simulate stale state pointing at an already-seen card
    useGameStore.setState({ revealIndex: 0 });
    expect(g().revealCard()).toBe(false);
    useGameStore.setState({ revealIndex: 1 });
    let prev = g().revealIndex;
    for (let i = 0; i < 3; i++) {
      g().revealCard();
      g().hideCard();
      g().hideCard(); // extra hide must not skip a card
      expect(g().revealIndex).toBeGreaterThanOrEqual(prev);
      prev = g().revealIndex;
    }
  });
  it('hide without reveal does nothing', () => {
    g().hideCard();
    expect(g().revealIndex).toBe(0);
    expect(g().revealedOnce[0]).toBe(false);
  });
  it('last hide moves to discussion and fires events; no reveal afterwards', () => {
    revealAll();
    expect(g().phase).toBe('discussion');
    expect(evm.cardRevealed).toHaveBeenCalledTimes(4);
    expect(evm.cardHidden).toHaveBeenCalledTimes(4);
    expect(evm.revealCompleted).toHaveBeenCalledTimes(1);
    expect(evm.discussionStarted).toHaveBeenCalledWith({ timer_minutes: 5 });
    expect(g().revealCard()).toBe(false);
    g().hideCard();
    expect(g().phase).toBe('discussion');
  });
  it('reports the role at the revealed position', () => {
    g().revealCard();
    expect(evm.cardRevealed).toHaveBeenCalledWith({ position: 0, role: g().round!.roles[0] });
  });
  it('actions outside their phase are no-ops', () => {
    g().startVote();
    expect(g().phase).toBe('reveal');
    g().submitVote({ kind: 'skip' });
    g().openLastChance();
    expect(g().submitSpyGuess('x', 'typed')).toBeNull();
    g().goToScoreboard();
    expect(g().startNextRound()).toEqual({ ok: false, error: 'invalid_players' });
    expect(g().phase).toBe('reveal');
  });
});

describe.each([3, 5, 12])('full flow with %i players', (n) => {
  const start = (over: Partial<GameSettings> = {}) => {
    expect(g().startGame(mk(n, { spyMode: 'manual', manualSpyCount: 1, ...over }))).toEqual({
      ok: true,
    });
    toVote();
  };

  it('spy escapes when a regular is accused', () => {
    start();
    g().submitVote({ kind: 'player', playerIndex: regIdx() });
    expect(g().phase).toBe('result');
    expect(g().pendingLastChance).toBe(false);
    const r = g().lastResult!;
    expect(r.outcome).toBe('spy_escaped');
    expect(r.caughtSpyIndex).toBeNull();
    expect(g().sessionScores[spyIdx()[0]!]).toBe(1);
    expect(g().sessionScores.reduce((a, b) => a + b, 0)).toBe(spyIdx().length);
    expect(evm.roundCompleted).toHaveBeenCalledTimes(1);
  });

  it('spy escapes on skip', () => {
    start();
    g().submitVote({ kind: 'skip' });
    expect(g().lastResult!.outcome).toBe('spy_escaped');
    expect(evm.voteSubmitted).toHaveBeenCalledWith({ correct: false, skipped: true, spies: 1 });
  });

  it('caught spy guesses correctly (option)', () => {
    start();
    const s = spyIdx()[0]!;
    g().submitVote({ kind: 'player', playerIndex: s });
    expect(g().phase).toBe('result');
    expect(g().pendingLastChance).toBe(true);
    expect(g().lastResult).toBeNull();
    expect(g().sessionScores.every((x) => x === 0)).toBe(true);
    expect(g().guessOptions).toContain(g().round!.word.text);
    expect(g().guessOptions.length).toBeGreaterThanOrEqual(4);
    expect(g().guessOptions.length).toBeLessThanOrEqual(6);
    g().openLastChance();
    expect(g().phase).toBe('last_chance');
    expect(evm.spyLastChanceShown).toHaveBeenCalledWith({ options_count: g().guessOptions.length });
    expect(g().submitSpyGuess(g().round!.word.text, 'option')).toBe(true);
    expect(g().phase).toBe('result');
    expect(g().pendingLastChance).toBe(false);
    expect(g().lastResult).toMatchObject({
      outcome: 'spy_caught_guessed',
      caughtSpyIndex: s,
      spyGuess: { correct: true, method: 'option' },
    });
    expect(g().sessionScores[s]).toBe(2);
    expect(evm.spyGuessSubmitted).toHaveBeenCalledWith({ correct: true, method: 'option' });
  });

  it('caught spy guesses incorrectly (typed)', () => {
    start();
    const s = spyIdx()[0]!;
    g().submitVote({ kind: 'player', playerIndex: s });
    g().openLastChance();
    expect(g().submitSpyGuess('definitely wrong zzz', 'typed')).toBe(false);
    expect(g().lastResult!.outcome).toBe('spy_caught_failed');
    g().sessionScores.forEach((v, i) => expect(v).toBe(i === s ? 0 : 1));
    expect(evm.voteSubmitted).toHaveBeenCalledWith({ correct: true, skipped: false, spies: 1 });
  });

  it('typed guess tolerates a typo', () => {
    start();
    g().submitVote({ kind: 'player', playerIndex: spyIdx()[0]! });
    g().openLastChance();
    const w = g().round!.word.text.toUpperCase();
    expect(g().submitSpyGuess(` ${w} `, 'typed')).toBe(true);
  });

  it('scores once, even if actions are repeated', () => {
    start();
    g().submitVote({ kind: 'player', playerIndex: spyIdx()[0]! });
    g().submitVote({ kind: 'skip' }); // ignored: phase is result
    g().openLastChance();
    g().openLastChance();
    g().submitSpyGuess(g().round!.word.text, 'typed');
    expect(g().submitSpyGuess(g().round!.word.text, 'typed')).toBeNull();
    expect(g().sessionScores[spyIdx()[0]!]).toBe(2);
    expect(g().roundsPlayed).toBe(1);
    const stats = useStatsStore.getState().players;
    expect(Object.values(stats).reduce((a, p) => a + p.totalPoints, 0)).toBe(2);
    expect(evm.roundCompleted).toHaveBeenCalledTimes(1);
  });

  it('zero spies: nobody is correct, accusing is wrong', () => {
    __setGameRng(() => 0.05); // random mode -> zero spies
    start({ spyMode: 'random' });
    expect(spyIdx()).toHaveLength(0);
    g().submitVote({ kind: 'skip' });
    expect(g().lastResult!.outcome).toBe('no_spy_correct');
    expect(g().sessionScores).toEqual(new Array(n).fill(1));
    expect(evm.voteSubmitted).toHaveBeenCalledWith({ correct: true, skipped: true, spies: 0 });

    g().goToScoreboard();
    g().startNextRound();
    revealAll();
    g().startVote();
    g().submitVote({ kind: 'player', playerIndex: 0 });
    expect(g().phase).toBe('result');
    expect(g().lastResult!.outcome).toBe('no_spy_wrong');
    expect(g().sessionScores).toEqual(new Array(n).fill(1));
    expect(evm.voteSubmitted).toHaveBeenLastCalledWith({
      correct: false,
      skipped: false,
      spies: 0,
    });
  });

  if (n >= 4) {
    it('two spies: partner gets +1 when caught spy guesses right', () => {
      start({ spyMode: 'manual', manualSpyCount: 2 });
      expect(spyIdx()).toHaveLength(2);
      const [a, b] = spyIdx() as [number, number];
      g().submitVote({ kind: 'player', playerIndex: a });
      g().openLastChance();
      g().submitSpyGuess(g().round!.word.text, 'option');
      expect(g().sessionScores[a]).toBe(2);
      expect(g().sessionScores[b]).toBe(1);
      expect(g().lastResult!.winners[b]).toBe(true);
    });
    it('two spies: failed guess gives every regular +1, spies 0', () => {
      start({ spyMode: 'manual', manualSpyCount: 2 });
      const a = spyIdx()[0]!;
      g().submitVote({ kind: 'player', playerIndex: a });
      g().openLastChance();
      g().submitSpyGuess('nope nope nope', 'typed');
      g().sessionScores.forEach((v, i) => expect(v).toBe(g().round!.roles[i] === 'spy' ? 0 : 1));
    });
    it('two spies: accusing a regular lets both escape', () => {
      start({ spyMode: 'manual', manualSpyCount: 2 });
      g().submitVote({ kind: 'player', playerIndex: regIdx() });
      spyIdx().forEach((i) => expect(g().sessionScores[i]).toBe(1));
    });
  }

  it('invalid vote index is ignored', () => {
    start();
    g().submitVote({ kind: 'player', playerIndex: n } as Vote);
    g().submitVote({ kind: 'player', playerIndex: -1 } as Vote);
    expect(g().phase).toBe('vote');
  });
});

describe('multi-round session', () => {
  it('accumulates scores, keeps players, picks new words, updates stats, endGame resets', () => {
    g().startGame(mk(5));
    const first = g().round!.word.text;
    toVote();
    g().submitVote({ kind: 'skip' });
    g().goToScoreboard();
    expect(g().phase).toBe('scoreboard');
    expect(evm.roundStarted).toHaveBeenCalledTimes(1);

    expect(g().startNextRound()).toEqual({ ok: true });
    expect(g().round!.roundNumber).toBe(2);
    expect(g().round!.word.text).not.toBe(first);
    expect(g().settings!.playerNames).toEqual(names(5));
    expect(g().revealIndex).toBe(0);
    expect(g().lastResult).toBeNull();
    expect(g().sessionScores.reduce((a, b) => a + b, 0)).toBe(1);
    toVote();
    g().submitVote({ kind: 'skip' });
    g().goToScoreboard();
    expect(g().roundsPlayed).toBe(2);

    const stats = useStatsStore.getState().players;
    expect(Object.keys(stats)).toHaveLength(5);
    Object.values(stats).forEach((p) => {
      expect(p.gamesPlayed).toBe(1);
      expect(p.roundsAsSpy + p.roundsAsRegular).toBe(2);
    });

    g().endGame();
    expect(evm.gameEnded).toHaveBeenCalledWith({
      rounds_played: 2,
      duration_s: expect.any(Number),
    });
    expect(g().phase).toBe('idle');
    expect(g().round).toBeNull();
    expect(g().sessionScores).toEqual([]);
    g().endGame();
    expect(evm.gameEnded).toHaveBeenCalledTimes(1);

    g().startGame(mk(5));
    toVote();
    g().submitVote({ kind: 'skip' });
    expect(Object.values(useStatsStore.getState().players)[0]!.gamesPlayed).toBe(2);
  });

  it('goToScoreboard requires a final result', () => {
    g().startGame(mk(4));
    toVote();
    g().submitVote({ kind: 'player', playerIndex: spyIdx()[0]! });
    g().goToScoreboard();
    expect(g().phase).toBe('result');
  });

  it('startNextRound returns empty_pool if custom words were removed', () => {
    useCustomWordsStore.getState().addWord('Grandma', 'en');
    g().startGame(mk(4, { categoryIds: ['custom'] }));
    toVote();
    g().submitVote({ kind: 'skip' });
    g().goToScoreboard();
    useCustomWordsStore.getState().reset();
    expect(g().startNextRound()).toEqual({ ok: false, error: 'empty_pool' });
    expect(g().phase).toBe('scoreboard');
  });
});

describe('analytics resilience', () => {
  it('a throwing analytics never breaks the game', () => {
    Object.keys(evm).forEach(() => undefined);
    const orig = evm.gameStarted;
    const throwing = () => {
      throw new Error('boom');
    };
    for (const k of [
      'gameStarted',
      'roundStarted',
      'revealStarted',
      'cardRevealed',
      'cardHidden',
      'revealCompleted',
      'discussionStarted',
      'voteStarted',
      'voteSubmitted',
      'spyLastChanceShown',
      'spyGuessSubmitted',
      'roundCompleted',
      'gameEnded',
      'wordBankEmptyWarning',
    ]) {
      evm[k] = jest.fn(throwing);
    }
    expect(g().startGame(mk(3))).toEqual({ ok: true });
    toVote();
    g().submitVote({ kind: 'player', playerIndex: spyIdx()[0]! });
    g().openLastChance();
    expect(g().submitSpyGuess(g().round!.word.text, 'option')).toBe(true);
    g().goToScoreboard();
    g().endGame();
    expect(g().phase).toBe('idle');
    expect(g().startGame(mk(3, { categoryIds: [] }))).toEqual({ ok: false, error: 'empty_pool' });
    evm.gameStarted = orig!;
  });
});

describe('other stores', () => {
  it('players store: MRU, max 40, remove', () => {
    const p = usePlayersStore.getState();
    p.rememberNames(['A', 'B', 'C']);
    p.rememberNames(['c', 'D', 'D']);
    expect(usePlayersStore.getState().savedNames).toEqual(['c', 'D', 'A', 'B']);
    p.removeSavedName(' a ');
    expect(usePlayersStore.getState().savedNames).toEqual(['c', 'D', 'B']);
    p.rememberNames(Array.from({ length: 50 }, (_, i) => `n${i}`));
    expect(usePlayersStore.getState().savedNames).toHaveLength(40);
  });
  it('custom words: validate, dedupe, per language', () => {
    const c = useCustomWordsStore.getState();
    expect(c.addWord('  ', 'en')).toEqual({ ok: false, error: 'empty' });
    expect(c.addWord('x'.repeat(41), 'en')).toEqual({ ok: false, error: 'too_long' });
    const r = c.addWord('  Big   Cat ', 'en');
    expect(r.ok && r.word.text).toBe('Big Cat');
    expect(c.addWord('big cat', 'en')).toEqual({ ok: false, error: 'duplicate' });
    expect(c.addWord('big cat', 'he').ok).toBe(true);
    expect(useCustomWordsStore.getState().wordsFor('en')).toHaveLength(1);
    const id = useCustomWordsStore.getState().wordsFor('en')[0]!.id;
    useCustomWordsStore.getState().removeWord(id);
    expect(useCustomWordsStore.getState().wordsFor('en')).toHaveLength(0);
  });
  it('history store bounds', () => {
    const h = useHistoryStore.getState();
    for (let i = 0; i < 70; i++) h.pushRecent('he', `w${i}`);
    expect(useHistoryStore.getState().recent.he).toHaveLength(60);
    expect(useHistoryStore.getState().recent.he[0]).toBe('w69');
    expect(useHistoryStore.getState().recent.en).toHaveLength(0);
  });
  it('setup store clamps', () => {
    const s = useSetupStore.getState();
    s.setPlayerCount(99);
    expect(useSetupStore.getState().playerCount).toBe(12);
    s.setManualSpyCount(99);
    expect(useSetupStore.getState().manualSpyCount).toBe(10);
    s.setPlayerCount(3);
    expect(useSetupStore.getState().manualSpyCount).toBe(1);
    s.toggleCategory('food');
    expect(useSetupStore.getState().categoryIds).not.toContain('food');
    s.toggleCategory('food');
    expect(useSetupStore.getState().categoryIds).toContain('food');
    s.setCategoryIds(['food', 'food']);
    expect(useSetupStore.getState().categoryIds).toEqual(['food']);
  });
  it('settings: analytics is opt-in (off and unanswered by default); choosing records the answer', () => {
    resetAllData();
    const fresh = useSettingsStore.getState();
    expect(fresh.analyticsEnabled).toBe(false);
    expect(fresh.analyticsConsentAsked).toBe(false);
    fresh.setAnalyticsEnabled(true);
    expect(useSettingsStore.getState()).toMatchObject({
      analyticsEnabled: true,
      analyticsConsentAsked: true,
    });
    resetAllData();
    expect(useSettingsStore.getState()).toMatchObject({
      analyticsEnabled: false,
      analyticsConsentAsked: false,
    });
    useSettingsStore.getState().setAnalyticsEnabled(false); // "Not now" still counts as answered
    expect(useSettingsStore.getState()).toMatchObject({
      analyticsEnabled: false,
      analyticsConsentAsked: true,
    });
  });
  it('settings: installId generated; resetAllData keeps language & onboarding', () => {
    const st = useSettingsStore.getState();
    expect(st.installId).toBeTruthy();
    const id = st.installId;
    st.setLanguage('he');
    st.completeOnboarding();
    st.setSoundEnabled(false);
    st.setAnalyticsEnabled(false);
    usePlayersStore.getState().rememberNames(['A']);
    useStatsStore.getState().applyRound(['A'], ['regular'], [true], [1], true, 1);
    resetAllData();
    const after = useSettingsStore.getState();
    expect(after).toMatchObject({
      language: 'he',
      onboardingCompleted: true,
      soundEnabled: true,
      analyticsEnabled: false,
      analyticsConsentAsked: false, // reset returns to "before the choice": asks again
      installId: id,
    });
    expect(usePlayersStore.getState().savedNames).toEqual([]);
    expect(useStatsStore.getState().players).toEqual({});
    expect(evm.dataReset).toHaveBeenCalled();
  });
});

describe('fixtures sanity', () => {
  it('are available', () => {
    expect(BANK.categories.length).toBeGreaterThan(0);
    expect(CUSTOM.length).toBeGreaterThan(0);
  });
});
