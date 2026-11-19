export const PRIVACY_URL = 'https://mole-legal-koren.web.app/privacy/';
export const SUPPORT_EMAIL = 'korenapps.support@gmail.com';
export const supportMailto = (subject: string): string =>
  `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(subject)}`;
export const REVIEW_PROMPTED_KEY = 'mole.review.prompted';
