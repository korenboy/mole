import Constants from 'expo-constants';

/** 'development' | 'preview' | 'production' (set per EAS build profile via `extra.appEnv`). */
export function getAppEnvironment(): string {
  if (typeof __DEV__ !== 'undefined' && __DEV__) return 'development';
  const v = (Constants.expoConfig?.extra as { appEnv?: string } | undefined)?.appEnv;
  return v === 'preview' || v === 'development' ? v : 'production';
}
