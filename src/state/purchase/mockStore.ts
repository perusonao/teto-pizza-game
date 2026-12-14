/**
 * 本編購入 1.0 PR-3: テストと Preview 用の模擬ストア。本物のストアには一切つながない。
 * 答えを台本どおりに返し、`grant` / `revoke` で返金・家族共有の解除・保留中の支払いの完了を起こせる。
 */
import type { PurchaseOutcome, PurchaseStore, RestoreOutcome, StoreEntitlement, StorePlatform, StoreProduct } from "./store";

export interface MockStoreOptions {
  platform?: StorePlatform;
  product?: StoreProduct | null;
  /** 次の `purchase()` の答え。既定は購入成功。 */
  purchaseOutcome?: PurchaseOutcome;
  /** 次の `restore()` の答え。既定は、持っていれば復元、なければ見つからない。 */
  restoreOutcome?: RestoreOutcome;
  /** 最初の権利。既定は持っていない。 */
  entitlement?: StoreEntitlement;
  /** `getEntitlement()` がストアに尋ねられない（オフライン）ふりをする。 */
  offline?: boolean;
}

export interface MockStore extends PurchaseStore {
  setPurchaseOutcome(outcome: PurchaseOutcome): void;
  setRestoreOutcome(outcome: RestoreOutcome | undefined): void;
  setOffline(offline: boolean): void;
  /** 権利を付けて知らせる（保留中の支払いの完了・家族共有で得た等）。 */
  grant(ownership?: StoreEntitlement["ownership"]): void;
  /** 権利を外して知らせる（返金・家族共有の解除）。 */
  revoke(): void;
  readonly calls: { purchase: number; restore: number; getEntitlement: number };
}

const NOT_OWNED: StoreEntitlement = { fullGame: false, ownership: "unknown" };

export const MOCK_PRODUCT_JP: StoreProduct = { priceString: "¥1,000", storefrontCountry: "JPN" };

export function createMockStore(options: MockStoreOptions = {}): MockStore {
  let entitlement: StoreEntitlement = options.entitlement ?? NOT_OWNED;
  let purchaseOutcome: PurchaseOutcome = options.purchaseOutcome ?? { kind: "purchased", entitlement: { fullGame: true, ownership: "purchased" } };
  let restoreOutcome: RestoreOutcome | undefined = options.restoreOutcome;
  let offline = options.offline ?? false;
  const listeners = new Set<(e: StoreEntitlement) => void>();
  const calls = { purchase: 0, restore: 0, getEntitlement: 0 };
  const notify = () => {
    for (const listener of [...listeners]) listener(entitlement);
  };
  const platform = options.platform ?? "ios";
  return {
    platform,
    canPurchase: platform !== "web",
    calls,
    getProduct: async () => (options.product === undefined ? MOCK_PRODUCT_JP : options.product),
    purchase: async () => {
      calls.purchase += 1;
      if (purchaseOutcome.kind === "purchased") entitlement = purchaseOutcome.entitlement;
      return purchaseOutcome;
    },
    restore: async () => {
      calls.restore += 1;
      if (restoreOutcome) return restoreOutcome;
      return entitlement.fullGame ? { kind: "restored", entitlement } : { kind: "not-found" };
    },
    getEntitlement: async () => {
      calls.getEntitlement += 1;
      return offline ? null : entitlement;
    },
    onEntitlementChange: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    setPurchaseOutcome: (outcome) => {
      purchaseOutcome = outcome;
    },
    setRestoreOutcome: (outcome) => {
      restoreOutcome = outcome;
    },
    setOffline: (value) => {
      offline = value;
    },
    grant: (ownership = "purchased") => {
      entitlement = { fullGame: true, ownership };
      notify();
    },
    revoke: () => {
      entitlement = { fullGame: false, ownership: "unknown" };
      notify();
    },
  };
}
