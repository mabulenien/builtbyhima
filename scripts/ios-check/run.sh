#!/bin/bash
# Checks typing on a real iPhone simulator: the keyboard goes away with a swipe and never hides a button.
# Builds a COPY of the app without login (prepare.mjs); the app's own files are not changed. Needs a Mac with Xcode.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
OUT="$1"
W="$(mktemp -d)/app"
mkdir -p "$OUT" "$W"
(cd "$ROOT" && git ls-files | tar cf - -T -) | tar xf - -C "$W"
touch "$W/.test-copy"
node "$W/scripts/ios-check/prepare.mjs" "$W"
cd "$W"
# the watch app is not part of this check
node -e '
const fs = require("fs"); const a = JSON.parse(fs.readFileSync("app.json"));
a.expo.plugins = a.expo.plugins.filter((p) => !/apple-targets|withWatchVersion/.test(JSON.stringify(p)));
fs.writeFileSync("app.json", JSON.stringify(a, null, 2));'
npm ci --no-audit --no-fund
npx expo prebuild -p ios --no-install
(cd ios && pod install)
WS="$(ls -d ios/*.xcworkspace)"
xcodebuild -workspace "$WS" -scheme "$(basename "$WS" .xcworkspace)" -configuration Release -sdk iphonesimulator \
  -destination 'generic/platform=iOS Simulator' -derivedDataPath build ARCHS=arm64 ONLY_ACTIVE_ARCH=YES \
  CODE_SIGNING_ALLOWED=NO COMPILER_INDEX_STORE_ENABLE=NO -quiet
APP="$(ls -d build/Build/Products/Release-iphonesimulator/*.app)"
tar czf "$OUT/app.tgz" -C "$(dirname "$APP")" "$(basename "$APP")"
"$ROOT/scripts/ios-check/flows.sh" "$APP" "$OUT"
