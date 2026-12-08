// Watch face widget (complication): today's workout progress and the streak, read from the
// BBH watch app through the shared app group.
/** @type {import('@bacons/apple-targets/app.plugin').ConfigFunction} */
module.exports = () => ({
  type: 'watch-widget',
  name: 'BBHWatchWidget',
  displayName: 'BBH',
  bundleIdentifier: '.watchkitapp.widget',
  deploymentTarget: '10.0',
  colors: { $accent: '#FC931F' },
  frameworks: ['WidgetKit', 'SwiftUI'],
  entitlements: { 'com.apple.security.application-groups': ['group.com.builtbyhima.app'] },
});
