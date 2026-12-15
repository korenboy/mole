# Mole · חפרפרת

**A pass-and-play "find the spy" party game for iOS. One phone, 3–12 players, fully offline, in Hebrew and English with full RTL support.**

[![Download on the App Store](https://img.shields.io/badge/App_Store-Mole_–_Find_the_Spy-black?logo=apple)](https://apps.apple.com/il/app/mole-find-the-spy/id6836783434)

Everyone except the spy(s) sees a secret word. The group discusses and votes on who is bluffing. A caught spy gets one last chance to guess the word.

## Screenshots

<table>
  <tr>
    <td align="center"><img src="docs/screenshots/home.png" width="200" alt="Home" /><br /><sub>Home</sub></td>
    <td align="center"><img src="docs/screenshots/reveal.png" width="200" alt="Secret card" /><br /><sub>Secret card</sub></td>
    <td align="center"><img src="docs/screenshots/vote.png" width="200" alt="Voting" /><br /><sub>Vote</sub></td>
    <td align="center"><img src="docs/screenshots/result-he.png" width="200" alt="Scoreboard in Hebrew (RTL)" /><br /><sub>Hebrew (RTL)</sub></td>
  </tr>
</table>

## Features

- **Pass-and-play for 3–12 players** on a single device, no accounts and no network needed.
- **Hold-to-reveal secret cards:** each player reveals their role privately and cannot go back.
- **Flexible spy rules:** automatic, manual or random spy count (including zero-spy rounds), with two-spy teams.
- **Last-chance guess:** a caught spy picks from 4–6 options or types a guess (typo-tolerant, niqqud- and punctuation-insensitive matching).
- **Word banks in Hebrew and English:** 12 categories each, with difficulty levels and your own custom words.
- **Scoring and stats:** per-session scoreboard and all-time per-player stats.
- **Full RTL:** the whole UI flips for Hebrew, and mixed-direction text such as Latin names inside Hebrew sentences is handled.
- **Privacy-first:** analytics are opt-in, and crash reporting is the only default telemetry.

## Tech stack

| Area | Choice |
| --- | --- |
| App | Expo SDK 58, React Native 0.88, React 19, TypeScript (strict) |
| Navigation | expo-router (file-based, typed routes) |
| State | Zustand, persisted with AsyncStorage |
| Animation | Reanimated 4, react-native-svg |
| i18n | i18next + react-i18next, expo-localization |
| Monitoring | Sentry (crashes), PostHog (opt-in product analytics) |
| Quality | Jest (jest-expo), ESLint + Prettier, custom i18n and word-bank validators |
| Delivery | EAS Build / Submit |

## Architecture

The code is split so that **game rules never depend on React**:

```
src/app/            expo-router screens (thin)
src/components/     reusable UI (ClassifiedCard, Stamp, HoldToRevealButton, …)
src/engine/         pure TypeScript game engine: roles, words, voting, scoring (unit tested)
src/state/          Zustand stores; the game store owns the phase machine
src/words/          he.json / en.json word banks + validator
src/i18n/           i18next setup, RTL handling, locales
src/analytics/      typed events, Sentry, local diagnostics log
src/entitlements/   feature flags for a possible future "Pro" tier (all unlocked)
scripts/            asset generation, i18n checks, screenshot pipeline
store/              App Store metadata, privacy policy, release checklist
```

Game flow: `reveal → discussion → vote → result → (last chance) → scoreboard`. The game store is the source of truth for the phase, and each game screen redirects to the one matching the store, which guards against stale navigation and deep links. See [ARCHITECTURE.md](ARCHITECTURE.md) for the full design, the engine API and the data model.

More docs: [Analytics taxonomy](docs/ANALYTICS.md) · [i18n / RTL guide](docs/I18N.md) · [App Store material](store/README.md)

## Running locally

**Requirements:** Node 20+ (tested with Node 24), npm, and Xcode 16+ with an iOS Simulator (or an Expo account for EAS cloud builds).

```bash
npm install
cp .env.example .env   # optional: every key is empty-safe
```

The app uses native modules that are not in Expo Go, so use a development build:

```bash
npx expo run:ios            # build and launch on the iOS Simulator
npx expo run:ios --device   # build and install on a USB-connected iPhone
npx expo start              # Metro only, for an already-installed dev build
```

### Environment variables

All keys are optional. With empty values the app runs normally, with no-op analytics and crash reporting.

| Variable | Purpose |
| --- | --- |
| `EXPO_PUBLIC_SENTRY_DSN` | Sentry crash reporting DSN |
| `EXPO_PUBLIC_POSTHOG_KEY` | PostHog project API key |
| `EXPO_PUBLIC_POSTHOG_HOST` | PostHog host (EU: `https://eu.i.posthog.com`) |
| `SENTRY_AUTH_TOKEN`, `SENTRY_ORG`, `SENTRY_PROJECT` | Source-map upload on EAS builds (set as EAS environment variables, not in `.env`) |

### Tests and quality checks

```bash
npm run verify           # typecheck + lint + tests + word-bank and i18n validation
npm test                 # Jest (engine, state, analytics, i18n, words)
npm run test:coverage    # src/engine must stay above 90% coverage
npm run validate:words   # word bank validation (he + en)
npm run check:i18n       # he/en key parity + used-key scan
```

### Building with EAS

```bash
npx eas-cli@latest build --platform ios --profile development   # dev build for your iPhone
npx eas-cli@latest build --platform ios --profile production    # App Store build
npx eas-cli@latest submit --platform ios                        # upload to App Store Connect
```

The full path from first build to review is in [store/RELEASE_CHECKLIST.md](store/RELEASE_CHECKLIST.md).

## What I learned / engineering decisions

- **A pure engine behind a React UI.** All rules (spy count, role assignment, word picking, guess matching, scoring) live in `src/engine` with a seedable RNG, so every round is reproducible in tests. Coverage of that folder is enforced at 90% in the Jest config.
- **One scoring config.** Points live in a single object ([`src/engine/scoringConfig.ts`](src/engine/scoringConfig.ts)), so tuning the game does not mean hunting through the code.
- **RTL as a first-class feature.** Styles use logical props only (`marginStart`, `paddingEnd`), directional icons flip, and interpolated values are wrapped in Unicode bidi isolates so Latin player names never scramble punctuation in Hebrew sentences. A direction change triggers a controlled app reload.
- **Hidden information must be hard to leak.** Roles are never persisted, a card can be revealed only once, and the reveal index can never go back. The reveal triggers on release, so the pressable is never unmounted under the player's finger.
- **Privacy by design.** Analytics are opt-in and go through a typed event schema that only allows numbers, booleans and closed enums, so free text such as player names cannot be sent by accident. Tests cover the consent gap and every call site.
- **Automated content checks.** Scripts validate the word banks and that Hebrew and English translation keys match, which catches missing strings before a release.

## Contributing and license

This is a personal portfolio project and is not accepting contributions. No license is granted for reuse of the code, word banks or assets. All rights reserved.
