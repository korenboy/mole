/**
 * i18n bootstrap. Synchronous init with bundled resources (no async backend).
 * Must not import from src/state; the root layout wires settings -> initI18n.
 */
import { getLocales } from 'expo-localization';
import i18next from 'i18next';
import { initReactI18next } from 'react-i18next';

import { ev } from '../analytics';
import type { Lang } from '../engine/types';
import en from './locales/en.json';
import he from './locales/he.json';

export const i18n = i18next;

const KEY_RE = /^[A-Za-z0-9_.:-]{1,80}$/;
const reported = new Set<string>();

/** Test hook: clear the per-session dedupe set. */
export function resetMissingKeyDedupe(): void {
  reported.clear();
}

export function sanitizeKey(key: string): string {
  return KEY_RE.test(key) ? key : 'invalid_key';
}

export function handleMissingKey(language: string, key: string): void {
  const lang: Lang = language === 'he' ? 'he' : 'en';
  const safe = sanitizeKey(key);
  const id = `${lang}|${safe === 'invalid_key' ? key : safe}`;
  if (reported.has(id)) return;
  reported.add(id);
  if (__DEV__) console.warn(`[i18n] missing key "${key}" for language "${lang}"`);
  try {
    ev.i18nMissingKey({ key: safe, language: lang });
  } catch {
    // analytics must never break rendering
  }
}

/** Hermes may lack Intl.PluralRules; i18next v27 needs it. Minimal en/he fallback. */
function ensurePluralRules(): void {
  const g = globalThis as unknown as { Intl?: Record<string, unknown> };
  if (g.Intl && typeof g.Intl.PluralRules === 'function') return;
  class FallbackPluralRules {
    private readonly lng: string;
    constructor(locales?: string | string[]) {
      this.lng = String(Array.isArray(locales) ? locales[0] : (locales ?? 'en')).slice(0, 2);
    }
    select(n: number): string {
      if (this.lng === 'he' || this.lng === 'iw') {
        if (n === 1) return 'one';
        if (n === 2) return 'two';
        return 'other';
      }
      return n === 1 ? 'one' : 'other';
    }
    resolvedOptions() {
      return {
        locale: this.lng,
        pluralCategories: this.lng === 'he' ? ['one', 'two', 'other'] : ['one', 'other'],
      };
    }
    static supportedLocalesOf(l: string | string[]) {
      return Array.isArray(l) ? l : [l];
    }
  }
  g.Intl = { ...(g.Intl ?? {}), PluralRules: FallbackPluralRules };
}

export function getDeviceLanguage(): Lang {
  try {
    const code = getLocales()[0]?.languageCode?.toLowerCase();
    return code === 'he' || code === 'iw' ? 'he' : 'en';
  } catch {
    return 'en';
  }
}

export function isRTLLanguage(lang: Lang): boolean {
  return lang === 'he';
}

export function currentLanguage(): Lang {
  return i18n.language === 'he' ? 'he' : 'en';
}

/** Wrap text in FSI…PDI so its direction is resolved independently of the sentence. */
export function bidiIsolate(value: unknown): string {
  return `\u2068${String(value)}\u2069`;
}

/** Force a left-to-right run (e.g. "+2", "3/5") inside any paragraph direction. */
export function ltrIsolate(value: unknown): string {
  return `\u2066${String(value)}\u2069`;
}

/** Initialise i18next synchronously. Returns the language actually in use. */
export function initI18n(savedLanguage: Lang | null): Lang {
  ensurePluralRules();
  const lng: Lang = savedLanguage ?? getDeviceLanguage();
  if (i18n.isInitialized) {
    void i18n.changeLanguage(lng);
    return lng;
  }
  void i18n.use(initReactI18next).init({
    resources: { en: { translation: en }, he: { translation: he } },
    lng,
    fallbackLng: 'en',
    supportedLngs: ['en', 'he'],
    returnNull: false,
    // No HTML escaping is needed in React Native. Instead every interpolated value (player
    // names, counts) is wrapped in Unicode First-Strong Isolates so a Latin name inside a
    // Hebrew sentence (or vice versa) cannot reorder the surrounding punctuation.
    interpolation: { escapeValue: true, escape: bidiIsolate },
    saveMissing: true,
    missingKeyHandler: (lngs, _ns, key) => {
      handleMissingKey(Array.isArray(lngs) ? (lngs[0] ?? 'en') : String(lngs), key);
    },
    initAsync: false,
    react: { useSuspense: false },
  });
  return lng;
}
