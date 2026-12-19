# Analytics

Source of truth: `src/analytics/events.ts` (`EVENT_SCHEMA`). Helpers: `ev.<camelCaseEvent>(props)` from `src/analytics`.

## Event taxonomy

| Event | When fired | Properties | Fired from |
|---|---|---|---|
| `app_open` | Every cold start after monitoring init | cold_start | analytics hooks |
| `app_first_open` | Once per install | - | analytics hooks |
| `app_background` | App leaves foreground | session_duration_s | analytics hooks |
| `app_foreground` | App returns to foreground | background_duration_s | analytics hooks |
| `onboarding_started` | See event name; fired by the owning screen/flow | - | UI / state layer |
| `onboarding_slide_viewed` | See event name; fired by the owning screen/flow | slide_index | UI / state layer |
| `onboarding_completed` | See event name; fired by the owning screen/flow | duration_s | UI / state layer |
| `onboarding_skipped` | See event name; fired by the owning screen/flow | slide_index | UI / state layer |
| `language_selected` | See event name; fired by the owning screen/flow | language, source | UI / state layer |
| `howto_opened` | How-to screen opened; source = home, settings or setup | source | UI / state layer |
| `first_launch_hint_shown` | One-time "3+ players, one phone" dialog before the first setup (flag in AsyncStorage `mole.firstLaunchHintShown`, written when shown) | - | home |
| `home_new_game` | See event name; fired by the owning screen/flow | - | UI / state layer |
| `setup_started` | See event name; fired by the owning screen/flow | - | UI / state layer |
| `setup_players_count_changed` | See event name; fired by the owning screen/flow | count | UI / state layer |
| `setup_saved_name_used` | See event name; fired by the owning screen/flow | - | UI / state layer |
| `setup_spies_mode_changed` | See event name; fired by the owning screen/flow | mode, count | UI / state layer |
| `setup_categories_changed` | See event name; fired by the owning screen/flow | count, category_ids | UI / state layer |
| `setup_difficulty_changed` | See event name; fired by the owning screen/flow | difficulty | UI / state layer |
| `setup_timer_changed` | See event name; fired by the owning screen/flow | minutes | UI / state layer |
| `custom_word_added` | See event name; fired by the owning screen/flow | count | UI / state layer |
| `custom_word_removed` | See event name; fired by the owning screen/flow | count | UI / state layer |
| `game_started` | Game created from setup | players, spies, spies_mode, categories_count, category_ids, difficulty, timer_minutes, language, game_index_in_session | UI / state layer |
| `round_started` | See event name; fired by the owning screen/flow | round_number, players, spies | UI / state layer |
| `reveal_started` | See event name; fired by the owning screen/flow | round_number, players | UI / state layer |
| `card_revealed` | See event name; fired by the owning screen/flow | position, role | UI / state layer |
| `card_hidden` | See event name; fired by the owning screen/flow | position, view_duration_ms | UI / state layer |
| `reveal_completed` | See event name; fired by the owning screen/flow | duration_s, players | UI / state layer |
| `discussion_started` | See event name; fired by the owning screen/flow | timer_minutes | UI / state layer |
| `timer_started` | See event name; fired by the owning screen/flow | minutes | UI / state layer |
| `timer_paused` | See event name; fired by the owning screen/flow | remaining_s | UI / state layer |
| `timer_resumed` | See event name; fired by the owning screen/flow | remaining_s | UI / state layer |
| `timer_finished` | See event name; fired by the owning screen/flow | minutes | UI / state layer |
| `vote_started` | See event name; fired by the owning screen/flow | discussion_duration_s, timer_finished | UI / state layer |
| `vote_submitted` | See event name; fired by the owning screen/flow | correct, skipped, spies | UI / state layer |
| `spy_last_chance_shown` | See event name; fired by the owning screen/flow | options_count | UI / state layer |
| `spy_guess_submitted` | See event name; fired by the owning screen/flow | correct, method | UI / state layer |
| `round_completed` | Round outcome known | outcome, duration_s, round_number, players, spies, language, game_index_in_session (games started since app open: in memory, resets on cold start, counts games not rounds) | UI / state layer |
| `play_again_tapped` | Scoreboard "next round" (only once the round started) or "change settings"; `source` = next_round or change_settings. Same tap as `next_round_clicked` / `change_settings_clicked`: use one per report | game_index_in_session, language, source | UI / state layer |
| `game_abandoned` | `step_name` = reveal, discussion, vote or last_chance. Fires only when a new game replaces one in progress or `endGame()` is called mid-round without `report: false` (never on data reset). Closing the app is not detected. Mutually exclusive with `game_ended` | step_name, players | UI / state layer |
| `scoreboard_viewed` | See event name; fired by the owning screen/flow | round_number | UI / state layer |
| `next_round_clicked` | See event name; fired by the owning screen/flow | round_number | UI / state layer |
| `change_settings_clicked` | See event name; fired by the owning screen/flow | round_number | UI / state layer |
| `game_ended` | Only the scoreboard "End game" action (change settings and data reset do not fire it) | rounds_played, duration_s | UI / state layer |
| `stats_viewed` | See event name; fired by the owning screen/flow | players_count | UI / state layer |
| `stats_reset` | See event name; fired by the owning screen/flow | - | UI / state layer |
| `data_reset` | See event name; fired by the owning screen/flow | - | UI / state layer |
| `settings_changed` | See event name; fired by the owning screen/flow | key, enabled | UI / state layer |
| `review_prompt_shown` | See event name; fired by the owning screen/flow | source | UI / state layer |
| `screen_viewed` | Route change (root layout) | screen | analytics hooks |
| `button_pressed` | Primary buttons | button, screen | UI / state layer |
| `error_shown` | ScreenBoundary/AppErrorBoundary or UI error (code includes `mailto_failed` when no mail app opens) | screen, code | error boundaries |
| `word_bank_empty_warning` | See event name; fired by the owning screen/flow | available_words, categories_count | UI / state layer |
| `storage_error` | See event name; fired by the owning screen/flow | operation, store | UI / state layer |
| `i18n_missing_key` | See event name; fired by the owning screen/flow | key, language | UI / state layer |
| `rtl_reload` | See event name; fired by the owning screen/flow | to_language, rtl | UI / state layer |

