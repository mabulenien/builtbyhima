// Lets the app bundle 3D character files (.glb) next to images.
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
for (const ext of ['glb', 'bbh', 'bin']) if (!config.resolver.assetExts.includes(ext)) config.resolver.assetExts.push(ext);

module.exports = config;
