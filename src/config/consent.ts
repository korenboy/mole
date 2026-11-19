/**
 * Whether the analytics consent prompt should be shown. Consent is opt-in, so skipping the prompt
 * only ever means "not agreed": nothing is collected. The skip flag exists for the App Store
 * screenshot script (dev builds only; never set it in an EAS profile).
 */
export function shouldAskConsent(asked: boolean): boolean {
  if (asked) return false;
  return process.env.EXPO_PUBLIC_SKIP_CONSENT_PROMPT !== '1';
}
