import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import type { Lang } from '../engine';
import { createPersistStorage } from '../storage';
import { makeId } from './ids';

interface SettingsData {
  language: Lang | null;
  onboardingCompleted: boolean;
  soundEnabled: boolean;
  hapticsEnabled: boolean;
  analyticsEnabled: boolean;
  installId: string;
  firstOpenAt: number;
}

interface SettingsActions {
  setLanguage: (language: Lang) => void;
  completeOnboarding: () => void;
  setSoundEnabled: (enabled: boolean) => void;
  setHapticsEnabled: (enabled: boolean) => void;
  setAnalyticsEnabled: (enabled: boolean) => void;
  /** Resets sound/haptics to defaults. Keeps language, onboarding, analytics opt-out, installId, firstOpenAt. */
  resetAll: () => void;
}

export type SettingsState = SettingsData & SettingsActions;

const DEFAULT_PREFS = { soundEnabled: true, hapticsEnabled: true, analyticsEnabled: true };

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set) => ({
      language: null,
      onboardingCompleted: false,
      ...DEFAULT_PREFS,
      installId: makeId(),
      firstOpenAt: Date.now(),
      setLanguage: (language) => set({ language }),
      completeOnboarding: () => set({ onboardingCompleted: true }),
      setSoundEnabled: (soundEnabled) => set({ soundEnabled }),
      setHapticsEnabled: (hapticsEnabled) => set({ hapticsEnabled }),
      setAnalyticsEnabled: (analyticsEnabled) => set({ analyticsEnabled }),
      resetAll: () => set({ soundEnabled: true, hapticsEnabled: true }),
    }),
    {
      name: 'mole.settings',
      version: 1,
      storage: createJSONStorage(() => createPersistStorage('settings')),
      partialize: (s): SettingsData => ({
        language: s.language,
        onboardingCompleted: s.onboardingCompleted,
        soundEnabled: s.soundEnabled,
        hapticsEnabled: s.hapticsEnabled,
        analyticsEnabled: s.analyticsEnabled,
        installId: s.installId,
        firstOpenAt: s.firstOpenAt,
      }),
    },
  ),
);
