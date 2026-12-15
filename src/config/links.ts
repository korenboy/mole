export const PRIVACY_URL = 'https://mole-legal-koren.web.app/privacy/';
export const SUPPORT_EMAIL = 'korenapps.support@gmail.com';
export const supportMailto = (subject: string): string =>
  `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(subject)}`;
export const REVIEW_PROMPTED_KEY = 'mole.review.prompted';
/** Persisted count of completed rounds across sessions (drives the one-time review prompt). */
export const REVIEW_ROUNDS_KEY = 'mole.review.rounds';

/** AsyncStorage flag: the one-time "3+ players, one phone" hint has been shown. */
export const FIRST_LAUNCH_HINT_KEY = 'mole.firstLaunchHintShown';
