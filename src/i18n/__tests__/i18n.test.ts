import AsyncStorage from '@react-native-async-storage/async-storage';
import { DevSettings, I18nManager } from 'react-native';
import * as Updates from 'expo-updates';

import {
  getDeviceLanguage,
  handleMissingKey,
  i18n,
  initI18n,
  resetMissingKeyDedupe,
} from '../index';
import { changeLanguage, ensureDirectionMatches, RTL_RELOAD_KEY } from '../language';
import { applyDirection, reloadForDirection } from '../rtl';

const mockMissing = jest.fn();
const mockRtl = jest.fn();
const mockSelected = jest.fn();
const mockCtx = jest.fn();
let mockLocales: { languageCode: string | null }[] = [{ languageCode: 'en' }];

jest.mock('expo-localization', () => ({ getLocales: () => mockLocales }));
jest.mock('../../analytics', () => ({
  ev: {
    i18nMissingKey: (...a: unknown[]) => mockMissing(...a),
    rtlReload: (...a: unknown[]) => mockRtl(...a),
    languageSelected: (...a: unknown[]) => mockSelected(...a),
  },
  setAnalyticsContext: (...a: unknown[]) => mockCtx(...a),
}));
jest.mock(
  '../locales/en.json',
  () => ({ hello: 'Hello {{name}}', n_one: '{{count}} item', n_other: '{{count}} items' }),
  { virtual: true },
);
jest.mock(
  '../locales/he.json',
  () => ({
    hello: 'שלום {{name}}',
    n_one: 'פריט',
    n_two: 'שני פריטים',
    n_other: '{{count}} פריטים',
  }),
  { virtual: true },
);
jest.mock('expo-updates', () => ({ reloadAsync: jest.fn() }));
jest.mock('@react-native-async-storage/async-storage', () => {
  const store: Record<string, string> = {};
  return {
    __esModule: true,
    default: {
      getItem: async (k: string) => store[k] ?? null,
      setItem: async (k: string, v: string) => void (store[k] = v),
      removeItem: async (k: string) => void delete store[k],
    },
  };
});

beforeEach(() => {
  jest.clearAllMocks();
  resetMissingKeyDedupe();
});

describe('getDeviceLanguage', () => {
  it.each([
    ['he', 'he'],
    ['iw', 'he'],
    ['en', 'en'],
    ['fr', 'en'],
    [null, 'en'],
  ])('%s -> %s', (code, expected) => {
    mockLocales = [{ languageCode: code }];
    expect(getDeviceLanguage()).toBe(expected);
  });
});

describe('initI18n + translation + plurals', () => {
  it('initialises and translates', () => {
    expect(initI18n('he')).toBe('he');
    // Interpolated values are wrapped in FSI/PDI bidi isolates.
    expect(i18n.t('hello', { name: 'X' })).toBe('שלום \u2068X\u2069');
    expect(i18n.t('n', { count: 2 })).toBe('שני פריטים');
    expect(i18n.t('n', { count: 5 })).toBe('\u20685\u2069 פריטים');
    expect(i18n.t('n', { count: 1 })).toBe('פריט');
    void i18n.changeLanguage('en');
    expect(i18n.t('n', { count: 3 })).toBe('\u20683\u2069 items');
  });
  it('falls back to device language when nothing saved', () => {
    mockLocales = [{ languageCode: 'iw' }];
    expect(initI18n(null)).toBe('he');
  });
});

