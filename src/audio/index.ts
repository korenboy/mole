/**
 * Sound + haptics helpers. Both respect the user's settings (read from the store at call time,
 * so no re-render coupling).
 *
 * Silent switch: sounds respect the iOS silent switch (playsInSilentMode: false) EXCEPT the
 * timer-end alarm, which temporarily enables playback in silent mode so a finished discussion
 * timer is never missed.
 */
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import * as Haptics from 'expo-haptics';

import { useSettingsStore } from '@/state';

export type SoundName = 'reveal' | 'stamp' | 'tick' | 'timerEnd' | 'success' | 'fail' | 'tap';
export type HapticName =
  'light' | 'medium' | 'heavy' | 'success' | 'warning' | 'error' | 'selection';

const SOURCES: Record<SoundName, number> = {
  reveal: require('../../assets/sounds/reveal.wav') as number,
  stamp: require('../../assets/sounds/stamp.wav') as number,
  tick: require('../../assets/sounds/tick.wav') as number,
  timerEnd: require('../../assets/sounds/timerEnd.wav') as number,
  success: require('../../assets/sounds/success.wav') as number,
  fail: require('../../assets/sounds/fail.wav') as number,
  tap: require('../../assets/sounds/tap.wav') as number,
};

const players = new Map<SoundName, AudioPlayer>();
let modeReady: Promise<void> | null = null;

function setMode(playsInSilentMode: boolean): Promise<void> {
  return setAudioModeAsync({
    playsInSilentMode,
    interruptionMode: 'mixWithOthers',
    shouldPlayInBackground: false,
  }).catch(() => undefined);
}

/** Create all players once. Safe to call repeatedly. */
export function preloadSounds(): void {
  if (players.size > 0) return;
  modeReady = setMode(false);
  (Object.keys(SOURCES) as SoundName[]).forEach((name) => {
    try {
      players.set(name, createAudioPlayer(SOURCES[name]));
    } catch {
      // audio unavailable: stay silent
    }
  });
}

export function playSound(name: SoundName): void {
  if (!useSettingsStore.getState().soundEnabled) return;
  if (players.size === 0) preloadSounds();
  const player = players.get(name);
  if (!player) return;
  const run = async () => {
    try {
      await modeReady;
      if (name === 'timerEnd') {
        await setMode(true);
        setTimeout(() => void setMode(false), 3000);
      }
      await player.seekTo(0);
      player.play();
    } catch {
      // never let audio break the UI
    }
  };
  void run();
}

export function haptic(kind: HapticName): void {
  if (!useSettingsStore.getState().hapticsEnabled) return;
  try {
    switch (kind) {
      case 'light':
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        break;
      case 'medium':
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        break;
      case 'heavy':
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
        break;
      case 'success':
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        break;
      case 'warning':
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
        break;
      case 'error':
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        break;
      case 'selection':
        void Haptics.selectionAsync();
        break;
    }
  } catch {
    // ignore
  }
}
