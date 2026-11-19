/**
 * Analytics provider abstraction. PostHog and no-op implementations; swap by
 * calling `setProvider()` in track.ts. All calls are wrapped by the caller.
 */
import { PostHog } from 'posthog-react-native';

export type PropValue = string | number | boolean | string[];
export type Props = Record<string, PropValue>;

export interface AnalyticsProvider {
  readonly name: string;
  init(opts: { anonId: string; superProps: Props; enabled: boolean }): void | Promise<void>;
  capture(name: string, props: Props): void;
  setSuperProps(props: Props): void;
  optIn(): void | Promise<void>;
  optOut(): void | Promise<void>;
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
  return {
    name: 'posthog',
    init({ anonId, superProps: initial, enabled }) {
      superProps = initial;
      id = anonId;
      client = new PostHog(apiKey, {
        host,
        // Privacy: no autocapture of touches/text, no replay, no surveys, no lifecycle autocapture.
        enableSessionReplay: false,
        disableSurveys: true,
        captureAppLifecycleEvents: false,
        disableGeoip: true,
        // Opted-out installs must not capture or identify until optIn() is called.
        defaultOptIn: enabled,
        flushAt: 10,
        flushInterval: 15000,
      });
      if (enabled) void client.identify(anonId);
    },
    capture(name, props) {
      client?.capture(name, { ...superProps, ...props });
    },
    setSuperProps(props) {
      superProps = { ...superProps, ...props };
    },
    async optIn() {
      await client?.optIn();
      if (id) void client?.identify(id);
    },
    optOut() {
      return client?.optOut();
    },
  };
}
