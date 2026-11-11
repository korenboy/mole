import { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { ev, ScreenBoundary } from '@/analytics';
import { haptic, playSound } from '@/audio';
import {
  AppText,
  Button,
  Card,
  Icon,
  Screen,
  TimerRing,
  useGamePhaseGuard,
  useTapGuard,
} from '@/components';
import { useGameStore } from '@/state';
import { spacing, TIMER_TICK_FROM_S } from '@/theme';

type TimerState = 'idle' | 'running' | 'paused' | 'finished';

export default function Discussion() {
  const { t } = useTranslation();
  const { ok } = useGamePhaseGuard('discussion');
  const { width } = useWindowDimensions();
  const settings = useGameStore((s) => s.settings);
  const minutes = settings?.timerMinutes ?? 0;
  const total = minutes * 60;
  const { tap } = useTapGuard(500);

  const [firstIndex] = useState(() =>
    Math.floor(Math.random() * Math.max(1, settings?.playerNames.length ?? 1)),
  );
  const [state, setState] = useState<TimerState>('idle');
  const [remaining, setRemaining] = useState(total);
  const endAt = useRef(0);
  const lastTick = useRef(total);

  useEffect(() => {
    if (state !== 'running') return;
    const id = setInterval(() => {
      const left = Math.max(0, Math.ceil((endAt.current - Date.now()) / 1000));
      setRemaining(left);
      if (left !== lastTick.current) {
        lastTick.current = left;
        if (left > 0 && left <= TIMER_TICK_FROM_S) playSound('tick');
        if (left === 0) {
          setState('finished');
          playSound('timerEnd');
          haptic('heavy');
          ev.timerFinished({ minutes });
        }
      }
    }, 250);
    return () => clearInterval(id);
  }, [state, minutes]);

  const startTimer = useCallback(() => {
    endAt.current = Date.now() + remaining * 1000;
    setState('running');
    ev.timerStarted({ minutes });
  }, [remaining, minutes]);

  const pause = () => {
    setState('paused');
    ev.timerPaused({ remaining_s: remaining });
  };
  const resume = () => {
    endAt.current = Date.now() + remaining * 1000;
    setState('running');
    ev.timerResumed({ remaining_s: remaining });
  };

  if (!ok || !settings) return <Screen>{null}</Screen>;

  const ringSize = Math.min(260, width - 96);
  const first = settings.playerNames[firstIndex] ?? '';

  return (
    <ScreenBoundary screen="discussion">
      <Screen
        scroll
        contentStyle={styles.content}
        footer={
          <Button
            label={t('discussion.startVote')}
            analyticsId="start_vote"
            onPress={() => tap(() => useGameStore.getState().startVote(state === 'finished'))}
          />
        }
      >
        <AppText variant="title" center style={styles.title}>
          {t('discussion.title')}
        </AppText>
        <Card style={styles.first}>
          <Icon name="user" size={22} />
          <AppText variant="bodyBold" style={styles.flex}>
            {t('discussion.startsFirst', { name: first })}
          </AppText>
        </Card>
        {minutes > 0 ? (
          <View style={styles.timer}>
            <TimerRing
              totalSeconds={total}
              remainingSeconds={remaining}
              size={ringSize}
              running={state === 'running'}
            />
            {state === 'idle' ? (
              <Button
                label={t('discussion.start')}
                analyticsId="timer_start"
                icon={<Icon name="play" size={20} />}
                onPress={startTimer}
              />
            ) : null}
            {state === 'running' ? (
              <Button
                label={t('discussion.pause')}
                variant="secondary"
                analyticsId="timer_pause"
                icon={<Icon name="pause" size={20} />}
                onPress={pause}
              />
            ) : null}
            {state === 'paused' ? (
              <Button
                label={t('discussion.resume')}
                variant="secondary"
                icon={<Icon name="play" size={20} />}
                onPress={resume}
              />
            ) : null}
          </View>
        ) : (
          <AppText variant="body" color="muted" center style={styles.timer}>
            {t('discussion.timerOff')}
          </AppText>
        )}
        <AppText variant="caption" center>
          {t('discussion.tip')}
        </AppText>
      </Screen>
    </ScreenBoundary>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.xl, paddingTop: spacing.xl },
  flex: { flex: 1 },
  title: { marginTop: spacing.sm },
  first: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  timer: { alignItems: 'center', gap: spacing.lg, paddingVertical: spacing.md },
});
