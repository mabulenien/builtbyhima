#!/bin/bash
# Real screenshots of the Apple Watch app for the App Store, from the watch simulator (needs a Mac with Xcode).
# Builds a COPY of targets/watch with sample data; the app's own files are not changed.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
OUT="${1:-$ROOT/watch-shots}"
W="$(mktemp -d)"
mkdir -p "$OUT"
cp -R "$ROOT/targets/watch" "$W/src"
cp "$ROOT/scripts/watch-shots/seed.swift" "$W/src/Seed.swift"

python3 - "$W/src" <<'P'
import sys
d = sys.argv[1]
def sub(f, a, b):
    s = open(f"{d}/{f}").read()
    assert s.count(a) == 1, (f, a, s.count(a))
    open(f"{d}/{f}", "w").write(s.replace(a, b))
sub("BBHWatchApp.swift", "    NoteActions.shared.start()", "    Shot.seed()\n    NoteActions.shared.start()")
sub("DayViews.swift", "  @State private var page = 0\n", "  @State private var page = Shot.page\n")
sub("DayViews.swift", "      if store.inWorkout { page = 1 }", "      if Shot.opensSet { DispatchQueue.main.asyncAfter(deadline: .now() + 2) { store.beginWorkout() } }")
P

APP="$W/BBHWatch.app"
mkdir -p "$APP"
SDK="$(xcrun --sdk watchsimulator --show-sdk-path)"
xcrun --sdk watchsimulator swiftc -sdk "$SDK" -target arm64-apple-watchos10.0-simulator -swift-version 5 -O \
  -module-name BBHWatch "$W"/src/*.swift -o "$APP/BBHWatch"
xcrun actool "$W/src/Assets.xcassets" --compile "$APP" --platform watchsimulator --minimum-deployment-target 10.0 \
  --app-icon AppIcon --target-device watch --output-partial-info-plist "$W/partial.plist" >/dev/null
sed -e 's/\$(MARKETING_VERSION)/1.0.0/' -e 's/\$(CURRENT_PROJECT_VERSION)/1/' "$W/src/Info.plist" > "$APP/Info.plist"
PB=/usr/libexec/PlistBuddy
for kv in "CFBundleIdentifier string com.builtbyhima.app.watchkitapp" "CFBundleExecutable string BBHWatch" "CFBundleName string BBH" \
  "CFBundlePackageType string APPL" "MinimumOSVersion string 10.0"; do $PB -c "Add :$kv" "$APP/Info.plist"; done
codesign --force --sign - "$APP"

UDID="$(xcrun simctl list devices available -j | python3 -c '
import json, sys
ds = [(rt, x) for rt, l in json.load(sys.stdin)["devices"].items() if "watchOS" in rt for x in l if "46mm" in x["name"]]
assert ds, "no 46 mm watch simulator"
rt, x = sorted(ds, key=lambda p: p[0])[-1]
print(rt, x["name"], file=sys.stderr); print(x["udid"])')"
xcrun simctl boot "$UDID" || true
xcrun simctl bootstatus "$UDID" -b
xcrun simctl install "$UDID" "$APP"

shot() { # name lang page set word
  xcrun simctl terminate "$UDID" com.builtbyhima.app.watchkitapp 2>/dev/null || true
  SIMCTL_CHILD_SHOT_LANG="$2" SIMCTL_CHILD_SHOT_PAGE="$3" SIMCTL_CHILD_SHOT_SET="$4" SIMCTL_CHILD_SHOT_WORD="$5" \
    xcrun simctl launch "$UDID" com.builtbyhima.app.watchkitapp
  sleep 9
  xcrun simctl io "$UDID" screenshot "$OUT/$1.png"
}
EN="Become the person who never has to start over." # both lines are from the app (src/data/motivation.ts)
AR="أنت ما تفعله كل يوم."
shot warmup en 0 0 "$EN" # the first launch is slow: thrown away
rm -f "$OUT/warmup.png"
for l in en ar; do
  [ "$l" = en ] && w="$EN" || w="$AR"
  shot "watch_${l}_1_day" $l 0 0 "$w"
  shot "watch_${l}_2_workout" $l 1 0 "$w"
  shot "watch_${l}_3_set" $l 1 1 "$w"
  shot "watch_${l}_4_meals" $l 3 0 "$w"
  shot "watch_${l}_5_water" $l 2 0 "$w"
  shot "watch_${l}_6_progress" $l 6 0 "$w"
done
sips -g pixelWidth -g pixelHeight "$OUT"/*.png | tail -3
