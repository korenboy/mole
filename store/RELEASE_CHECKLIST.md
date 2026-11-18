# Release checklist – Mole 1.0.0 (beginner friendly)

Do the steps in order. Commands run in the project folder in Terminal. "ASC" = App Store Connect (appstoreconnect.apple.com).

## A. Accounts and IDs

1. **Apple Developer Program**: already active and approved (the Kuvert app was submitted with it). Nothing to do.
2. **Bundle id**: `com.korenapps.mole` is confirmed (same pattern as Kuvert). It can never change after release. When you create the app in App Store Connect (step 13), check that the name is free; the listing name is unique store-wide, so if `Mole` is taken use `Mole – Find the Spy` or another variant. The bundle id stays the same.
3. **Expo account**: use the existing account (the same one Kuvert uses for EAS). `eas init` in this folder creates a separate EAS project for Mole under it.
4. **Sentry** (sentry.io, free tier): create an organization and a React Native project; copy the **DSN**. Create an **Auth Token** (Settings → Auth Tokens, scopes: project:releases, org:read) for source-map upload.
5. **PostHog**: do NOT create a new project; the free plan has one project and it is on the EU cloud (`https://eu.i.posthog.com`). Reuse its **Project API key**. Mole tags every event with `app = mole` and `environment = development|preview|production`, so in PostHog filter dashboards by `app = mole`, and exclude `environment != production` from real usage numbers. Sentry is separate: create a new project there and choose the US region (the privacy policy says Sentry is in the US).

## B. EAS project setup

6. Install and log in: `npx eas-cli@latest login` (or `npm i -g eas-cli` then `eas login`).
7. Link the project: `npx eas-cli@latest init`. It prints a **projectId**. Save it as an env var (step 8), not in code.
8. Create environment variables (EAS dashboard or CLI). Examples:
   ```
   npx eas-cli@latest env:create --name EAS_PROJECT_ID --value <projectId> --environment production --environment preview --environment development --visibility plaintext
   npx eas-cli@latest env:create --name EXPO_PUBLIC_SENTRY_DSN --value <dsn> --environment production --environment preview --visibility plaintext
   npx eas-cli@latest env:create --name EXPO_PUBLIC_POSTHOG_KEY --value <key> --environment production --environment preview --visibility plaintext
   npx eas-cli@latest env:create --name EXPO_PUBLIC_POSTHOG_HOST --value https://eu.i.posthog.com --environment production --environment preview --visibility plaintext
   npx eas-cli@latest env:create --name SENTRY_ORG --value <org-slug> --environment production --environment preview --visibility plaintext
   npx eas-cli@latest env:create --name SENTRY_PROJECT --value <project-slug> --environment production --environment preview --visibility plaintext
   npx eas-cli@latest env:create --name SENTRY_AUTH_TOKEN --value <token> --environment production --environment preview --visibility secret
   ```
   `EAS_PROJECT_ID` also turns on `expo-updates` (see "Why expo-updates" below). Flags may differ slightly by CLI version: run `eas env:create --help` if needed.
   For local runs copy `.env.example` to `.env.local` and fill in the same values.
9. Open `eas.json` and later fill `submit.production.ios.ascAppId` and `appleTeamId` (steps 13 and 21).

## C. Test on a real iPhone

10. Register your iPhone: `npx eas-cli@latest device:create` and follow the QR/link on the phone.
11. Build a development client: `npx eas-cli@latest build --platform ios --profile development`. (Simulator only: `--profile development-simulator`.) When it finishes, open the link on the iPhone to install, then `npx expo start --dev-client`.
12. Optional ad-hoc release-like build for friends: `npx eas-cli@latest build --platform ios --profile preview`.

## D. App Store Connect record

13. ASC → Apps → **+ New App**: Platform iOS; Name `Mole – Find the Spy`; Primary language **English (U.S.)**; Bundle ID = the one from step 2 (register it first at developer.apple.com → Identifiers if it is missing; `eas build` can also create it); SKU e.g. `mole-ios-001`; Full access. After creation copy the numeric **Apple ID** (App Information) into `eas.json` `ascAppId`, and your **Team ID** (developer.apple.com → Membership) into `appleTeamId`.
14. Host the web pages (needed before submission) with **Firebase Hosting**, as an additional site in your existing Firebase project: `firebase hosting:sites:create mole-legal --project <your-project-id>` then `firebase deploy --only hosting --project <your-project-id>` from this folder (`firebase.json` serves `store/web`). Open `https://mole-legal.web.app/privacy/` and `/support/` to verify. If `mole-legal` is taken, pick another site id and update it in `firebase.json`, `src/config/links.ts` and `store/metadata/en.md`.

## E. Build and submit

15. Production build: `npx eas-cli@latest build --platform ios --profile production`. EAS asks to sign in to Apple and creates certificates/profiles for you. `autoIncrement` bumps the build number automatically (version source is remote).
16. Upload: `npx eas-cli@latest submit --platform ios --profile production --latest`. (Or `eas build ... --auto-submit`.)
17. Wait for "Processing" to finish in ASC → TestFlight (10–30 min). Export compliance is already answered through `ITSAppUsesNonExemptEncryption: false`, so no questions appear.
18. **TestFlight internal testing**: add yourself under Internal Testing, install TestFlight on the phone, play a full round in English and Hebrew, switch languages, test the analytics toggle, and check Sentry/PostHog receive events from the build.

## F. Fill the store listing (ASC → your app → 1.0 Prepare for Submission)

19. **Screenshots**: see `store/SCREENSHOTS.md`; upload `store/screenshots/final/<lang>/6.9/*.png` for English and add the **Hebrew** localization (+ Localizations) for the Hebrew set.
20. **Text**: paste from `store/metadata/en.md` and `he.md` (promotional text, description, keywords, support/marketing URLs, what's new). **Copyright** `2026 Koren Apps`. Subtitle and name per file.
21. **App Information**: category Games, subcategories Board + Family; **Age Rating** (all None → 4+) from `metadata/en.md`.
22. **App Privacy**: follow `store/APP_PRIVACY_LABELS.md`; add the privacy policy URL.
23. **Pricing and Availability**: price **Free**; choose countries (all, or at least Israel and the US).
24. **App Review Information**: sign-in required = No; add the review notes and contact info (name, phone, korenapps.support@gmail.com).
25. Select the processed build, tick content rights (no third-party content) and "no ads", then **Add for Review → Submit for Review**. Typical review: 24–48 h. Choose manual or automatic release.

## G. After release

26. Watch **Sentry** (crashes, release health) and **PostHog** (events, retention) for the first days; reply to review emails in ASC quickly.
27. **Next versions**: bump `version` in `app.config.ts` (e.g. 1.0.1); the build number auto-increments. Update "What's New", rebuild (step 15) and submit (16). Run `npm run verify` first.

## Why expo-updates (decision)

The app calls `Updates.reloadAsync()` to restart after switching to/from Hebrew (RTL). That API fails when expo-updates is disabled, and expo-updates is disabled without an update URL. So once `EAS_PROJECT_ID` is set, `app.config.ts` sets `updates.url` to the EAS endpoint with `checkAutomatically: 'NEVER'`; no update is ever published or downloaded, the embedded bundle always runs, and `runtimeVersion` follows the app version. Without the id (local/dev) updates are disabled and the app falls back to a "please restart" message.

## Where each file in /store is used

See `store/README.md`.
