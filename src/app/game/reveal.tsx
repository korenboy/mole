import { memo, useEffect, useRef, useState } from 'react';
import { AppState, StyleSheet, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useTranslation } from 'react-i18next';

import { ScreenBoundary } from '@/analytics';
import { playSound } from '@/audio';
import {
  AppText,
  Button,
  ClassifiedCard,
  HoldToRevealButton,
  Icon,
  Screen,
  useGamePhaseGuard,
  useTapGuard,
} from '@/components';
import { useGameStore } from '@/state';
import { colors, spacing } from '@/theme';
import { getCategoryName } from '@/words';
import type { CategoryId } from '@/engine';

const INTERSTITIAL_MS = 300;

function Progress({ index, total }: { index: number; total: number }) {
  const { t } = useTranslation();
  return (
    <View
      style={styles.progress}
      accessible
      accessibilityLabel={t('a11y.progress', { current: index + 1, total })}
    >
      <View style={styles.dots}>
        {Array.from({ length: total }, (_, i) => (
          <View
            key={i}
            style={[styles.dot, i < index && styles.dotDone, i === index && styles.dotNow]}
          />
        ))}
      </View>
      <AppText variant="caption" center>
        {t('reveal.progress', { current: index + 1, total })}
      </AppText>
    </View>
  );
}

/** Mounted ONLY while the card is visible: this subtree contains the secret. */
const RevealedCard = memo(function RevealedCard({ onHide }: { onHide: () => void }) {
  const { t } = useTranslation();
  const round = useGameStore((s) => s.round);
  // Freeze the seat this card was mounted for: when hideCard() advances revealIndex the card
  // must never re-render with the next player's role, even for a single frame.
  const [index] = useState(() => useGameStore.getState().revealIndex);
  const language = useGameStore((s) => s.settings?.language) ?? 'en';
  const { block } = useTapGuard(400);
  const [armed, setArmed] = useState(false);

  useEffect(() => {
    playSound('reveal');
    block(400);
    const id = setTimeout(() => setArmed(true), 400);
    return () => clearTimeout(id);
  }, [block]);

  if (!round) return null;
  const isSpy = round.roles[index] === 'spy';
  const caseNumber = 100 + (round.startedAt % 900);
  const category =
    round.word.categoryId === 'custom'
      ? t('customWords.title')
      : getCategoryName(round.word.categoryId as CategoryId, language);

  return (
    <>
      <View style={styles.cardWrap}>
        {isSpy ? (
          <ClassifiedCard kind="mole" caseNumber={caseNumber} />
        ) : (
          <ClassifiedCard
            kind="word"
            word={round.word.text}
            category={category}
            caseNumber={caseNumber}
          />
        )}
      </View>
      <Animated.View entering={FadeIn.delay(500)} style={styles.bottom}>
        <Button
          label={t('reveal.hideAndPass')}
          analyticsId="hide_card"
          accessibilityHint={t('a11y.hideHint')}
          disabled={!armed}
          onPress={onHide}
        />
      </Animated.View>
    </>
  );
});

export default function Reveal() {
  const { t } = useTranslation();
  const { ok } = useGamePhaseGuard('reveal');
  const settings = useGameStore((s) => s.settings);
  const revealIndex = useGameStore((s) => s.revealIndex);
  const revealVisible = useGameStore((s) => s.revealVisible);
  const { tap } = useTapGuard(400);

  // If a card is already visible when this screen mounts (remount / restore), require a re-hold.
  const [obscured, setObscured] = useState(() => useGameStore.getState().revealVisible);
  const [interstitial, setInterstitial] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  // Cover the card as soon as the app leaves the foreground.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state !== 'active' && useGameStore.getState().revealVisible) setObscured(true);
    });
    return () => sub.remove();
  }, []);

  const onHold = () =>
    tap(() => {
      const st = useGameStore.getState();
      if (st.revealVisible) {
        // Same player re-holding after the app was backgrounded.
        setObscured(false);
        return;
      }
      if (st.revealCard()) setObscured(false);
    });

  const onHide = () =>
    tap(() => {
      setInterstitial(true);
      useGameStore.getState().hideCard();
      timer.current = setTimeout(() => setInterstitial(false), INTERSTITIAL_MS);
    });

  if (!ok || !settings) return <Screen>{null}</Screen>;

  const name = settings.playerNames[revealIndex] ?? '';
  const total = settings.playerNames.length;

  let body;
  if (interstitial) {
    body = <View style={styles.flex} />;
  } else if (revealVisible && !obscured) {
    body = <RevealedCard onHide={onHide} />;
  } else {
    body = (
      <>
        {revealVisible ? (
          <View style={styles.pass}>
            <Icon name="eye-off" size={56} color={colors.amber} />
            <AppText variant="heading" center>
              {t('reveal.obscured')}
            </AppText>
          </View>
        ) : (
          <View style={styles.pass}>
            <Icon name="user" size={44} color={colors.muted} />
            <AppText variant="subheading" color="muted" center>
              {t('reveal.passTo')}
            </AppText>
            <AppText
              variant="display"
              center
              numberOfLines={2}
              adjustsFontSizeToFit
              style={styles.name}
            >
              {name}
            </AppText>
          </View>
        )}
        <View style={styles.bottom}>
          <HoldToRevealButton
            label={revealVisible ? t('reveal.obscuredAction') : t('reveal.holdToReveal')}
            subLabel={
              revealVisible
                ? undefined
                : `${t('reveal.imPlayer', { name })} · ${t('reveal.holdHint')}`
            }
            onComplete={onHold}
          />
        </View>
      </>
    );
  }

  return (
    <ScreenBoundary screen="reveal">
      <Screen scroll contentStyle={styles.content}>
        <Progress index={revealIndex} total={total} />
        {body}
      </Screen>
    </ScreenBoundary>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { gap: spacing.xl, paddingTop: spacing.lg, justifyContent: 'space-between' },
  progress: { alignItems: 'center', gap: spacing.xs },
  dots: { flexDirection: 'row', gap: 6, flexWrap: 'wrap', justifyContent: 'center' },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.border },
  dotDone: { backgroundColor: colors.muted },
  dotNow: { backgroundColor: colors.amber, width: 18 },
  pass: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.md },
  name: { paddingVertical: spacing.sm },
  cardWrap: { flex: 1, justifyContent: 'center' },
  bottom: { alignItems: 'stretch', paddingBottom: spacing.md },
});
