import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { EVENT_SCHEMA, type EventName } from '../events';
import { ev, camelCase } from '../index';
import {
  sanitize,
  track,
  setAnalyticsEnabled,
  setProvider,
  initTracking,
  getAnonId,
  clearAnonId,
  ANON_ID_KEY,
  isAnalyticsEnabled,
  isConsentResolved,
  whenConsentResolved,
  __resetTrackingForTests,
} from '../track';
import { captureError } from '../sentry';
import * as Sentry from '@sentry/react-native';
import { PostHog } from 'posthog-react-native';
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
  close: jest.fn(() => Promise.resolve()),
  wrap: (c: unknown) => c,
}));
jest.mock('posthog-react-native', () => ({
  PostHog: jest.fn().mockImplementation(() => ({
    capture: jest.fn(),
    identify: jest.fn(),
    optIn: jest.fn(),
    optOut: jest.fn(),
    reset: jest.fn(),
  })),
}));
jest.mock('expo-application', () => ({
  nativeApplicationVersion: '1.0.0',
  nativeBuildVersion: '1',
  applicationId: 'com.mole.test',
}));
jest.mock('expo-device', () => ({ osVersion: '18.0', modelName: 'iPhone' }));
jest.mock('expo-crypto', () => {
  let n = 0; // distinct IDs so tests can tell "new ID" from "same ID"
  return { randomUUID: () => `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}` };
});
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
    optIn: jest.fn<(id: string) => void>(),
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
    setAnalyticsEnabled(true); // fail-closed by default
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
  it('sends nothing to the provider and keeps only crash events locally', async () => {
    const p = makeProvider();
    setProvider(p);
    setAnalyticsEnabled(false);
    expect(p.optOut).toHaveBeenCalled();
    track('home_new_game', {});
    track('error_shown', { screen: 'home', code: 'render_error' });
    expect(p.capture).not.toHaveBeenCalled();
    expect(getDiagnostics().map((e) => e.name)).toEqual(['error_shown']);
    await initTracking(); // a late opt-in goes straight to the provider only once tracking is initialised
    setAnalyticsEnabled(true);
    expect(p.optIn).toHaveBeenCalledWith(expect.stringMatching(/^[0-9a-f-]{36}$/));
    track('home_new_game', {});
    expect(p.capture).toHaveBeenCalledTimes(1);
  });

  it('never throws when the provider throws', () => {
    const p = makeProvider();
    p.capture.mockImplementation(() => {
      throw new Error('boom');
    });
    setProvider(p);
    setAnalyticsEnabled(true);
    expect(() => track('home_new_game', {})).not.toThrow();
  });
});