## Super properties
`app` (`mole`), `environment`, `app_version`, `build_number`, `os`, `os_version`, `device_model`, `language`, `is_dev` (set via `setAnalyticsContext({language})`). An event-level `language` (game_started, round_completed, play_again_tapped) overrides the super property and is the game's word-bank language, plus an anonymous install id (`expo-crypto` random UUID in AsyncStorage `mole.analytics.anonId`, used as PostHog distinct id; no device identifiers). The id is **created only after the user agrees** (at startup for a returning opted-in user, or at the moment of a late opt-in from the consent screen / Settings); a decliner or an unanswered install never has one. "Reset data" deletes it (`clearAnonId()`: memory, AsyncStorage, and the PostHog client's own stored identity via the provider's `reset()`; no client is created just for the reset) and a new one is made on re-consent. ID writes are serialised so a reset can't be overtaken by a pending write, and a failed storage read never overwrites a stored ID.

## Privacy rules
- No free text ever: property kinds are only `num`, `bool`, `enum`, `enumList`, `devKey` (`/^[A-Za-z0-9_.:-]{1,80}$/`, developer ids such as i18n keys). `sanitize()` drops unknown props and mismatching values; numbers are finite and rounded to 3 decimals.
- PostHog autocapture, session replay, surveys, lifecycle autocapture and GeoIP are disabled.
- Sentry: only runs while the user is opted in, `tracesSampleRate: 0`, `sendDefaultPii: false`, user/request stripped in `beforeSend`, `ui.*` (touch) breadcrumbs dropped, breadcrumb data keys limited to schema prop names.
- Everything is a no-op without `EXPO_PUBLIC_POSTHOG_KEY` / `EXPO_PUBLIC_SENTRY_DSN`.

