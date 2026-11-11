import AsyncStorage from '@react-native-async-storage/async-storage';
import * as StoreReview from 'expo-store-review';

import { ev } from '@/analytics';
import { REVIEW_PROMPTED_KEY } from '@/config/links';

/** Asks for an App Store review at most once ever (guarded by AsyncStorage). */
export async function maybeAutoReview(roundsPlayed: number): Promise<void> {
  if (roundsPlayed < 3) return;
  try {
    if ((await AsyncStorage.getItem(REVIEW_PROMPTED_KEY)) === 'true') return;
    if (!(await StoreReview.isAvailableAsync())) return;
    await AsyncStorage.setItem(REVIEW_PROMPTED_KEY, 'true');
    ev.reviewPromptShown({ source: 'auto' });
    await StoreReview.requestReview();
  } catch {
    // never block the UI on a review prompt
  }
}
