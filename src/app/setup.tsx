import { useCallback, useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { ev, ScreenBoundary } from '@/analytics';
import { haptic } from '@/audio';
import {
  AppText,
  Button,
  Chip,
  ConfirmDialog,
  Header,
  Icon,
  NameInput,
  Screen,
  SectionTitle,
  SegmentedControl,
  Stepper,
  useTapGuard,
} from '@/components';
import {
  CUSTOM_CATEGORY_ID,
  MAX_PLAYERS,
  MIN_PLAYERS,
  TIMER_OPTIONS,
  autoSpyCount,
  maxManualSpies,
  normalizeName,
  validatePlayerNames,
  type DifficultySetting,
  type GameSettings,
  type SelectableCategoryId,
  type SpyMode,
  type TimerMinutes,
} from '@/engine';
import { useEntitlement } from '@/entitlements';
import {
  useCustomWordsStore,
  useGameStore,
  usePlayersStore,
  useSettingsStore,
  useSetupStore,
} from '@/state';
import { spacing } from '@/theme';
import { ALL_CATEGORY_IDS, getCategoryName } from '@/words';

const DIFFICULTIES: DifficultySetting[] = ['easy', 'medium', 'hard', 'mixed'];
const SPY_MODES: SpyMode[] = ['auto', 'manual', 'random'];

function initialNames(last: string[]): string[] {
  return Array.from({ length: MAX_PLAYERS }, (_, i) => last[i] ?? '');
}

export default function Setup() {
  const { t } = useTranslation();
  const { tap } = useTapGuard(800);
  const language = useSettingsStore((s) => s.language) ?? 'en';
  const setup = useSetupStore();
  const savedNames = usePlayersStore((s) => s.savedNames);
  const removeSavedName = usePlayersStore((s) => s.removeSavedName);
  const allWords = useCustomWordsStore((s) => s.words);
  const allCategoriesUnlocked = useEntitlement('allCategories');

  const [names, setNames] = useState<string[]>(() =>
    initialNames(usePlayersStore.getState().lastPlayers),
  );
  const [removing, setRemoving] = useState<string | null>(null);
  const [emptyPool, setEmptyPool] = useState(false);

  useEffect(() => {
    ev.setupStarted();
  }, []);

  const { playerCount } = setup;
  const customCount = useMemo(
    () => allWords.filter((w) => w.lang === language).length,
    [allWords, language],
  );
  const categoryList = allCategoriesUnlocked ? ALL_CATEGORY_IDS : ALL_CATEGORY_IDS.slice(0, 6);

  const effectiveNames = useMemo(
    () =>
      Array.from({ length: playerCount }, (_, i) => {
        const n = (names[i] ?? '').trim();
        return n || t('common.player', { n: i + 1 });
      }),
    [names, playerCount, t],
  );
  const validation = useMemo(() => validatePlayerNames(effectiveNames), [effectiveNames]);

  const effectiveCategories = useMemo(
    () => setup.categoryIds.filter((id) => id !== CUSTOM_CATEGORY_ID || customCount > 0),
    [setup.categoryIds, customCount],
  );

  const usedKeys = useMemo(
    () => new Set(names.slice(0, playerCount).map(normalizeName)),
    [names, playerCount],
  );
  const quickNames = useMemo(
    () => savedNames.filter((n) => !usedKeys.has(normalizeName(n))).slice(0, 12),
    [savedNames, usedKeys],
  );

  const setName = useCallback((i: number, text: string) => {
    setNames((prev) => prev.map((n, idx) => (idx === i ? text : n)));
  }, []);

  const addSaved = (name: string) => {
    const seat = Array.from({ length: playerCount }, (_, i) => i).find(
      (i) => !(names[i] ?? '').trim(),
    );
    if (seat === undefined) return;
    setName(seat, name);
    ev.setupSavedNameUsed();
  };

  const updateCategories = (ids: SelectableCategoryId[]) => {
    setup.setCategoryIds(ids);
    ev.setupCategoriesChanged({ count: ids.length, category_ids: ids });
  };
  const toggleCategory = (id: SelectableCategoryId) => {
    const on = setup.categoryIds.includes(id);
    updateCategories(on ? setup.categoryIds.filter((c) => c !== id) : [...setup.categoryIds, id]);
  };

  const spyCount =
    setup.spyMode === 'manual'
      ? Math.min(setup.manualSpyCount, maxManualSpies(playerCount))
      : setup.spyMode === 'auto'
        ? autoSpyCount(playerCount)
        : 0;

  const namedCount = names.slice(0, playerCount).filter((n) => n.trim()).length;
  // Friendly, non-blocking nudge: fewer than MIN_PLAYERS real names typed (blanks become "Player N").
  const needMoreNames = playerCount < MIN_PLAYERS || namedCount < MIN_PLAYERS;

  const reason =
    effectiveCategories.length === 0
      ? t('setup.reasonNoCategories')
      : !validation.ok
        ? t('setup.reasonNames')
        : null;

  const start = () =>
    tap(() => {
      if (reason) return;
      const settings: GameSettings = {
        playerNames: effectiveNames,
        spyMode: setup.spyMode,
        manualSpyCount: Math.min(setup.manualSpyCount, maxManualSpies(playerCount)),
        categoryIds: effectiveCategories,
        difficulty: setup.difficulty,
        timerMinutes: setup.timerMinutes,
        language,
      };
      const res = useGameStore.getState().startGame(settings, {
        // Only remember names the user typed, never the "Player N" placeholders.
        rememberNames: names.slice(0, playerCount).filter((n) => n.trim()),
      });
      if (res.ok) {
        router.replace('/game/reveal');
      } else {
        haptic('error');
        ev.errorShown({ screen: 'setup', code: 'word_bank_empty' });
        setEmptyPool(true);
      }
    });

  return (
    <ScreenBoundary screen="setup">
      <Screen
        keyboard
        scroll
        edges={['top', 'bottom']}
        footer={
          <View style={styles.footer}>
            {reason ? (
              <AppText variant="caption" color="danger" center>
                {reason}
              </AppText>
            ) : needMoreNames ? (
              <AppText variant="caption" color="muted" center>
                {t('setup.needPlayers', { min: MIN_PLAYERS, count: namedCount })}
              </AppText>
            ) : null}
            <Button
              label={t('setup.start')}
              analyticsId="start_game"
              disabled={!!reason}
              onPress={start}
            />
          </View>
        }
      >
        <Header title={t('setup.title')} />
        <Button
          label={t('setup.howTo')}
          variant="ghost"
          analyticsId="how_to_play"
          icon={<Icon name="question" size={20} />}
          onPress={() => router.push('/howto?source=setup')}
        />

        <View style={styles.section}>
          <SectionTitle title={t('setup.players.title')} />
          <View style={styles.centerRow}>
            <AppText variant="body" style={styles.flex}>
              {t('setup.players.count')}
            </AppText>
            <Stepper
              value={playerCount}
              min={MIN_PLAYERS}
              max={MAX_PLAYERS}
              label={t('setup.players.count')}
              onChange={(n) => {
                setup.setPlayerCount(n);
                ev.setupPlayersCountChanged({ count: n });
              }}
            />
          </View>
          <View style={styles.names}>
            {Array.from({ length: playerCount }, (_, i) => {
              const err = validation.errors[i];
              return (
                <NameInput
                  key={i}
                  index={i}
                  value={names[i] ?? ''}
                  placeholder={t('common.player', { n: i + 1 })}
                  label={t('setup.players.nameLabel', { n: i + 1 })}
                  error={err === 'duplicate' ? t('setup.players.errorDuplicate') : null}
                  onChangeText={(text) => setName(i, text)}
                />
              );
            })}
          </View>
          {quickNames.length > 0 ? (
            <View style={styles.saved}>
              <SectionTitle title={t('setup.players.saved')} hint={t('setup.players.savedHint')} />
              <View style={styles.wrap}>
                {quickNames.map((n) => (
                  <Chip
                    key={n}
                    mode="action"
                    label={n}
                    accessibilityLabel={t('a11y.savedName', { name: n })}
                    onPress={() => addSaved(n)}
                    onLongPress={() => {
                      haptic('warning');
                      setRemoving(n);
                    }}
                  />
                ))}
              </View>
            </View>
          ) : null}
        </View>

        <View style={styles.section}>
          <SectionTitle title={t('setup.spies.title')} />
          <SegmentedControl
            value={setup.spyMode}
            options={SPY_MODES.map((m) => ({ value: m, label: t(`setup.spies.${m}`) }))}
            onChange={(m) => {
              setup.setSpyMode(m);
              ev.setupSpiesModeChanged({
                mode: m,
                count:
                  m === 'manual'
                    ? setup.manualSpyCount
                    : m === 'auto'
                      ? autoSpyCount(playerCount)
                      : 0,
              });
            }}
          />
          <View style={styles.spyInfo}>
            {setup.spyMode === 'auto' ? (
              <AppText variant="body" color="muted">
                {t('setup.spies.autoValue', {
                  spies: t('common.spies', { count: spyCount }),
                  players: t('common.players', { count: playerCount }),
                })}
              </AppText>
            ) : null}
            {setup.spyMode === 'random' ? (
              <AppText variant="body" color="muted">
                {t('setup.spies.randomHint')}
              </AppText>
            ) : null}
            {setup.spyMode === 'manual' ? (
              <View style={styles.centerRow}>
                <AppText variant="body" style={styles.flex}>
                  {t('setup.spies.manualCount')}
                </AppText>
                <Stepper
                  value={Math.min(setup.manualSpyCount, maxManualSpies(playerCount))}
                  min={1}
                  max={maxManualSpies(playerCount)}
                  label={t('setup.spies.manualCount')}
                  format={(v) => String(v)}
                  onChange={(n) => {
                    setup.setManualSpyCount(n);
                    ev.setupSpiesModeChanged({ mode: 'manual', count: n });
                  }}
                />
              </View>
            ) : null}
          </View>
        </View>

        <View style={styles.section}>
          <SectionTitle title={t('setup.categories.title')} />
          <View style={styles.wrap}>
            <Chip
              mode="action"
              label={t('setup.categories.selectAll')}
              onPress={() =>
                updateCategories([
                  ...categoryList,
                  ...(customCount > 0 ? [CUSTOM_CATEGORY_ID] : []),
                ])
              }
            />
            <Chip
              mode="action"
              label={t('setup.categories.selectNone')}
              onPress={() => updateCategories([])}
            />
          </View>
          <View style={[styles.wrap, styles.gapTop]}>
            {categoryList.map((id) => (
              <Chip
                key={id}
                label={getCategoryName(id, language)}
                selected={setup.categoryIds.includes(id)}
                onPress={() => toggleCategory(id)}
              />
            ))}
            <Chip
              label={t('setup.categories.custom', { count: customCount })}
              selected={customCount > 0 && setup.categoryIds.includes(CUSTOM_CATEGORY_ID)}
              onPress={() =>
                customCount > 0 ? toggleCategory(CUSTOM_CATEGORY_ID) : router.push('/custom-words')
              }
            />
          </View>
          <View style={styles.gapTop}>
            <Button
              label={t('setup.categories.manageCustom')}
              variant="ghost"
              analyticsId="custom_words"
              onPress={() => router.push('/custom-words')}
            />
          </View>
        </View>

        <View style={styles.section}>
          <SectionTitle title={t('setup.difficulty.title')} />
          <SegmentedControl
            value={setup.difficulty}
            options={DIFFICULTIES.map((d) => ({ value: d, label: t(`setup.difficulty.${d}`) }))}
            onChange={(d) => {
              setup.setDifficulty(d);
              ev.setupDifficultyChanged({ difficulty: d });
            }}
          />
        </View>

        <View style={styles.section}>
          <SectionTitle title={t('setup.timer.title')} />
          <SegmentedControl<TimerMinutes>
            value={setup.timerMinutes}
            options={TIMER_OPTIONS.map((m) => ({
              value: m,
              label: m === 0 ? t('setup.timer.off') : String(m),
              accessibilityLabel:
                m === 0 ? t('setup.timer.off') : t('common.minutes', { count: m }),
            }))}
            onChange={(m) => {
              setup.setTimerMinutes(m);
              ev.setupTimerChanged({ minutes: m });
            }}
          />
        </View>

        <ConfirmDialog
          visible={removing !== null}
          title={t('setup.removeName.title')}
          message={t('setup.removeName.message', { name: removing ?? '' })}
          confirmLabel={t('common.delete')}
          destructive
          onCancel={() => setRemoving(null)}
          onConfirm={() => {
            if (removing) removeSavedName(removing);
            setRemoving(null);
          }}
        />
        <ConfirmDialog
          visible={emptyPool}
          title={t('errors.title')}
          message={t('errors.wordBankEmpty')}
          confirmLabel={t('common.ok')}
          hideCancel
          onCancel={() => setEmptyPool(false)}
          onConfirm={() => setEmptyPool(false)}
        />
      </Screen>
    </ScreenBoundary>
  );
}

const styles = StyleSheet.create({
  section: { marginBottom: spacing.xl },
  flex: { flex: 1 },
  centerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginBottom: spacing.md,
  },
  names: { gap: spacing.sm },
  saved: { marginTop: spacing.lg },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  gapTop: { marginTop: spacing.sm },
  spyInfo: { marginTop: spacing.md, gap: spacing.sm },
  footer: { gap: spacing.sm },
});
