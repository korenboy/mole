import { View } from 'react-native';

import { spacing } from '@/theme';
import { AppText } from './Text';

export function SectionTitle({ title, hint }: { title: string; hint?: string }) {
  return (
    <View style={{ gap: spacing.xs, marginBottom: spacing.md }}>
      <AppText variant="label" accessibilityRole="header">
        {title.toUpperCase()}
      </AppText>
      {hint ? <AppText variant="caption">{hint}</AppText> : null}
    </View>
  );
}
