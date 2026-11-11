import { memo, useEffect } from 'react';
import { StyleSheet } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { haptic, playSound } from '@/audio';
import { colors, fontFamily, radii } from '@/theme';
import { AppText } from './Text';

export interface StampProps {
  text: string;
  /** Plays the animation (and haptic + sound) when this becomes true. */
  active?: boolean;
  color?: string;
  /** Skip haptic and sound. */
  silent?: boolean;
  onImpact?: () => void;
}

function StampBase({ text, active = true, color = colors.accent, silent, onImpact }: StampProps) {
  const reduced = useReducedMotion();
  const scale = useSharedValue(reduced ? 1 : 2.2);
  const opacity = useSharedValue(0);

  useEffect(() => {
    if (!active) {
      scale.value = reduced ? 1 : 2.2;
      opacity.value = 0;
      return;
    }
    if (reduced) {
      opacity.value = withTiming(1, { duration: 200 });
    } else {
      opacity.value = withTiming(1, { duration: 120 });
      scale.value = withSpring(1, { damping: 7, stiffness: 220, mass: 0.7 });
    }
    const id = setTimeout(
      () => {
        if (!silent) {
          haptic('heavy');
          playSound('stamp');
        }
        onImpact?.();
      },
      reduced ? 0 : 130,
    );
    return () => clearTimeout(id);
  }, [active, reduced, silent, onImpact, scale, opacity]);

  const style = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ rotate: '-12deg' }, { scale: scale.value }],
  }));

  return (
    <Animated.View style={[styles.box, { borderColor: color }, style]} pointerEvents="none">
      <AppText
        variant="stamp"
        style={[styles.text, { color }]}
        numberOfLines={1}
        adjustsFontSizeToFit
      >
        {text}
      </AppText>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  box: {
    borderWidth: 3,
    borderRadius: radii.sm,
    paddingHorizontal: 12,
    paddingVertical: 2,
  },
  text: { fontFamily: fontFamily.stamp, fontSize: 26, lineHeight: 36, letterSpacing: 1.5 },
});

export const Stamp = memo(StampBase);
