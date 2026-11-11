import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { ev, ScreenBoundary } from '@/analytics';
import { haptic } from '@/audio';
import { AppText, Button, Card, Header, Icon, Screen } from '@/components';
import { MAX_CUSTOM_WORD_LENGTH, useCustomWordsStore, useSettingsStore } from '@/state';
import { useIsRTL } from '@/i18n/rtl';
import { colors, fontFamily, MIN_TARGET, radii, spacing } from '@/theme';

export default function CustomWords() {
  const { t } = useTranslation();
  const rtl = useIsRTL();
  const language = useSettingsStore((s) => s.language) ?? 'en';
  const allWords = useCustomWordsStore((s) => s.words);
  const addWord = useCustomWordsStore((s) => s.addWord);
  const removeWord = useCustomWordsStore((s) => s.removeWord);
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);

  const words = useMemo(() => allWords.filter((w) => w.lang === language), [allWords, language]);

  const submit = () => {
    const res = addWord(text, language);
    if (res.ok) {
      haptic('success');
      setText('');
      setError(null);
      ev.customWordAdded({ count: words.length + 1 });
    } else {
      haptic('error');
      setError(
        res.error === 'duplicate'
          ? t('customWords.errorDuplicate')
          : res.error === 'too_long'
            ? t('customWords.errorTooLong')
            : t('customWords.errorEmpty'),
      );
    }
  };

  return (
    <ScreenBoundary screen="custom_words">
      <Screen keyboard scroll>
        <Header title={t('customWords.title')} />
        <AppText variant="caption" style={styles.sub}>
          {t('customWords.subtitle', { language: t(`customWords.languageName.${language}`) })}
        </AppText>
        <View style={styles.inputRow}>
          <TextInput
            value={text}
            onChangeText={(v) => {
              setText(v);
              if (error) setError(null);
            }}
            onSubmitEditing={submit}
            placeholder={t('customWords.placeholder')}
            placeholderTextColor={colors.muted}
            maxLength={MAX_CUSTOM_WORD_LENGTH}
            returnKeyType="done"
            autoCorrect={false}
            autoComplete="off"
            textContentType="none"
            spellCheck={false}
            keyboardAppearance="dark"
            selectionColor={colors.amber}
            accessibilityLabel={t('customWords.placeholder')}
            maxFontSizeMultiplier={1.3}
            style={[
              styles.input,
              { writingDirection: rtl ? 'rtl' : 'ltr' },
              error ? styles.inputError : null,
            ]}
          />
          <Button label={t('customWords.add')} onPress={submit} style={styles.addBtn} />
        </View>
        {error ? (
          <AppText variant="caption" color="danger" style={styles.error}>
            {error}
          </AppText>
        ) : null}
        <AppText variant="label" style={styles.count}>
          {t('customWords.count', { count: words.length })}
        </AppText>
        {words.length === 0 ? (
          <Card>
            <AppText variant="body" color="muted" center>
              {t('customWords.empty')}
            </AppText>
          </Card>
        ) : (
          <View style={styles.list}>
            {words.map((w) => (
              <View key={w.id} style={styles.item}>
                <AppText variant="body" style={styles.itemText}>
                  {w.text}
                </AppText>
                <Pressable
                  onPress={() => {
                    haptic('light');
                    removeWord(w.id);
                    ev.customWordRemoved({ count: Math.max(0, words.length - 1) });
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={t('a11y.removeWord', { word: w.text })}
                  style={styles.delete}
                  hitSlop={6}
                >
                  <Icon name="trash" size={20} color={colors.danger} />
                </Pressable>
              </View>
            ))}
          </View>
        )}
      </Screen>
    </ScreenBoundary>
  );
}

const styles = StyleSheet.create({
  sub: { marginBottom: spacing.lg },
  inputRow: { flexDirection: 'row', gap: spacing.sm, alignItems: 'center' },
  input: {
    flex: 1,
    minHeight: 54,
    borderRadius: radii.md,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    color: colors.text,
    fontFamily: fontFamily.regular,
    fontSize: 17,
    paddingHorizontal: spacing.lg,
  },
  inputError: { borderColor: colors.danger },
  addBtn: { paddingHorizontal: spacing.lg },
  error: { marginTop: spacing.xs },
  count: { marginTop: spacing.xl, marginBottom: spacing.sm },
  list: { gap: spacing.sm },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: MIN_TARGET,
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingStart: spacing.lg,
  },
  itemText: { flex: 1, paddingVertical: spacing.sm },
  delete: { width: MIN_TARGET, height: MIN_TARGET, alignItems: 'center', justifyContent: 'center' },
});
