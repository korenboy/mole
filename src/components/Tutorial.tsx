import { useEffect, useMemo, useRef, useState } from 'react';
import { PanResponder, StyleSheet, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useTranslation } from 'react-i18next';

import { useIsRTL } from '@/i18n/rtl';
import { colors, spacing } from '@/theme';
import { Button } from './Button';
import {
  AskIllustration,
  PassIllustration,
  RolesIllustration,
  VoteIllustration,
} from './Illustrations';
import { AppText } from './Text';

export interface TutorialProps {
  /** Fires on mount for slide 0 and on every change. */
  onSlideViewed?: (index: number) => void;
  onSkip?: (index: number) => void;
  onDone: () => void;
  /** Label of the final button. */
  doneLabel?: string;
  /** Show skip button (hidden in howto where back exists). */
  showSkip?: boolean;
}

const SLIDES = [
  { key: 'roles', Art: RolesIllustration },
  { key: 'pass', Art: PassIllustration },
  { key: 'ask', Art: AskIllustration },
  { key: 'vote', Art: VoteIllustration },
] as const;

/**
 * Manually paged (no horizontal ScrollView) so RTL math is explicit:
 * the row lays out slide 0 at the reading start; translateX = dir * index * width where
 * dir = -1 in LTR (slides move left) and +1 in RTL (slides move right).
 */
export function Tutorial({
  onSlideViewed,
  onSkip,
  onDone,
  doneLabel,
  showSkip = true,
}: TutorialProps) {
  const { t } = useTranslation();
  const rtl = useIsRTL();
  const reduced = useReducedMotion();
  const [index, setIndex] = useState(0);
  const [width, setWidth] = useState(0);
  const x = useSharedValue(0);
  const last = index === SLIDES.length - 1;
  const dir = rtl ? 1 : -1;

  const viewed = useRef(onSlideViewed);
  useEffect(() => {
    viewed.current = onSlideViewed;
  });

  useEffect(() => {
    viewed.current?.(index);
  }, [index]);

  useEffect(() => {
    x.value = withTiming(dir * index * width, { duration: reduced ? 0 : 280 });
  }, [index, width, dir, reduced, x]);

  const go = (d: number) => setIndex((i) => Math.max(0, Math.min(SLIDES.length - 1, i + d)));

  const pan = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, g) =>
          Math.abs(g.dx) > 16 && Math.abs(g.dx) > Math.abs(g.dy) * 1.5,
        onPanResponderRelease: (_, g) => {
          if (Math.abs(g.dx) < 40) return;
          // Swiping toward the reading start goes back, toward the end goes forward.
          const towardEnd = rtl ? g.dx > 0 : g.dx < 0;
          setIndex((i) => Math.max(0, Math.min(SLIDES.length - 1, i + (towardEnd ? 1 : -1))));
        },
      }),
    [rtl],
  );

  const rowStyle = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));

  return (
    <View style={styles.root}>
      <View
        style={styles.viewport}
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
        {...pan.panHandlers}
      >
        {width > 0 ? (
          <Animated.View style={[styles.row, { width: width * SLIDES.length }, rowStyle]}>
            {SLIDES.map(({ key, Art }, i) => (
              <View
                key={key}
                style={[styles.slide, { width }]}
                accessibilityElementsHidden={i !== index}
                importantForAccessibility={i === index ? 'auto' : 'no-hide-descendants'}
              >
                <Art />
                <AppText variant="title" center>
                  {t(`howto.slides.${key}.title`)}
                </AppText>
                <AppText variant="body" color="muted" center>
                  {t(`howto.slides.${key}.body`)}
                </AppText>
              </View>
            ))}
          </Animated.View>
        ) : null}
      </View>
      <View
        style={styles.dots}
        accessible
        accessibilityLabel={t('a11y.dot', { current: index + 1, total: SLIDES.length })}
      >
        {SLIDES.map((s, i) => (
          <View key={s.key} style={[styles.dot, i === index && styles.dotActive]} />
        ))}
      </View>
      <View style={styles.actions}>
        {last ? (
          <Button
            label={doneLabel ?? t('onboarding.tutorial.done')}
            analyticsId="onboarding_done"
            onPress={onDone}
          />
        ) : (
          <>
            <Button
              label={t('onboarding.tutorial.next')}
              analyticsId="onboarding_next"
              onPress={() => go(1)}
            />
            {showSkip ? (
              <Button
                label={t('onboarding.tutorial.skip')}
                variant="ghost"
                analyticsId="onboarding_skip"
                onPress={() => onSkip?.(index)}
              />
            ) : null}
          </>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  viewport: { flex: 1, overflow: 'hidden' },
  row: { flex: 1, flexDirection: 'row' },
  slide: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.lg,
    paddingHorizontal: spacing.md,
  },
  dots: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.lg,
  },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.border },
  dotActive: { backgroundColor: colors.amber, width: 22 },
  actions: { gap: spacing.sm, minHeight: 54 * 2 + spacing.sm },
});
