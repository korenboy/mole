/**
 * Local diagnostics ring buffer (last 200 entries), persisted to AsyncStorage
 * (debounced) and observable by the hidden debug screen. Never throws.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';

export type DiagnosticType = 'event' | 'error' | 'nav' | 'warn';
export interface DiagnosticEntry {
  ts: number;
  type: DiagnosticType;
  name: string;
  data?: Record<string, unknown>;
}

export const DIAGNOSTICS_MAX = 200;
export const DIAGNOSTICS_STORAGE_KEY = 'mole.analytics.diagnostics';
const PERSIST_DEBOUNCE_MS = 1000;

let buffer: DiagnosticEntry[] = [];
let loaded = false;
let persistTimer: ReturnType<typeof setTimeout> | null = null;
const listeners = new Set<(entries: readonly DiagnosticEntry[]) => void>();

function notify(): void {
  const snapshot = buffer.slice();
  listeners.forEach((l) => {
    try {
      l(snapshot);
    } catch {
      // listener errors must never break logging
    }
  });
}

function schedulePersist(): void {
  if (persistTimer) clearTimeout(persistTimer);
  persistTimer = setTimeout(() => {
    persistTimer = null;
    void flushDiagnostics();
  }, PERSIST_DEBOUNCE_MS);
}

/** Write the buffer to storage immediately. */
export async function flushDiagnostics(): Promise<void> {
  if (persistTimer) {
    clearTimeout(persistTimer);
    persistTimer = null;
  }
  try {
    await AsyncStorage.setItem(DIAGNOSTICS_STORAGE_KEY, JSON.stringify(buffer));
  } catch {
    // ignore
  }
}

export function addDiagnostic(
  type: DiagnosticType,
  name: string,
  data?: Record<string, unknown>,
): void {
  buffer.push({ ts: Date.now(), type, name, ...(data ? { data } : {}) });
  if (buffer.length > DIAGNOSTICS_MAX) buffer = buffer.slice(buffer.length - DIAGNOSTICS_MAX);
  notify();
  schedulePersist();
}

/** Load persisted entries (older entries first, before anything logged since boot). */
export async function loadDiagnostics(): Promise<void> {
  if (loaded) return;
  loaded = true;
  try {
    const raw = await AsyncStorage.getItem(DIAGNOSTICS_STORAGE_KEY);
    if (!raw) return;
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return;
    const old = parsed.filter(
      (e): e is DiagnosticEntry =>
        !!e && typeof e === 'object' && typeof e.ts === 'number' && typeof e.name === 'string',
    );
    buffer = [...old, ...buffer].slice(-DIAGNOSTICS_MAX);
    notify();
  } catch {
    // ignore corrupt data
  }
}

export function getDiagnostics(): readonly DiagnosticEntry[] {
  return buffer.slice();
}

export function subscribe(listener: (entries: readonly DiagnosticEntry[]) => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export async function clearDiagnostics(): Promise<void> {
  buffer = [];
  notify();
  try {
    await AsyncStorage.removeItem(DIAGNOSTICS_STORAGE_KEY);
  } catch {
    // ignore
  }
}

export function exportDiagnostics(): string {
  return JSON.stringify(buffer, null, 2);
}

/** Test helper. */
export function __resetDiagnosticsForTests(): void {
  buffer = [];
  loaded = false;
  if (persistTimer) clearTimeout(persistTimer);
  persistTimer = null;
  listeners.clear();
}
