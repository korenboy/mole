import { useEffect } from 'react';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { ev, ScreenBoundary } from '@/analytics';
import { Screen, Tutorial, onboardingClock } from '@/components';
import { useSettingsStore } from '@/state';

export default function OnboardingTutorial() {
  const { t } = useTranslation();

  useEffect(() => {
    if (!onboardingClock.startedAt) onboardingClock.startedAt = Date.now();
    ev.howtoOpened({ source: 'onboarding' });
  }, []);

  const finish = () => {
    ev.onboardingCompleted({
      duration_s: Math.round((Date.now() - (onboardingClock.startedAt || Date.now())) / 1000),
    });
    useSettingsStore.getState().completeOnboarding();
    router.replace('/onboarding/consent');
  };

  return (
    <ScreenBoundary screen="onboarding_tutorial">
      <Screen>
        <Tutorial
          doneLabel={t('onboarding.tutorial.done')}
          onSlideViewed={(i) => ev.onboardingSlideViewed({ slide_index: i })}
          onSkip={(i) => {
            ev.onboardingSkipped({ slide_index: i });
            useSettingsStore.getState().completeOnboarding();
            router.replace('/onboarding/consent');
          }}
          onDone={finish}
        />
      </Screen>
    </ScreenBoundary>
  );
}
