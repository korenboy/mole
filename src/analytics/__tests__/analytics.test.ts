import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { EVENT_SCHEMA, type EventName } from '../events';
import { ev, camelCase } from '../index';
import {
  sanitize,
  track,
  setAnalyticsEnabled,
  setProvider,
  __resetTrackingForTests,
} from '../track';
import type { AnalyticsProvider } from '../providers';
import {
  addDiagnostic,
  getDiagnostics,
  DIAGNOSTICS_MAX,
  __resetDiagnosticsForTests,
} from '../diagnostics';
import { screenForPathname } from '../useScreenTracking';

jest.mock('@react-native-async-storage/async-storage', () =>
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('@sentry/react-native', () => ({
  init: jest.fn(),
  addBreadcrumb: jest.fn(),
  captureException: jest.fn(),
  withScope: jest.fn((cb: (s: unknown) => void) => cb({ setTag: jest.fn() })),
  wrap: (c: unknown) => c,
}));
jest.mock('posthog-react-native', () => ({
  PostHog: jest.fn().mockImplementation(() => ({
    capture: jest.fn(),
    identify: jest.fn(),
    optIn: jest.fn(),
    optOut: jest.fn(),
  })),
}));
jest.mock('expo-application', () => ({
  nativeApplicationVersion: '1.0.0',
  nativeBuildVersion: '1',
  applicationId: 'com.mole.test',
}));
jest.mock('expo-device', () => ({ osVersion: '18.0', modelName: 'iPhone' }));
jest.mock('expo-crypto', () => ({ randomUUID: () => '00000000-0000-4000-8000-000000000000' }));
jest.mock('expo-constants', () => ({ __esModule: true, default: { expoConfig: {} } }));
jest.mock('expo-router', () => ({ usePathname: () => '/home', router: { replace: jest.fn() } }));
jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (_k: string, o: { defaultValue: string }) => o.defaultValue }),
}));

function makeProvider() {
  const p = {
    name: 'mock',
    init: jest.fn<() => void>(),
    capture: jest.fn<(n: string, props: unknown) => void>(),
    setSuperProps: jest.fn<() => void>(),
    optIn: jest.fn<() => void>(),
    optOut: jest.fn<() => void>(),
  };
  return p as typeof p & AnalyticsProvider;
}

beforeEach(() => {
  __resetTrackingForTests();
  __resetDiagnosticsForTests();
});

const names = Object.keys(EVENT_SCHEMA) as EventName[];

describe('ev helpers', () => {
  it.each(names)('ev has a helper for %s that reaches the provider', (name) => {
    const p = makeProvider();
    setProvider(p);
    const helper = (ev as unknown as Record<string, (props?: unknown) => void>)[camelCase(name)];
    expect(typeof helper).toBe('function');
    helper?.({});
    expect(p.capture).toHaveBeenCalledWith(name, expect.any(Object));
  });
});

describe('no free text', () => {
  const allowed = ['num', 'bool', 'enum', 'enumList', 'devKey'];
  it('schema only has constrained kinds', () => {
    for (const props of Object.values(EVENT_SCHEMA)) {
      for (const kind of Object.values(props as Record<string, { t: string }>)) {
        expect(allowed).toContain(kind.t);
      }
    }
  });

  it('sanitize drops player names from every prop', () => {
    for (const name of names) {
      const schema = EVENT_SCHEMA[name] as Record<string, { t: string }>;
      for (const free of ['Dana', 'דנה', 'hello world', '']) {
        // devKey intentionally accepts identifier-shaped strings; Dana is only checked against non-devKey props.
        const input: Record<string, unknown> = { extra_name: free };
        for (const key of Object.keys(schema))
          input[key] = schema[key]?.t === 'enumList' ? [free] : free;
        const out = sanitize(name, input);
        expect(out).not.toHaveProperty('extra_name');
        for (const [k, v] of Object.entries(out)) {
          if (schema[k]?.t === 'devKey' && /^[A-Za-z0-9_.:-]+$/.test(free)) continue;
          expect(JSON.stringify(v)).not.toContain(free || '\u0000never');
        }
        expect(Object.keys(out).every((k) => k in schema)).toBe(true);
      }
    }
  });

  it('validates types, rounds numbers and filters lists', () => {
    expect(sanitize('timer_paused', { remaining_s: 1.23456 })).toEqual({ remaining_s: 1.235 });
    expect(sanitize('timer_paused', { remaining_s: NaN })).toEqual({});
    expect(sanitize('timer_paused', { remaining_s: '5' })).toEqual({});
    expect(
      sanitize('setup_categories_changed', { count: 2, category_ids: ['food', 'Dana'] }),
    ).toEqual({
      count: 2,
      category_ids: ['food'],
    });
    expect(sanitize('i18n_missing_key', { key: 'home.title', language: 'en' })).toEqual({
      key: 'home.title',
      language: 'en',
    });
    expect(sanitize('i18n_missing_key', { key: 'Dana Cohen', language: 'en' })).toEqual({
      language: 'en',
    });
    expect(sanitize('nonexistent', { a: 1 })).toEqual({});
  });
});

describe('disabled mode', () => {
  it('sends nothing to the provider and keeps only crash events locally', () => {
    const p = makeProvider();
    setProvider(p);
    setAnalyticsEnabled(false);
    expect(p.optOut).toHaveBeenCalled();
    track('home_new_game', {});
    track('error_shown', { screen: 'home', code: 'render_error' });
    expect(p.capture).not.toHaveBeenCalled();
    expect(getDiagnostics().map((e) => e.name)).toEqual(['error_shown']);
    setAnalyticsEnabled(true);
    expect(p.optIn).toHaveBeenCalled();
    track('home_new_game', {});
    expect(p.capture).toHaveBeenCalledTimes(1);
  });

  it('never throws when the provider throws', () => {
    const p = makeProvider();
    p.capture.mockImplementation(() => {
      throw new Error('boom');
    });
    setProvider(p);
    expect(() => track('home_new_game', {})).not.toThrow();
  });
});

describe('diagnostics', () => {
  it('keeps at most 200 entries', () => {
    for (let i = 0; i < DIAGNOSTICS_MAX + 50; i++) addDiagnostic('event', `e${i}`);
    const d = getDiagnostics();
    expect(d).toHaveLength(DIAGNOSTICS_MAX);
    expect(d[d.length - 1]?.name).toBe(`e${DIAGNOSTICS_MAX + 49}`);
  });
});

describe('screen mapping', () => {
  it('maps routes', () => {
    expect(screenForPathname('/game/last-chance')).toBe('last_chance');
    expect(screenForPathname('/home/')).toBe('home');
    expect(screenForPathname('/nope')).toBe('unknown');
  });
});
