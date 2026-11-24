import type { ExpoConfig } from 'expo/config';

/**
 * Mole (חפרפרת) – Expo app config. Replaces app.json.
 *
 * Environment variables read at build time (set them with `eas env:create`):
 *   EAS_PROJECT_ID, SENTRY_ORG, SENTRY_PROJECT, SENTRY_AUTH_TOKEN (read by the Sentry plugin).
 * Runtime values (EXPO_PUBLIC_SENTRY_DSN, EXPO_PUBLIC_POSTHOG_KEY, ...) are inlined by Metro.
 */
const BG = '#0B0B0D';
// EAS project @kokoboy/mole. The id is public (not a secret); EAS_PROJECT_ID can override it.
const projectId = process.env.EAS_PROJECT_ID ?? '59fa1697-f1a5-442c-b648-bd29d381493e';

export default ({ config }: { config: ExpoConfig }): ExpoConfig => ({
  ...config,
  name: 'Mole',
  slug: 'mole',
  owner: 'kokoboy',
  scheme: 'mole',
  version: '1.0.0',
  orientation: 'portrait',
  userInterfaceStyle: 'dark',
  backgroundColor: BG,
  icon: './assets/icon.png',
  platforms: ['ios'],
  // Localized home-screen name: "Mole" (en) / "חפרפרת" (he).
  locales: {
    en: './store/locales/en.json',
    he: './store/locales/he.json',
  },
  ios: {
    // Confirmed (same pattern as the Kuvert app). Cannot change after release.
    bundleIdentifier: 'com.korenapps.mole',
    buildNumber: '1', // managed remotely by EAS (eas.json appVersionSource: "remote")
    supportsTablet: false,
    requireFullScreen: true,
    config: { usesNonExemptEncryption: false },
    infoPlist: {
      ITSAppUsesNonExemptEncryption: false,
      CFBundleDevelopmentRegion: 'en',
      CFBundleLocalizations: ['en', 'he'],
      CFBundleAllowMixedLocalizations: true,
    },
    privacyManifests: {
      NSPrivacyTracking: false,
      NSPrivacyTrackingDomains: [],
      NSPrivacyAccessedAPITypes: [
        {
          // AsyncStorage / expo-constants / Sentry / PostHog read UserDefaults for the app's own data.
          NSPrivacyAccessedAPIType: 'NSPrivacyAccessedAPICategoryUserDefaults',
          NSPrivacyAccessedAPITypeReasons: ['CA92.1'],
        },
        {
          // expo-file-system, AsyncStorage, Sentry read file timestamps of files inside the app container.
          NSPrivacyAccessedAPIType: 'NSPrivacyAccessedAPICategoryFileTimestamp',
          NSPrivacyAccessedAPITypeReasons: ['C617.1', '0A2A.1'],
        },
        {
          // React Native / Sentry / expo-updates measure uptime for timing.
          NSPrivacyAccessedAPIType: 'NSPrivacyAccessedAPICategorySystemBootTime',
          NSPrivacyAccessedAPITypeReasons: ['35F9.1'],
        },
        {
          // expo-file-system / expo-device may query free disk space.
          NSPrivacyAccessedAPIType: 'NSPrivacyAccessedAPICategoryDiskSpace',
          NSPrivacyAccessedAPITypeReasons: ['E174.1', '85F4.1'],
        },
      ],
      NSPrivacyCollectedDataTypes: [
        {
          NSPrivacyCollectedDataType: 'NSPrivacyCollectedDataTypeCrashData',
          NSPrivacyCollectedDataTypeLinked: false,
          NSPrivacyCollectedDataTypeTracking: false,
          NSPrivacyCollectedDataTypePurposes: ['NSPrivacyCollectedDataTypePurposeAppFunctionality'],
        },
        {
          NSPrivacyCollectedDataType: 'NSPrivacyCollectedDataTypePerformanceData',
          NSPrivacyCollectedDataTypeLinked: false,
          NSPrivacyCollectedDataTypeTracking: false,
          NSPrivacyCollectedDataTypePurposes: ['NSPrivacyCollectedDataTypePurposeAppFunctionality'],
        },
        {
          NSPrivacyCollectedDataType: 'NSPrivacyCollectedDataTypeOtherDiagnosticData',
          NSPrivacyCollectedDataTypeLinked: false,
          NSPrivacyCollectedDataTypeTracking: false,
          // Device model, OS/app version and build number also go to PostHog with analytics events.
          NSPrivacyCollectedDataTypePurposes: [
            'NSPrivacyCollectedDataTypePurposeAppFunctionality',
            'NSPrivacyCollectedDataTypePurposeAnalytics',
          ],
        },
        {
          // Random per-install analytics ID (conservative declaration, see store/APP_PRIVACY_LABELS.md).
          NSPrivacyCollectedDataType: 'NSPrivacyCollectedDataTypeDeviceID',
          NSPrivacyCollectedDataTypeLinked: false,
          NSPrivacyCollectedDataTypeTracking: false,
          NSPrivacyCollectedDataTypePurposes: ['NSPrivacyCollectedDataTypePurposeAnalytics'],
        },
        {
          NSPrivacyCollectedDataType: 'NSPrivacyCollectedDataTypeProductInteraction',
          NSPrivacyCollectedDataTypeLinked: false,
          NSPrivacyCollectedDataTypeTracking: false,
          NSPrivacyCollectedDataTypePurposes: ['NSPrivacyCollectedDataTypePurposeAnalytics'],
        },
      ],
    },
  },
  // expo-updates is installed ONLY so `Updates.reloadAsync()` works in release builds
  // (needed after switching language to/from Hebrew RTL). reloadAsync() rejects when expo-updates
  // is disabled, and expo-updates is disabled without an update URL. So once EAS_PROJECT_ID is set
  // we point `url` at the EAS Update endpoint but NEVER check for updates automatically and never
  // publish any (checkAutomatically: 'NEVER'); the app always runs its embedded bundle.
  // Manual value: a local ios/ dir makes EAS treat the project as bare, which rejects policies.
  // Keep in sync with `version` above when native code changes.
  runtimeVersion: '1.0.0',
  updates: projectId
    ? {
        enabled: true,
        url: `https://u.expo.dev/${projectId}`,
        checkAutomatically: 'NEVER',
        fallbackToCacheTimeout: 0,
      }
    : { enabled: false },
  plugins: [
    'expo-router',
    [
      'expo-splash-screen',
      {
        image: './assets/splash-icon.png',
        imageWidth: 200,
        backgroundColor: BG,
        resizeMode: 'contain',
      },
    ],
    'expo-font',
    // Sound effects only: no microphone, no background playback.
    ['expo-audio', { microphonePermission: false, enableBackgroundPlayback: false }],
    // supportsRTL (default true) lets the layout flip for Hebrew; supportedLocales enables per-app language in iOS Settings.
    ['expo-localization', { supportsRTL: true, forcesRTL: false, supportedLocales: ['en', 'he'] }],
    'expo-web-browser',
    [
      '@sentry/react-native/expo',
      {
        organization: process.env.SENTRY_ORG,
        project: process.env.SENTRY_PROJECT,
        url: 'https://sentry.io/',
      },
    ],
    // expo-store-review, expo-updates, expo-application etc. have no (or no required) config plugin.
  ],
  experiments: { typedRoutes: true },
  extra: {
    supportsRTL: true,
    // Per-build environment (EAS sets APP_ENV per profile); read by analytics + Sentry.
    appEnv: process.env.APP_ENV ?? 'production',
    router: {},
    eas: { projectId },
  },
});
