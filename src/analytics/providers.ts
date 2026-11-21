/**
 * Analytics provider abstraction. PostHog and no-op implementations; swap by
 * calling `setProvider()` in track.ts. All calls are wrapped by the caller.
 */
import { PostHog } from 'posthog-react-native';

export type PropValue = string | number | boolean | string[];
export type Props = Record<string, PropValue>;

export interface AnalyticsProvider {
  readonly name: string;
  /** `anonId` is null unless the user has agreed: no install ID exists before consent. */
  init(opts: { anonId: string | null; superProps: Props; enabled: boolean }): void | Promise<void>;
  capture(name: string, props: Props): void;
  setSuperProps(props: Props): void;
  optIn(anonId: string): void | Promise<void>;
  optOut(): void | Promise<void>;
  /** Forget the identity the SDK keeps in its own storage (data reset). Optional. */
  reset?(): void;
}

export const noopProvider: AnalyticsProvider = {
  name: 'noop',
  init: () => undefined,
  capture: () => undefined,
  setSuperProps: () => undefined,
  optIn: () => undefined,
  optOut: () => undefined,
};

export const DEFAULT_POSTHOG_HOST = 'https://eu.i.posthog.com';

export function createPostHogProvider(apiKey: string, host: string): AnalyticsProvider {
  let client: PostHog | null = null;
  let superProps: Props = {};
  let id: string | null = null;

  // The PostHog constructor itself fetches remote config / feature flags, so the client is created
  // lazily and only while the user is opted in. An opted-out install makes no PostHog request.
  function ensureClient(): PostHog {
    if (!client) {
      client = new PostHog(apiKey, {
        host,
        // Privacy: no autocapture of touches/text, no replay, no surveys, no lifecycle autocapture.
        enableSessionReplay: false,
        disableSurveys: true,
        captureAppLifecycleEvents: false,
        disableGeoip: true,
        flushAt: 10,
        flushInterval: 15000,
      });
      if (id) void client.identify(id);
    }
    return client;
  }

  return {
    name: 'posthog',
    init({ anonId, superProps: initial, enabled }) {
      superProps = initial;
      id = anonId;
      if (enabled) ensureClient();
    },
    capture(name, props) {
      client?.capture(name, { ...superProps, ...props });
    },
    setSuperProps(props) {
      superProps = { ...superProps, ...props };
    },
    async optIn(anonId) {
      const changed = id !== anonId;
      id = anonId;
      const existed = client !== null;
      const c = ensureClient();
      if (existed && changed) void c.identify(anonId); // a new ID after a data reset
      await c.optIn();
    },
    optOut() {
      return client?.optOut();
    },
    reset() {
      id = null;
      client?.reset();
    },
  };
}
