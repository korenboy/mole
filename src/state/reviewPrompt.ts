import AsyncStorage from '@react-native-async-storage/async-storage';
import * as StoreReview from 'expo-store-review';

import { ev } from '../analytics';
import { REVIEW_PROMPTED_KEY, REVIEW_ROUNDS_KEY } from '../config/links';

/** Completed rounds (across sessions) after which the review prompt is requested once. */
export const REVIEW_ROUNDS_THRESHOLD = 3;

/** Counter writes run strictly in call order, so the scoreboard always reads the latest count. */
let pendingWrites: Promise<void> = Promise.resolve();
let requestInFlight = false;

/** Adds one completed round to the persisted counter (local storage only, never network). */
export function recordRoundCompleted(): Promise<void> {
  pendingWrites = pendingWrites
    .then(async () => {
      const current = Number(await AsyncStorage.getItem(REVIEW_ROUNDS_KEY));
      const next = (Number.isFinite(current) && current > 0 ? current : 0) + 1;
      await AsyncStorage.setItem(REVIEW_ROUNDS_KEY, String(next));
    })
    .catch(() => {});
  return pendingWrites;
}

export async function getCompletedRounds(): Promise<number> {
  await pendingWrites;
  try {
    const n = Number(await AsyncStorage.getItem(REVIEW_ROUNDS_KEY));
    return Number.isFinite(n) && n > 0 ? n : 0;
  } catch {
    return 0;
  }
}

/**
 * Requests the system review dialog at most once ever: only when the persisted round count has
 * reached the threshold, the system says it is available, and the persisted flag is unset. The
 * flag is stored before asking, so it never asks again even if the system shows nothing.
 * Call only from the scoreboard, never mid-game.
 */
export async function maybeRequestReview(): Promise<void> {
  if (requestInFlight) return;
  requestInFlight = true;
  try {
    if ((await getCompletedRounds()) < REVIEW_ROUNDS_THRESHOLD) return;
    if ((await AsyncStorage.getItem(REVIEW_PROMPTED_KEY)) === 'true') return;
    if (!(await StoreReview.isAvailableAsync())) return;
    await AsyncStorage.setItem(REVIEW_PROMPTED_KEY, 'true');
    ev.reviewPromptShown({ source: 'auto' });
    await StoreReview.requestReview();
  } catch {
    // never block the UI on a review prompt
  } finally {
    requestInFlight = false;
  }
}
