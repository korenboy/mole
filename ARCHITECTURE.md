# Mole (חפרפרת) — Architecture

Pass-and-play "find the spy" party game. iOS only, portrait, fully offline, Expo SDK 58,
TypeScript strict, expo-router (routes in `src/app/`), Zustand, Reanimated 4, i18next.

## Folder layout

```
src/
  app/                 expo-router routes (screens only, thin)        [UI]
  components/          reusable UI (Button, Card, Stamp, Screen...)   [UI]
  theme/               colors, typography, spacing, fonts             [UI]
  audio/               sound + haptics helpers (respect settings)     [UI]
  engine/              PURE TS game engine, no React imports          [Game logic]
    types.ts           shared types (contract — lead)
    __tests__/         Jest tests, >90% coverage
  state/               Zustand stores (persisted via AsyncStorage)    [Game logic]
  storage/             AsyncStorage adapter + error reporting         [Game logic]
  entitlements/        Pro feature flags, all unlocked in v1          [Game logic]
  words/               he.json, en.json, types/loader, validate.ts    [Words]
  i18n/                i18next setup, RTL, language switching         [i18n]
    locales/en.json, locales/he.json   (keys written by UI, polished by i18n)
  analytics/           track.ts wrapper, Sentry, PostHog, diagnostics [Analytics]
    events.ts          event schema (contract — lead)
    ids.ts             screen/button enums (UI appends)
scripts/               check-i18n.ts, generate-assets.mjs, screenshots
docs/ANALYTICS.md      event taxonomy + dashboards
store/                 App Store metadata, privacy, checklist        [Store prep]
app.config.ts, eas.json                                              [Store prep]
```

## Screen flow (routes)

```
_layout.tsx  (fonts, i18n init, monitoring init, ErrorBoundary, Stack, screen tracking)
index.tsx    → redirect: no language/onboarding → /onboarding, else /home
onboarding/language.tsx → onboarding/tutorial.tsx → onboarding/consent.tsx (opt-in analytics prompt) → /home
home.tsx     → New game (/setup) | How to play (/howto) | Stats (/stats) | Settings (/settings)
howto.tsx    4-slide tutorial (shared <Tutorial/> component with onboarding)
setup.tsx    players (3–12) + names + saved names, spies mode, categories, difficulty, timer
custom-words.tsx  manage custom words for the current language
game/reveal.tsx      pass phone → hold to reveal → hide → next (no back)
game/discussion.tsx  timer + "Start vote"
game/vote.tsx        pick player | nobody
game/result.tsx      spies + word; caught spy → last chance
game/last-chance.tsx 4–6 options or typed guess
game/scoreboard.tsx  round result + leaderboard; next round / change settings / end game
stats.tsx    all-time table + reset
settings.tsx language, sound, haptics, analytics, how to play, about, privacy, support, rate, reset
debug.tsx    diagnostics log (only reachable when __DEV__)              [Analytics]
```

All `game/*` routes: `gestureEnabled: false`, no back button, phase transitions use
`router.replace` so history never contains a previous card. The game store is the source of
truth for the phase; each game screen redirects to the screen matching the store phase if
they disagree (guards deep links / stale navigation).

## Data model

See `src/engine/types.ts` (contract). Key points:
- `GameSettings` → `Round` (word + roles) → `Vote` → optional spy guess → `RoundResult`.
- Scores are keyed by player **name** (trimmed; case-sensitive display, case-insensitive key
  `name.trim().toLocaleLowerCase()`).
- Scoring rules in `src/engine/scoringConfig.ts` (single config object).
- Spy count: auto = 1 for ≤6 players, 2 for ≥7. Manual clamped to [1, players−2].
  Random: 10% chance of zero, otherwise uniform in [1, min(auto+1, players−2)].
- Two spies form a team. The group picks one player. If it is a spy, that spy gets the last
  chance: correct → caught spy `+2`, partner `+1`; wrong → every regular `+1`.
  No spy caught → every spy `+1`. Zero spies: "nobody" → regulars `+1`; accusing someone → 0.