describe('fail-closed cold start (opt-out)', () => {
  beforeEach(() => {
    process.env.EXPO_PUBLIC_POSTHOG_KEY = 'phc_test';
    process.env.EXPO_PUBLIC_SENTRY_DSN = 'https://k@example.ingest.sentry.io/1';
    (PostHog as unknown as jest.Mock).mockClear();
    (Sentry.init as jest.Mock).mockClear();
    (Sentry.close as jest.Mock).mockClear();
    (Sentry.addBreadcrumb as jest.Mock).mockClear();
  });
  afterEach(() => {
    delete process.env.EXPO_PUBLIC_POSTHOG_KEY;
    delete process.env.EXPO_PUBLIC_SENTRY_DSN;
  });

  it('sends and logs nothing before the stored choice is applied', () => {
    const p = makeProvider();
    setProvider(p);
    track('screen_viewed', { screen: 'home' });
    track('app_open', { cold_start: true });
    expect(p.capture).not.toHaveBeenCalled();
    expect(getDiagnostics()).toHaveLength(0);
    expect(Sentry.addBreadcrumb).not.toHaveBeenCalled();
  });

  it('whenConsentResolved stays pending until setAnalyticsEnabled is called', async () => {
    let resolved = false;
    void whenConsentResolved().then(() => {
      resolved = true;
    });
    await Promise.resolve();
    expect(resolved).toBe(false);
    setAnalyticsEnabled(false);
    await Promise.resolve();
    expect(resolved).toBe(true);
  });

  it('opted-out start: the PostHog constructor is never called, Sentry never starts', async () => {
    setAnalyticsEnabled(false);
    await initTracking();
    track('screen_viewed', { screen: 'home' });
    expect(PostHog as unknown as jest.Mock).not.toHaveBeenCalled(); // no client, no network
    expect(Sentry.init).not.toHaveBeenCalled();
  });

  it('opting in later creates the client once, identifies, and captures', async () => {
    setAnalyticsEnabled(false);
    await initTracking();
    expect(PostHog as unknown as jest.Mock).not.toHaveBeenCalled();
    setAnalyticsEnabled(true);
    await Promise.resolve();
    expect(PostHog as unknown as jest.Mock).toHaveBeenCalledTimes(1);
    const client = (PostHog as unknown as jest.Mock).mock.results[0]?.value as {
      identify: jest.Mock;
      capture: jest.Mock;
    };
    expect(client.identify).toHaveBeenCalledTimes(1);
    track('home_new_game', {});
    expect(client.capture).toHaveBeenCalledTimes(1);
  });

  it('opted-in start creates the client and identifies once', async () => {
    setAnalyticsEnabled(true);
    await initTracking();
    expect(PostHog as unknown as jest.Mock).toHaveBeenCalledTimes(1);
    const client = (PostHog as unknown as jest.Mock).mock.results[0]?.value as {
      identify: jest.Mock;
    };
    expect(client.identify).toHaveBeenCalledTimes(1);
  });

  it('initMonitoring waits for consent and sends no app_open/first_open when opted out', async () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const AS = require('@react-native-async-storage/async-storage') as {
      getItem: (k: string) => Promise<string | null>;
    };
    let mod: typeof import('../index') | undefined;
    let tr: typeof import('../track') | undefined;
    jest.isolateModules(() => {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      mod = require('../index');
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      tr = require('../track');
    });
    let done = false;
    const pending = mod!.initMonitoring().then(() => {
      done = true;
    });
    await new Promise((r) => setTimeout(r, 20));
    expect(done).toBe(false); // still blocked: consent not applied yet
    expect(PostHog as unknown as jest.Mock).not.toHaveBeenCalled();
    tr!.setAnalyticsEnabled(false);
    await pending;
    expect(PostHog as unknown as jest.Mock).not.toHaveBeenCalled();
    expect(await AS.getItem('mole.analytics.firstOpenDone')).toBeNull();
    expect(Sentry.init).not.toHaveBeenCalled();
  });

  it('Sentry follows the toggle: init on opt-in, no tracing, close + drop on opt-out', () => {
    setAnalyticsEnabled(false); // earlier tests may have left Sentry running (module state)
    (Sentry.init as jest.Mock).mockClear();
    (Sentry.close as jest.Mock).mockClear();
    setAnalyticsEnabled(true);
    expect(Sentry.init).toHaveBeenCalledTimes(1);
    const cfg = (Sentry.init as jest.Mock).mock.calls[0]?.[0] as {
      tracesSampleRate: number;
      beforeSend: (e: object) => object | null;
      beforeBreadcrumb: (c: { category?: string }) => object | null;
    };
    expect(cfg.tracesSampleRate).toBe(0);
    expect(cfg.beforeSend({})).not.toBeNull();
    setAnalyticsEnabled(false);
    expect(Sentry.close).toHaveBeenCalledTimes(1);
    expect(cfg.beforeSend({})).toBeNull();
    expect(cfg.beforeBreadcrumb({ category: 'navigation' })).toBeNull();
    captureError(new Error('x'), { code: 'unknown' });
    expect(Sentry.captureException).not.toHaveBeenCalled();
  });
});

