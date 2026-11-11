import { Pressable, StyleSheet, View } from 'react-native';

import { haptic } from '@/audio';
import { colors, MIN_TARGET, radii, spacing } from '@/theme';
import { AppText } from './Text';

export interface SegmentOption<T extends string | number> {
  value: T;
  label: string;
  accessibilityLabel?: string;
}

export interface SegmentedControlProps<T extends string | number> {
  options: readonly SegmentOption<T>[];
  value: T;
  onChange: (value: T) => void;
}

export function SegmentedControl<T extends string | number>({
  options,
  value,
  onChange,
}: SegmentedControlProps<T>) {
  return (
    <View style={styles.row} accessibilityRole="radiogroup">
      {options.map((o) => {
        const selected = o.value === value;
        return (
          <Pressable
            key={String(o.value)}
            onPress={() => {
              if (!selected) {
                haptic('selection');
                onChange(o.value);
              }
            }}
            accessibilityRole="radio"
            accessibilityState={{ checked: selected }}
            accessibilityLabel={o.accessibilityLabel ?? o.label}
            style={[styles.seg, selected && styles.selected]}
          >
            <AppText
              variant="bodyBold"
              color={selected ? 'onAccent' : 'muted'}
              center
              numberOfLines={1}
              adjustsFontSizeToFit
            >
              {o.label}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    padding: 4,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 4,
  },
  seg: {
    flex: 1,
    minHeight: MIN_TARGET - 8,
    borderRadius: radii.md,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xs,
  },
  selected: { backgroundColor: colors.accent },
});
