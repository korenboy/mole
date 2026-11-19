#!/usr/bin/env bash
# Interactive App Store screenshot capture using the iOS Simulator.
#   scripts/screenshots/capture.sh [en|he] [SHOT_COUNT]
# Prereqs: Xcode + simulator runtime, the app installed (npx expo run:ios --device "iPhone 17 Pro Max"
# or a development-simulator EAS build). Set the app language in Settings before capturing each language.
# Output: store/screenshots/raw/<lang>/NN.png  -> then run: node scripts/screenshots/compose.mjs
# Consent screen: the analytics consent prompt is NOT part of the 6 store shots. Build the app with
#   EXPO_PUBLIC_SKIP_CONSENT_PROMPT=1 npx expo run:ios --device "iPhone 17 Pro Max"
# so it is skipped (consent stays off: nothing is collected). Never set it in an EAS profile.
# Optional extra shot of the consent screen (fresh install / after Settings > Reset data, on a build
# WITHOUT that flag):  CONSENT_SHOT=1 scripts/screenshots/capture.sh en  -> store/screenshots/consent/<lang>.png
set -euo pipefail

LANG_CODE="${1:-en}"
COUNT="${2:-6}"
DEVICE="${DEVICE:-iPhone 17 Pro Max}"
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
OUT="$ROOT/store/screenshots/raw/$LANG_CODE"
mkdir -p "$OUT"

SHOTS_EN=("Welcome / home screen" "Reveal screen showing the word card" "Reveal screen as the MOLE (You are the MOLE)" "Discussion screen with timer" "Voting screen" "Spy last-chance guess or results/scores screen")
echo "Booting '$DEVICE' (if needed)..."
xcrun simctl boot "$DEVICE" 2>/dev/null || true
open -a Simulator
xcrun simctl bootstatus "$DEVICE" -b >/dev/null
xcrun simctl ui booted appearance dark
xcrun simctl status_bar booted override --time 9:41 --batteryState charged --batteryLevel 100 --cellularBars 4 --wifiBars 3
trap 'xcrun simctl status_bar booted clear' EXIT

if [[ "${CONSENT_SHOT:-0}" == "1" ]]; then
  mkdir -p "$ROOT/store/screenshots/consent"
  read -r -p "Show the consent screen (build without the skip flag), then press Enter to capture " _
  xcrun simctl io booted screenshot --type=png "$ROOT/store/screenshots/consent/$LANG_CODE.png"
  echo "  saved store/screenshots/consent/$LANG_CODE.png"
  exit 0
fi

echo "Language: $LANG_CODE. Suggested shots (see store/SCREENSHOTS.md for captions):"
for i in $(seq 1 "$COUNT"); do
  n=$(printf "%02d" "$i")
  hint="${SHOTS_EN[$((i-1))]:-shot $n}"
  read -r -p "[$n/$COUNT] Navigate to: $hint  -> press Enter to capture (s to skip) " ans
  [[ "$ans" == "s" ]] && continue
  xcrun simctl io booted screenshot --type=png "$OUT/$n.png"
  echo "  saved $OUT/$n.png"
done
echo "Done. Next: node scripts/screenshots/compose.mjs --lang $LANG_CODE"
