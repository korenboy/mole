# Mole · חפרפרת

A pass-and-play "find the spy" party game for iOS. One phone, 3–12 players, fully offline,
Hebrew + English (full RTL). Built with Expo SDK 58, React Native, TypeScript (strict),
expo-router, Zustand and Reanimated.

- Architecture: [ARCHITECTURE.md](ARCHITECTURE.md)
- Analytics taxonomy: [docs/ANALYTICS.md](docs/ANALYTICS.md)
- i18n / RTL guide: [docs/I18N.md](docs/I18N.md)
- App Store material & release checklist: [store/](store/README.md) · [store/RELEASE_CHECKLIST.md](store/RELEASE_CHECKLIST.md)

## Requirements

- Node 20+ (tested with Node 24) and npm
- Xcode 16+ with an iOS Simulator (for local native builds), or an Expo account for EAS cloud builds
- An iPhone for on-device testing (development build)

## Install

```bash
npm install
cp .env.example .env   # optional: fill in keys (see below)
```

## Run

The app uses native modules that are not all in Expo Go (Sentry, fonts plugin, etc.), so use a
**development build**:

```bash
npx expo run:ios                 # builds & launches on the iOS Simulator
npx expo run:ios --device        # builds & installs on a USB-connected iPhone
npx expo start                   # starts Metro for an already-installed dev build
```

## Test & quality checks

```bash
npm run typecheck        # tsc --noEmit
npm run lint             # ESLint + Prettier, zero warnings allowed
npm test                 # Jest (engine, state, analytics, i18n, words)
npm run test:coverage    # coverage report; src/engine must stay > 90%
npm run validate:words   # word bank validation (he + en)
npm run check:i18n       # he/en translation key parity + used-key scan
npm run verify           # all of the above
npx expo-doctor          # dependency / config health (if the newest release crashes with
                         # "Cannot find module '@expo/env'", run npx expo-doctor@1.21.6)
npx expo export --platform ios   # proves the production JS bundle compiles
```

## Environment variables

Copy `.env.example` to `.env`. Every key is optional — the app runs normally (no-op analytics
and crash reporting) when they are empty.

| Variable | Purpose |
| --- | --- |
| `EXPO_PUBLIC_SENTRY_DSN` | Sentry crash reporting DSN |
| `EXPO_PUBLIC_POSTHOG_KEY` | PostHog project API key |
| `EXPO_PUBLIC_POSTHOG_HOST` | PostHog host (`https://us.i.posthog.com` or `https://eu.i.posthog.com`) |
| `SENTRY_AUTH_TOKEN`, `SENTRY_ORG`, `SENTRY_PROJECT` | Source-map upload during EAS builds (set as EAS environment variables, not in `.env`) |

For EAS builds, set the `EXPO_PUBLIC_*` values as EAS environment variables:

```bash
npx eas-cli@latest env:create --name EXPO_PUBLIC_SENTRY_DSN --value "<dsn>" --environment production --visibility plaintext
```

## Build with EAS

```bash
npx eas-cli@latest login
npx eas-cli@latest init                                   # links the project, sets projectId
npx eas-cli@latest build --platform ios --profile development   # dev build for your iPhone
npx eas-cli@latest build --platform ios --profile preview       # internal test build
npx eas-cli@latest build --platform ios --profile production    # App Store build
npx eas-cli@latest submit --platform ios                         # upload to App Store Connect / TestFlight
```

See [store/RELEASE_CHECKLIST.md](store/RELEASE_CHECKLIST.md) for the full beginner-friendly path
from first build to App Store review.

## Project layout

```
src/app/            expo-router screens
src/components/     UI components (ClassifiedCard, Stamp, HoldToRevealButton, …)
src/engine/         pure TypeScript game engine (fully unit tested)
src/state/          Zustand stores (persisted with AsyncStorage)
src/words/          word banks he.json / en.json + validate.ts
src/i18n/           i18next setup, RTL handling, locales
src/analytics/      typed analytics (PostHog), Sentry, diagnostics log
src/entitlements/   feature flags for a future "Pro" tier (all unlocked)
scripts/            asset generation, i18n checks, screenshots
store/              App Store metadata, privacy policy, privacy labels, checklist
```

## Troubleshooting

- **`pod install` fails with a Unicode / `unicode_normalize` error** — CocoaPods needs a UTF-8
  locale: `export LANG=en_US.UTF-8 LC_ALL=en_US.UTF-8` (add it to `~/.zshrc`), then rerun
  `npx expo run:ios`.
- **Language switch didn't flip the layout in a dev build** — RTL changes need a native restart;
  in production the app restarts itself via `expo-updates`. In development, kill and relaunch.

## Changing game rules

Scoring lives in [`src/engine/scoringConfig.ts`](src/engine/scoringConfig.ts). Spy-count rules
are in `src/engine/spies.ts`. Both are covered by unit tests — update them together.
