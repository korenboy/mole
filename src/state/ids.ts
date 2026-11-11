import { randomUUID } from 'expo-crypto';

export function makeId(): string {
  try {
    const id = randomUUID();
    if (id) return id;
  } catch {
    // fall through to the fallback
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}
