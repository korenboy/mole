import { memo, type ReactNode } from 'react';
import { Text as RNText, type StyleProp, type TextProps, type TextStyle } from 'react-native';

import { useIsRTL } from '@/i18n/rtl';
import { colors, maxScale, textStyles, type ColorName, type TextVariant } from '@/theme';

export interface AppTextProps extends Omit<TextProps, 'style'> {
  variant?: TextVariant;
  color?: ColorName;
  center?: boolean;
  style?: StyleProp<TextStyle>;
  children?: ReactNode;
}

/** All user-visible text goes through this: fonts, Dynamic Type caps and writing direction. */
function AppTextBase({
  variant = 'body',
  color,
  center,
  style,
  children,
  accessibilityRole,
  ...rest
}: AppTextProps) {
  const rtl = useIsRTL();
  const isHeading = variant === 'display' || variant === 'title' || variant === 'heading';
  return (
    <RNText
      allowFontScaling
      maxFontSizeMultiplier={maxScale[variant]}
      accessibilityRole={accessibilityRole ?? (isHeading ? 'header' : undefined)}
      {...rest}
      style={[
        textStyles[variant],
        { writingDirection: rtl ? 'rtl' : 'ltr' },
        color ? { color: colors[color] } : null,
        center ? { textAlign: 'center' } : null,
        style,
      ]}
    >
      {children}
    </RNText>
  );
}

export const AppText = memo(AppTextBase);
