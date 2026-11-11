import { SCORING } from './scoringConfig';
import type { ScoringConfig } from './scoringConfig';
import type { Role, RoundOutcome, Vote } from './types';

function votedSpyIndex(roles: readonly Role[], vote: Vote): number | null {
  if (vote.kind !== 'player') return null;
  return roles[vote.playerIndex] === 'spy' ? vote.playerIndex : null;
}

/** True when a spy was picked and therefore gets a last chance to guess the word. */
export function needsLastChance(roles: readonly Role[], vote: Vote): boolean {
  return votedSpyIndex(roles, vote) !== null;
}

/**
 * `spyGuessCorrect` is only consulted when a spy was caught; null there is treated as a
 * failed guess (callers should check needsLastChance first).
 */
export function resolveOutcome(
  roles: readonly Role[],
  vote: Vote,
  spyGuessCorrect: boolean | null,
): RoundOutcome {
  const hasSpy = roles.includes('spy');
  if (!hasSpy) return vote.kind === 'skip' ? 'no_spy_correct' : 'no_spy_wrong';
  if (votedSpyIndex(roles, vote) === null) return 'spy_escaped';
  return spyGuessCorrect === true ? 'spy_caught_guessed' : 'spy_caught_failed';
}

export function scoreRound(
  roles: readonly Role[],
  vote: Vote,
  outcome: RoundOutcome,
  config: ScoringConfig = SCORING,
): { points: number[]; winners: boolean[] } {
  const points = roles.map(() => 0);
  const isSpy = roles.map((r) => r === 'spy');
  let winners: boolean[];
  const caught = votedSpyIndex(roles, vote);
  switch (outcome) {
    case 'spy_escaped':
      roles.forEach((r, i) => {
        if (r === 'spy') points[i] = config.spyEscaped;
      });
      winners = isSpy;
      break;
    case 'spy_caught_guessed':
      roles.forEach((r, i) => {
        if (r === 'spy')
          points[i] = i === caught ? config.spyCaughtGuessed : config.spyCaughtGuessedPartner;
      });
      winners = isSpy;
      break;
    case 'spy_caught_failed':
      roles.forEach((r, i) => {
        if (r === 'regular') points[i] = config.regularCatchesSpy;
      });
      winners = isSpy.map((s) => !s);
      break;
    case 'no_spy_correct':
      roles.forEach((_, i) => {
        points[i] = config.noSpyCorrect;
      });
      winners = roles.map(() => true);
      break;
    case 'no_spy_wrong':
      roles.forEach((_, i) => {
        points[i] = config.noSpyWrong;
      });
      winners = roles.map(() => false);
      break;
  }
  return { points, winners };
}
