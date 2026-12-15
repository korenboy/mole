import { useState } from 'react';
import { Linking, Pressable, StyleSheet, View } from 'react-native';
import * as Application from 'expo-application';
import * as Clipboard from 'expo-clipboard';
import Constants from 'expo-constants';
import { router } from 'expo-router';
import * as StoreReview from 'expo-store-review';
import * as WebBrowser from 'expo-web-browser';
import { useTranslation } from 'react-i18next';

import { ev, getAnonymousId, ScreenBoundary, type ButtonId } from '@/analytics';
import {
  AppText,
  Card,
  ConfirmDialog,
  Header,
  ListRow,
  Screen,
  SectionTitle,
  SegmentedControl,
  SwitchRow,
  useToast,
} from '@/components';
import { LANGUAGE_NATIVE_NAME } from '@/config/languages';
import { PRIVACY_URL, SUPPORT_EMAIL, supportMailto } from '@/config/links';
import type { Lang } from '@/engine';
import { changeLanguage } from '@/i18n/language';
import { reloadForDirection } from '@/i18n/rtl';
import { resetAllData, useSettingsStore } from '@/state';
import { spacing } from '@/theme';

const press = (button: ButtonId) => ev.buttonPressed({ button, screen: 'settings' });

export default function Settings() {
  const { t } = useTranslation();
  const language = useSettingsStore((s) => s.language) ?? 'en';
  const soundEnabled = useSettingsStore((s) => s.soundEnabled);
  const hapticsEnabled = useSettingsStore((s) => s.hapticsEnabled);
  const analyticsEnabled = useSettingsStore((s) => s.analyticsEnabled);
  const [pendingLang, setPendingLang] = useState<Lang | null>(null);
  const [manualRestart, setManualRestart] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [showToast, toast] = useToast();

  /** Opens the mail app; if none can handle mailto:, copies the address and tells the user. */
  const contactSupport = async (appVersion: string) => {
    try {
      const url = supportMailto(t('settings.supportSubject', { version: appVersion }));
      // No canOpenURL pre-check: on iOS it needs a LSApplicationQueriesSchemes entry. openURL rejects when nothing handles mailto:.
      await Linking.openURL(url);
    } catch {
      ev.errorShown({ screen: 'settings', code: 'mailto_failed' });
      try {
        await Clipboard.setStringAsync(SUPPORT_EMAIL);
        showToast(t('settings.supportCopied'));
      } catch {
        // Nothing more we can do; the address is also in the store listing.
      }
    }
  };
  const anonId = getAnonymousId();

  const version = Application.nativeApplicationVersion ?? Constants.expoConfig?.version ?? '1.0.0';
  const build = Application.nativeBuildVersion ?? '1';

  const onLanguage = async (lang: Lang) => {
    useSettingsStore.getState().setLanguage(lang);
    ev.settingsChanged({ key: 'language', enabled: lang === 'he' });
    const { needsReload } = await changeLanguage(lang, 'settings');
    if (needsReload) setPendingLang(lang);
  };

  const restart = async () => {
    const lang = pendingLang;
    setPendingLang(null);
    if (!lang) return;
    await new Promise((r) => setTimeout(r, 250));
    const result = await reloadForDirection(lang);
    if (result === 'manual-restart-needed') {
      ev.errorShown({ screen: 'settings', code: 'reload_failed' });
      setManualRestart(true);
    }
  };

  const copyAnonId = async () => {
    if (!anonId) return;
    try {
      await Clipboard.setStringAsync(anonId);
      showToast(t('settings.anonIdCopied'));
    } catch {
      // ignore
    }
  };

  const rate = async () => {
    press('rate_app');
    try {
      ev.reviewPromptShown({ source: 'settings' });
      if (await StoreReview.isAvailableAsync()) {
        await StoreReview.requestReview();
        return;
      }
      const url = StoreReview.storeUrl();
      if (url) await Linking.openURL(url);
    } catch {
      // ignore
    }
  };

  return (
    <ScreenBoundary screen="settings">
      <Screen scroll>
        <Header title={t('settings.title')} />

        <SectionTitle title={t('settings.sectionGeneral')} />
        <Card style={styles.card}>
          <AppText variant="body" style={styles.label}>
            {t('settings.language')}
          </AppText>
          <SegmentedControl<Lang>
            value={language}
            options={[
              { value: 'he', label: LANGUAGE_NATIVE_NAME.he },
              { value: 'en', label: LANGUAGE_NATIVE_NAME.en },
            ]}
            onChange={(l) => void onLanguage(l)}
          />
          <SwitchRow
            label={t('settings.sound')}
            value={soundEnabled}
            onValueChange={(v) => {
              useSettingsStore.getState().setSoundEnabled(v);
              ev.settingsChanged({ key: 'sound', enabled: v });
            }}
          />
          <SwitchRow
            label={t('settings.haptics')}
            value={hapticsEnabled}
            onValueChange={(v) => {
              useSettingsStore.getState().setHapticsEnabled(v);
              ev.settingsChanged({ key: 'haptics', enabled: v });
            }}
          />
          <SwitchRow
            label={t('settings.analytics')}
            description={t('settings.analyticsDisclosure')}
            value={analyticsEnabled}
            onValueChange={(v) => {
              // Apply first (the root layout subscription calls setAnalyticsEnabled synchronously),
              // so opting out sends nothing and opting back in records the change.
              useSettingsStore.getState().setAnalyticsEnabled(v);
              ev.settingsChanged({ key: 'analytics', enabled: v });
            }}
          />
        </Card>

        <View style={styles.gap} />
        <SectionTitle title={t('settings.sectionHelp')} />
        <Card style={styles.card}>
          <ListRow
            label={t('settings.howTo')}
            icon="question"
            showChevron
            onPress={() => router.push('/howto?source=settings')}
          />
          <ListRow
            label={t('settings.customWords')}
            icon="plus"
            showChevron
            onPress={() => {
              press('custom_words');
              router.push('/custom-words');
            }}
          />
          <ListRow
            label={t('settings.privacy')}
            icon="eye"
            showChevron
            onPress={() => {
              press('privacy_policy');
              void WebBrowser.openBrowserAsync(PRIVACY_URL);
            }}
          />
          <ListRow
            label={t('settings.support')}
            icon="user"
            showChevron
            onPress={() => {
              press('support_email');
              void contactSupport(version);
            }}
          />
          <ListRow
            label={t('settings.rate')}
            icon="check"
            showChevron
            onPress={() => void rate()}
          />
          {__DEV__ ? (
            <ListRow
              label={t('settings.diagnostics')}
              icon="gear"
              showChevron
              onPress={() => {
                press('diagnostics');
                router.push('/debug');
              }}
            />
          ) : null}
        </Card>

        <View style={styles.gap} />
        <SectionTitle title={t('settings.sectionData')} />
        <Card style={styles.card}>
          <ListRow
            label={t('settings.reset')}
            icon="trash"
            destructive
            onPress={() => setConfirmReset(true)}
          />
        </Card>

        <View style={styles.about}>
          <AppText variant="subheading" center>
            {t('common.appName')}
          </AppText>
          <AppText variant="caption" center>
            {t('settings.version', { version, build })}
          </AppText>
          <AppText variant="caption" center>
            {t('settings.madeBy')}
          </AppText>
          {anonId ? (
            <Pressable
              onPress={() => void copyAnonId()}
              accessibilityRole="button"
              accessibilityLabel={t('settings.anonId', { id: anonId.slice(0, 8) })}
              accessibilityHint={t('settings.anonIdHint')}
              hitSlop={8}
            >
              <AppText variant="caption" center>
                {t('settings.anonId', { id: anonId.slice(0, 8) })}
              </AppText>
            </Pressable>
          ) : null}
        </View>

        <ConfirmDialog
          visible={pendingLang !== null}
          title={t('settings.restartTitle')}
          message={t('settings.restartMessage')}
          confirmLabel={t('settings.restartConfirm')}
          cancelLabel={t('common.cancel')}
          onCancel={() => setPendingLang(null)}
          onConfirm={() => void restart()}
        />
        <ConfirmDialog
          visible={manualRestart}
          title={t('settings.restartTitle')}
          message={t('settings.restartManual')}
          confirmLabel={t('common.ok')}
          hideCancel
          onCancel={() => setManualRestart(false)}
          onConfirm={() => setManualRestart(false)}
        />
        <ConfirmDialog
          visible={confirmReset}
          title={t('settings.resetTitle')}
          message={t('settings.resetMessage')}
          confirmLabel={t('settings.resetConfirm')}
          destructive
          onCancel={() => setConfirmReset(false)}
          onConfirm={() => {
            press('reset_data');
            setConfirmReset(false);
            resetAllData();
            // Consent was reset too (off, unanswered): ask again right away.
            router.replace('/onboarding/consent');
          }}
        />
        {toast}
      </Screen>
    </ScreenBoundary>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.sm },
  label: { marginBottom: spacing.xs },
  gap: { height: spacing.xl },
  about: { alignItems: 'center', gap: spacing.xs, paddingVertical: spacing.xxl },
});
