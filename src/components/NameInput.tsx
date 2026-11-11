import { memo } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import { useIsRTL } from '@/i18n/rtl';
import { colors, fontFamily, MIN_TARGET, radii, spacing } from '@/theme';
import { AppText } from './Text';

export interface NameInputProps {
  index: number;
  value: string;
  placeholder: string;
  label: string;
  error?: string | null;
  onChangeText: (text: string) => void;
  onSubmitEditing?: () => void;
}

function NameInputBase({
  index,
  value,
  placeholder,
  label,
  error,
  onChangeText,
  onSubmitEditing,
}: NameInputProps) {
  const rtl = useIsRTL();
  return (
    <View style={styles.wrap}>
      <View style={styles.row}>
        <View style={styles.badge}>
          <AppText variant="caption" color="text" center>
            {index + 1}
          </AppText>
        </View>
        <TextInput
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={colors.muted}
          maxLength={20}
          autoCorrect={false}
          autoComplete="off"
          textContentType="none"
          spellCheck={false}
          autoCapitalize="words"
          returnKeyType="next"
          onSubmitEditing={onSubmitEditing}
          accessibilityLabel={label}
          allowFontScaling
          maxFontSizeMultiplier={1.3}
          selectionColor={colors.amber}
          keyboardAppearance="dark"
          style={[
            styles.input,
            { writingDirection: rtl ? 'rtl' : 'ltr' },
            error ? styles.inputError : null,
          ]}
        />
      </View>
      {error ? (
        <AppText variant="caption" color="danger" style={styles.error}>
          {error}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  badge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.raised,
    alignItems: 'center',
    justifyContent: 'center',
  },
  input: {
    flex: 1,
    minHeight: MIN_TARGET,
    borderRadius: radii.md,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    color: colors.text,
    fontFamily: fontFamily.regular,
    fontSize: 17,
    paddingHorizontal: spacing.lg,
  },
  inputError: { borderColor: colors.danger },
  error: { marginStart: 28 + spacing.md },
});

export const NameInput = memo(NameInputBase);
