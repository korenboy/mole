/**
 * Shared engine types — the contract between the engine, state stores and UI.
 * Pure TypeScript: no React / React Native imports anywhere under src/engine.
 */

export type Lang = 'he' | 'en';
export const LANGS: readonly Lang[] = ['he', 'en'] as const;

export type Difficulty = 'easy' | 'medium' | 'hard';
export const DIFFICULTIES: readonly Difficulty[] = ['easy', 'medium', 'hard'] as const;

export type DifficultySetting = Difficulty | 'mixed';
export const DIFFICULTY_SETTINGS: readonly DifficultySetting[] = [
  'easy',
  'medium',
  'hard',
  'mixed',
] as const;

export const CATEGORY_IDS = [
  'food',
  'animals',
  'places',
  'jobs',
  'movies_tv',
  'sports',
  'israel',
  'objects',
  'famous_people',
  'nature',
  'technology',
  'kids',
] as const;
export type CategoryId = (typeof CATEGORY_IDS)[number];

/** Pseudo-category holding the user's custom words (per language). */
export const CUSTOM_CATEGORY_ID = 'custom' as const;
export type SelectableCategoryId = CategoryId | typeof CUSTOM_CATEGORY_ID;

export type Role = 'spy' | 'regular';

export type SpyMode = 'auto' | 'manual' | 'random';
export const SPY_MODES: readonly SpyMode[] = ['auto', 'manual', 'random'] as const;

export const TIMER_OPTIONS = [0, 3, 5, 8, 10] as const;
/** 0 = timer off. */
export type TimerMinutes = (typeof TIMER_OPTIONS)[number];

export const MIN_PLAYERS = 3;
export const MAX_PLAYERS = 12;
export const DEFAULT_PLAYERS = 5;

/** A word bank file (src/words/he.json, src/words/en.json). */
export interface WordCategory {
  id: CategoryId;
  names: Record<Lang, string>;
  words: Record<Difficulty, string[]>;
}
export interface WordBank {
  language: Lang;
  categories: WordCategory[];
}

export interface CustomWord {
  id: string;
  text: string;
  lang: Lang;
  createdAt: number;
}

/** A concrete playable word. */
export interface WordEntry {
  text: string;
  categoryId: SelectableCategoryId;
  difficulty: Difficulty | 'custom';
}

export interface GameSettings {
  /** Ordered player names (also the reveal order). 3..12, trimmed, unique. */
  playerNames: string[];
  spyMode: SpyMode;
  /** Used only when spyMode === 'manual'. Clamped to [1, players - 2]. */
  manualSpyCount: number;
  categoryIds: SelectableCategoryId[];
  difficulty: DifficultySetting;
  timerMinutes: TimerMinutes;
  language: Lang;
}

export interface Round {
  roundNumber: number; // 1-based
  word: WordEntry;
  /** roles[i] is the role of playerNames[i]. */
  roles: Role[];
  spyIndices: number[];
  startedAt: number;
}

export type Vote = { kind: 'player'; playerIndex: number } | { kind: 'skip' };

export type GuessMethod = 'option' | 'typed';

export type RoundOutcome =
  /** Group chose a non-spy or nobody while there was at least one spy. */
  | 'spy_escaped'
  /** A spy was chosen, then guessed the word. */
  | 'spy_caught_guessed'
  /** A spy was chosen and failed to guess. */
  | 'spy_caught_failed'
  /** Zero spies this round and the group chose "nobody". */
  | 'no_spy_correct'
  /** Zero spies this round but the group accused someone. */
  | 'no_spy_wrong';

export const ROUND_OUTCOMES: readonly RoundOutcome[] = [
  'spy_escaped',
  'spy_caught_guessed',
  'spy_caught_failed',
  'no_spy_correct',
  'no_spy_wrong',
] as const;

export interface RoundResult {
  roundNumber: number;
  outcome: RoundOutcome;
  vote: Vote;
  /** Index of the caught spy, if any. */
  caughtSpyIndex: number | null;
  spyGuess: { correct: boolean; method: GuessMethod } | null;
  /** Points awarded this round, per player index. */
  points: number[];
  /** Per player index: did this player's side win the round? */
  winners: boolean[];
  durationMs: number;
}

/** All-time stats per player name (persisted). */
export interface PlayerStats {
  name: string;
  gamesPlayed: number;
  roundsAsSpy: number;
  roundsAsRegular: number;
  winsAsSpy: number;
  winsAsRegular: number;
  totalPoints: number;
  currentStreak: number;
  bestStreak: number;
  lastPlayedAt: number;
}

/** Random number generator returning a float in [0, 1). Injectable for tests. */
export type Rng = () => number;
