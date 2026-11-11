import { Redirect } from 'expo-router';

import { useSettingsStore } from '@/state';

export default function Index() {
  const language = useSettingsStore((s) => s.language);
  const onboardingCompleted = useSettingsStore((s) => s.onboardingCompleted);
  if (!language) return <Redirect href="/onboarding/language" />;
  // Language chosen but tutorial unfinished (e.g. app restarted to switch direction).
  if (!onboardingCompleted) return <Redirect href="/onboarding/tutorial" />;
  return <Redirect href="/home" />;
}
