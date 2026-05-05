// metro.config.js
const { getDefaultConfig } = require("expo/metro-config");
const path = require("path");

const config = getDefaultConfig(__dirname);

// Keep Expo defaults, then add our shim mapping
config.resolver = {
  ...config.resolver,
  extraNodeModules: {
    ...(config.resolver?.extraNodeModules || {}),
    // Shim only used by NetPrinter path; safe for BLE
    "react-native-ping": path.resolve(__dirname, "shims/react-native-ping.js"),
  },
};

module.exports = config;
