import { memo, type ReactNode } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { usePathname } from 'expo-router';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { ev, screenForPathname, type ButtonId } from '@/analytics';
import { haptic } from '@/audio';
import { colors, MIN_TARGET, radii, spacing } from '@/theme';
import { AppText } from './Text';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';

export interface ButtonProps {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  disabled?: boolean;
  analyticsId?: ButtonId;
  accessibilityHint?: string;
  icon?: ReactNode;
  style?: StyleProp<ViewStyle>;
  /** Skip the haptic (when the handler plays its own). */
  silent?: boolean;
}

const AnimatedView = Animated.createAnimatedComponent(View);

function ButtonBase({
  label,
  onPress,
  variant = 'primary',
  disabled,
  analyticsId,
  accessibilityHint,
  icon,
  style,
  silent,
}: ButtonProps) {
  const pathname = usePathname();
  const scale = useSharedValue(1);
  const anim = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  const handle = () => {
    if (!silent) haptic('light');
    if (analyticsId) ev.buttonPressed({ button: analyticsId, screen: screenForPathname(pathname) });
    onPress();
  };
  // Layout keys (flex, alignSelf, width, margins) must apply to the outer Pressable so the
  // button can size itself inside rows; everything else styles the inner surface.
  const flat = StyleSheet.flatten(style) ?? {};
  const { flex, flexGrow, flexShrink, flexBasis, alignSelf, width, ...surface } = flat;
  const outer: ViewStyle = { flex, flexGrow, flexShrink, flexBasis, alignSelf, width };
  const textColor =
    variant === 'primary' || variant === 'danger'
      ? 'onAccent'
      : variant === 'ghost'
        ? 'muted'
        : 'text';
  return (
    <Pressable
      style={outer}
      onPress={handle}
      disabled={disabled}
      onPressIn={() => {
        scale.set(withTiming(0.96, { duration: 90 }));
      }}
      onPressOut={() => {
        scale.set(withTiming(1, { duration: 140 }));
      }}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: !!disabled }}
    >
      {({ pressed }) => (
        <AnimatedView
          style={[
            styles.base,
            variant === 'primary' && {
              backgroundColor: pressed ? colors.accentPressed : colors.accent,
            },
            variant === 'danger' && {
              backgroundColor: pressed ? colors.accentPressed : colors.danger,
            },
            variant === 'secondary' && styles.secondary,
            variant === 'ghost' && null,
            pressed && variant === 'secondary' && { backgroundColor: colors.raised },
            disabled && styles.disabled,
            anim,
            surface,
          ]}
        >
          {icon}
          <AppText variant="button" color={textColor} center numberOfLines={2} style={styles.label}>
            {label}
          </AppText>
        </AnimatedView>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: 54,
    minWidth: MIN_TARGET,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.sm,
    borderRadius: radii.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  secondary: { borderWidth: 1.5, borderColor: colors.border, backgroundColor: colors.surface },
  disabled: { opacity: 0.4 },
  label: { flexShrink: 1 },
});

export const Button = memo(ButtonBase);
