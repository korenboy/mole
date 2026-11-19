/**
 * Enumerations of screens and primary buttons used in analytics payloads.
 * Owned by the UI agent: append new ids here when adding screens/buttons.
 * Values must be snake_case identifiers (never user text).
 */
export const SCREEN_NAMES = [
  'onboarding_language',
  'onboarding_tutorial',
  'onboarding_consent',
  'home',
  'howto',
  'setup',
  'custom_words',
  'reveal',
  'discussion',
  'vote',
  'result',
  'last_chance',
  'scoreboard',
  'stats',
  'settings',
  'debug',
  'unknown',
] as const;
export type ScreenName = (typeof SCREEN_NAMES)[number];

export const BUTTON_IDS = [
  'new_game',
  'how_to_play',
  'stats',
  'settings',
  'start_game',
  'reveal_card',
  'hide_card',
  'start_vote',
  'submit_vote',
  'skip_vote',
  'submit_guess',
  'next_round',
  'change_settings',
  'end_game',
  'reset_stats',
  'reset_data',
  'rate_app',
  'privacy_policy',
  'support_email',
  'onboarding_next',
  'onboarding_skip',
  'onboarding_done',
  'timer_start',
  'timer_pause',
  'custom_words',
  'diagnostics',
] as const;
export type ButtonId = (typeof BUTTON_IDS)[number];
