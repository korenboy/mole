import { memo, useCallback, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedProps,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';
import { useTranslation } from 'react-i18next';

import { haptic } from '@/audio';
import { colors, HOLD_TO_REVEAL_MS, spacing } from '@/theme';
import { Icon } from './Icon';
import { AppText } from './Text';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);
const SIZE = 152;
const STROKE = 8;
const R = (SIZE - STROKE) / 2;
const C = 2 * Math.PI * R;

export interface HoldToRevealButtonProps {
  label: string;
  subLabel?: string;
  onComplete: () => void;
  disabled?: boolean;
}

function HoldToRevealButtonBase({
  label,
  subLabel,
  onComplete,
  disabled,
}: HoldToRevealButtonProps) {
  const { t } = useTranslation();
  const progress = useSharedValue(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const done = useRef(false);
  const [screenReader, setScreenReader] = useState(false);

  useEffect(() => {
    let mounted = true;
    void AccessibilityInfo.isScreenReaderEnabled().then((v) => mounted && setScreenReader(v));
    const sub = AccessibilityInfo.addEventListener('screenReaderChanged', setScreenReader);
    return () => {
      mounted = false;
      sub.remove();
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);

  const complete = useCallback(() => {
    if (done.current) return;
    done.current = true;
    haptic('medium');
    onComplete();
  }, [onComplete]);

  // The ring fills while holding; the card is revealed when the finger lifts. Revealing
  // mid-touch would unmount this Pressable under the finger and swallow the next tap.
  const armed = useRef(false);
  const arm = useCallback(() => {
    armed.current = true;
    haptic('medium');
  }, []);

  const animatedProps = useAnimatedProps(() => ({ strokeDashoffset: C * (1 - progress.value) }));

  const release = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    if (armed.current) {
      armed.current = false;
      done.current = true;
      onComplete();
      return;
    }
    progress.value = withTiming(0, { duration: 160 });
  };

  return (
    <View style={styles.wrap}>
      <Pressable
        disabled={disabled}
        onPressIn={() => {
          if (screenReader || done.current) return;
          haptic('light');
          progress.value = withTiming(1, { duration: HOLD_TO_REVEAL_MS, easing: Easing.linear });
          timer.current = setTimeout(arm, HOLD_TO_REVEAL_MS);
        }}
        onPressOut={release}
        onPress={() => {
          if (screenReader) complete();
        }}
        accessibilityRole="button"
        accessibilityLabel={`${label}. ${subLabel ?? ''}`}
        accessibilityHint={t('a11y.revealHint')}
        accessibilityActions={[{ name: 'activate' }]}
        onAccessibilityAction={complete}
        style={styles.press}
      >
        <Svg width={SIZE} height={SIZE} style={styles.ring}>
          <Circle
            cx={SIZE / 2}
            cy={SIZE / 2}
            r={R}
            stroke={colors.border}
            strokeWidth={STROKE}
            fill={colors.raised}
          />
          <AnimatedCircle
            cx={SIZE / 2}
            cy={SIZE / 2}
            r={R}
            stroke={colors.accent}
            strokeWidth={STROKE}
            strokeLinecap="round"
            fill="none"
            strokeDasharray={`${C} ${C}`}
            animatedProps={animatedProps}
            rotation={-90}
            origin={`${SIZE / 2}, ${SIZE / 2}`}
          />
        </Svg>
        <View style={styles.icon} pointerEvents="none">
          <Icon name="eye" size={52} color={colors.amber} strokeWidth={1.6} />
        </View>
      </Pressable>
      <AppText variant="subheading" center>
        {label}
      </AppText>
      {subLabel ? (
        <AppText variant="caption" center>
          {subLabel}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', gap: spacing.sm },
  press: { width: SIZE, height: SIZE, alignItems: 'center', justifyContent: 'center' },
  ring: { position: 'absolute' },
  icon: { position: 'absolute' },
});

export const HoldToRevealButton = memo(HoldToRevealButtonBase);
