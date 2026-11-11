import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { haptic } from '@/audio';
import { colors, MIN_TARGET, spacing } from '@/theme';
import { Icon, type IconName } from './Icon';
import { AppText } from './Text';

export interface ListRowProps {
  label: string;
  subtitle?: string;
  icon?: IconName;
  right?: ReactNode;
  onPress?: () => void;
  destructive?: boolean;
  showChevron?: boolean;
  accessibilityHint?: string;
}

export function ListRow({
  label,
  subtitle,
  icon,
  right,
  onPress,
  destructive,
  showChevron,
  accessibilityHint,
}: ListRowProps) {
  const content = (
    <View style={styles.row}>
      {icon ? (
        <Icon name={icon} size={22} color={destructive ? colors.danger : colors.muted} />
      ) : null}
      <View style={styles.text}>
        <AppText variant="body" color={destructive ? 'danger' : 'text'}>
          {label}
        </AppText>
        {subtitle ? <AppText variant="caption">{subtitle}</AppText> : null}
      </View>
      {right}
      {showChevron ? <Icon name="chevron" directional size={20} color={colors.muted} /> : null}
    </View>
  );
  if (!onPress) return content;
  return (
    <Pressable
      onPress={() => {
        haptic('light');
        onPress();
      }}
      accessibilityRole="button"
      accessibilityLabel={subtitle ? `${label}. ${subtitle}` : label}
      accessibilityHint={accessibilityHint}
      style={({ pressed }) => (pressed ? styles.pressed : null)}
    >
      {content}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: MIN_TARGET + 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.sm,
  },
  text: { flex: 1, gap: 2 },
  pressed: { opacity: 0.6 },
});
