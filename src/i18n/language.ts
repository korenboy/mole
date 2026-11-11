import AsyncStorage from '@react-native-async-storage/async-storage';
import { I18nManager } from 'react-native';

import { ev, setAnalyticsContext } from '../analytics';
import type { Lang } from '../engine/types';
import { i18n } from './index';
import { applyDirection } from './rtl';

export const RTL_RELOAD_KEY = 'mole.i18n.rtlReloadAttempt';
export const RTL_RELOAD_COOLDOWN_MS = 30_000;

/**
 * ORDER MATTERS: caller must persist the language (settings store) BEFORE
 * calling reloadForDirection, otherwise the app restarts in the old language.
 */
export async function changeLanguage(
  lang: Lang,
  source: 'onboarding' | 'settings',
): Promise<{ needsReload: boolean }> {
  await i18n.changeLanguage(lang);
  setAnalyticsContext({ language: lang });
  ev.languageSelected({ language: lang, source });
  return applyDirection(lang);
}

/**
 * Cold-start check. Returns true if the root layout should reload once because
 * I18nManager.isRTL mismatches the saved language. Never true twice within 30s.
 */
export async function ensureDirectionMatches(
  lang: Lang,
  now: number = Date.now(),
): Promise<boolean> {
  const wantRTL = lang === 'he';
  if (I18nManager.isRTL === wantRTL) {
    try {
      await AsyncStorage.removeItem(RTL_RELOAD_KEY);
    } catch {
      // ignore
    }
    return false;
  }
  // Make sure the native flag is set for the next launch.
  applyDirection(lang);
  try {
    const raw = await AsyncStorage.getItem(RTL_RELOAD_KEY);
    const last = raw ? Number(raw) : 0;
    if (Number.isFinite(last) && last > 0 && now - last < RTL_RELOAD_COOLDOWN_MS) return false;
    await AsyncStorage.setItem(RTL_RELOAD_KEY, String(now));
  } catch {
    return false; // cannot guard against loops -> do not reload
  }
  return true;
}
