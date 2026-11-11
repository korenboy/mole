import AsyncStorage from '@react-native-async-storage/async-storage';
import type { StateStorage } from 'zustand/middleware';

import { ev } from '../analytics';

export type StorageStoreName =
  'settings' | 'players' | 'custom_words' | 'stats' | 'history' | 'game' | 'other';

type Operation = 'read' | 'write' | 'remove';

function report(operation: Operation, store: StorageStoreName): void {
  try {
    ev.storageError({ operation, store });
  } catch {
    // reporting must never break storage
  }
}

/**
 * zustand `createJSONStorage(() => createPersistStorage('stats'))`-compatible storage.
 * Never throws: read errors resolve to null (store falls back to defaults), write/remove
 * errors are swallowed. Every failure is reported via `ev.storageError`.
 */
export function createPersistStorage(store: StorageStoreName): StateStorage {
  return {
    getItem: async (name) => {
      try {
        return await AsyncStorage.getItem(name);
      } catch {
        report('read', store);
        return null;
      }
    },
    setItem: async (name, value) => {
      try {
        await AsyncStorage.setItem(name, value);
      } catch {
        report('write', store);
      }
    },
    removeItem: async (name) => {
      try {
        await AsyncStorage.removeItem(name);
      } catch {
        report('remove', store);
      }
    },
  };
}
