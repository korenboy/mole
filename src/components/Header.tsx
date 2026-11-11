import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { haptic } from '@/audio';
import { MIN_TARGET, spacing } from '@/theme';
import { Icon } from './Icon';
import { AppText } from './Text';

export interface HeaderProps {
  title?: string;
  /** Hide the back button (game screens). */
  hideBack?: boolean;
  onBack?: () => void;
  right?: ReactNode;
}

export function Header({ title, hideBack, onBack, right }: HeaderProps) {
  const { t } = useTranslation();
  const handleBack = () => {
    haptic('light');
    if (onBack) onBack();
    else if (router.canGoBack()) router.back();
    else router.replace('/home');
  };
  return (
    <View style={styles.row}>
      <View style={styles.side}>
        {hideBack ? null : (
          <Pressable
            onPress={handleBack}
            accessibilityRole="button"
            accessibilityLabel={t('a11y.back')}
            hitSlop={8}
            style={styles.back}
          >
            <Icon name="back" directional size={26} />
          </Pressable>
        )}
      </View>
      <View style={styles.center}>
        {title ? (
          <AppText variant="heading" numberOfLines={1} center>
            {title}
          </AppText>
        ) : null}
      </View>
      <View style={[styles.side, styles.sideEnd]}>{right}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 56,
    paddingTop: spacing.xs,
    paddingBottom: spacing.sm,
  },
  side: { width: MIN_TARGET, minHeight: MIN_TARGET, justifyContent: 'center' },
  sideEnd: { alignItems: 'flex-end' },
  center: { flex: 1, alignItems: 'center' },
  back: {
    width: MIN_TARGET,
    height: MIN_TARGET,
    alignItems: 'flex-start',
    justifyContent: 'center',
    borderRadius: MIN_TARGET / 2,
  },
});
