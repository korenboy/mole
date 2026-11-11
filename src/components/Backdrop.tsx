import { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Circle, Defs, Pattern, Rect } from 'react-native-svg';

import { colors } from '@/theme';

const DOTS = [
  [3, 5, 0.7],
  [11, 19, 0.5],
  [19, 9, 0.9],
  [27, 31, 0.6],
  [35, 14, 0.5],
  [7, 33, 0.8],
  [23, 22, 0.5],
  [31, 3, 0.6],
] as const;

/** Dark gradient vignette + very subtle tiled grain. Static, rendered once. */
function BackdropBase() {
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <LinearGradient
        colors={['#17171C', colors.bg, '#060607']}
        locations={[0, 0.55, 1]}
        style={StyleSheet.absoluteFill}
      />
      <Svg style={StyleSheet.absoluteFill} width="100%" height="100%">
        <Defs>
          <Pattern id="grain" width="40" height="40" patternUnits="userSpaceOnUse">
            {DOTS.map(([x, y, r], i) => (
              <Circle key={i} cx={x} cy={y} r={r} fill="#FFFFFF" opacity={0.05} />
            ))}
          </Pattern>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#grain)" />
      </Svg>
    </View>
  );
}

export const Backdrop = memo(BackdropBase);