- Recently-used words persisted per language (last 60, or fewer if the pool is small) to avoid
  repeats across rounds and sessions.

## Engine API (`src/engine/index.ts`)

```ts
createRng(seed?: number): Rng                       // mulberry32 when seeded, Math.random otherwise
autoSpyCount(players): number
resolveSpyCount(players, mode, manualCount, rng): number
maxManualSpies(players): number
assignRoles(players, spyCount, rng): { roles: Role[]; spyIndices: number[] }
buildWordPool(bank: WordBank, customWords: CustomWord[], categoryIds, difficulty, lang): WordEntry[]
pickWord(pool, recent: string[], rng): WordEntry | null
pushRecent(recent, word, max): string[]
createRound(params): { round: Round } | { error: 'empty_pool' }
buildGuessOptions(word, bank, pool, rng, count = 6): string[]   // 4–6 incl. real word, shuffled
isGuessCorrect(guess, word): boolean                 // normalized: trim, case, niqqud, final letters, punctuation, 1-typo tolerance for len ≥ 5
resolveOutcome(roles, vote, spyGuessCorrect: boolean | null): RoundOutcome
needsLastChance(roles, vote): boolean
scoreRound(roles, vote, outcome, config?): { points: number[]; winners: boolean[] }
applyRoundToStats(stats: Record<string, PlayerStats>, names, roles, winners, points, isFirstRoundOfGame, now): Record<string, PlayerStats>
normalizeName(name): string; validatePlayerNames(names): { ok: boolean; errors: ('empty'|'duplicate')[] per index }
```

## State (`src/state/*`, Zustand + persist/AsyncStorage)

| Store | Persisted | Shape / actions |
| --- | --- | --- |
| `useSettingsStore` | yes | `language: Lang \| null`, `onboardingCompleted`, `soundEnabled`, `hapticsEnabled`, `analyticsEnabled` (opt-in, default false), `analyticsConsentAsked`, `installId`, `firstOpenAt`; setters, `resetAll()` |
| `usePlayersStore` | yes | `savedNames: string[]` (MRU, max 40), `lastPlayers: string[]`; `rememberNames(names)`, `removeSavedName(name)` |
| `useSetupStore` | yes | last `GameSettings` minus names (`playerCount`, `spyMode`, `manualSpyCount`, `categoryIds`, `difficulty`, `timerMinutes`); setters |
| `useCustomWordsStore` | yes | `words: CustomWord[]`; `addWord(text, lang)` (dedupe, trim, max 40 chars) → result, `removeWord(id)`, `wordsFor(lang)` |
| `useHistoryStore` | yes | `recent: Record<Lang, string[]>`; `pushRecent(lang, word)` |
| `useStatsStore` | yes | `players: Record<key, PlayerStats>`; `applyRound(...)`, `reset()` |
| `useGameStore` | no (in-memory; roles never persisted) | `settings`, `round`, `phase: 'idle'\|'reveal'\|'discussion'\|'vote'\|'result'\|'last_chance'\|'scoreboard'`, `revealIndex`, `revealVisible`, `revealedOnce: boolean[]`, `vote`, `lastResult`, `sessionScores: number[]`, `roundsPlayed`, `gameStartedAt`, `guessOptions`; actions `startGame(settings)`, `startNextRound()`, `revealCard()`, `hideCard()`, `startVote()`, `submitVote(vote)`, `submitSpyGuess(text, method)`, `goToScoreboard()`, `endGame()` |

Reveal security: `revealCard()` only works when `!revealVisible && !revealedOnce[revealIndex]`;
`hideCard()` marks it seen and advances `revealIndex`. Nothing ever decrements `revealIndex`.
When the last card is hidden, phase → `discussion`.

