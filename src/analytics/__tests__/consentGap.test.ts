import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { getAnonId, initTracking, track, __resetTrackingForTests } from '../track';
import { captureError } from '../sentry';
import * as Sentry from '@sentry/react-native';
import { PostHog } from 'posthog-react-native';

jest.mock('@react-native-async-storage/async-storage', () =>
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('@sentry/react-native', () => ({
  init: jest.fn(),
  addBreadcrumb: jest.fn(),
  captureException: jest.fn(),
  withScope: jest.fn((cb: (s: unknown) => void) => cb({ setTag: jest.fn() })),
  close: jest.fn(() => Promise.resolve()),
  wrap: (c: unknown) => c,
}));
jest.mock('posthog-react-native', () => ({
  PostHog: jest.fn().mockImplementation(() => ({
    capture: jest.fn(),
    identify: jest.fn(),
    optIn: jest.fn(),
    optOut: jest.fn(),
  })),
}));
jest.mock('expo-application', () => ({
  nativeApplicationVersion: '1.0.0',
  nativeBuildVersion: '1',
  applicationId: 'com.mole.test',
}));
jest.mock('expo-device', () => ({ osVersion: '18.0', modelName: 'iPhone' }));
jest.mock('expo-crypto', () => ({ randomUUID: () => '00000000-0000-4000-8000-000000000000' }));
jest.mock('expo-constants', () => ({ __esModule: true, default: { expoConfig: {} } }));

describe('consent never given: setAnalyticsEnabled is never called at all', () => {
  beforeEach(() => {
    __resetTrackingForTests();
    process.env.EXPO_PUBLIC_POSTHOG_KEY = 'phc_test';
    process.env.EXPO_PUBLIC_SENTRY_DSN = 'https://k@example.ingest.sentry.io/1';
    jest.clearAllMocks();
  });

  it('initTracking + track + captureError with a configured key do nothing network-facing', async () => {
    await initTracking();
    track('home_new_game', {});
    track('app_open', { cold_start: true });
    captureError(new Error('x'), { code: 'unknown' });
    expect(PostHog as unknown as jest.Mock).not.toHaveBeenCalled();
    expect(Sentry.init).not.toHaveBeenCalled();
    expect(Sentry.addBreadcrumb).not.toHaveBeenCalled();
    expect(Sentry.captureException).not.toHaveBeenCalled();
    expect(getAnonId()).toBeNull(); // no install ID without consent
  });
});
