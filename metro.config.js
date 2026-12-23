const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// The gallery and probe ship as raw float16 bytes and the image model as a .pte; Metro must bundle them as files, not parse them as code.
config.resolver.assetExts.push('bin', 'pte');

module.exports = config;
