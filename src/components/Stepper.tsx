import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { haptic } from '@/audio';
import { colors, MIN_TARGET, radii, spacing } from '@/theme';
import { Icon } from './Icon';
import { AppText } from './Text';

export interface StepperProps {
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
  /** Used for accessibility labels ("players"). */
  label: string;
  format?: (value: number) => string;
}

export function Stepper({ value, min, max, onChange, label, format }: StepperProps) {
  const { t } = useTranslation();
  const step = (d: number) => {
    const next = Math.min(max, Math.max(min, value + d));
    if (next !== value) {
      haptic('selection');
      onChange(next);
    }
  };
  const text = format ? format(value) : String(value);
  return (
    <View style={styles.row} accessible={false}>
      <Pressable
        onPress={() => step(-1)}
        disabled={value <= min}
        accessibilityRole="button"
        accessibilityLabel={t('a11y.stepperMinus', { label })}
        accessibilityState={{ disabled: value <= min }}
        style={[styles.btn, value <= min && styles.off]}
      >
        <Icon name="minus" size={22} />
      </Pressable>
      <View
        style={styles.value}
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={label}
        accessibilityValue={{ text, min, max, now: value }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(e) => step(e.nativeEvent.actionName === 'increment' ? 1 : -1)}
      >
        <AppText variant="heading" center>
          {text}
        </AppText>
      </View>
      <Pressable
        onPress={() => step(1)}
        disabled={value >= max}
        accessibilityRole="button"
        accessibilityLabel={t('a11y.stepperPlus', { label })}
        accessibilityState={{ disabled: value >= max }}
        style={[styles.btn, value >= max && styles.off]}
      >
        <Icon name="plus" size={22} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  btn: {
    width: MIN_TARGET,
    height: MIN_TARGET,
    borderRadius: radii.pill,
    backgroundColor: colors.raised,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  off: { opacity: 0.35 },
  value: { minWidth: 64, alignItems: 'center', justifyContent: 'center' },
});
