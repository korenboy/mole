import { create } from 'zustand';

import { ev } from '../analytics';
import {
  MAX_PLAYERS,
  MIN_PLAYERS,
  buildGuessOptions,
  buildWordPool,
  createRng,
  createRound,
  isGuessCorrect,
  needsLastChance,
  resolveOutcome,
  scoreRound,
  validatePlayerNames,
} from '../engine';
import type {
  GameSettings,
  GuessMethod,
  Rng,
  Round,
  RoundOutcome,
  RoundResult,
  Vote,
} from '../engine';
import { getWordBank } from '../words';
import { useCustomWordsStore } from './useCustomWordsStore';
import { MAX_RECENT_WORDS, useHistoryStore } from './useHistoryStore';
import { usePlayersStore } from './usePlayersStore';
import { recordRoundCompleted } from './reviewPrompt';
import { useStatsStore } from './useStatsStore';

export type GamePhase =
  'idle' | 'reveal' | 'discussion' | 'vote' | 'result' | 'last_chance' | 'scoreboard';

export type StartResult = { ok: true } | { ok: false; error: 'empty_pool' | 'invalid_players' };

interface GameData {
  settings: GameSettings | null;
  round: Round | null;
  phase: GamePhase;
  revealIndex: number;
  revealVisible: boolean;
  revealedOnce: boolean[];
  vote: Vote | null;
  /** Final result of the current round; null until the outcome is final. */
  lastResult: RoundResult | null;
  /** True after submitVote when a spy was picked and has not guessed yet. */
  pendingLastChance: boolean;
  sessionScores: number[];
  roundsPlayed: number;
  gameStartedAt: number | null;
  guessOptions: string[];
  // timing bookkeeping for analytics
  revealStartedAt: number | null;
  cardShownAt: number | null;
  discussionStartedAt: number | null;
}

interface GameActions {
  /** `rememberNames`: names to save for reuse (defaults to all; setup passes only typed names). */
  startGame: (settings: GameSettings, opts?: { rememberNames?: string[] }) => StartResult;
  startNextRound: () => StartResult;
  revealCard: () => boolean;
  hideCard: () => void;
  startVote: (timerFinished?: boolean) => void;
  submitVote: (vote: Vote) => void;
  /** result -> last_chance (only when pendingLastChance). */
  openLastChance: () => void;
  /** Returns whether the guess was correct, or null if not in last_chance. */
  submitSpyGuess: (text: string, method: GuessMethod) => boolean | null;
  goToScoreboard: () => void;
  /** Resets the game. `report: false` skips game_ended (change settings / data reset are not real endings). */
  endGame: (opts?: { report?: boolean }) => void;
}

export type GameState = GameData & GameActions;

const initialData: GameData = {
  settings: null,
  round: null,
  phase: 'idle',
  revealIndex: 0,
  revealVisible: false,
  revealedOnce: [],
  vote: null,
  lastResult: null,
  pendingLastChance: false,
  sessionScores: [],
  roundsPlayed: 0,
  gameStartedAt: null,
  guessOptions: [],
  revealStartedAt: null,
  cardShownAt: null,
  discussionStartedAt: null,
};

/** Analytics must never break the game. */
function safe(fn: () => void): void {
  try {
    fn();
  } catch {
    // ignore
  }
}

let rngOverride: Rng | null = null;
/** Test hook: inject a deterministic RNG (pass null to restore Math.random). */
export function __setGameRng(rng: Rng | null): void {
  rngOverride = rng;
}
const getRng = (): Rng => rngOverride ?? createRng();

/** Games started since app open (in memory on purpose: "first game this session"). */
let gameIndexInSession = 0;

export function getGameIndexInSession(): number {
  return gameIndexInSession;
}

/** Test helper. */
export function __resetGameIndexForTests(): void {
  gameIndexInSession = 0;
}

const ABANDON_STEPS = ['reveal', 'discussion', 'vote', 'last_chance'] as const;

const isAbandonPhase = (phase: GamePhase): boolean => ABANDON_STEPS.some((s) => s === phase);

/** Fires game_abandoned if a game is cut off before the results screen. */
function reportAbandon(phase: GamePhase, players: number): void {
  const step = ABANDON_STEPS.find((s) => s === phase);
  if (step) safe(() => ev.gameAbandoned({ step_name: step, players }));
}

function secondsSince(t: number | null, now: number): number {
  return t === null ? 0 : Math.max(0, Math.round((now - t) / 1000));
}

