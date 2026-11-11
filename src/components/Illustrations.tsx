import Svg, { Circle, G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';

import { colors } from '@/theme';

const VB = '0 0 240 160';

export function RolesIllustration({ size = 220 }: { size?: number }) {
  return (
    <Svg width={size} height={(size * 160) / 240} viewBox={VB} accessible={false}>
      <G rotation={-8} origin="70, 80">
        <Rect x="20" y="30" width="100" height="110" rx="8" fill={colors.paper} />
        <Rect x="34" y="48" width="70" height="8" rx="2" fill={colors.ink} />
        <Rect x="34" y="68" width="56" height="12" rx="2" fill={colors.ink} />
        <Rect x="34" y="92" width="62" height="6" rx="2" fill={colors.inkMuted} />
      </G>
      <G rotation={8} origin="170, 80">
        <Rect
          x="120"
          y="22"
          width="100"
          height="110"
          rx="8"
          fill={colors.raised}
          stroke={colors.accent}
          strokeWidth="3"
        />
        <SvgText
          x="170"
          y="95"
          fontSize="64"
          fontWeight="bold"
          fill={colors.accent}
          textAnchor="middle"
        >
          ?
        </SvgText>
      </G>
    </Svg>
  );
}

export function PassIllustration({ size = 220 }: { size?: number }) {
  return (
    <Svg width={size} height={(size * 160) / 240} viewBox={VB} accessible={false}>
      <Rect
        x="86"
        y="10"
        width="68"
        height="124"
        rx="12"
        fill={colors.surface}
        stroke={colors.text}
        strokeWidth="3"
      />
      <Circle
        cx="120"
        cy="72"
        r="22"
        fill="none"
        stroke={colors.amber}
        strokeWidth="5"
        opacity={0.4}
      />
      <Path
        d="M120 50 a22 22 0 0 1 22 22"
        stroke={colors.accent}
        strokeWidth="5"
        fill="none"
        strokeLinecap="round"
      />
      <Path
        d="M104 72s6-9 16-9 16 9 16 9-6 9-16 9-16-9-16-9z"
        fill="none"
        stroke={colors.amber}
        strokeWidth="3"
      />
      <Path
        d="M40 120h36M62 108l14 12-14 12"
        stroke={colors.muted}
        strokeWidth="4"
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path
        d="M200 120h-36M178 108l-14 12 14 12"
        stroke={colors.muted}
        strokeWidth="4"
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export function AskIllustration({ size = 220 }: { size?: number }) {
  return (
    <Svg width={size} height={(size * 160) / 240} viewBox={VB} accessible={false}>
      <Path
        d="M24 26h110a10 10 0 0 1 10 10v44a10 10 0 0 1-10 10H70l-20 18V90H24a10 10 0 0 1-10-10V36a10 10 0 0 1 10-10z"
        fill={colors.raised}
        stroke={colors.amber}
        strokeWidth="3"
      />
      <SvgText
        x="79"
        y="72"
        fontSize="40"
        fontWeight="bold"
        fill={colors.amber}
        textAnchor="middle"
      >
        ?
      </SvgText>
      <Path
        d="M216 70H130a10 10 0 0 0-10 10v34a10 10 0 0 0 10 10h58l16 14v-14h12a10 10 0 0 0 10-10V80a10 10 0 0 0-10-10z"
        fill={colors.surface}
        stroke={colors.text}
        strokeWidth="3"
      />
      <Line
        x1="136"
        y1="90"
        x2="204"
        y2="90"
        stroke={colors.muted}
        strokeWidth="4"
        strokeLinecap="round"
      />
      <Line
        x1="136"
        y1="104"
        x2="190"
        y2="104"
        stroke={colors.muted}
        strokeWidth="4"
        strokeLinecap="round"
      />
    </Svg>
  );
}

export function VoteIllustration({ size = 220 }: { size?: number }) {
  return (
    <Svg width={size} height={(size * 160) / 240} viewBox={VB} accessible={false}>
      <Rect
        x="70"
        y="60"
        width="100"
        height="84"
        rx="8"
        fill={colors.surface}
        stroke={colors.text}
        strokeWidth="3"
      />
      <Rect
        x="100"
        y="52"
        width="40"
        height="10"
        rx="2"
        fill={colors.bg}
        stroke={colors.text}
        strokeWidth="3"
      />
      <Rect
        x="96"
        y="14"
        width="48"
        height="60"
        rx="4"
        fill={colors.paper}
        rotation={-6}
        origin="120, 44"
      />
      <Path
        d="M108 44l8 9 16-18"
        stroke={colors.accent}
        strokeWidth="6"
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
        rotation={-6}
        origin="120, 44"
      />
      <Path d="M204 40l4 9 10 1-8 7 3 10-9-6-9 6 3-10-8-7 10-1z" fill={colors.amber} />
      <Path d="M36 40l3 7 8 1-6 5 2 8-7-4-7 4 2-8-6-5 8-1z" fill={colors.amber} opacity={0.6} />
    </Svg>
  );
}