describe('opt-in consent', () => {
  const PH = PostHog as unknown as jest.Mock;
  beforeEach(() => {
    process.env.EXPO_PUBLIC_POSTHOG_KEY = 'phc_test';
    process.env.EXPO_PUBLIC_SENTRY_DSN = 'https://k@example.ingest.sentry.io/1';
    PH.mockClear();
    setAnalyticsEnabled(false); // earlier tests may have left Sentry running (module state)
    __resetTrackingForTests();
    (Sentry.init as jest.Mock).mockClear();
  });
  afterEach(() => {
    delete process.env.EXPO_PUBLIC_POSTHOG_KEY;
    delete process.env.EXPO_PUBLIC_SENTRY_DSN;
  });

  it('is off by default: nothing is enabled before any choice', () => {
    expect(isAnalyticsEnabled()).toBe(false);
    expect(isConsentResolved()).toBe(false);
  });

  it('does not construct PostHog or start Sentry while the choice is unanswered', async () => {
    // Fresh install: store default is analyticsEnabled=false, which _layout applies at startup.
    setAnalyticsEnabled(false);
    await initTracking();
    track('screen_viewed', { screen: 'onboarding_consent' });
    track('app_open', { cold_start: true });
    expect(PH).not.toHaveBeenCalled();
    expect(Sentry.init).not.toHaveBeenCalled();
    expect(Sentry.addBreadcrumb).not.toHaveBeenCalled();
  });

  it('agreeing creates exactly one PostHog client, however often it is applied', async () => {
    setAnalyticsEnabled(false);
    await initTracking();
    setAnalyticsEnabled(true);
    setAnalyticsEnabled(true);
    await Promise.resolve();
    await Promise.resolve();
    expect(PH).toHaveBeenCalledTimes(1);
    expect(Sentry.init).toHaveBeenCalledTimes(1);
    const client = PH.mock.results[0]?.value as { identify: jest.Mock; capture: jest.Mock };
    track('home_new_game', {});
    expect(client.capture).toHaveBeenCalledTimes(1);
  });

  it('declining sends nothing: no client, no capture, no Sentry', async () => {
    setAnalyticsEnabled(false);
    await initTracking();
    setAnalyticsEnabled(false); // user taps "Not now"
    track('home_new_game', {});
    track('game_started', {} as never);
    expect(PH).not.toHaveBeenCalled();
    expect(Sentry.init).not.toHaveBeenCalled();
    captureError(new Error('x'), { code: 'unknown' });
    expect(Sentry.captureException).not.toHaveBeenCalled();
  });

  it('creates no install ID before consent: none for a decliner or an unanswered install', async () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const AS = require('@react-native-async-storage/async-storage') as {
      getItem: (k: string) => Promise<string | null>;
      removeItem: (k: string) => Promise<void>;
    };
    await AS.removeItem(ANON_ID_KEY);
    setAnalyticsEnabled(false);
    await initTracking();
    setAnalyticsEnabled(false); // "Not now"
    await new Promise((r) => setTimeout(r, 10));
    expect(getAnonId()).toBeNull();
    expect(await AS.getItem(ANON_ID_KEY)).toBeNull();
    expect(PH).not.toHaveBeenCalled();
  });

  it('late consent creates the ID, stores it and identifies the client with it', async () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const AS = require('@react-native-async-storage/async-storage') as {
      getItem: (k: string) => Promise<string | null>;
      removeItem: (k: string) => Promise<void>;
    };
    await AS.removeItem(ANON_ID_KEY);
    setAnalyticsEnabled(false);
    await initTracking();
    expect(getAnonId()).toBeNull();
    setAnalyticsEnabled(true); // consent screen or the Settings switch
    await new Promise((r) => setTimeout(r, 10));
    const id = getAnonId();
    expect(id).toMatch(/^[0-9a-f-]{36}$/);
    expect(await AS.getItem(ANON_ID_KEY)).toBe(id);
    const client = PH.mock.results[0]?.value as { identify: jest.Mock };
    expect(client.identify).toHaveBeenCalledWith(id);
    expect(PH).toHaveBeenCalledTimes(1);
  });

  it('clearAnonId (Reset data) removes the ID from memory and storage', async () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const AS = require('@react-native-async-storage/async-storage') as {
      getItem: (k: string) => Promise<string | null>;
    };
    setAnalyticsEnabled(true);
    await initTracking();
    expect(getAnonId()).not.toBeNull();
    await clearAnonId();
    expect(getAnonId()).toBeNull();
    expect(await AS.getItem(ANON_ID_KEY)).toBeNull();
  });

  describe('install ID lifecycle', () => {
    type AS = {
      getItem: (k: string) => Promise<string | null>;
      setItem: (k: string, v: string) => Promise<void>;
      removeItem: (k: string) => Promise<void>;
    };
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const storage = () => require('@react-native-async-storage/async-storage') as AS;

    it('a returning opted-in user keeps the stored ID (not overwritten)', async () => {
      await storage().setItem(ANON_ID_KEY, 'stored-id');
      setAnalyticsEnabled(true);
      await initTracking();
      expect(getAnonId()).toBe('stored-id');
      await new Promise((r) => setTimeout(r, 10));
      expect(await storage().getItem(ANON_ID_KEY)).toBe('stored-id');
    });

    it('a failed storage read uses a one-off ID and never overwrites the stored one', async () => {
      await storage().setItem(ANON_ID_KEY, 'stored-id');
      // Once-only rejection; deliberately not restored (mockRestore would wipe the mock's own impl).
      jest.spyOn(storage(), 'getItem').mockRejectedValueOnce(new Error('io'));
      setAnalyticsEnabled(true);
      await initTracking();
      expect(getAnonId()).not.toBeNull();
      expect(getAnonId()).not.toBe('stored-id');
      await new Promise((r) => setTimeout(r, 10));
      expect(await storage().getItem(ANON_ID_KEY)).toBe('stored-id');
    });

    it('Reset data resets the PostHog client; re-consent makes a NEW ID and identifies with it', async () => {
      setAnalyticsEnabled(true);
      await initTracking();
      const oldId = getAnonId();
      const client = PH.mock.results[0]?.value as { reset: jest.Mock; identify: jest.Mock };
      setAnalyticsEnabled(false); // resetAll() flips consent off first
      await clearAnonId();
      expect(client.reset).toHaveBeenCalledTimes(1);
      expect(getAnonId()).toBeNull();
      setAnalyticsEnabled(true); // consent screen again
      await new Promise((r) => setTimeout(r, 10));
      const newId = getAnonId();
      expect(newId).not.toBeNull();
      expect(newId).not.toBe(oldId);
      expect(client.identify).toHaveBeenLastCalledWith(newId);
      expect(PH).toHaveBeenCalledTimes(1); // same client, no second constructor call
      expect(await storage().getItem(ANON_ID_KEY)).toBe(newId);
    });

    it('Reset data does not create a PostHog client just to reset it', async () => {
      setAnalyticsEnabled(false);
      await initTracking(); // opted out: no client
      await clearAnonId();
      expect(PH).not.toHaveBeenCalled();
    });

    it('a reset during the startup load drops the stale ID and starts fresh', async () => {
      await storage().setItem(ANON_ID_KEY, 'stored-id');
      setAnalyticsEnabled(true);
      const init = initTracking();
      await clearAnonId(); // user taps Reset while the stored ID is still loading
      setAnalyticsEnabled(true); // and consents again
      await init;
      expect(getAnonId()).not.toBe('stored-id');
      expect(getAnonId()).not.toBeNull();
    });
  });

  it('app_open / app_first_open go out only at the moment of agreement', async () => {
    const calls: string[] = [];
    const p = makeProvider();
    p.capture.mockImplementation((n: string) => {
      calls.push(n);
    });
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const AS = require('@react-native-async-storage/async-storage') as {
      getItem: (k: string) => Promise<string | null>;
      removeItem: (k: string) => Promise<void>;
    };
    delete process.env.EXPO_PUBLIC_POSTHOG_KEY; // keep the injected mock provider
    await AS.removeItem('mole.analytics.firstOpenDone');
    let mod: typeof import('../index') | undefined;
    let tr: typeof import('../track') | undefined;
    jest.isolateModules(() => {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      mod = require('../index');
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      tr = require('../track');
    });
    tr!.setProvider(p);
    tr!.setAnalyticsEnabled(false);
    await mod!.initMonitoring();
    await new Promise((r) => setTimeout(r, 20));
    expect(calls).toEqual([]);
    expect(await AS.getItem('mole.analytics.firstOpenDone')).toBeNull();
    tr!.setAnalyticsEnabled(true);
    await new Promise((r) => setTimeout(r, 20));
    expect(calls).toEqual(['app_open', 'app_first_open']);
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
