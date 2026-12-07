// Gives the Apple Watch target the same version and build number as the iPhone app (Apple rejects a mismatch).
const { withXcodeProject } = require('expo/config-plugins');

module.exports = function withWatchVersion(config) {
  return withXcodeProject(config, (cfg) => {
    const project = cfg.modResults;
    const build = String(process.env.EAS_BUILD_IOS_BUILD_NUMBER || (cfg.ios && cfg.ios.buildNumber) || '1');
    const confs = project.pbxXCBuildConfigurationSection();
    let main = null;
    for (const key of Object.keys(confs)) {
      const bs = confs[key] && confs[key].buildSettings;
      if (bs && String(bs.PRODUCT_BUNDLE_IDENTIFIER).replace(/"/g, '') === cfg.ios.bundleIdentifier && bs.CURRENT_PROJECT_VERSION) main = bs.CURRENT_PROJECT_VERSION;
    }
    for (const key of Object.keys(confs)) {
      const bs = confs[key] && confs[key].buildSettings;
      if (bs && String(bs.PRODUCT_BUNDLE_IDENTIFIER).replace(/"/g, '').endsWith('.watchkitapp')) {
        bs.MARKETING_VERSION = cfg.version;
        bs.CURRENT_PROJECT_VERSION = process.env.EAS_BUILD_IOS_BUILD_NUMBER || main || build;
      }
    }
    return cfg;
  });
};
