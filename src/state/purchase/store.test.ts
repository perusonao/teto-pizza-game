import { describe, expect, it } from "vitest";
import { memoryStorage } from "../testSupport/memoryStorage";
import { ENTITLEMENT_STORAGE_KEY, readEntitlementRecord } from "./entitlement";
import { createMockStore, MOCK_PRODUCT_JP } from "./mockStore";
import {
  applyPurchaseOutcome,
  applyRestoreOutcome,
  createWebStore,
  isJapanStorefront,
  priceLabelFor,
  syncEntitlement,
  type PurchaseStore,
} from "./store";

/**
 * 本編購入 1.0 PR-3（docs/design/TETO_PURCHASE_1.0_DESIGN_2026-12-14.md §8）: ストアの窓口と模擬実装。
 */

const T1 = new Date("2026-12-14T09:00:00Z");
const T2 = new Date("2026-12-15T09:00:00Z");

describe("price label (D-5: the store's own string; （税込） only for the Japanese storefront)", () => {
  it("adds （税込） for JP / JPN and nothing elsewhere", () => {
    expect(isJapanStorefront("JPN")).toBe(true);
    expect(isJapanStorefront("jp")).toBe(true);
    expect(isJapanStorefront("USA")).toBe(false);
    expect(isJapanStorefront(null)).toBe(false);
    expect(priceLabelFor(MOCK_PRODUCT_JP)).toBe("¥1,000（税込）");
    expect(priceLabelFor({ priceString: "$6.99", storefrontCountry: "USA" })).toBe("$6.99");
    expect(priceLabelFor({ priceString: "¥1,000", storefrontCountry: null })).toBe("¥1,000");
  });
});

describe("web store", () => {
  it("cannot buy or restore and answers not owned", async () => {
    const web = createWebStore();
    expect(web.platform).toBe("web");
    expect(web.canPurchase).toBe(false);
    expect(await web.getProduct()).toBeNull();
    expect(await web.purchase()).toEqual({ kind: "failed", reason: "unavailable" });
    expect(await web.restore()).toEqual({ kind: "failed", reason: "unavailable" });
    expect(await web.getEntitlement()).toEqual({ fullGame: false, ownership: "unknown" });
  });
});

describe("purchase → record", () => {
  it("a completed purchase writes an owned record", async () => {
    const storage = memoryStorage();
    const store = createMockStore();
    const outcome = await store.purchase();
    expect(applyPurchaseOutcome(outcome, T1, storage)).toBe(true);
    expect(readEntitlementRecord(storage)).toEqual({ version: 1, fullGame: true, ownership: "purchased", confirmedAt: T1.toISOString() });
  });

  it("cancelled, pending and failed purchases leave the record alone", async () => {
    for (const outcome of [{ kind: "cancelled" }, { kind: "pending" }, { kind: "failed", reason: "network" }] as const) {
      const storage = memoryStorage();
      const store = createMockStore({ purchaseOutcome: outcome });
      expect(applyPurchaseOutcome(await store.purchase(), T1, storage)).toBe(false);
      expect(storage.keys()).toEqual([]);
    }
  });

  it("a pending payment that completes later arrives as an entitlement change", async () => {
    const storage = memoryStorage();
    const store = createMockStore({ platform: "android", purchaseOutcome: { kind: "pending" } });
    const seen: boolean[] = [];
    const stop = store.onEntitlementChange((e) => seen.push(e.fullGame));
    expect((await store.purchase()).kind).toBe("pending");
    store.grant();
    expect(seen).toEqual([true]);
    expect((await syncEntitlement(store, T1, storage)).record?.fullGame).toBe(true);
    stop();
    store.revoke();
    expect(seen).toEqual([true]);
  });
});

describe("restore → record", () => {
  it("restores what the store account owns; not found leaves the record alone", async () => {
    const owned = createMockStore({ entitlement: { fullGame: true, ownership: "family-shared" } });
    const storage = memoryStorage();
    expect(applyRestoreOutcome(await owned.restore(), T1, storage)).toBe(true);
    expect(readEntitlementRecord(storage)?.ownership).toBe("family-shared");

    const none = createMockStore();
    const empty = memoryStorage();
    expect(await none.restore()).toEqual({ kind: "not-found" });
    expect(applyRestoreOutcome(await none.restore(), T1, empty)).toBe(false);
    expect(empty.keys()).toEqual([]);
  });
});

describe("syncEntitlement", () => {
  it("writes what the store says and reports a revocation (refund / family sharing ended)", async () => {
    const storage = memoryStorage();
    const store = createMockStore({ entitlement: { fullGame: true, ownership: "purchased" } });
    expect(await syncEntitlement(store, T1, storage)).toMatchObject({ asked: true, revoked: false, record: { fullGame: true } });
    store.revoke();
    const after = await syncEntitlement(store, T2, storage);
    expect(after).toMatchObject({ asked: true, revoked: true, record: { fullGame: false, confirmedAt: T2.toISOString() } });
    expect((await syncEntitlement(store, T2, storage)).revoked).toBe(false);
  });

  it("offline or a throwing store keeps the previous record untouched", async () => {
    const storage = memoryStorage();
    const store = createMockStore({ entitlement: { fullGame: true, ownership: "purchased" } });
    await syncEntitlement(store, T1, storage);
    const before = storage.getItem(ENTITLEMENT_STORAGE_KEY);
    store.setOffline(true);
    expect(await syncEntitlement(store, T2, storage)).toMatchObject({ asked: false, revoked: false, record: { fullGame: true } });
    const throwing: PurchaseStore = { ...createWebStore(), getEntitlement: async () => Promise.reject(new Error("boom")) };
    expect((await syncEntitlement(throwing, T2, storage)).asked).toBe(false);
    expect(storage.getItem(ENTITLEMENT_STORAGE_KEY)).toBe(before);
  });
});
