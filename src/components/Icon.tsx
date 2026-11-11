import { memo } from 'react';
import Svg, { Path } from 'react-native-svg';

import { useIsRTL } from '@/i18n/rtl';
import { colors } from '@/theme';

const GLYPHS = {
  chevron: 'M9 6l6 6-6 6',
  back: 'M15 5l-7 7 7 7',
  close: 'M6 6l12 12M18 6L6 18',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  plus: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
  trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6',
  timer: 'M12 5a8 8 0 1 0 0 16a8 8 0 1 0 0-16zM12 9v4.5l3 1.5M9 2h6',
  play: 'M8 5v14l11-7z',
  pause: 'M8 5v14M16 5v14',
  gear: 'M12 9a3 3 0 1 0 0 6a3 3 0 1 0 0-6zM12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1',
  chart: 'M5 20V10M12 20V4M19 20v-7',
  question:
    'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18zM9.5 9.5a2.5 2.5 0 1 1 3.6 2.2c-.7.4-1.1.9-1.1 1.8M12 16.8v.2',
  eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 9.5a2.5 2.5 0 1 0 0 5a2.5 2.5 0 1 0 0-5z',
  'eye-off':
    'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 9.5a2.5 2.5 0 1 0 0 5a2.5 2.5 0 1 0 0-5zM4 4l16 16',
  user: 'M12 4a4 4 0 1 0 0 8a4 4 0 1 0 0-8zM4 20c0-4 4-6 8-6s8 2 8 6',
} as const;

export type IconName = keyof typeof GLYPHS;
const FILLED: IconName[] = ['play'];

export interface IconProps {
  name: IconName;
  size?: number;
  color?: string;
  strokeWidth?: number;
  /** Mirror the glyph in RTL (for chevrons and back arrows). */
  directional?: boolean;
}

function IconBase({
  name,
  size = 24,
  color = colors.text,
  strokeWidth = 2,
  directional,
}: IconProps) {
  const rtl = useIsRTL();
  const filled = FILLED.includes(name);
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      style={directional && rtl ? { transform: [{ scaleX: -1 }] } : undefined}
      accessible={false}
    >
      <Path
        d={GLYPHS[name]}
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill={filled ? color : 'none'}
      />
    </Svg>
  );
}

export const Icon = memo(IconBase);
