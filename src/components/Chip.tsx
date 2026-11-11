import { memo } from 'react';
import { Pressable, StyleSheet } from 'react-native';

import { haptic } from '@/audio';
import { colors, MIN_TARGET, radii, spacing } from '@/theme';
import { Icon } from './Icon';
import { AppText } from './Text';

export interface ChipProps {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  onLongPress?: () => void;
  /** Multi-select chips use checkbox semantics; plain action chips are buttons. */
  mode?: 'toggle' | 'action';
  accessibilityLabel?: string;
  accessibilityHint?: string;
}

function ChipBase({
  label,
  selected,
  onPress,
  onLongPress,
  mode = 'toggle',
  accessibilityLabel,
  accessibilityHint,
}: ChipProps) {
  return (
    <Pressable
      onPress={() => {
        haptic('selection');
        onPress?.();
      }}
      onLongPress={onLongPress}
      accessibilityRole={mode === 'toggle' ? 'checkbox' : 'button'}
      accessibilityState={mode === 'toggle' ? { checked: !!selected } : undefined}
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityHint={accessibilityHint}
      style={[styles.chip, selected && styles.selected]}
    >
      {selected && mode === 'toggle' ? <Icon name="check" size={16} color={colors.amber} /> : null}
      <AppText variant="body" color={selected ? 'text' : 'muted'} numberOfLines={1}>
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    minHeight: MIN_TARGET,
    paddingHorizontal: spacing.lg,
    borderRadius: radii.pill,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  selected: { borderColor: colors.amber, backgroundColor: colors.raised },
});

export const Chip = memo(ChipBase);
