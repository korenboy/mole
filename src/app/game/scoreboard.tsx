import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { ev, ScreenBoundary } from '@/analytics';
import {
  AppText,
  Button,
  Card,
  ConfirmDialog,
  Screen,
  maybeAutoReview,
  useGamePhaseGuard,
  useTapGuard,
} from '@/components';
import { SCORING } from '@/engine';
import { ltrIsolate } from '@/i18n';
import { getGameIndexInSession, useGameStore } from '@/state';
import { colors, MIN_TARGET, radii, spacing } from '@/theme';

const MEDALS = ['#E0A526', '#B8B8C0', '#B07A4A'];

export default function Scoreboard() {
  const { t } = useTranslation();
  const { ok, leaveTo } = useGamePhaseGuard('scoreboard');
  const settings = useGameStore((s) => s.settings);
  const lastResult = useGameStore((s) => s.lastResult);
  const scores = useGameStore((s) => s.sessionScores);
  const roundNumber = useGameStore((s) => s.round?.roundNumber ?? 0);
  const round = useGameStore((s) => s.round);
  const { tap } = useTapGuard(800);
  const [confirm, setConfirm] = useState<'end' | 'change' | null>(null);
  const [emptyPool, setEmptyPool] = useState(false);

  useEffect(() => {
    if (ok) ev.scoreboardViewed({ round_number: roundNumber });
  }, [ok, roundNumber]);

  const ranking = useMemo(() => {
    const names = settings?.playerNames ?? [];
    const rows = names.map((name, i) => ({ name, i, score: scores[i] ?? 0 }));
    rows.sort((a, b) => b.score - a.score || a.i - b.i);
    return rows.map((r, idx) => ({
      ...r,
      rank: rows.findIndex((x) => x.score === r.score) + 1 || idx + 1,
    }));
  }, [settings, scores]);

  if (!ok || !settings || !lastResult) return <Screen>{null}</Screen>;

  const nextRound = () =>
    tap(() => {
      ev.nextRoundClicked({ round_number: roundNumber });
      const res = useGameStore.getState().startNextRound();
      if (res.ok) {
        ev.playAgainTapped({
          game_index_in_session: getGameIndexInSession(),
          language: settings.language,
          source: 'next_round',
        });
      } else {
        ev.errorShown({ screen: 'scoreboard', code: 'word_bank_empty' });
        setEmptyPool(true);
      }
    });

  const doEnd = () => {
    const played = useGameStore.getState().roundsPlayed;
    setConfirm(null);
    leaveTo('/home', () => useGameStore.getState().endGame());
    void maybeAutoReview(played);
  };
  const doChange = () =>
    tap(() => {
      ev.changeSettingsClicked({ round_number: roundNumber });
      ev.playAgainTapped({
        game_index_in_session: getGameIndexInSession(),
        language: settings.language,
        source: 'change_settings',
      });
      setConfirm(null);
      leaveTo('/setup', () => useGameStore.getState().endGame({ report: false }));
    });

  return (
    <ScreenBoundary screen="scoreboard">
      <Screen
        scroll
        contentStyle={styles.content}
        footer={
          <View style={styles.footer}>
            <Button
              label={t('scoreboard.nextRound')}
              analyticsId="next_round"
              onPress={nextRound}
            />
            <View style={styles.row}>
              <Button
                label={t('scoreboard.changeSettings')}
                variant="secondary"
                analyticsId="change_settings"
                style={styles.half}
                onPress={() => setConfirm('change')}
              />
              <Button
                label={t('scoreboard.endGame')}
                variant="ghost"
                analyticsId="end_game"
                style={styles.half}
                onPress={() => setConfirm('end')}
              />
            </View>
          </View>
        }
      >
        <View style={styles.head}>
          <AppText variant="label" center>
            {t('scoreboard.round', { n: lastResult.roundNumber })}
          </AppText>
          <AppText variant="title" center>
            {t('scoreboard.title')}
          </AppText>
        </View>
        <Card raised style={styles.banner}>
          <AppText variant="subheading" center color="amber">
            {t(`outcomes.${lastResult.outcome}.title`)}
          </AppText>
          <AppText variant="caption" center>
            {t(
              lastResult.outcome === 'spy_caught_guessed' && (round?.spyIndices.length ?? 0) > 1
                ? 'outcomes.spy_caught_guessed.bodyTeam'
                : `outcomes.${lastResult.outcome}.body`,
              { points: SCORING.spyCaughtGuessed },
            )}
          </AppText>
        </Card>
        <View style={styles.list}>
          {ranking.map((r) => {
            const gained = lastResult.points[r.i] ?? 0;
            const medal = r.rank <= 3 ? MEDALS[r.rank - 1] : undefined;
            return (
              <View
                key={r.i}
                style={styles.item}
                accessible
                accessibilityLabel={`${t('a11y.medal', { place: r.rank })}: ${r.name}, ${r.score}${gained > 0 ? `, ${t('scoreboard.gained', { count: gained })}` : ''}`}
              >
                <View style={[styles.medal, medal ? { backgroundColor: medal } : styles.noMedal]}>
                  <AppText variant="bodyBold" color={medal ? 'bg' : 'muted'}>
                    {r.rank}
                  </AppText>
                </View>
                <AppText variant="subheading" style={styles.name} numberOfLines={1}>
                  {r.name}
                </AppText>
                {gained > 0 ? (
                  <AppText variant="bodyBold" color="success">
                    {ltrIsolate(t('scoreboard.gained', { count: gained }))}
                  </AppText>
                ) : null}
                <AppText variant="heading" style={styles.score}>
                  {r.score}
                </AppText>
              </View>
            );
          })}
        </View>

        <ConfirmDialog
          visible={confirm !== null}
          title={confirm === 'end' ? t('scoreboard.endTitle') : t('scoreboard.changeTitle')}
          message={confirm === 'end' ? t('scoreboard.endMessage') : t('scoreboard.changeMessage')}
          confirmLabel={
            confirm === 'end' ? t('scoreboard.endGame') : t('scoreboard.changeSettings')
          }
          destructive={confirm === 'end'}
          onCancel={() => setConfirm(null)}
          onConfirm={confirm === 'end' ? doEnd : doChange}
        />
        <ConfirmDialog
          visible={emptyPool}
          title={t('errors.title')}
          message={t('errors.wordBankEmpty')}
          confirmLabel={t('common.ok')}
          hideCancel
          onCancel={() => setEmptyPool(false)}
          onConfirm={() => {
            setEmptyPool(false);
            router.replace('/setup');
          }}
        />
      </Screen>
    </ScreenBoundary>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.lg, paddingTop: spacing.xl },
  head: { gap: 2 },
  banner: { gap: spacing.xs },
  list: { gap: spacing.sm },
  item: {
    minHeight: 60,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  medal: {
    width: MIN_TARGET - 12,
    height: MIN_TARGET - 12,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  noMedal: { backgroundColor: colors.raised },
  name: { flex: 1 },
  score: { minWidth: 36 },
  footer: { gap: spacing.sm },
  row: { flexDirection: 'row', gap: spacing.sm },
  half: { flex: 1, paddingHorizontal: spacing.md },
});
