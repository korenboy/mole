import { useEffect, useState } from 'react';
import { StatusBar } from 'expo-status-bar';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import {
  AppErrorBoundary,
  initMonitoring,
  setAnalyticsContext,
  setAnalyticsEnabled,
  useAppStateTracking,
  useScreenTracking,
  wrapRootComponent,
} from '@/analytics';
import { preloadSounds } from '@/audio';
import { initI18n } from '@/i18n';
import { ensureDirectionMatches } from '@/i18n/language';
import { reloadForDirection } from '@/i18n/rtl';
import { useHydrated, useSettingsStore } from '@/state';
import { colors, useAppFonts } from '@/theme';

void SplashScreen.preventAutoHideAsync();

// Fail-closed analytics/crash reporting: nothing is sent until the persisted choice is read. The
// settings store is applied as soon as it rehydrates, and initMonitoring() waits for that.
function applyStoredConsent(): void {
  setAnalyticsEnabled(useSettingsStore.getState().analyticsEnabled);
}
if (useSettingsStore.persist.hasHydrated()) applyStoredConsent();
else useSettingsStore.persist.onFinishHydration(applyStoredConsent);
void initMonitoring();

function RootLayout() {
  const hydrated = useHydrated();
  const [fontsLoaded, fontError] = useAppFonts();
  const [i18nReady, setI18nReady] = useState(false);

  useScreenTracking(hydrated);
  useAppStateTracking();

  // i18n init once stores are hydrated (needs the saved language).
  useEffect(() => {
    if (!hydrated || i18nReady) return;
    let cancelled = false;
    void (async () => {
      const { language } = useSettingsStore.getState();
      const lng = initI18n(language);
      setAnalyticsContext({ language: lng });
      if (language) {
        try {
          if (await ensureDirectionMatches(lng)) {
            await reloadForDirection(lng);
          }
        } catch {
          // continue in the current direction
        }
      }
      if (!cancelled) setI18nReady(true);
    })();
    return () => {
      cancelled = true;
    };
  }, [hydrated, i18nReady]);

  // Keep the analytics toggle in sync with the setting.
  useEffect(
    () =>
      useSettingsStore.subscribe((s, prev) => {
        if (s.analyticsEnabled !== prev.analyticsEnabled) setAnalyticsEnabled(s.analyticsEnabled);
      }),
    [],
  );

  const ready = hydrated && i18nReady && (fontsLoaded || !!fontError);

  useEffect(() => {
    if (!ready) return;
    preloadSounds();
    void SplashScreen.hideAsync();
  }, [ready]);

  if (!ready) return null;

  return (
    <AppErrorBoundary>
      <SafeAreaProvider>
        <StatusBar style="light" />
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: colors.bg },
            animation: 'slide_from_right',
          }}
        >
          <Stack.Screen name="home" options={{ gestureEnabled: false, animation: 'fade' }} />
          <Stack.Screen name="game/reveal" options={{ gestureEnabled: false, animation: 'fade' }} />
          <Stack.Screen
            name="game/discussion"
            options={{ gestureEnabled: false, animation: 'fade' }}
          />
          <Stack.Screen name="game/vote" options={{ gestureEnabled: false, animation: 'fade' }} />
          <Stack.Screen name="game/result" options={{ gestureEnabled: false, animation: 'fade' }} />
          <Stack.Screen
            name="game/last-chance"
            options={{ gestureEnabled: false, animation: 'fade' }}
          />
          <Stack.Screen
            name="game/scoreboard"
            options={{ gestureEnabled: false, animation: 'fade' }}
          />
        </Stack>
      </SafeAreaProvider>
    </AppErrorBoundary>
  );
}

export default wrapRootComponent(RootLayout);
