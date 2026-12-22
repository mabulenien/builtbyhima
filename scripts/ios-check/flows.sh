#!/bin/bash
# Installs the built test app on an iPhone simulator and runs every flow. One failed flow does not stop the others.
set -uo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
APP="$1"
OUT="$2"
UDID="$(xcrun simctl list devices available -j | python3 -c '
import json, sys
ds = [(rt, x) for rt, l in json.load(sys.stdin)["devices"].items() if "iOS" in rt for x in l if x["name"].startswith("iPhone") and x["name"].endswith("Pro")]
rt, x = sorted(ds, key=lambda p: (p[0], p[1]["name"]))[-1]
print(rt, x["name"], file=sys.stderr); print(x["udid"])')"
defaults write com.apple.iphonesimulator ConnectHardwareKeyboard -bool false
xcrun simctl boot "$UDID" || true
xcrun simctl bootstatus "$UDID" -b
xcrun simctl spawn "$UDID" defaults write com.apple.Preferences DidShowContinuousPathIntroduction -bool true
xcrun simctl install "$UDID" "$APP"
export MAESTRO_CLI_NO_ANALYTICS=1 MAESTRO_DRIVER_STARTUP_TIMEOUT=180000
command -v maestro >/dev/null || { curl -fsSL https://get.maestro.mobile.dev | bash; export PATH="$PATH:$HOME/.maestro/bin"; }
# "Flows: 5 7" on its own line in the commit message runs only those
only="$(git -C "$HERE" log -1 --format=%B | sed -n 's/^Flows: //p' | head -1)"
bad=0
rm -rf "$HOME/.maestro/tests"
for f in "$HERE"/flows/*.yaml; do
  n="$(basename "$f" .yaml)"
  [ -z "$only" ] || [[ " $only " == *" ${n%%-*} "* ]] || continue
  (cd "$OUT" && maestro --device "$UDID" test "$f") || { echo "FAILED $n"; bad=1; xcrun simctl io "$UDID" screenshot "$OUT/FAILED-$n.png"; }
done
# newer Maestro versions keep the pictures in their own folder
find "$HOME/.maestro/tests" "$OUT" -name "[0-9]*.png" -exec cp -n {} "$OUT/" \; 2>/dev/null || true
ls "$OUT"
exit $bad