The game store emits game analytics events (`game_started`, `card_revealed`, `vote_submitted`,
`round_completed`, …) because it owns the data. UI emits UI events (`screen_viewed` is automatic,
`button_pressed`, `setup_*`, `settings_changed`, timer events, onboarding).

## i18n & RTL

- i18next + react-i18next, resources from `src/i18n/locales/{en,he}.json` (nested keys, same key
  set in both — enforced by `scripts/check-i18n.ts`).
- Initial language: saved setting → device locale (`expo-localization`; `he`/`iw` → he) → en.
- RTL: `I18nManager.allowRTL(true)`; `forceRTL(lang === 'he')`. Changing direction requires a
  reload: `changeLanguage()` persists, then if direction changes shows a confirm and calls
  `Updates.reloadAsync()` (falls back to "please restart the app" message in dev/Expo Go).
- Styles use logical props only (`marginStart`, `paddingEnd`, `start`, `end`, `textAlign: 'auto'`
  or explicit via `isRTL`). Directional icons flip with `I18nManager.isRTL`.
- Missing key handler → `ev.i18nMissingKey` + console.warn in dev.
- Word bank chosen by app language. Custom words belong to the language they were added in.

## Analytics & monitoring

- `src/analytics/track.ts`: `track(name, props)` → sanitize against `EVENT_SCHEMA` → PostHog
  (if key + enabled) + Sentry breadcrumb + local diagnostics ring buffer (200 entries).
- `ev` (from `src/analytics/index.ts`): typed helper per event, camelCase
  (`ev.gameStarted({...})`, `ev.buttonPressed({button, screen})`). Components never call
  `track` with raw strings.
- Super properties: app version, build, OS, OS version, device model, language, is_dev.
- Sentry via `@sentry/react-native` (Expo plugin), DSN `EXPO_PUBLIC_SENTRY_DSN`, no-op if empty.
  `AppErrorBoundary` at root and `ScreenBoundary` per screen; breadcrumbs for navigation
  and every tracked event; unhandled promise rejections captured.
- Toggle: `setAnalyticsEnabled(false)` opts out of PostHog and drops all non-crash events;
  crash reports stay on (disclosed in privacy policy).
- No free text ever: schema only allows numbers, booleans, closed enums, id lists.

## Entitlements

`src/entitlements/index.ts`: `ENTITLEMENTS` map (`extraWordPacks`, `allCategories`,
`customWordsUnlimited`, `noAds`) all `true` in v1, `useEntitlement(key)`, `isEntitled(key)`.
Ready to swap for RevenueCat/StoreKit.

## Theme

Noir: background `#0B0B0D`, surface `#16161A`, raised `#1F1F25`, text `#EDE6D6` (paper),
muted `#9A938A`, accent red `#C8102E`, amber `#E0A526`, paper card `#E9E1CF` with ink `#1A1A1A`.
Fonts: Heebo (body, Hebrew+Latin), Secular One (headings), Rubik Dirt (stamps). Bundled via
`expo-font` config plugin.

## Implementation notes (deviations from the original contract)

- `startGame` / `startNextRound` return `{ ok: false, error: 'empty_pool' | 'invalid_players' }`.
- `validatePlayerNames` returns `{ ok, errors: ('empty' | 'duplicate' | null)[] }`.
- `reloadForDirection` returns `'reloaded' | 'dev-reloaded' | 'manual-restart-needed'`.
- RTL: `applyDirection` pins **both** `allowRTL` and `forceRTL` to the language; with
  `allowRTL(true)` React Native would follow a Hebrew device language even for English.
- i18n interpolation wraps every value in Unicode FSI/PDI isolates (`bidiIsolate`) so Latin
  player names inside Hebrew sentences (and vice versa) never reorder punctuation.
- Hold-to-reveal: the ring fills while holding and the card is revealed on release, so the
  pressable is never unmounted under the finger.
- Game screens navigate via `useGamePhaseGuard` (store phase drives `router.replace`).
