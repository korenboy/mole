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
  /** Opt-in: false until the user explicitly agrees (analytics + crash reports share this one switch). */
  analyticsEnabled: boolean;
  /** True once the user has answered the consent prompt (either way) or flipped the switch. */
  analyticsConsentAsked: boolean;
  installId: string;
  firstOpenAt: number;
}

interface SettingsActions {
  setLanguage: (language: Lang) => void;
  completeOnboarding: () => void;
  setSoundEnabled: (enabled: boolean) => void;
  setHapticsEnabled: (enabled: boolean) => void;
  setAnalyticsEnabled: (enabled: boolean) => void;
  /** Resets sound/haptics to defaults and returns analytics consent to the unanswered (off) state. Keeps language, onboarding, installId, firstOpenAt. */
  resetAll: () => void;
}

export type SettingsState = SettingsData & SettingsActions;

const DEFAULT_PREFS = { soundEnabled: true, hapticsEnabled: true };
const DEFAULT_CONSENT = { analyticsEnabled: false, analyticsConsentAsked: false };

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set) => ({
      language: null,
      onboardingCompleted: false,
      ...DEFAULT_PREFS,
      ...DEFAULT_CONSENT,
      installId: makeId(),
      firstOpenAt: Date.now(),
      setLanguage: (language) => set({ language }),
      completeOnboarding: () => set({ onboardingCompleted: true }),
      setSoundEnabled: (soundEnabled) => set({ soundEnabled }),
      setHapticsEnabled: (hapticsEnabled) => set({ hapticsEnabled }),
      setAnalyticsEnabled: (analyticsEnabled) =>
        set({ analyticsEnabled, analyticsConsentAsked: true }),
      resetAll: () => set({ ...DEFAULT_PREFS, ...DEFAULT_CONSENT }),
    }),
    {
      name: 'mole.settings',
      version: 2,
      // v1 had analytics on by default (opt-out). Nobody agreed explicitly, so everyone is asked once.
      migrate: (persisted) => ({
        ...(persisted as Partial<SettingsData>),
        ...DEFAULT_CONSENT,
      }),
      storage: createJSONStorage(() => createPersistStorage('settings')),
      partialize: (s): SettingsData => ({
        language: s.language,
        onboardingCompleted: s.onboardingCompleted,
        soundEnabled: s.soundEnabled,
        hapticsEnabled: s.hapticsEnabled,
        analyticsEnabled: s.analyticsEnabled,
        analyticsConsentAsked: s.analyticsConsentAsked,
        installId: s.installId,
        firstOpenAt: s.firstOpenAt,
      }),
    },
  ),
);
