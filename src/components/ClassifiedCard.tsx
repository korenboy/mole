import { memo, useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Line } from 'react-native-svg';
import { useTranslation } from 'react-i18next';

import { colors, radii, spacing } from '@/theme';
import { Stamp } from './Stamp';
import { AppText } from './Text';

export interface ClassifiedCardProps {
  kind: 'word' | 'mole';
  word?: string;
  category?: string;
  caseNumber: number;
}

const LINES = Array.from({ length: 24 }, (_, i) => i * 26 + 14);

function Redaction({ width }: { width: `${number}%` }) {
  return <View style={[styles.redaction, { width }]} />;
}

/**
 * The secret card. Only ever mount this while the game store says revealVisible is true:
 * its tree contains the secret word.
 */
function ClassifiedCardBase({ kind, word, category, caseNumber }: ClassifiedCardProps) {
  const { t } = useTranslation();
  const reduced = useReducedMotion();
  const enter = useSharedValue(0);
  useEffect(() => {
    enter.value = reduced
      ? withTiming(1, { duration: 200 })
      : withSpring(1, { damping: 14, stiffness: 140 });
  }, [enter, reduced]);
  const style = useAnimatedStyle(() => ({
    opacity: Math.min(1, enter.value * 1.5),
    transform: [
      { perspective: 900 },
      { rotateX: `${(1 - enter.value) * 50}deg` },
      { translateY: (1 - enter.value) * 60 },
    ],
  }));

  return (
    <Animated.View
      style={[styles.card, style]}
      accessible
      accessibilityLabel={
        kind === 'mole'
          ? `${t('reveal.moleTitle')}. ${t('reveal.moleBody')}`
          : `${t('reveal.wordLabel')}: ${word ?? ''}. ${t('reveal.category', { category })}`
      }
    >
      <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" pointerEvents="none">
        {LINES.map((y) => (
          <Line
            key={y}
            x1="0"
            x2="100%"
            y1={y}
            y2={y}
            stroke={colors.inkMuted}
            strokeOpacity={0.12}
          />
        ))}
      </Svg>
      <View style={styles.header}>
        <AppText variant="label" color="ink" style={styles.classified}>
          {t('reveal.classified')}
        </AppText>
        <AppText variant="mono" color="inkMuted">
          {t('reveal.caseNumber', { n: String(caseNumber).padStart(3, '0') })}
        </AppText>
      </View>
      <View style={styles.rule} />
      <View style={styles.body}>
        {kind === 'word' ? (
          <>
            <AppText variant="label" color="inkMuted">
              {t('reveal.wordLabel')}
            </AppText>
            <AppText
              variant="title"
              color="ink"
              style={styles.word}
              numberOfLines={3}
              adjustsFontSizeToFit
              minimumFontScale={0.6}
            >
              {word}
            </AppText>
            <AppText variant="mono" color="inkMuted">
              {t('reveal.category', { category })}
            </AppText>
          </>
        ) : (
          <>
            <AppText
              variant="title"
              color="accent"
              style={styles.moleTitle}
              adjustsFontSizeToFit
              numberOfLines={2}
            >
              {t('reveal.moleTitle')}
            </AppText>
            <Redaction width="70%" />
            <AppText variant="body" color="ink">
              {t('reveal.moleBody')}
            </AppText>
          </>
        )}
        <View style={styles.bars}>
          <Redaction width="85%" />
          <Redaction width="55%" />
        </View>
      </View>
      <View style={styles.stampRow}>
        <Stamp text={t('reveal.stamp')} />
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.paper,
    borderRadius: radii.md,
    padding: spacing.xl,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOpacity: 0.5,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 10 },
    elevation: 8,
  },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  classified: { letterSpacing: 3, fontSize: 15 },
  rule: { height: 2, backgroundColor: colors.ink, marginVertical: spacing.sm, opacity: 0.8 },
  body: { gap: spacing.md, paddingVertical: spacing.md },
  word: { fontSize: 38, lineHeight: 46 },
  moleTitle: { fontSize: 34, lineHeight: 42 },
  bars: { gap: spacing.sm, marginTop: spacing.sm },
  redaction: { height: 12, backgroundColor: colors.ink, borderRadius: 2 },
  stampRow: { alignItems: 'flex-end', marginTop: spacing.sm, minHeight: 48 },
});

export const ClassifiedCard = memo(ClassifiedCardBase);
