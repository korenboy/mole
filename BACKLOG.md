# Backlog

Findings from the pre-submission audit (2026-11-19) that were deliberately **not** fixed yet.
Each item: `file:line` (as of the audit) and a one-line description. Severity is minor unless noted.

## Analytics coverage (analytics-auditor)

- Missing button events: `result_scoreboard` (`src/app/game/result.tsx:65-68`), `last_chance_ready` (`src/app/game/last-chance.tsx:66-69`), `onboarding_continue` (`src/app/onboarding/language.tsx:92-96`), `timer_resume` (`src/app/game/discussion.tsx:127-132`, add to `BUTTON_IDS`), `copy_anon_id` (`src/app/settings.tsx:68-76`), `error_retry` / `error_go_home` (`src/analytics/ErrorBoundary.tsx:27-42`).
- Missing events: `custom_word_rejected {reason}` (`src/app/custom-words.tsx:33-39`), `setup_saved_name_removed` (`src/app/setup.tsx:380-383`), `error_shown` code `link_failed` for `Linking.openURL` (`src/app/settings.tsx:171`, which also has no `catch`).
- Duplicate events for one tap: `next_round` + `next_round_clicked` (`scoreboard.tsx:82,53`), `new_game` + `home_new_game` (`home.tsx:31,34`), `reset_data` + `data_reset` (`settings.tsx:255`, `state/index.ts:56`), language (`settings.tsx:51` + `i18n/language.ts:22`), onboarding skip/done (`Tutorial.tsx:134,148` + `onboarding/tutorial.tsx:17,31`; the `howto` screen reuses `onboarding_done`, `howto.tsx:20-24`), `submit_vote`, `submit_guess`, `hide_card`, `start_vote`, `start_game`, `timer_start/pause` (button event + store event), `skip_vote` on dialog open plus `submit_vote` on confirm.
- Inconsistent naming: `*_clicked` vs `button_pressed`, reversed word order (`reset_stats`/`stats_reset`, `timer_start`/`timer_started`, `how_to_play`/`howto_opened`), `error` vs `warning` (`word_bank_empty_warning`), two ways to emit `button_pressed` (`Button.tsx:44` prop vs manual `ev.buttonPressed`).
- `ScreenBoundary` wraps the screen body (`home.tsx:14` and others), so a body render error is reported as `unknown`.
- Sentry: `captureError` is only called from the error boundary (`src/analytics/sentry.ts`), so storage / reload / word-bank errors reach PostHog only; `scrubEvent` (`sentry.ts:43-50`) strips `user` and `request` but not `extra` / `contexts` (defence in depth; nothing sends them today).
- `reveal_card` id is defined but unused (`src/analytics/ids.ts:32`).
- Verify in PostHog project settings that "discard client IP data" is ON (not verifiable from the repo).
- Verify on a device with a network proxy: cold start with the toggle off sends nothing to PostHog (`/i/v0/e`, `/e`) or Sentry. The SDK behaviour (`defaultOptIn: false`) is covered by mocked tests only.
- Non-fatal edge: if the settings store fails to rehydrate (storage error), the default `analyticsEnabled: true` is applied. A fresh install with no stored choice also defaults to on, as designed.

## RTL / i18n (rtl-i18n-checker)

- Verify on a Hebrew device: the stack push transition `slide_from_right` (`src/app/_layout.tsx:86`) and the tutorial slider `translateX` (`src/components/Tutorial.tsx:91`).
- Wrap the timer clock text with the LTR isolate helper (`src/components/TimerRing.tsx:28-31`, check `:104` on a Hebrew device).
- `en.json` / `he.json`: `{{points}}` is now interpolated for the caught-and-guessed outcome, but the partner's "1 point" is still hardcoded, and Hebrew has no plural form for it (`outcomes.spy_caught_guessed.bodyTeam`).
- `he.json:193` uses a plural address ("נתפסתם") while the rest uses slash forms.
- Run `npx jest src/i18n` (key parity) after any locale change.

## Store

- `store/APP_PRIVACY_LABELS.md` still lists "Performance Data" and "Other Diagnostic Data" for Sentry. Tracing is now off, so the labels are conservative (over-declaring is safe). Decide whether to keep or trim them, and keep `ios.privacyManifests` in `app.config.ts` consistent.
- The hosted privacy page must be redeployed after the policy change (`firebase deploy --only hosting`).
