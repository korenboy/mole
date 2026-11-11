import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { ev, ScreenBoundary } from '@/analytics';
import { haptic } from '@/audio';
import { AppText, Button, ConfirmDialog, Icon, Logo, Screen, onboardingClock } from '@/components';
import type { Lang } from '@/engine';
import { LANGUAGE_NATIVE_NAME } from '@/config/languages';
import { getDeviceLanguage } from '@/i18n';
import { changeLanguage } from '@/i18n/language';
import { reloadForDirection } from '@/i18n/rtl';
import { useSettingsStore } from '@/state';
import { colors, MIN_TARGET, radii, spacing } from '@/theme';

const OPTIONS: Lang[] = ['he', 'en'];

export default function LanguageScreen() {
  const { t } = useTranslation();
  const saved = useSettingsStore((s) => s.language);
  const [selected, setSelected] = useState<Lang>(() => saved ?? getDeviceLanguage());
  const [busy, setBusy] = useState(false);
  const [restartNeeded, setRestartNeeded] = useState(false);

  useEffect(() => {
    onboardingClock.startedAt = Date.now();
    ev.onboardingStarted();
  }, []);

  const onContinue = async () => {
    if (busy) return;
    setBusy(true);
    useSettingsStore.getState().setLanguage(selected);
    const { needsReload } = await changeLanguage(selected, 'onboarding');
    if (!needsReload) {
      router.replace('/onboarding/tutorial');
      return;
    }
    // Give the persisted store a moment to flush before the app reloads.
    await new Promise((r) => setTimeout(r, 250));
    const result = await reloadForDirection(selected);
    if (result === 'manual-restart-needed') {
      ev.errorShown({ screen: 'onboarding_language', code: 'reload_failed' });
      setRestartNeeded(true);
      setBusy(false);
    }
  };

  return (
    <ScreenBoundary screen="onboarding_language">
      <Screen scroll contentStyle={styles.content}>
        <View style={styles.top}>
          <Logo size={120} />
          <AppText variant="title" center>
            {t('onboarding.language.title')}
          </AppText>
          <AppText variant="caption" center>
            {t('onboarding.language.subtitle')}
          </AppText>
        </View>
        <View style={styles.options} accessibilityRole="radiogroup">
          {OPTIONS.map((lang) => {
            const on = selected === lang;
            return (
              <Pressable
                key={lang}
                disabled={busy}
                onPress={() => {
                  haptic('selection');
                  setSelected(lang);
                }}
                accessibilityRole="radio"
                accessibilityState={{ checked: on }}
                accessibilityLabel={LANGUAGE_NATIVE_NAME[lang]}
                style={[styles.option, on && styles.optionOn]}
              >
                <AppText variant="title" style={styles.optionText}>
                  {LANGUAGE_NATIVE_NAME[lang]}
                </AppText>
                {on ? <Icon name="check" color={colors.amber} size={28} /> : null}
              </Pressable>
            );
          })}
        </View>
        <View style={styles.bottom}>
          {busy && !restartNeeded ? (
            <AppText variant="caption" center>
              {t('onboarding.language.switching')}
            </AppText>
          ) : null}
          <Button
            label={t('onboarding.language.continue')}
            onPress={() => void onContinue()}
            disabled={busy}
          />
        </View>
        <ConfirmDialog
          visible={restartNeeded}
          title={t('onboarding.language.restartTitle')}
          message={t('onboarding.language.restartMessage')}
          confirmLabel={t('common.ok')}
          hideCancel
          onConfirm={() => setRestartNeeded(false)}
          onCancel={() => setRestartNeeded(false)}
        />
      </Screen>
    </ScreenBoundary>
  );
}

const styles = StyleSheet.create({
  content: { justifyContent: 'space-between', gap: spacing.xl, paddingTop: spacing.xl },
  top: { alignItems: 'center', gap: spacing.sm },
  options: { gap: spacing.md },
  option: {
    minHeight: 76,
    borderRadius: radii.lg,
    borderWidth: 2,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.xl,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  optionOn: { borderColor: colors.amber, backgroundColor: colors.raised },
  optionText: { minHeight: MIN_TARGET - 12 },
  bottom: { gap: spacing.md },
});
