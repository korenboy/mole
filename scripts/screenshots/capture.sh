#!/usr/bin/env bash
# Fully automatic App Store screenshot capture (Maestro + iOS Simulator). No prompts.
#   scripts/screenshots/capture.sh              both languages, then composes the final images
#   scripts/screenshots/capture.sh en|he        one language, raw shots only
#   CONSENT_SHOT=1 scripts/screenshots/capture.sh en|he    consent screen -> store/screenshots/consent/<lang>.png
# Prereqs: Maestro on PATH (curl -fsSL https://get.maestro.mobile.dev | bash; needs Java), Xcode,
# and the app installed on the simulator:
#   store shots : SENTRY_DISABLE_AUTO_UPLOAD=true EXPO_PUBLIC_SKIP_CONSENT_PROMPT=1 npx expo run:ios --device "iPhone 17 Pro Max" --configuration Release --no-bundler
#   consent shot: same command WITHOUT EXPO_PUBLIC_SKIP_CONSENT_PROMPT (the flag is baked into the JS bundle).
# Never set the skip flag in an EAS profile. Flows live in scripts/screenshots/flows/.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
cd "$ROOT"
export PATH="$PATH:$HOME/.maestro/bin"
DEVICE="${DEVICE:-iPhone 17 Pro Max}"
FLOWS="$ROOT/scripts/screenshots/flows"

command -v maestro >/dev/null || { echo "maestro not found (see header)"; exit 1; }

echo "Booting '$DEVICE' (if needed)..."
xcrun simctl boot "$DEVICE" 2>/dev/null || true
open -a Simulator
xcrun simctl bootstatus "$DEVICE" -b >/dev/null
xcrun simctl ui booted appearance dark
xcrun simctl status_bar booted override --time 9:41 --batteryState charged --batteryLevel 100 --cellularBars 4 --wifiBars 3
trap 'xcrun simctl status_bar booted clear' EXIT

# Strings used by the flows (must match src/i18n/locales/<lang>.json).
lang_env() {
  case "$1" in
    en) ENVS=(-e LANG_CODE=en -e LANG_OPTION=English -e CONTINUE=Continue -e SKIP=Skip
        -e NEW_GAME="New game" -e NAME1=Alex -e NAME2=Sam -e NAME3=Jordan -e NAME4=Riley
        -e 'NAME_FIELD=.*Name of player' -e 'DECREASE=.*Decrease.*'
        -e 'TIMER_OPTION=.*5.*min.*' -e 'START_GAME=Start game'
        -e 'HOLD=.*Hold to reveal.*' -e 'HIDE_PASS=Hide & pass' -e 'MOLE_TITLE=.*You are the MOLE.*'
        -e 'START_TIMER=Start timer' -e 'START_VOTE=Start vote' -e 'VOTE_TITLE=Who is the mole?'
        -e 'CONFIRM_VOTE=Confirm vote' -e 'CONFIRM_DIALOG=Confirm' -e 'LAST_CHANCE=Last chance'
        -e 'IM_MOLE=.*I.m .*' -e 'PICK_WORD=Which word was it?' -e 'SUBMIT=Submit guess' -e 'OPTIONS_INSTEAD=Pick from the list instead' -e 'GUESS_OPTION=Guess.*'
        -e 'CONSENT_ACCEPT=I agree' -e 'CONSENT_DECLINE=Not now' -e 'NEXT_ROUND=Next round' -e 'SCOREBOARD=Scoreboard' -e "OUT=shots/en") ;;
    he) ENVS=(-e LANG_CODE=he -e LANG_OPTION=עברית -e CONTINUE=המשך -e SKIP=דלגו
        -e 'NEW_GAME=משחק חדש' -e NAME1=דנה -e NAME2=יובל -e NAME3=נועם -e NAME4=מיכל
        -e 'NAME_FIELD=.*שם של שחקן' -e 'DECREASE=.*הפחתת.*'
        -e 'TIMER_OPTION=.*5.*דקות.*' -e 'START_GAME=התחלת משחק'
        -e 'HOLD=.*החזיקו כדי לחשוף.*' -e 'HIDE_PASS=להסתיר ולהעביר' -e 'MOLE_TITLE=.*אתם החפרפרת.*'
        -e 'START_TIMER=הפעלת טיימר' -e 'START_VOTE=מתחילים הצבעה' -e 'VOTE_TITLE=.*מי החפרפרת.*'
        -e 'CONFIRM_VOTE=אישור ההצבעה' -e 'CONFIRM_DIALOG=אישור' -e 'LAST_CHANCE=הזדמנות אחרונה'
        -e 'IM_MOLE=.*אני .*' -e 'PICK_WORD=איזו מילה זאת הייתה?' -e 'SUBMIT=שליחת ניחוש' -e 'OPTIONS_INSTEAD=לבחור מהרשימה' -e 'GUESS_OPTION=ניחוש.*'
        -e 'CONSENT_ACCEPT=מאשרים' -e 'CONSENT_DECLINE=לא עכשיו' -e 'NEXT_ROUND=סיבוב הבא' -e 'SCOREBOARD=לוח תוצאות' -e "OUT=shots/he") ;;
    *) echo "unknown language: $1"; exit 1 ;;
  esac
}

run_lang() {
  local lang="$1" tmp dest sub flow
  lang_env "$lang"
  # Maestro only writes screenshots inside its own output folder; we copy them out afterwards.
  tmp="$(mktemp -d)"
  if [[ "${CONSENT_SHOT:-0}" == "1" ]]; then
    ENVS=("${ENVS[@]/OUT=*/OUT=shots/consent}")
    dest="$ROOT/store/screenshots/consent"; sub="consent"; flow="consent.yaml"
  else
    dest="$ROOT/store/screenshots/raw/$lang"; sub="$lang"; flow="store.yaml"
  fi
  mkdir -p "$dest"
  local rc=0
  maestro test --test-output-dir "$tmp" "${ENVS[@]}" "$FLOWS/$flow" || rc=$?
  find "$tmp" -path "*/takeScreenshot/shots/$sub/*" -name "*.png" -exec cp {} "$dest"/ \; || true
  rm -rf "$tmp"
  return $rc
}

if [[ "${1:-}" == "" ]]; then
  run_lang en
  run_lang he
  node scripts/screenshots/compose.mjs
else
  run_lang "$1"
  [[ "${CONSENT_SHOT:-0}" == "1" ]] || echo "Done. Next: node scripts/screenshots/compose.mjs --lang $1"
fi
