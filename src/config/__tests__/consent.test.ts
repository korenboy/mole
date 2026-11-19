import { afterEach, describe, expect, it } from '@jest/globals';
import { shouldAskConsent } from '../consent';

afterEach(() => {
  delete process.env.EXPO_PUBLIC_SKIP_CONSENT_PROMPT;
});

describe('shouldAskConsent', () => {
  it('asks while unanswered, never again once answered', () => {
    expect(shouldAskConsent(false)).toBe(true);
    expect(shouldAskConsent(true)).toBe(false);
  });
  it('the screenshot flag skips the prompt (consent itself stays off)', () => {
    process.env.EXPO_PUBLIC_SKIP_CONSENT_PROMPT = '1';
    expect(shouldAskConsent(false)).toBe(false);
  });
});
