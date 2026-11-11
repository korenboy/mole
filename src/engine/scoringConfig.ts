/** Single source of truth for round scoring. */
export interface ScoringConfig {
  /** Every spy when no spy was caught. */
  spyEscaped: number;
  /** The caught spy when they guess the word. */
  spyCaughtGuessed: number;
  /** The caught spy's partner (two-spy rounds) when the caught spy guesses the word. */
  spyCaughtGuessedPartner: number;
  /** Every regular player when a spy is caught and fails to guess. */
  regularCatchesSpy: number;
  /** Every regular player in a zero-spy round when the group picks "nobody". */
  noSpyCorrect: number;
  /** Every player in a zero-spy round when the group accuses someone. */
  noSpyWrong: number;
}

export const SCORING: ScoringConfig = {
  spyEscaped: 1,
  spyCaughtGuessed: 2,
  spyCaughtGuessedPartner: 1,
  regularCatchesSpy: 1,
  noSpyCorrect: 1,
  noSpyWrong: 0,
};
