import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { ev, ScreenBoundary } from '@/analytics';
import { haptic } from '@/audio';
import {
  AppText,
  Button,
  ConfirmDialog,
  Icon,
  Screen,
  useGamePhaseGuard,
  useTapGuard,
} from '@/components';
import type { Vote } from '@/engine';
import { useGameStore } from '@/state';
import { colors, MIN_TARGET, radii, spacing } from '@/theme';

export default function VoteScreen() {
  const { t } = useTranslation();
  const { ok } = useGamePhaseGuard('vote');
  const settings = useGameStore((s) => s.settings);
  const [pending, setPending] = useState<Vote | null>(null);
  const { tap } = useTapGuard(600);

  if (!ok || !settings) return <Screen>{null}</Screen>;

  const confirm = () =>
    tap(() => {
      if (!pending) return;
      const v = pending;
      setPending(null);
      useGameStore.getState().submitVote(v);
    });

  const pendingName =
    pending?.kind === 'player' ? (settings.playerNames[pending.playerIndex] ?? '') : '';

  return (
    <ScreenBoundary screen="vote">
      <Screen scroll contentStyle={styles.content}>
        <View style={styles.head}>
          <AppText variant="title" center>
            {t('vote.title')}
          </AppText>
          <AppText variant="body" color="muted" center>
            {t('vote.subtitle')}
          </AppText>
        </View>
        <View style={styles.list}>
          {settings.playerNames.map((name, i) => (
            <Pressable
              key={`${name}-${i}`}
              onPress={() => {
                haptic('light');
                setPending({ kind: 'player', playerIndex: i });
              }}
              accessibilityRole="button"
              accessibilityLabel={t('a11y.voteFor', { name })}
              style={({ pressed }) => [styles.row, pressed && styles.pressed]}
            >
              <View style={styles.badge}>
                <Icon name="user" size={20} color={colors.muted} />
              </View>
              <AppText variant="subheading" style={styles.name} numberOfLines={1}>
                {name}
              </AppText>
              <Icon name="chevron" directional size={20} color={colors.muted} />
            </Pressable>
          ))}
        </View>
        <Button
          label={t('vote.nobody')}
          variant="secondary"
          analyticsId="skip_vote"
          onPress={() => setPending({ kind: 'skip' })}
        />
        <ConfirmDialog
          visible={pending !== null}
          title={
            pending?.kind === 'player'
              ? t('vote.confirmPlayerTitle', { name: pendingName })
              : t('vote.confirmNobodyTitle')
          }
          message={
            pending?.kind === 'player'
              ? t('vote.confirmPlayerMessage')
              : t('vote.confirmNobodyMessage')
          }
          confirmLabel={t('vote.confirm')}
          onCancel={() => setPending(null)}
          onConfirm={() => {
            ev.buttonPressed({ button: 'submit_vote', screen: 'vote' });
            confirm();
          }}
        />
      </Screen>
    </ScreenBoundary>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.lg, paddingTop: spacing.xl },
  head: { gap: spacing.xs },
  list: { gap: spacing.sm },
  row: {
    minHeight: 60,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  pressed: { backgroundColor: colors.raised },
  badge: {
    width: MIN_TARGET - 8,
    height: MIN_TARGET - 8,
    borderRadius: radii.pill,
    backgroundColor: colors.raised,
    alignItems: 'center',
    justifyContent: 'center',
  },
  name: { flex: 1 },
});
