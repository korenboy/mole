import { Redirect } from 'expo-router';

import { shouldAskConsent } from '@/config/consent';
import { useSettingsStore } from '@/state';

export default function Index() {
  const language = useSettingsStore((s) => s.language);
  const onboardingCompleted = useSettingsStore((s) => s.onboardingCompleted);
  const consentAsked = useSettingsStore((s) => s.analyticsConsentAsked);
  if (!language) return <Redirect href="/onboarding/language" />;
  // Language chosen but tutorial unfinished (e.g. app restarted to switch direction).
  if (!onboardingCompleted) return <Redirect href="/onboarding/tutorial" />;
  // Analytics and crash reports are opt-in: ask once, before the first game.
  if (shouldAskConsent(consentAsked)) return <Redirect href="/onboarding/consent" />;
  return <Redirect href="/home" />;
}
