import { useCallback, useEffect, useRef, useState, type ReactElement } from 'react';
import { AccessibilityInfo, StyleSheet } from 'react-native';
import Animated, { FadeInDown, FadeOut } from 'react-native-reanimated';

import { colors, radii, spacing } from '@/theme';
import { AppText } from './Text';

export function Toast({ message }: { message: string | null }) {
  useEffect(() => {
    if (message) AccessibilityInfo.announceForAccessibility(message);
  }, [message]);
  if (!message) return null;
  return (
    <Animated.View
      entering={FadeInDown.duration(180)}
      exiting={FadeOut.duration(150)}
      style={styles.toast}
      pointerEvents="none"
      accessibilityRole="alert"
    >
      <AppText variant="body" center>
        {message}
      </AppText>
    </Animated.View>
  );
}

/** Returns [show, element]: render `element` once near the screen root. */
export function useToast(durationMs = 2600): [(message: string) => void, ReactElement] {
  const [message, setMessage] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );
  const show = useCallback(
    (m: string) => {
      if (timer.current) clearTimeout(timer.current);
      setMessage(m);
      timer.current = setTimeout(() => setMessage(null), durationMs);
    },
    [durationMs],
  );
  return [show, <Toast key="toast" message={message} />];
}

const styles = StyleSheet.create({
  toast: {
    position: 'absolute',
    start: spacing.xl,
    end: spacing.xl,
    bottom: spacing.xxl,
    backgroundColor: colors.raised,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radii.lg,
    padding: spacing.lg,
  },
});
