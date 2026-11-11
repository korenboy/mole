import { useRef, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import Animated, { ZoomIn } from 'react-native-reanimated';
import { useTranslation } from 'react-i18next';

import { ScreenBoundary } from '@/analytics';
import { haptic, playSound } from '@/audio';
import { AppText, Button, Icon, Screen, useGamePhaseGuard, useTapGuard } from '@/components';
import type { GuessMethod } from '@/engine';
import { useIsRTL } from '@/i18n/rtl';
import { useGameStore } from '@/state';
import { colors, fontFamily, MIN_TARGET, radii, spacing } from '@/theme';

type Stage = 'pass' | 'guess' | 'feedback';

export default function LastChance() {
  const { t } = useTranslation();
  const rtl = useIsRTL();
  const suspend = useRef(false);
  const { ok } = useGamePhaseGuard('last_chance', suspend);
  const settings = useGameStore((s) => s.settings);
  const vote = useGameStore((s) => s.vote);
  const options = useGameStore((s) => s.guessOptions);
  const { tap } = useTapGuard(600);

  const [stage, setStage] = useState<Stage>('pass');
  const [selected, setSelected] = useState<string | null>(null);
  const [typing, setTyping] = useState(false);
  const [text, setText] = useState('');
  const [correct, setCorrect] = useState<boolean | null>(null);

  if (stage !== 'feedback' && (!ok || !settings || !vote)) return <Screen>{null}</Screen>;

  const name = vote?.kind === 'player' ? (settings?.playerNames[vote.playerIndex] ?? '') : '';

  const submit = () =>
    tap(() => {
      const guess = typing ? text.trim() : selected;
      if (!guess) return;
      const method: GuessMethod = typing ? 'typed' : 'option';
      suspend.current = true;
      const res = useGameStore.getState().submitSpyGuess(guess, method);
      const right = res === true;
      setCorrect(right);
      setStage('feedback');
      playSound(right ? 'success' : 'fail');
      haptic(right ? 'success' : 'error');
      setTimeout(() => router.replace('/game/result'), 2200);
    });

  return (
    <ScreenBoundary screen="last_chance">
      <Screen keyboard scroll contentStyle={styles.content}>
        {stage === 'pass' ? (
          <>
            <View style={styles.center}>
              <Icon name="user" size={44} color={colors.muted} />
              <AppText variant="title" center>
                {t('lastChance.passTo', { name })}
              </AppText>
              <AppText variant="body" color="muted" center>
                {t('lastChance.passSub')}
              </AppText>
            </View>
            <Button
              label={t('lastChance.ready', { name })}
              onPress={() => tap(() => setStage('guess'))}
            />
          </>
        ) : null}

        {stage === 'guess' ? (
          <>
            <AppText variant="title" center>
              {t('lastChance.pickWord')}
            </AppText>
            {typing ? (
              <TextInput
                value={text}
                onChangeText={setText}
                placeholder={t('lastChance.placeholder')}
                placeholderTextColor={colors.muted}
                autoFocus
                autoCorrect={false}
                autoComplete="off"
                textContentType="none"
                spellCheck={false}
                maxLength={40}
                returnKeyType="done"
                keyboardAppearance="dark"
                selectionColor={colors.amber}
                accessibilityLabel={t('lastChance.placeholder')}
                maxFontSizeMultiplier={1.3}
                style={[styles.input, { writingDirection: rtl ? 'rtl' : 'ltr' }]}
              />
            ) : (
              <View style={styles.grid} accessibilityRole="radiogroup">
                {options.map((o) => {
                  const on = selected === o;
                  return (
                    <Pressable
                      key={o}
                      onPress={() => {
                        haptic('selection');
                        setSelected(o);
                      }}
                      accessibilityRole="radio"
                      accessibilityState={{ checked: on }}
                      accessibilityLabel={t('a11y.guessOption', { word: o })}
                      style={[styles.option, on && styles.optionOn]}
                    >
                      <AppText variant="bodyBold" center numberOfLines={2} adjustsFontSizeToFit>
                        {o}
                      </AppText>
                    </Pressable>
                  );
                })}
              </View>
            )}
            <Button
              label={typing ? t('lastChance.optionsInstead') : t('lastChance.typeInstead')}
              variant="ghost"
              onPress={() => setTyping((v) => !v)}
            />
            <Button
              label={t('lastChance.submit')}
              analyticsId="submit_guess"
              disabled={typing ? text.trim().length === 0 : selected === null}
              onPress={submit}
            />
          </>
        ) : null}

        {stage === 'feedback' ? (
          <Animated.View entering={ZoomIn.springify()} style={styles.center}>
            <Icon
              name={correct ? 'check' : 'close'}
              size={96}
              color={correct ? colors.success : colors.danger}
              strokeWidth={2.5}
            />
            <AppText variant="display" center color={correct ? 'success' : 'danger'}>
              {correct ? t('lastChance.correct') : t('lastChance.wrong')}
            </AppText>
          </Animated.View>
        ) : null}
      </Screen>
    </ScreenBoundary>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.lg, paddingTop: spacing.xl, justifyContent: 'center' },
  center: { alignItems: 'center', gap: spacing.md, paddingVertical: spacing.xl },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  option: {
    flexBasis: '48%',
    flexGrow: 1,
    minHeight: 64,
    borderRadius: radii.lg,
    borderWidth: 2,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
  },
  optionOn: { borderColor: colors.amber, backgroundColor: colors.raised },
  input: {
    minHeight: MIN_TARGET + 8,
    borderRadius: radii.md,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    color: colors.text,
    fontFamily: fontFamily.regular,
    fontSize: 20,
    paddingHorizontal: spacing.lg,
  },
});
