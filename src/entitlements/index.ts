import { create } from 'zustand';

export type EntitlementKey = 'extraWordPacks' | 'allCategories' | 'customWordsUnlimited' | 'noAds';

/** v1: everything is unlocked. */
export const ENTITLEMENTS: Record<EntitlementKey, boolean> = {
  extraWordPacks: true,
  allCategories: true,
  customWordsUnlimited: true,
  noAds: true,
};

interface EntitlementsState {
  entitlements: Record<EntitlementKey, boolean>;
  setEntitlements: (next: Partial<Record<EntitlementKey, boolean>>) => void;
}

/**
 * Holds the live entitlement map. To add Pro later (RevenueCat / StoreKit): initialize
 * Purchases, read `customerInfo.entitlements.active`, and call
 * `useEntitlementsStore.getState().setEntitlements({...})` from the purchase listener.
 * Components keep using `useEntitlement(key)` / `isEntitled(key)` unchanged.
 */
export const useEntitlementsStore = create<EntitlementsState>()((set) => ({
  entitlements: { ...ENTITLEMENTS },
  setEntitlements: (next) =>
    set((s) => ({
      entitlements: { ...s.entitlements, ...next } as Record<EntitlementKey, boolean>,
    })),
}));

export function isEntitled(key: EntitlementKey): boolean {
  return useEntitlementsStore.getState().entitlements[key];
}

export function useEntitlement(key: EntitlementKey): boolean {
  return useEntitlementsStore((s) => s.entitlements[key]);
}
