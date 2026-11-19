import { useEffect } from 'react';
import { StyleSheet } from 'react-native';
import Animated, { FadeIn, FadeInDown, ZoomIn } from 'react-native-reanimated';
import { useTranslation } from 'react-i18next';

import { ScreenBoundary } from '@/analytics';
import { haptic, playSound } from '@/audio';
import {
  AppText,
  Button,
  Card,
  Icon,
  Screen,
  Stamp,
  useGamePhaseGuard,
  useTapGuard,
} from '@/components';
import { SCORING, type CategoryId } from '@/engine';
import { useGameStore } from '@/state';
import { colors, spacing } from '@/theme';
import { getCategoryName } from '@/words';

export default function Result() {
  const { t } = useTranslation();
  const { ok } = useGamePhaseGuard('result');
  const settings = useGameStore((s) => s.settings);
  const round = useGameStore((s) => s.round);
  const lastResult = useGameStore((s) => s.lastResult);
  const pending = useGameStore((s) => s.pendingLastChance);
  const vote = useGameStore((s) => s.vote);
  const { tap } = useTapGuard(600);

  useEffect(() => {
    if (!ok) return;
    if (pending) {
      haptic('warning');
      playSound('stamp');
    } else if (lastResult) {
      haptic('success');
    }
  }, [ok, pending, lastResult]);

  if (!ok || !settings || !round) return <Screen>{null}</Screen>;

  const names = settings.playerNames;
  const spies = round.spyIndices.map((i) => names[i] ?? '');
  const category =
    round.word.categoryId === 'custom'
      ? t('customWords.title')
      : getCategoryName(round.word.categoryId as CategoryId, settings.language);
  const caughtName = vote?.kind === 'player' ? (names[vote.playerIndex] ?? '') : '';

  return (
    <ScreenBoundary screen="result">
      <Screen
        scroll
        contentStyle={styles.content}
        footer={
          pending ? (
            <Button
              label={t('result.lastChance')}
              onPress={() => tap(() => useGameStore.getState().openLastChance())}
            />
          ) : (
            <Button
              label={t('result.scoreboard')}
              onPress={() => tap(() => useGameStore.getState().goToScoreboard())}
            />
          )
        }
      >
        <AppText variant="title" center>
          {t('result.title')}
        </AppText>

        {pending ? (
          <Animated.View entering={ZoomIn.delay(200).springify()} style={styles.caught}>
            <Stamp text={caughtName} />
            <AppText variant="heading" center>
              {t('result.caught', { name: caughtName })}
            </AppText>
            <AppText variant="body" color="muted" center>
              {t('result.caughtSub')}
            </AppText>
          </Animated.View>
        ) : (
          <>
            <Card style={styles.spies}>
              {spies.length === 0 ? (
                <Animated.View entering={FadeIn.delay(300)} style={styles.center}>
                  <Icon name="check" size={36} color={colors.success} />
                  <AppText variant="heading" center>
                    {t('result.noMole')}
                  </AppText>
                </Animated.View>
              ) : (
                <>
                  <AppText variant="label" center>
                    {t('result.moleWas', { count: spies.length })}
                  </AppText>
                  {spies.map((n, i) => (
                    <Animated.View
                      key={`${n}-${i}`}
                      entering={FadeInDown.delay(400 + i * 500).springify()}
                    >
                      <AppText
                        variant="display"
                        color="accent"
                        center
                        numberOfLines={2}
                        adjustsFontSizeToFit
                      >
                        {n}
                      </AppText>
                    </Animated.View>
                  ))}
                </>
              )}
            </Card>
            <Animated.View entering={FadeIn.delay(900 + spies.length * 400)}>
              <Card raised style={styles.center}>
                <AppText variant="label">{t('result.wordWas')}</AppText>
                <AppText variant="title" center>
                  {round.word.text}
                </AppText>
                <AppText variant="caption">{t('result.category', { category })}</AppText>
              </Card>
            </Animated.View>
            {lastResult ? (
              <Animated.View
                entering={FadeIn.delay(1300 + spies.length * 400)}
                style={styles.outcome}
              >
                <AppText variant="heading" center color="amber">
                  {t(`outcomes.${lastResult.outcome}.title`)}
                </AppText>
                <AppText variant="body" color="muted" center>
                  {t(
                    lastResult.outcome === 'spy_caught_guessed' &&
                      (round?.spyIndices.length ?? 0) > 1
                      ? 'outcomes.spy_caught_guessed.bodyTeam'
                      : `outcomes.${lastResult.outcome}.body`,
                    { points: SCORING.spyCaughtGuessed },
                  )}
                </AppText>
              </Animated.View>
            ) : null}
          </>
        )}
      </Screen>
    </ScreenBoundary>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.lg, paddingTop: spacing.xl },
  caught: { alignItems: 'center', gap: spacing.md, paddingVertical: spacing.xl },
  spies: { alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.xl },
  center: { alignItems: 'center', gap: spacing.sm },
  outcome: { gap: spacing.xs, paddingTop: spacing.sm },
});
