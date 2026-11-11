import { useMemo, useState, useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { ev, ScreenBoundary } from '@/analytics';
import { AppText, Button, Card, ConfirmDialog, Header, Screen } from '@/components';
import { useStatsStore } from '@/state';
import { colors, spacing } from '@/theme';

function Cell({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.cell} accessible accessibilityLabel={`${label}: ${value}`}>
      <AppText variant="bodyBold" center>
        {value}
      </AppText>
      <AppText variant="caption" center numberOfLines={2}>
        {label}
      </AppText>
    </View>
  );
}

export default function Stats() {
  const { t } = useTranslation();
  const players = useStatsStore((s) => s.players);
  const reset = useStatsStore((s) => s.reset);
  const [confirm, setConfirm] = useState(false);

  const rows = useMemo(
    () =>
      Object.values(players).sort(
        (a, b) => b.totalPoints - a.totalPoints || b.gamesPlayed - a.gamesPlayed,
      ),
    [players],
  );

  useEffect(() => {
    ev.statsViewed({ players_count: Object.keys(useStatsStore.getState().players).length });
  }, []);

  return (
    <ScreenBoundary screen="stats">
      <Screen
        scroll
        footer={
          rows.length > 0 ? (
            <Button
              label={t('stats.reset')}
              variant="secondary"
              analyticsId="reset_stats"
              onPress={() => setConfirm(true)}
            />
          ) : undefined
        }
      >
        <Header title={t('stats.title')} />
        {rows.length === 0 ? (
          <Card style={styles.empty}>
            <AppText variant="body" color="muted" center>
              {t('stats.empty')}
            </AppText>
          </Card>
        ) : (
          <View style={styles.list}>
            {rows.map((p, idx) => (
              <Card key={p.name} style={styles.card}>
                <View style={styles.top}>
                  <AppText variant="bodyBold" color="muted">
                    {idx + 1}
                  </AppText>
                  <AppText variant="subheading" style={styles.name} numberOfLines={1}>
                    {p.name}
                  </AppText>
                  <View style={styles.points}>
                    <AppText variant="heading" color="amber">
                      {p.totalPoints}
                    </AppText>
                    <AppText variant="caption">{t('stats.points')}</AppText>
                  </View>
                </View>
                <View style={styles.cells}>
                  <Cell label={t('stats.games')} value={String(p.gamesPlayed)} />
                  <Cell
                    label={t('stats.asMole')}
                    value={t('stats.wins', { wins: p.winsAsSpy, rounds: p.roundsAsSpy })}
                  />
                  <Cell
                    label={t('stats.asRegular')}
                    value={t('stats.wins', { wins: p.winsAsRegular, rounds: p.roundsAsRegular })}
                  />
                  <Cell label={t('stats.bestStreak')} value={String(p.bestStreak)} />
                </View>
              </Card>
            ))}
          </View>
        )}
        <ConfirmDialog
          visible={confirm}
          title={t('stats.resetTitle')}
          message={t('stats.resetMessage')}
          confirmLabel={t('stats.resetConfirm')}
          destructive
          onCancel={() => setConfirm(false)}
          onConfirm={() => {
            reset();
            ev.statsReset();
            setConfirm(false);
          }}
        />
      </Screen>
    </ScreenBoundary>
  );
}

const styles = StyleSheet.create({
  empty: { marginTop: spacing.xl },
  list: { gap: spacing.md },
  card: { gap: spacing.md },
  top: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  name: { flex: 1 },
  points: { alignItems: 'center' },
  cells: {
    flexDirection: 'row',
    gap: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: spacing.md,
  },
  cell: { flex: 1, gap: 2, alignItems: 'center' },
});
