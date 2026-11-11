import { memo } from 'react';
import Svg, { Circle, Ellipse, G, Line, Path, Rect } from 'react-native-svg';
import { useTranslation } from 'react-i18next';

import { colors } from '@/theme';

function LogoBase({ size = 160 }: { size?: number }) {
  const { t } = useTranslation();
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 200 200"
      accessible
      accessibilityRole="image"
      accessibilityLabel={t('a11y.logo')}
    >
      {/* ground */}
      <Ellipse cx="100" cy="184" rx="70" ry="9" fill="#000" opacity={0.45} />
      {/* ears */}
      <Circle cx="52" cy="108" r="12" fill="#2E2622" />
      <Circle cx="148" cy="108" r="12" fill="#2E2622" />
      {/* head */}
      <Ellipse cx="100" cy="128" rx="56" ry="52" fill="#3A2F2A" />
      {/* snout */}
      <Ellipse cx="100" cy="148" rx="26" ry="20" fill="#D9A68E" />
      <Ellipse cx="100" cy="136" rx="10" ry="7" fill={colors.accent} />
      <Line
        x1="100"
        y1="143"
        x2="100"
        y2="156"
        stroke="#9A6E5A"
        strokeWidth="2"
        strokeLinecap="round"
      />
      {/* eyes + suspicious brows */}
      <Circle cx="80" cy="118" r="5" fill={colors.text} />
      <Circle cx="120" cy="118" r="5" fill={colors.text} />
      <Circle cx="81" cy="119" r="2.4" fill="#000" />
      <Circle cx="121" cy="119" r="2.4" fill="#000" />
      <Path d="M70 108l18 4" stroke="#1B1613" strokeWidth="3.5" strokeLinecap="round" />
      <Path d="M130 108l-18 4" stroke="#1B1613" strokeWidth="3.5" strokeLinecap="round" />
      {/* fedora */}
      <Ellipse
        cx="100"
        cy="88"
        rx="64"
        ry="14"
        fill="#1F1F25"
        stroke={colors.amber}
        strokeWidth="1.5"
      />
      <Path d="M68 86 Q66 44 100 40 Q134 44 132 86 Z" fill="#2A2A31" />
      <Path
        d="M92 42 Q100 50 108 42"
        stroke="#0B0B0D"
        strokeWidth="3"
        fill="none"
        strokeLinecap="round"
      />
      <Rect x="67" y="70" width="66" height="12" fill={colors.accent} />
      {/* paws */}
      <Ellipse cx="66" cy="176" rx="15" ry="9" fill="#D9A68E" />
      <Ellipse cx="116" cy="178" rx="15" ry="9" fill="#D9A68E" />
      {/* magnifying glass */}
      <G>
        <Circle cx="146" cy="146" r="23" fill={colors.amber} opacity={0.16} />
        <Circle cx="146" cy="146" r="23" fill="none" stroke={colors.amber} strokeWidth="6" />
        <Path
          d="M138 138 a12 12 0 0 1 10 -5"
          stroke={colors.text}
          strokeWidth="3"
          fill="none"
          strokeLinecap="round"
          opacity={0.7}
        />
        <Line
          x1="163"
          y1="163"
          x2="184"
          y2="186"
          stroke={colors.amber}
          strokeWidth="9"
          strokeLinecap="round"
        />
      </G>
    </Svg>
  );
}

export const Logo = memo(LogoBase);
