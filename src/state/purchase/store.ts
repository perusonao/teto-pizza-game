/**
 * 本編購入 1.0 PR-3（docs/design/TETO_PURCHASE_1.0_DESIGN_2026-12-14.md §8）: ストアの窓口。
 *
 * ゲームはストア（App Store・Google Play）にこの形でだけ話しかける。PR-6 で課金ライブラリ（第一候補 RevenueCat）をつないだ実装を足し、
 * それまでは Web 用の実装（買えない）とテスト・Preview 用の模擬実装（./mockStore.ts）で動かす。
 *
 * ストアの答えは権利の控え（./entitlement.ts）に書く。ストアに尋ねられなかったとき（オフライン等）は控えを変えない。
 * 価格は必ずストアが返す文字列を出し、「1,000円」を固定で書かない（D-5）。
 */
import { getDefaultStorage, type StorageLike } from "../persistence";
import { readEntitlementRecord, writeEntitlementRecord, type EntitlementOwnership, type EntitlementRecord } from "./entitlement";

export type StorePlatform = "ios" | "android" | "web";

/** ストアが返す本編の商品。 */
export interface StoreProduct {
  /** ストアが整えた価格の文字列（例「¥1,000」）。日本のストアでは税込。 */
  priceString: string;
  /** ストアの国（StoreKit は "JPN" のような 3 文字、Google Play は "JP" のような 2 文字）。分からなければ null。 */
  storefrontCountry: string | null;
}

/** ストアが答えた権利。 */
export interface StoreEntitlement {
  fullGame: boolean;
  ownership: EntitlementOwnership;
}

export type StoreFailureReason = "network" | "not-allowed" | "unavailable" | "unknown";

export type PurchaseOutcome =
  /** 支払いが済み、権利が付いた。 */
  | { kind: "purchased"; entitlement: StoreEntitlement }
  /** 支払いがまだ終わっていない（主に Android のコンビニ払い等）。終わると `onEntitlementChange` で知らせが来る。 */
  | { kind: "pending" }
  /** 遊ぶ人が購入をやめた。お支払いはされていない。 */
  | { kind: "cancelled" }
  | { kind: "failed"; reason: StoreFailureReason };

export type RestoreOutcome =
  | { kind: "restored"; entitlement: StoreEntitlement }
  | { kind: "not-found" }
  | { kind: "failed"; reason: StoreFailureReason };

export interface PurchaseStore {
  readonly platform: StorePlatform;
  /** この環境で買えるか（Web は買えない）。 */
  readonly canPurchase: boolean;
  /** 本編の商品。取れなければ null。 */
  getProduct(): Promise<StoreProduct | null>;
  purchase(): Promise<PurchaseOutcome>;
  restore(): Promise<RestoreOutcome>;
  /** いまの権利。ストアに尋ねられなければ null（控えは変えない）。 */
  getEntitlement(): Promise<StoreEntitlement | null>;
  /** 返金・家族共有の解除・保留中の支払いの完了などで権利が変わったときの知らせ。戻り値で購読をやめる。 */
  onEntitlementChange(listener: (entitlement: StoreEntitlement) => void): () => void;
}

/** Web 版: ストア課金が無いので買えない。権利も「持っていない」と答える（D-6: アプリ公開後の Web は第1章まで）。 */
export function createWebStore(): PurchaseStore {
  return {
    platform: "web",
    canPurchase: false,
    getProduct: async () => null,
    purchase: async () => ({ kind: "failed", reason: "unavailable" }),
    restore: async () => ({ kind: "failed", reason: "unavailable" }),
    getEntitlement: async () => ({ fullGame: false, ownership: "unknown" }),
    onEntitlementChange: () => () => {},
  };
}

/** 日本のストアか（StoreKit の "JPN"、Google Play の "JP"）。 */
export function isJapanStorefront(country: string | null): boolean {
  if (country === null) return false;
  const c = country.toUpperCase();
  return c === "JP" || c === "JPN";
}

/** 購入画面に出す価格。ストアの文字列そのままで、日本のストアのときだけ「（税込）」を付ける（D-5）。 */
export function priceLabelFor(product: StoreProduct): string {
  return isJapanStorefront(product.storefrontCountry) ? `${product.priceString}（税込）` : product.priceString;
}

function recordOf(entitlement: StoreEntitlement, now: Date): EntitlementRecord {
  return { version: 1, fullGame: entitlement.fullGame, ownership: entitlement.ownership, confirmedAt: now.toISOString() };
}

/** ストアの答えを控えに書く。書けたら `true`。 */
export function recordStoreEntitlement(entitlement: StoreEntitlement, now: Date, storage: StorageLike | null = getDefaultStorage()): boolean {
  return writeEntitlementRecord(recordOf(entitlement, now), storage);
}

export interface EntitlementSyncResult {
  /** ストアに尋ねられたか。 */
  asked: boolean;
  /** 控えのいまの中身（尋ねられなかったときは前のまま）。 */
  record: EntitlementRecord | null;
  /** 控えで「持っている」から「持っていない」へ変わった（返金・家族共有の解除）。鍵に戻した知らせを出すのに使う。 */
  revoked: boolean;
}

/** 起動時や復帰時に、ストアに権利を確かめて控えを合わせる。 */
export async function syncEntitlement(store: PurchaseStore, now: Date, storage: StorageLike | null = getDefaultStorage()): Promise<EntitlementSyncResult> {
  const before = readEntitlementRecord(storage);
  let answer: StoreEntitlement | null;
  try {
    answer = await store.getEntitlement();
  } catch {
    answer = null;
  }
  if (answer === null) return { asked: false, record: before, revoked: false };
  recordStoreEntitlement(answer, now, storage);
  const after = readEntitlementRecord(storage);
  return { asked: true, record: after, revoked: before?.fullGame === true && after?.fullGame === false };
}

/** 購入の結果を控えに反映する。権利が付いたときだけ書く（やめた・保留・失敗では控えを変えない）。 */
export function applyPurchaseOutcome(outcome: PurchaseOutcome, now: Date, storage: StorageLike | null = getDefaultStorage()): boolean {
  if (outcome.kind !== "purchased") return false;
  return recordStoreEntitlement(outcome.entitlement, now, storage);
}

/** 復元の結果を控えに反映する。見つかったときだけ書く（見つからない・失敗では控えを変えない）。 */
export function applyRestoreOutcome(outcome: RestoreOutcome, now: Date, storage: StorageLike | null = getDefaultStorage()): boolean {
  if (outcome.kind !== "restored") return false;
  return recordStoreEntitlement(outcome.entitlement, now, storage);
}
