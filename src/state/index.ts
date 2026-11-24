import { useSyncExternalStore } from 'react';

import { clearAnonId, clearDiagnostics, ev } from '../analytics';
import { useCustomWordsStore } from './useCustomWordsStore';
import { useGameStore } from './useGameStore';
import { useHistoryStore } from './useHistoryStore';
import { usePlayersStore } from './usePlayersStore';
import { useSettingsStore } from './useSettingsStore';
import { useSetupStore } from './useSetupStore';
import { useStatsStore } from './useStatsStore';

export * from './useSettingsStore';
export * from './usePlayersStore';
export * from './useSetupStore';
export * from './useCustomWordsStore';
export * from './useHistoryStore';
export * from './useStatsStore';
export * from './useGameStore';
export * from './reviewPrompt';

const persistedStores = [
  useSettingsStore,
  usePlayersStore,
  useSetupStore,
  useCustomWordsStore,
  useHistoryStore,
  useStatsStore,
];

function allHydrated(): boolean {
  return persistedStores.every((s) => s.persist.hasHydrated());
}

function subscribeHydration(onChange: () => void): () => void {
  const unsubs = persistedStores.map((s) => s.persist.onFinishHydration(onChange));
  return () => unsubs.forEach((u) => u());
}

/** True once every persisted store has rehydrated from AsyncStorage. */
export function useHydrated(): boolean {
  return useSyncExternalStore(subscribeHydration, allHydrated, () => false);
}

/**
 * Clears all persisted data (players, setup, custom words, history, stats, sound/haptics/
 * analytics consent and the anonymous install ID) and any game in progress. Keeps language and onboarding state.
 */
export function resetAllData(): void {
  useGameStore.getState().endGame({ report: false });
  usePlayersStore.getState().reset();
  useSetupStore.getState().reset();
  useCustomWordsStore.getState().reset();
  useHistoryStore.getState().reset();
  useStatsStore.getState().reset();
  useSettingsStore.getState().resetAll();
  clearDiagnostics();
  void clearAnonId();
  try {
    ev.dataReset();
  } catch {
    // ignore
  }
}
