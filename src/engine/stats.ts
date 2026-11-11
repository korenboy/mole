import { normalizeName } from './normalize';
import type { PlayerStats, Role } from './types';

export function applyRoundToStats(
  stats: Record<string, PlayerStats>,
  names: readonly string[],
  roles: readonly Role[],
  winners: readonly boolean[],
  points: readonly number[],
  isFirstRoundOfGame: boolean,
  now: number,
): Record<string, PlayerStats> {
  const next: Record<string, PlayerStats> = { ...stats };
  names.forEach((rawName, i) => {
    const name = rawName.trim();
    const key = normalizeName(name);
    const prev: PlayerStats = next[key] ?? {
      name,
      gamesPlayed: 0,
      roundsAsSpy: 0,
      roundsAsRegular: 0,
      winsAsSpy: 0,
      winsAsRegular: 0,
      totalPoints: 0,
      currentStreak: 0,
      bestStreak: 0,
      lastPlayedAt: now,
    };
    const isSpy = roles[i] === 'spy';
    const won = winners[i] === true;
    const streak = won ? prev.currentStreak + 1 : 0;
    next[key] = {
      name,
      gamesPlayed: prev.gamesPlayed + (isFirstRoundOfGame ? 1 : 0),
      roundsAsSpy: prev.roundsAsSpy + (isSpy ? 1 : 0),
      roundsAsRegular: prev.roundsAsRegular + (isSpy ? 0 : 1),
      winsAsSpy: prev.winsAsSpy + (isSpy && won ? 1 : 0),
      winsAsRegular: prev.winsAsRegular + (!isSpy && won ? 1 : 0),
      totalPoints: prev.totalPoints + (points[i] ?? 0),
      currentStreak: streak,
      bestStreak: Math.max(prev.bestStreak, streak),
      lastPlayedAt: now,
    };
  });
  return next;
}