describe('missing key handler', () => {
  it('reports once per key and sanitizes', () => {
    jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    handleMissingKey('he', 'a.b');
    handleMissingKey('he', 'a.b');
    handleMissingKey('en', 'bad key with spaces');
    expect(mockMissing).toHaveBeenCalledTimes(2);
    expect(mockMissing).toHaveBeenCalledWith({ key: 'a.b', language: 'he' });
    expect(mockMissing).toHaveBeenCalledWith({ key: 'invalid_key', language: 'en' });
  });
  it('fires through i18next for unknown keys', () => {
    jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    initI18n('en');
    i18n.t('totally.unknown');
    i18n.t('totally.unknown');
    expect(
      mockMissing.mock.calls.filter((c) => c[0].key === 'totally.unknown').length,
    ).toBeGreaterThanOrEqual(1);
    expect(
      mockMissing.mock.calls.filter(
        (c) => c[0].key === 'totally.unknown' && c[0].language === 'en',
      ),
    ).toHaveLength(1);
  });
});

describe('direction', () => {
  const setRTL = (v: boolean) =>
    Object.defineProperty(I18nManager, 'isRTL', { value: v, configurable: true });
  it('applyDirection computes needsReload', () => {
    const allow = jest.spyOn(I18nManager, 'allowRTL').mockImplementation(() => undefined);
    const force = jest.spyOn(I18nManager, 'forceRTL').mockImplementation(() => undefined);
    setRTL(false);
    expect(applyDirection('he')).toEqual({ needsReload: true });
    expect(force).toHaveBeenLastCalledWith(true);
    expect(allow).toHaveBeenCalledWith(true);
    expect(applyDirection('en')).toEqual({ needsReload: false });
    // English must also disable allowRTL, or a Hebrew-language device stays mirrored.
    expect(allow).toHaveBeenLastCalledWith(false);
    expect(force).toHaveBeenLastCalledWith(false);
    setRTL(true);
    expect(applyDirection('he')).toEqual({ needsReload: false });
    expect(applyDirection('en')).toEqual({ needsReload: true });
  });

  it('changeLanguage reports analytics and reload need', async () => {
    jest.spyOn(I18nManager, 'allowRTL').mockImplementation(() => undefined);
    jest.spyOn(I18nManager, 'forceRTL').mockImplementation(() => undefined);
    setRTL(false);
    initI18n('en');
    const r = await changeLanguage('he', 'settings');
    expect(r.needsReload).toBe(true);
    expect(mockCtx).toHaveBeenCalledWith({ language: 'he' });
    expect(mockSelected).toHaveBeenCalledWith({ language: 'he', source: 'settings' });
  });

  it('ensureDirectionMatches reloads at most once per 30s', async () => {
    jest.spyOn(I18nManager, 'allowRTL').mockImplementation(() => undefined);
    jest.spyOn(I18nManager, 'forceRTL').mockImplementation(() => undefined);
    setRTL(false);
    await AsyncStorage.removeItem(RTL_RELOAD_KEY);
    expect(await ensureDirectionMatches('he', 1_000_000)).toBe(true);
    expect(await ensureDirectionMatches('he', 1_010_000)).toBe(false);
    expect(await ensureDirectionMatches('he', 1_031_000)).toBe(true);
    expect(await ensureDirectionMatches('en', 2_000_000)).toBe(false);
    expect(await AsyncStorage.getItem(RTL_RELOAD_KEY)).toBeNull();
  });

  it('reloadForDirection falls back', async () => {
    (Updates.reloadAsync as jest.Mock).mockResolvedValueOnce(undefined);
    expect(await reloadForDirection('he')).toBe('reloaded');
    expect(mockRtl).toHaveBeenCalledWith({ to_language: 'he', rtl: true });
    (Updates.reloadAsync as jest.Mock).mockRejectedValueOnce(new Error('no'));
    const dev = jest.spyOn(DevSettings, 'reload').mockImplementation(() => undefined);
    expect(await reloadForDirection('en')).toBe('dev-reloaded');
    expect(dev).toHaveBeenCalled();
    (Updates.reloadAsync as jest.Mock).mockRejectedValueOnce(new Error('no'));
    dev.mockImplementation(() => {
      throw new Error('x');
    });
    expect(await reloadForDirection('en')).toBe('manual-restart-needed');
  });
});
