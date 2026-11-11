import { memo, useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedProps,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';
import { useTranslation } from 'react-i18next';

import { colors } from '@/theme';
import { AppText } from './Text';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

export interface TimerRingProps {
  totalSeconds: number;
  remainingSeconds: number;
  size?: number;
  running?: boolean;
}

export function formatClock(s: number): string {
  const m = Math.floor(s / 60);
  const sec = s % 60;
  return `${m}:${String(sec).padStart(2, '0')}`;
}

function TimerRingBase({ totalSeconds, remainingSeconds, size = 240, running }: TimerRingProps) {
  const { t } = useTranslation();
  const reduced = useReducedMotion();
  const stroke = 12;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const frac = useSharedValue(1);
  const pulse = useSharedValue(1);
  const finished = remainingSeconds <= 0;
  const urgent = remainingSeconds <= 10;

  useEffect(() => {
    const target = totalSeconds > 0 ? Math.max(0, remainingSeconds) / totalSeconds : 0;
    frac.value = withTiming(target, { duration: running ? 1000 : 250, easing: Easing.linear });
  }, [remainingSeconds, totalSeconds, running, frac]);

  useEffect(() => {
    if (finished && !reduced) {
      pulse.value = withRepeat(
        withSequence(withTiming(1.06, { duration: 450 }), withTiming(1, { duration: 450 })),
        -1,
      );
    } else {
      pulse.value = 1;
    }
  }, [finished, reduced, pulse]);

  const props = useAnimatedProps(() => ({ strokeDashoffset: c * (1 - frac.value) }));
  const wrapStyle = useAnimatedStyle(() => ({ transform: [{ scale: pulse.value }] }));
  const color = finished || urgent ? colors.accent : colors.amber;

  return (
    <Animated.View
      style={[{ width: size, height: size }, wrapStyle]}
      accessible
      accessibilityRole="timer"
      accessibilityLabel={
        finished
          ? t('a11y.timerFinished')
          : t('a11y.timerRemaining', {
              minutes: Math.floor(remainingSeconds / 60),
              seconds: remainingSeconds % 60,
            })
      }
    >
      <Svg width={size} height={size}>
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={colors.border}
          strokeWidth={stroke}
          fill="none"
        />
        <AnimatedCircle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          fill="none"
          strokeDasharray={`${c} ${c}`}
          animatedProps={props}
          rotation={-90}
          origin={`${size / 2}, ${size / 2}`}
        />
      </Svg>
      <View style={styles.center} pointerEvents="none">
        <AppText variant="display" color={finished ? 'accent' : 'text'} style={styles.clock}>
          {finished ? t('discussion.timeUp') : formatClock(Math.max(0, remainingSeconds))}
        </AppText>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  center: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    start: 0,
    end: 0,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  clock: { fontSize: 48, lineHeight: 58, fontVariant: ['tabular-nums'], textAlign: 'center' },
});

export const TimerRing = memo(TimerRingBase);
