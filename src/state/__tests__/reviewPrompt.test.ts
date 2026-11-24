import AsyncStorage from '@react-native-async-storage/async-storage';
import * as StoreReview from 'expo-store-review';

import { REVIEW_PROMPTED_KEY, REVIEW_ROUNDS_KEY } from '../../config/links';
import {
  REVIEW_ROUNDS_THRESHOLD,
  getCompletedRounds,
  maybeRequestReview,
  recordRoundCompleted,
} from '../reviewPrompt';

/* eslint-disable @typescript-eslint/no-require-imports */
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('expo-store-review', () => ({
  isAvailableAsync: jest.fn(),
  requestReview: jest.fn(),
}));
jest.mock('../../analytics', () => ({ ev: { reviewPromptShown: jest.fn() } }));

const isAvailable = StoreReview.isAvailableAsync as jest.Mock;
const request = StoreReview.requestReview as jest.Mock;

async function rounds(n: number): Promise<void> {
  for (let i = 0; i < n; i++) await recordRoundCompleted();
}

describe('review prompt', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
    isAvailable.mockReset().mockResolvedValue(true);
    request.mockReset().mockResolvedValue(undefined);
  });

  describe('round counter', () => {
    it('starts at 0 and counts each completed round', async () => {
      expect(await getCompletedRounds()).toBe(0);
      await rounds(2);
      expect(await getCompletedRounds()).toBe(2);
    });

    it('persists in storage, so it survives a new session', async () => {
      await rounds(2);
      expect(await AsyncStorage.getItem(REVIEW_ROUNDS_KEY)).toBe('2');
      await recordRoundCompleted();
      expect(await AsyncStorage.getItem(REVIEW_ROUNDS_KEY)).toBe('3');
    });

    it('does not lose increments fired without awaiting', async () => {
      void recordRoundCompleted();
      void recordRoundCompleted();
      void recordRoundCompleted();
      expect(await getCompletedRounds()).toBe(3);
    });

    it('treats a corrupt stored value as 0', async () => {
      await AsyncStorage.setItem(REVIEW_ROUNDS_KEY, 'abc');
      expect(await getCompletedRounds()).toBe(0);
      await recordRoundCompleted();
      expect(await getCompletedRounds()).toBe(1);
    });
  });

  describe('ask only once', () => {
    it('does not ask before the threshold', async () => {
      await rounds(REVIEW_ROUNDS_THRESHOLD - 1);
      await maybeRequestReview();
      expect(isAvailable).not.toHaveBeenCalled();
      expect(request).not.toHaveBeenCalled();
    });

    it('asks after the 3rd round and stores the flag', async () => {
      await rounds(REVIEW_ROUNDS_THRESHOLD);
      await maybeRequestReview();
      expect(request).toHaveBeenCalledTimes(1);
      expect(await AsyncStorage.getItem(REVIEW_PROMPTED_KEY)).toBe('true');
    });

    it('never asks again, even after more rounds', async () => {
      await rounds(REVIEW_ROUNDS_THRESHOLD);
      await maybeRequestReview();
      await rounds(5);
      await maybeRequestReview();
      expect(request).toHaveBeenCalledTimes(1);
    });

    it('never asks when the flag is already set (e.g. from an older version)', async () => {
      await AsyncStorage.setItem(REVIEW_PROMPTED_KEY, 'true');
      await rounds(REVIEW_ROUNDS_THRESHOLD);
      await maybeRequestReview();
      expect(request).not.toHaveBeenCalled();
    });

    it('stores the flag before asking, so a silent system dialog is not retried', async () => {
      request.mockRejectedValueOnce(new Error('no dialog'));
      await rounds(REVIEW_ROUNDS_THRESHOLD);
      await maybeRequestReview();
      await maybeRequestReview();
      expect(request).toHaveBeenCalledTimes(1);
      expect(await AsyncStorage.getItem(REVIEW_PROMPTED_KEY)).toBe('true');
    });

    it('checks availability first and neither asks nor sets the flag when unavailable', async () => {
      isAvailable.mockResolvedValue(false);
      await rounds(REVIEW_ROUNDS_THRESHOLD);
      await maybeRequestReview();
      expect(request).not.toHaveBeenCalled();
      expect(await AsyncStorage.getItem(REVIEW_PROMPTED_KEY)).toBeNull();
    });

    it('asks once when called twice at the same time', async () => {
      await rounds(REVIEW_ROUNDS_THRESHOLD);
      await Promise.all([maybeRequestReview(), maybeRequestReview()]);
      expect(request).toHaveBeenCalledTimes(1);
    });
  });
});
