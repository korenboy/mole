// Sentry-aware Metro config: adds Debug IDs to bundles/source maps so crash
// stack traces are symbolicated. Falls back to the plain Expo config.
const { getSentryExpoConfig } = require('@sentry/react-native/metro');

module.exports = getSentryExpoConfig(__dirname);
