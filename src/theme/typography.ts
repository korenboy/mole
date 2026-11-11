import type { TextStyle } from 'react-native';

import { colors } from './colors';
import { fontFamily } from './fonts';

export type TextVariant =
  | 'display'
  | 'title'
  | 'heading'
  | 'subheading'
  | 'body'
  | 'bodyBold'
  | 'caption'
  | 'label'
  | 'button'
  | 'stamp'
  | 'mono';

export const textStyles: Record<TextVariant, TextStyle> = {
  display: { fontFamily: fontFamily.heading, fontSize: 40, lineHeight: 48, color: colors.text },
  title: { fontFamily: fontFamily.heading, fontSize: 30, lineHeight: 38, color: colors.text },
  heading: { fontFamily: fontFamily.heading, fontSize: 22, lineHeight: 30, color: colors.text },
  subheading: { fontFamily: fontFamily.bold, fontSize: 18, lineHeight: 26, color: colors.text },
  body: { fontFamily: fontFamily.regular, fontSize: 16, lineHeight: 24, color: colors.text },
  bodyBold: { fontFamily: fontFamily.bold, fontSize: 16, lineHeight: 24, color: colors.text },
  caption: { fontFamily: fontFamily.regular, fontSize: 14, lineHeight: 20, color: colors.muted },
  label: {
    fontFamily: fontFamily.bold,
    fontSize: 13,
    lineHeight: 18,
    color: colors.muted,
    letterSpacing: 0.6,
  },
  button: { fontFamily: fontFamily.bold, fontSize: 17, lineHeight: 24, color: colors.text },
  stamp: { fontFamily: fontFamily.stamp, fontSize: 30, lineHeight: 38, color: colors.accent },
  mono: { fontFamily: fontFamily.medium, fontSize: 14, lineHeight: 20, color: colors.ink },
};

/** Large headings scale less to avoid breaking layouts. */
export const maxScale: Record<TextVariant, number> = {
  display: 1.15,
  title: 1.2,
  heading: 1.25,
  subheading: 1.4,
  body: 1.4,
  bodyBold: 1.4,
  caption: 1.4,
  label: 1.4,
  button: 1.3,
  stamp: 1.1,
  mono: 1.3,
};
