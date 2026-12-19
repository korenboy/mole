import { useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { ev, ScreenBoundary } from '@/analytics';
import {
  AppText,
  Button,
  ConfirmDialog,
  Icon,
  Logo,
  Screen,
  Stamp,
  useTapGuard,
} from '@/components';
import { FIRST_LAUNCH_HINT_KEY } from '@/config/links';
import { colors, spacing } from '@/theme';

export default function Home() {
  const { t } = useTranslation();
  const { height } = useWindowDimensions();
  const { tap } = useTapGuard(800);
  const [hintVisible, setHintVisible] = useState(false);

  const openSetup = () => {
    ev.homeNewGame();
    router.push('/setup');
  };

  const onNewGame = async () => {
    let shown = false;
    try {
      shown = (await AsyncStorage.getItem(FIRST_LAUNCH_HINT_KEY)) === '1';
    } catch {
      shown = true; // storage unavailable: never block the player
    }
    if (shown) return openSetup();
    // Persist on show (not on dismiss) so the event fires once per install even if the app is killed.
    AsyncStorage.setItem(FIRST_LAUNCH_HINT_KEY, '1').catch(() => {});
    ev.firstLaunchHintShown();
    setHintVisible(true);
  };

  // Backdrop tap / Android back only close the hint.
  const closeHint = () => setHintVisible(false);

  // "Got it": close, then navigate once the iOS modal has finished dismissing.
  const confirmHint = () =>
    tap(() => {
      setHintVisible(false);
      setTimeout(openSetup, 350);
    });

  const logoSize = Math.max(110, Math.min(190, height * 0.22));
  return (
    <ScreenBoundary screen="home">
      <Screen scroll contentStyle={styles.content}>
        <View style={styles.hero}>
          <Logo size={logoSize} />
          <AppText variant="display" center>
            {t('common.appName')}
          </AppText>
          <AppText variant="body" color="muted" center>
            {t('home.tagline')}
          </AppText>
          <View style={styles.stamp}>
            <Stamp text={t('reveal.stamp')} color={colors.accent} silent />
          </View>
        </View>
        <View style={styles.buttons}>
          <Button
            label={t('home.newGame')}
            analyticsId="new_game"
            accessibilityHint={t('a11y.newGameHint')}
            onPress={() => tap(() => void onNewGame())}
          />
          <Button
            label={t('home.howTo')}
            variant="secondary"
            analyticsId="how_to_play"
            icon={<Icon name="question" size={20} />}
            onPress={() => router.push('/howto?source=home')}
          />
          <View style={styles.row}>
            <Button
              label={t('home.stats')}
              variant="secondary"
              analyticsId="stats"
              style={styles.half}
              icon={<Icon name="chart" size={20} />}
              onPress={() => router.push('/stats')}
            />
            <Button
              label={t('home.settings')}
              variant="secondary"
              analyticsId="settings"
              style={styles.half}
              icon={<Icon name="gear" size={20} />}
              onPress={() => router.push('/settings')}
            />
          </View>
        </View>
        <ConfirmDialog
          visible={hintVisible}
          title={t('home.hintTitle')}
          message={t('home.hintMessage')}
          confirmLabel={t('home.hintOk')}
          hideCancel
          onCancel={closeHint}
          onConfirm={confirmHint}
        />
      </Screen>
    </ScreenBoundary>
  );
}

const styles = StyleSheet.create({
  content: { justifyContent: 'space-between', gap: spacing.xl, paddingTop: spacing.xl },
  hero: { alignItems: 'center', gap: spacing.sm },
  stamp: { marginTop: spacing.md, alignItems: 'center' },
  buttons: { gap: spacing.md },
  row: { flexDirection: 'row', gap: spacing.md },
  half: { flex: 1, paddingHorizontal: spacing.md },
});
