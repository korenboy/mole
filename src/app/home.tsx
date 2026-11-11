import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { ev, ScreenBoundary } from '@/analytics';
import { AppText, Button, Icon, Logo, Screen, Stamp } from '@/components';
import { colors, spacing } from '@/theme';

export default function Home() {
  const { t } = useTranslation();
  const { height } = useWindowDimensions();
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
            onPress={() => {
              ev.homeNewGame();
              router.push('/setup');
            }}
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
