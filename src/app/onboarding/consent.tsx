import { StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { ScreenBoundary } from '@/analytics';
import { AppText, Button, Logo, Screen } from '@/components';
import { useSettingsStore } from '@/state';
import { spacing } from '@/theme';

/**
 * First-run consent for anonymous usage stats and crash reports (opt-in). The two buttons share
 * the same variant, size and weight on purpose: neither answer is nudged. Until a button is
 * pressed nothing is created or sent (see src/analytics/track.ts).
 */
export default function ConsentScreen() {
  const { t } = useTranslation();

  const choose = (agree: boolean) => {
    // The root layout subscription applies the choice to PostHog / Sentry synchronously.
    useSettingsStore.getState().setAnalyticsEnabled(agree);
    router.replace('/home');
  };

  return (
    <ScreenBoundary screen="onboarding_consent">
      <Screen scroll contentStyle={styles.content}>
        <View style={styles.top}>
          <Logo size={96} />
          <AppText variant="title" center>
            {t('onboarding.consent.title')}
          </AppText>
          <AppText variant="body" center>
            {t('onboarding.consent.body')}
          </AppText>
          <AppText variant="caption" center>
            {t('onboarding.consent.note')}
          </AppText>
        </View>
        <View style={styles.bottom}>
          <Button
            variant="secondary"
            label={t('onboarding.consent.accept')}
            onPress={() => choose(true)}
          />
          <Button
            variant="secondary"
            label={t('onboarding.consent.decline')}
            onPress={() => choose(false)}
          />
        </View>
      </Screen>
    </ScreenBoundary>
  );
}

const styles = StyleSheet.create({
  content: { justifyContent: 'space-between', gap: spacing.xl, paddingTop: spacing.xl },
  top: { alignItems: 'center', gap: spacing.md },
  bottom: { gap: spacing.md },
});
