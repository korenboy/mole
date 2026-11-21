# Screenshots

## Required sizes (App Store Connect, checked 2026)
| Display | Portrait size | Notes |
|---|---|---|
| **6.9"** | **1320 x 2868** (also 1290 x 2796, 1260 x 2736) | Primary set. If provided, Apple scales it down for smaller iPhones. |
| **6.5"** | **1284 x 2778** (or 1242 x 2688) | Required only if no 6.9" set is uploaded; we produce both. |
3 to 10 screenshots per locale; PNG or JPEG, no alpha, no rounded corners/transparency. Upload the English set under English (U.S.) and the Hebrew set under Hebrew. iPad: none (app is iPhone-only, `supportsTablet: false`).

## The 6 shots and captions
| # | Screen to capture | EN caption | HE caption |
|---|---|---|---|
| 01 | Home / start screen or the "pass the phone" prompt | Pass the phone. / Keep the secret. | מעבירים את הטלפון. / שומרים על הסוד. |
| 02 | Word reveal card (word + category) | Everyone sees the word. / One player doesn't. | כולם רואים את המילה. / שחקן אחד לא. |
| 03 | Discussion screen with the timer | Ask. Bluff. / Watch every answer. | שואלים. מבלפים. / מקשיבים לכל תשובה. |
| 04 | Voting screen | Vote out / your suspect. | מצביעים / על החשוד שלכם. |
| 05 | Mole's last-chance guess | Caught? One last guess / can still win it. | נתפסתם? ניחוש אחרון / עוד יכול לנצח. |
| 06 | Scores / stats (or custom words) | Scores, stats and / your own words. | ניקוד, סטטיסטיקות / והמילים שלכם. |
Captions live in `scripts/screenshots/captions.json` (second line is drawn in amber). Edit there; shot 02 can alternatively show the "You are the MOLE" card.

## Workflow
1. Build and install the app on the simulator with the consent prompt skipped: `EXPO_PUBLIC_SKIP_CONSENT_PROMPT=1 npx expo run:ios --device "iPhone 17 Pro Max"` (or an EAS `development-simulator` build).
2. English: set app language to English, then `scripts/screenshots/capture.sh en`. It boots the simulator, forces dark mode and the 9:41 / full battery status bar, and prompts before each capture. Raw files land in `store/screenshots/raw/en/NN.png`.
3. Hebrew: switch to Hebrew in Settings (restart if asked), then `scripts/screenshots/capture.sh he`.
4. Compose: `node scripts/screenshots/compose.mjs` (or `--lang he`). Output: `store/screenshots/final/<lang>/6.9/NN.png` (1320x2868) and `.../6.5/NN.png` (1284x2778).
5. Upload the `final/` PNGs in App Store Connect → Version → Previews and Screenshots.

Tips: use friendly sample player names; never show real names. Raw captures should be taken on the 6.9" Pro Max simulator (1320x2868) so the frame fits without distortion. `raw/` and `final/` are for generated files; `.gitkeep` files keep the folders.

Consent screen: the opt-in analytics prompt is not one of the 6 store shots, and the flag above keeps it out of them (consent stays off, nothing is collected; never set the flag in an EAS profile). For an extra capture, run a build without the flag on a fresh install (or Settings → Reset all data) and use `CONSENT_SHOT=1 scripts/screenshots/capture.sh en|he`; it saves `store/screenshots/consent/<lang>.png`.
