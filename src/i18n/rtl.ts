import { useMemo } from 'react';
import {
  DevSettings,
  I18nManager,
  type ImageStyle,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import * as Updates from 'expo-updates';

import { ev } from '../analytics';
import type { Lang } from '../engine/types';

export type ReloadResult = 'reloaded' | 'dev-reloaded' | 'manual-restart-needed';

/** Allow RTL and force it to match the language. Returns true if a reload is needed. */
export function applyDirection(lang: Lang): { needsReload: boolean } {
  const wantRTL = lang === 'he';
  // allowRTL(true) alone lets React Native follow the *device* language, so an English
  // choice on a Hebrew-language iPhone would still render mirrored. Pin both flags.
  I18nManager.allowRTL(wantRTL);
  I18nManager.forceRTL(wantRTL);
  return { needsReload: I18nManager.isRTL !== wantRTL };
}

/** Persist the language choice BEFORE calling this. */
export async function reloadForDirection(lang: Lang): Promise<ReloadResult> {
  try {
    ev.rtlReload({ to_language: lang, rtl: lang === 'he' });
  } catch {
    // ignore analytics failure
  }
  try {
    await Updates.reloadAsync();
    return 'reloaded';
  } catch {
    if (__DEV__) {
      try {
        DevSettings.reload();
        return 'dev-reloaded';
      } catch {
        // fall through
      }
    }
    return 'manual-restart-needed';
  }
}

export function isRTL(): boolean {
  return I18nManager.isRTL;
}

export function useIsRTL(): boolean {
  return I18nManager.isRTL;
}

type AnyStyle = ViewStyle & TextStyle & ImageStyle;

/** Mirror horizontally for icons/images that don't flip automatically. */
export function flipX<T extends AnyStyle>(style?: T): T & { transform: { scaleX: number }[] } {
  const base = (style ?? {}) as T;
  return { ...base, transform: [{ scaleX: I18nManager.isRTL ? -1 : 1 }] };
}

/** Pick the correct icon name for a direction ('forward' points to reading-forward). */
export function directionalIcon<L extends string, R extends string>(ltrName: L, rtlName: R): L | R {
  return I18nManager.isRTL ? rtlName : ltrName;
}

export function chevronForward(): 'chevron-left' | 'chevron-right' {
  return directionalIcon('chevron-right', 'chevron-left');
}

export function chevronBack(): 'chevron-left' | 'chevron-right' {
  return directionalIcon('chevron-left', 'chevron-right');
}

/** `flexDirection: 'row'` already auto-flips under RTL; use this only when explicit control is needed. */
export function rowDirection(): 'row' | 'row-reverse' {
  return 'row';
}

export function useDirectionalIcons() {
  return useMemo(
    () => ({ forward: chevronForward(), back: chevronBack(), isRTL: I18nManager.isRTL }),
    [],
  );
}

export const textDirectionStyle = (): { writingDirection: 'rtl' | 'ltr'; textAlign: 'auto' } => ({
  writingDirection: I18nManager.isRTL ? 'rtl' : 'ltr',
  textAlign: 'auto',
});
