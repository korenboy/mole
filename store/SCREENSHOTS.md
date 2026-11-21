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

## Workflow (fully automatic, Maestro)
Prereqs: Java, Maestro (`curl -fsSL https://get.maestro.mobile.dev | bash`, free, installed on the machine, not an app dependency) and Xcode.
1. Install the app on the iPhone 17 Pro Max simulator: `SENTRY_DISABLE_AUTO_UPLOAD=true npx expo run:ios --device "iPhone 17 Pro Max" --configuration Release --no-bundler` (Release so there is no dev overlay; the Sentry variable only skips the source-map upload).
2. Run `bash scripts/screenshots/capture.sh`. No prompts: it boots the simulator, forces dark mode and the 9:41 / full-battery status bar, runs the Maestro flows in `scripts/screenshots/flows/` for English and then Hebrew, composes the final images and restores the status bar. One language only: `capture.sh en|he` (raw shots, then `node scripts/screenshots/compose.mjs --lang <lang>`).
3. The flows start from a clean install (language, tutorial), decline the consent prompt (nothing is collected), play one 4-player round with sample names (Alex/Sam/Jordan/Riley, דנה/יובל/נועם/מיכל), vote out the real mole and capture the 6 shots. Raw: `store/screenshots/raw/<lang>/NN.png`; final: `store/screenshots/final/<lang>/6.9/NN.png` (1320x2868) and `.../6.5/NN.png` (1284x2778).
4. Upload the `final/` PNGs in App Store Connect → Version → Previews and Screenshots.
Selectors are the strings in `src/i18n/locales/*.json`; if you rename a button, update the matching variable in `capture.sh`.

Consent screen (extra shot, not one of the 6): the prompt always follows the tutorial on a fresh install, so use the same build and run `CONSENT_SHOT=1 bash scripts/screenshots/capture.sh en` then `he`; output `store/screenshots/consent/<lang>.png`. `EXPO_PUBLIC_SKIP_CONSENT_PROMPT=1` is no longer needed for the screenshots (it only skips the prompt on later launches); never set it in an EAS profile.

Tips: use friendly sample player names; never show real names. Raw captures should be taken on the 6.9" Pro Max simulator (1320x2868) so the frame fits without distortion. `raw/` and `final/` are for generated files; `.gitkeep` files keep the folders.

Consent screen: not one of the 6 store shots; see the consent paragraph in the workflow above.
