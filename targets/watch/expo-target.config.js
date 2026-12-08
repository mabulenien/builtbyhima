// Apple Watch app (SwiftUI). Built by @bacons/apple-targets during prebuild.
const fs = require('fs');
const path = require('path');

/** @type {import('@bacons/apple-targets/app.plugin').ConfigFunction} */
module.exports = (config) => {
  // Version and build number come from plugins/withWatchVersion.js (same as the iPhone app).
  const plist = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>CFBundleShortVersionString</key>
  <string>$(MARKETING_VERSION)</string>
  <key>CFBundleVersion</key>
  <string>$(CURRENT_PROJECT_VERSION)</string>
  <key>WKApplication</key>
  <true/>
  <key>WKCompanionAppBundleIdentifier</key>
  <string>${config.ios.bundleIdentifier}</string>
  <key>WKBackgroundModes</key>
  <array>
    <string>workout-processing</string>
  </array>
  <key>NSHealthShareUsageDescription</key>
  <string>BBH on your watch reads your heart rate and calories during your workout, and your steps, sleep and resting heart rate to show how ready your body is today.</string>
  <key>NSHealthUpdateUsageDescription</key>
  <string>BBH on your watch saves the workout you start to Apple Health.</string>
</dict>
</plist>
`;
  fs.writeFileSync(path.join(__dirname, 'Info.plist'), plist);
  return {
    type: 'watch',
    name: 'BBHWatch',
    displayName: 'BBH',
    bundleIdentifier: '.watchkitapp',
    deploymentTarget: '10.0',
    icon: '../../assets/icon.png',
    colors: { $accent: '#FC931F' },
    frameworks: ['SwiftUI', 'WatchConnectivity', 'HealthKit', 'WidgetKit'],
    // shared with the watch face widget (targets/watch-widget); registered at Apple 2026-12-08
    entitlements: {
      'com.apple.developer.healthkit': true,
      'com.apple.security.application-groups': ['group.com.builtbyhima.app'],
    },
  };
};
