/**
 * Analytics event taxonomy — the single source of truth.
 *
 * Every event has a runtime property schema. Property kinds only allow
 * numbers, booleans, closed enums and identifier lists, so free text
 * (player names, custom words) can never be sent. `sanitize()` in track.ts
 * enforces this at runtime; helpers in `ev` are fully typed.
 *
 * Contract owner: lead architect. Analytics agent may ADD events/props,
 * never loosen kinds to free strings.
 */
import {
  CATEGORY_IDS,
  CUSTOM_CATEGORY_ID,
  DIFFICULTY_SETTINGS,
  LANGS,
  ROUND_OUTCOMES,
  SPY_MODES,
} from '../engine/types';
import { BUTTON_IDS, SCREEN_NAMES } from './ids';

type PropKind =
  | { t: 'num' }
  | { t: 'bool' }
  | { t: 'enum'; values: readonly string[] }
  | { t: 'enumList'; values: readonly string[] }
  /** Developer identifier such as an i18n key: /^[A-Za-z0-9_.:-]{1,80}$/. Never user text. */
  | { t: 'devKey' };

const num = { t: 'num' } as const;
const bool = { t: 'bool' } as const;
const devKey = { t: 'devKey' } as const;
const en = <const V extends readonly string[]>(values: V) => ({ t: 'enum', values }) as const;
const enList = <const V extends readonly string[]>(values: V) =>
  ({ t: 'enumList', values }) as const;

const SELECTABLE_CATEGORY_IDS = [...CATEGORY_IDS, CUSTOM_CATEGORY_ID] as const;
const lang = en(LANGS);

export const EVENT_SCHEMA = {
  // App lifecycle
  app_open: { cold_start: bool },
  app_first_open: {},
  app_background: { session_duration_s: num },
  app_foreground: { background_duration_s: num },

  // Onboarding & how-to
  onboarding_started: {},
  onboarding_slide_viewed: { slide_index: num },
  onboarding_completed: { duration_s: num },
  onboarding_skipped: { slide_index: num },
  language_selected: { language: lang, source: en(['onboarding', 'settings']) },
  howto_opened: { source: en(['home', 'settings', 'onboarding', 'setup']) },

  // Home & setup
  home_new_game: {},
  /** One-time "3+ players, one phone" hint shown before the first setup screen. */
  first_launch_hint_shown: {},
  setup_started: {},
  setup_players_count_changed: { count: num },
  setup_saved_name_used: {},
  setup_spies_mode_changed: { mode: en(SPY_MODES), count: num },
  setup_categories_changed: { count: num, category_ids: enList(SELECTABLE_CATEGORY_IDS) },
  setup_difficulty_changed: { difficulty: en(DIFFICULTY_SETTINGS) },
  setup_timer_changed: { minutes: num },
  custom_word_added: { count: num },
  custom_word_removed: { count: num },

  // Game
  game_started: {
    players: num,
    spies: num,
    spies_mode: en(SPY_MODES),
    categories_count: num,
    category_ids: enList(SELECTABLE_CATEGORY_IDS),
    difficulty: en(DIFFICULTY_SETTINGS),
    timer_minutes: num,
    language: lang,
    /** 1 for the first game since app open, 2 for the second... (in-memory, resets on cold start). */
    game_index_in_session: num,
  },
  round_started: { round_number: num, players: num, spies: num },
  reveal_started: { round_number: num, players: num },
  card_revealed: { position: num, role: en(['spy', 'regular']) },
  card_hidden: { position: num, view_duration_ms: num },
  reveal_completed: { duration_s: num, players: num },
  discussion_started: { timer_minutes: num },
  timer_started: { minutes: num },
  timer_paused: { remaining_s: num },
  timer_resumed: { remaining_s: num },
  timer_finished: { minutes: num },
  vote_started: { discussion_duration_s: num, timer_finished: bool },
  vote_submitted: { correct: bool, skipped: bool, spies: num },
  spy_last_chance_shown: { options_count: num },
  spy_guess_submitted: { correct: bool, method: en(['option', 'typed']) },
  round_completed: {
    outcome: en(ROUND_OUTCOMES),
    duration_s: num,
    round_number: num,
    players: num,
    spies: num,
    language: lang,
    game_index_in_session: num,
  },
  /** Scoreboard "next round" or "change settings": the player chose to keep playing. */
  play_again_tapped: {
    game_index_in_session: num,
    language: lang,
    source: en(['next_round', 'change_settings']),
  },
  /** Game left before the results screen (only detectable when the store is reset mid-game). */
  game_abandoned: { step_name: en(['reveal', 'discussion', 'vote', 'last_chance']), players: num },
  scoreboard_viewed: { round_number: num },
  next_round_clicked: { round_number: num },
  change_settings_clicked: { round_number: num },
  game_ended: { rounds_played: num, duration_s: num },

  // Stats / settings / misc
  stats_viewed: { players_count: num },
  stats_reset: {},
  data_reset: {},
  settings_changed: {
    key: en(['language', 'sound', 'haptics', 'analytics']),
    enabled: bool,
  },
  review_prompt_shown: { source: en(['settings', 'auto']) },
  screen_viewed: { screen: en(SCREEN_NAMES) },
  button_pressed: { button: en(BUTTON_IDS), screen: en(SCREEN_NAMES) },

  // Health
  error_shown: {
    screen: en(SCREEN_NAMES),
    code: en(['render_error', 'word_bank_empty', 'storage', 'reload_failed', 'mailto_failed', 'unknown']),
  },
  word_bank_empty_warning: { available_words: num, categories_count: num },
  storage_error: {
    operation: en(['read', 'write', 'remove']),
    store: en(['settings', 'players', 'custom_words', 'stats', 'history', 'game', 'other']),
  },
  i18n_missing_key: { key: devKey, language: lang },
  rtl_reload: { to_language: lang, rtl: bool },
} as const satisfies Record<string, Record<string, PropKind>>;

export type EventName = keyof typeof EVENT_SCHEMA;

type KindToType<K> = K extends { t: 'num' }
  ? number
  : K extends { t: 'bool' }
    ? boolean
    : K extends { t: 'enum'; values: readonly (infer V)[] }
      ? V
      : K extends { t: 'enumList'; values: readonly (infer V)[] }
        ? V[]
        : K extends { t: 'devKey' }
          ? string
          : never;

export type EventProps<E extends EventName> = {
  [P in keyof (typeof EVENT_SCHEMA)[E]]: KindToType<(typeof EVENT_SCHEMA)[E][P]>;
};

export type { PropKind };
