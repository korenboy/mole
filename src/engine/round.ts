import { assignRoles, resolveSpyCount } from './spies';
import { buildWordPool, pickWord } from './words';
import type { CustomWord, GameSettings, Rng, Round, WordBank } from './types';

export interface CreateRoundParams {
  settings: GameSettings;
  bank: WordBank;
  customWords: readonly CustomWord[];
  /** Recently used words for settings.language, most recent first. */
  recent: readonly string[];
  roundNumber: number;
  rng: Rng;
  now: number;
}

export function createRound(params: CreateRoundParams): { round: Round } | { error: 'empty_pool' } {
  const { settings, bank, customWords, recent, roundNumber, rng, now } = params;
  const pool = buildWordPool(
    bank,
    customWords,
    settings.categoryIds,
    settings.difficulty,
    settings.language,
  );
  const word = pickWord(pool, recent, rng);
  if (!word) return { error: 'empty_pool' };
  const players = settings.playerNames.length;
  const spyCount = resolveSpyCount(players, settings.spyMode, settings.manualSpyCount, rng);
  const { roles, spyIndices } = assignRoles(players, spyCount, rng);
  return { round: { roundNumber, word, roles, spyIndices, startedAt: now } };
}