function buildRound(
  settings: GameSettings,
  roundNumber: number,
  now: number,
): { round: Round; poolSize: number } | { error: 'empty_pool' } {
  const bank = getWordBank(settings.language);
  const customWords = useCustomWordsStore.getState().words;
  const recent = useHistoryStore.getState().recent[settings.language];
  const res = createRound({
    settings,
    bank,
    customWords,
    recent,
    roundNumber,
    rng: getRng(),
    now,
  });
  if ('error' in res) {
    safe(() =>
      ev.wordBankEmptyWarning({
        available_words: 0,
        categories_count: settings.categoryIds.length,
      }),
    );
    return res;
  }
  const poolSize = buildWordPool(
    bank,
    customWords,
    settings.categoryIds,
    settings.difficulty,
    settings.language,
  ).length;
  return { round: res.round, poolSize };
}

export const useGameStore = create<GameState>()((set, get) => {
  /** Starts a round (state + history + analytics). Shared by startGame/startNextRound. */
  const beginRound = (
    settings: GameSettings,
    roundNumber: number,
    now: number,
    extra: Partial<GameData>,
  ): StartResult => {
    const built = buildRound(settings, roundNumber, now);
    if ('error' in built) return { ok: false, error: built.error };
    const { round, poolSize } = built;
    useHistoryStore
      .getState()
      .pushRecent(
        settings.language,
        round.word.text,
        Math.max(1, Math.min(MAX_RECENT_WORDS, poolSize - 1)),
      );
    const players = settings.playerNames.length;
    set({
      ...extra,
      settings,
      round,
      phase: 'reveal',
      revealIndex: 0,
      revealVisible: false,
      revealedOnce: settings.playerNames.map(() => false),
      vote: null,
      lastResult: null,
      pendingLastChance: false,
      guessOptions: [],
      revealStartedAt: now,
      cardShownAt: null,
      discussionStartedAt: null,
    });
    safe(() =>
      ev.roundStarted({
        round_number: roundNumber,
        players,
        spies: round.spyIndices.length,
      }),
    );
    safe(() => ev.revealStarted({ round_number: roundNumber, players }));
    return { ok: true };
  };

  const finalize = (outcome: RoundOutcome, spyGuess: RoundResult['spyGuess']): void => {
    const { settings, round, vote, lastResult, sessionScores, roundsPlayed } = get();
    if (!settings || !round || !vote || lastResult) return; // exactly once per round
    const now = Date.now();
    const { points, winners } = scoreRound(round.roles, vote, outcome);
    const caughtSpyIndex =
      vote.kind === 'player' && round.roles[vote.playerIndex] === 'spy' ? vote.playerIndex : null;
    const result: RoundResult = {
      roundNumber: round.roundNumber,
      outcome,
      vote,
      caughtSpyIndex,
      spyGuess,
      points,
      winners,
      durationMs: Math.max(0, now - round.startedAt),
    };
    set({
      lastResult: result,
      pendingLastChance: false,
      sessionScores: sessionScores.map((s, i) => s + (points[i] ?? 0)),
      roundsPlayed: roundsPlayed + 1,
    });
    useStatsStore
      .getState()
      .applyRound(settings.playerNames, round.roles, winners, points, round.roundNumber === 1, now);
    safe(() => void recordRoundCompleted());
    safe(() =>
      ev.roundCompleted({
        outcome,
        duration_s: Math.round(result.durationMs / 1000),
        round_number: round.roundNumber,
        players: settings.playerNames.length,
        spies: round.spyIndices.length,
        language: settings.language,
        game_index_in_session: gameIndexInSession,
      }),
    );
  };

  return {
    ...initialData,

    startGame: (input, opts) => {
      const names = input.playerNames.map((n) => n.trim());
      if (
        names.length < MIN_PLAYERS ||
        names.length > MAX_PLAYERS ||
        !validatePlayerNames(names).ok
      ) {
        return { ok: false, error: 'invalid_players' };
      }
      const settings: GameSettings = { ...input, playerNames: names };
      const now = Date.now();
      const previousPhase = get().phase;
      const previousPlayers = get().settings?.playerNames.length ?? 0;
      const res = beginRound(settings, 1, now, {
        sessionScores: names.map(() => 0),
        roundsPlayed: 0,
        gameStartedAt: now,
      });
      if (!res.ok) return res;
      reportAbandon(previousPhase, previousPlayers); // a game still in progress was replaced
      usePlayersStore.getState().rememberNames(opts?.rememberNames ?? names);
      gameIndexInSession += 1;
      safe(() =>
        ev.gameStarted({
          players: names.length,
          spies: get().round?.spyIndices.length ?? 0,
          spies_mode: settings.spyMode,
          categories_count: settings.categoryIds.length,
          category_ids: [...settings.categoryIds],
          difficulty: settings.difficulty,
          timer_minutes: settings.timerMinutes,
          language: settings.language,
          game_index_in_session: gameIndexInSession,
        }),
      );
      return res;
    },

    startNextRound: () => {
      const { settings, phase, roundsPlayed } = get();
      if (!settings || phase !== 'scoreboard') return { ok: false, error: 'invalid_players' };
      return beginRound(settings, roundsPlayed + 1, Date.now(), {});
    },

    revealCard: () => {
      const { phase, round, settings, revealIndex, revealVisible, revealedOnce } = get();
      if (phase !== 'reveal' || !round || !settings) return false;
      if (revealVisible || revealedOnce[revealIndex] !== false) return false;
      set({ revealVisible: true, cardShownAt: Date.now() });
      safe(() =>
        ev.cardRevealed({ position: revealIndex, role: round.roles[revealIndex] ?? 'regular' }),
      );
      return true;
    },

    hideCard: () => {
      const { phase, settings, revealIndex, revealVisible, revealedOnce, cardShownAt } = get();
      if (phase !== 'reveal' || !settings || !revealVisible) return;
      const now = Date.now();
      const seen = revealedOnce.map((v, i) => v || i === revealIndex);
      const isLast = revealIndex >= settings.playerNames.length - 1;
      safe(() =>
        ev.cardHidden({
          position: revealIndex,
          view_duration_ms: cardShownAt === null ? 0 : Math.max(0, now - cardShownAt),
        }),
      );
      if (!isLast) {
        set({
          revealedOnce: seen,
          revealVisible: false,
          cardShownAt: null,
          revealIndex: revealIndex + 1,
        });
        return;
      }
      const startedAt = get().revealStartedAt;
      set({
        revealedOnce: seen,
        revealVisible: false,
        cardShownAt: null,
        phase: 'discussion',
        discussionStartedAt: now,
      });
      safe(() =>
        ev.revealCompleted({
          duration_s: secondsSince(startedAt, now),
          players: settings.playerNames.length,
        }),
      );
      safe(() => ev.discussionStarted({ timer_minutes: settings.timerMinutes }));
    },

    startVote: (timerFinished = false) => {
      const { phase, discussionStartedAt } = get();
      if (phase !== 'discussion') return;
      set({ phase: 'vote' });
      safe(() =>
        ev.voteStarted({
          discussion_duration_s: secondsSince(discussionStartedAt, Date.now()),
          timer_finished: timerFinished,
        }),
      );
    },

    submitVote: (vote) => {
      const { phase, round, settings } = get();
      if (phase !== 'vote' || !round || !settings) return;
      if (
        vote.kind === 'player' &&
        (!Number.isInteger(vote.playerIndex) ||
          vote.playerIndex < 0 ||
          vote.playerIndex >= round.roles.length)
      ) {
        return;
      }
      const pending = needsLastChance(round.roles, vote);
      const spies = round.spyIndices.length;
      const correct = spies === 0 ? vote.kind === 'skip' : vote.kind === 'player' && pending;
      safe(() => ev.voteSubmitted({ correct, skipped: vote.kind === 'skip', spies }));
      if (pending) {
        const bank = getWordBank(settings.language);
        const pool = buildWordPool(
          bank,
          useCustomWordsStore.getState().words,
          settings.categoryIds,
          settings.difficulty,
          settings.language,
        );
        set({
          vote,
          phase: 'result',
          pendingLastChance: true,
          guessOptions: buildGuessOptions(round.word, bank, pool, getRng()),
        });
        return;
      }
      set({ vote, phase: 'result', pendingLastChance: false });
      finalize(resolveOutcome(round.roles, vote, null), null);
    },

    openLastChance: () => {
      const { phase, pendingLastChance, guessOptions } = get();
      if (phase !== 'result' || !pendingLastChance) return;
      set({ phase: 'last_chance' });
      safe(() => ev.spyLastChanceShown({ options_count: guessOptions.length }));
    },

    submitSpyGuess: (text, method) => {
      const { phase, round, vote } = get();
      if (phase !== 'last_chance' || !round || !vote) return null;
      const correct = isGuessCorrect(text, round.word.text);
      safe(() => ev.spyGuessSubmitted({ correct, method }));
      set({ phase: 'result', pendingLastChance: false });
      finalize(resolveOutcome(round.roles, vote, correct), { correct, method });
      return correct;
    },

    goToScoreboard: () => {
      const { phase, lastResult } = get();
      if (phase !== 'result' || !lastResult) return;
      set({ phase: 'scoreboard' });
    },

    endGame: (opts) => {
      const { gameStartedAt, roundsPlayed, phase, settings } = get();
      if (opts?.report !== false) {
        // Mutually exclusive: a game cut off before results is abandoned, not "ended".
        if (isAbandonPhase(phase)) reportAbandon(phase, settings?.playerNames.length ?? 0);
        else if (phase !== 'idle') {
          safe(() =>
            ev.gameEnded({
              rounds_played: roundsPlayed,
              duration_s: secondsSince(gameStartedAt, Date.now()),
            }),
          );
        }
      }
      set({ ...initialData });
    },
  };
});