## Consent (opt-in)
Analytics and crash reports are **off until the user explicitly agrees**. Collection starts only after consent.
- Settings store: `analyticsEnabled` defaults to `false`; `analyticsConsentAsked` records whether the user has answered. `setAnalyticsEnabled(v)` (consent screen or Settings switch) sets both.
- First run: after the tutorial, `/onboarding/consent` (he/en) shows two equally prominent buttons ("I agree" / "Not now"). `src/app/index.tsx` redirects there while consent is unanswered, which also covers installs upgraded from the old opt-out default (store version 2 resets them to unanswered).
- Until the user chooses: no PostHog client is constructed, Sentry is not started, nothing is identified, captured or logged, and `app_open` / `app_first_open` are not sent. They are sent at the moment of agreement (`onceAnalyticsEnabled` in `src/analytics/index.ts`); declining never sends them.
- Settings switch mirrors the choice. "Reset data" calls `resetAll()`, which returns consent to off + unanswered, and the app asks again immediately.
- Screenshot script: `EXPO_PUBLIC_SKIP_CONSENT_PROMPT=1` (dev builds only, never in an EAS profile) skips the prompt; consent stays off, so nothing is collected. See `store/SCREENSHOTS.md`.

## Toggle
Fail-closed: `enabled` starts `false` and nothing is sent, identified or logged until the persisted choice is applied with `setAnalyticsEnabled()` (done in `_layout.tsx` as soon as the settings store rehydrates). `initMonitoring()` waits for that (`whenConsentResolved()`), `useScreenTracking(ready)` is gated by `hydrated`, and the PostHog client is created lazily and only while opted in (its constructor fetches remote config / flags), so an opted-out install makes no PostHog request; `optIn()` creates it and identifies.

`setAnalyticsEnabled(false)` calls PostHog `optOut()`, closes Sentry (`Sentry.close()`; `beforeSend`, breadcrumbs and `captureError` drop everything at once) and stops local logging of everything except crash-related diagnostics (`error_shown`, `storage_error`, error diagnostics, which stay on the device). `setAnalyticsEnabled(true)` creates the install id if needed, opts PostHog in (creating the client and identifying) and (re)starts Sentry. The single "Share anonymous usage" switch therefore controls both analytics and crash reports; the privacy policy says so. Sentry performance tracing is off (`tracesSampleRate: 0`).

## Adding an event
1. Add it to `EVENT_SCHEMA` (only allowed kinds). 2. `ev.<camelCase>` appears automatically (mapped type). 3. Add a row to this doc. 4. Call it from the owning screen.

## Environment variables
`EXPO_PUBLIC_POSTHOG_KEY`, `EXPO_PUBLIC_POSTHOG_HOST` (default `https://eu.i.posthog.com`), `EXPO_PUBLIC_SENTRY_DSN`.

## Sentry setup
- Config plugin in `app.config.ts` (`plugins` array): `["@sentry/react-native/expo", { "organization": "<org>", "project": "<project>" }]`.
- EAS env vars (secret): `SENTRY_AUTH_TOKEN`, `SENTRY_ORG`, `SENTRY_PROJECT`; source maps/debug symbols upload during `eas build`.
- Metro: `getSentryExpoConfig(__dirname)` from `@sentry/react-native/metro` in `metro.config.js` (recommended for debug ids).
- Unhandled promise rejections and uncaught JS errors are captured by Sentry RN defaults while Sentry is running (opted in); `initSentry()` only installs a local `ErrorUtils` handler fallback that logs to diagnostics and chains to the previous handler, and Sentry itself starts through `setSentryEnabled(true)`.
- Root layout: `initMonitoring()` at module scope, `useScreenTracking(hydrated)` and `useAppStateTracking()` once, wrap tree in `AppErrorBoundary`, `export default wrapRootComponent(RootLayout)`.

## PostHog dashboard suggestions
- Funnel: `app_open` -> `game_started` -> `round_completed` -> `next_round_clicked`.
- Onboarding drop-off: `onboarding_started` -> `onboarding_slide_viewed` (breakdown `slide_index`) -> `onboarding_completed` / `onboarding_skipped`.
- Crash-free sessions: Sentry release health.
- Retention: `app_open` returning weekly. Avg players per game: average of `players` on `game_started`. Language split: breakdown `language` on `game_started`.
- Alerts: `word_bank_empty_warning` and `error_shown` volume.
