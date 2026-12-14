/**
 * 本編購入 1.0 PR-1（docs/design/TETO_PURCHASE_1.0_DESIGN_2026-12-14.md §4）: 「本編を持っているか」の判定と、その控え。
 *
 * - 権利の正本はストア（App Store・Google Play）。ここに置くのはストアが最後に答えた内容の控えで、オフラインでも起動直後から
 *   判定できるようにするためのもの。PR-6 の窓口がストアに確かめるたびに上書きする（返金・家族共有の解除で `fullGame: false` になる）。
 * - 控えはセーブ（`SAVE_STORAGE_KEY`）とは別のキーに置く。だから:
 *     - セーブのエクスポート／インポート（saveExport.ts）は控えを運ばない。ファイルを渡しても本編は開かない。
 *     - ゲームのリセット（resetSaveResult）は控えを消さない。リセットしても買った本編はそのまま。
 *   Preview ビルドは本番と同じ origin を使うので、セーブと同じ考え方でキーを分ける。
 * - 購入の機能フラグ（../purchaseFlag.ts）が OFF の間は、控えに関係なく常に「持っている」と同じ扱い（現行の挙動と同一）。
 * - Preview／DEV ビルドだけ、`?purchaseEntitlement=owned|none` で判定を上書きできる。本番ビルドでは効かない（../../preview/purchasePreview.ts）。
 */
import { purchaseEntitlementOverrideFromLocation, type PurchaseEntitlementOverride } from "../../preview/purchasePreview";
import { getDefaultStorage, type StorageLike } from "../persistence";
import { isPurchaseEnabled } from "../purchaseFlag";

export const ENTITLEMENT_STORAGE_KEY = import.meta.env.VITE_PREVIEW_MODE
  ? "teto-pizza-preview-entitlement-v1"
  : "teto-pizza-entitlement-v1";

export const ENTITLEMENT_RECORD_VERSION = 1;

/** ストアが答えた、権利の出どころ。家族共有で得た権利は iOS だけ（Google Play はアプリ内購入を家族と共有しない）。 */
export type EntitlementOwnership = "purchased" | "family-shared" | "unknown";

const OWNERSHIPS: readonly EntitlementOwnership[] = ["purchased", "family-shared", "unknown"];

/** 権利の控え（ストアが最後に答えた内容）。 */
export interface EntitlementRecord {
  version: typeof ENTITLEMENT_RECORD_VERSION;
  /** 本編（第2章以降・職人より上）を遊べるか。 */
  fullGame: boolean;
  ownership: EntitlementOwnership;
  /** ストアがこの内容を答えた時刻（ISO 8601）。 */
  confirmedAt: string;
}

/**
 * 保存された文字列を控えとして読む。壊れている・知らない版・形が違うものは `null`（＝控えなし）。
 * 控えなしは「持っていない」扱いだが、ストアに確かめれば戻るので、セーブのような隔離はしない。
 */
export function parseEntitlementRecord(raw: string | null): EntitlementRecord | null {
  if (raw === null) return null;
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof value !== "object" || value === null || Array.isArray(value)) return null;
  const r = value as Record<string, unknown>;
  if (r.version !== ENTITLEMENT_RECORD_VERSION) return null;
  if (typeof r.fullGame !== "boolean") return null;
  if (typeof r.ownership !== "string" || !OWNERSHIPS.includes(r.ownership as EntitlementOwnership)) return null;
  if (typeof r.confirmedAt !== "string" || Number.isNaN(Date.parse(r.confirmedAt))) return null;
  return {
    version: ENTITLEMENT_RECORD_VERSION,
    fullGame: r.fullGame,
    ownership: r.ownership as EntitlementOwnership,
    confirmedAt: r.confirmedAt,
  };
}

/** 控えを読む。ストレージが使えないときも `null`。 */
export function readEntitlementRecord(storage: StorageLike | null = getDefaultStorage()): EntitlementRecord | null {
  if (!storage) return null;
  try {
    return parseEntitlementRecord(storage.getItem(ENTITLEMENT_STORAGE_KEY));
  } catch {
    return null;
  }
}

/** 控えを書き、読み戻して同じなら `true`。失敗しても前の控えは残す努力をしない（次にストアに確かめれば直る）。 */
export function writeEntitlementRecord(record: EntitlementRecord, storage: StorageLike | null = getDefaultStorage()): boolean {
  if (!storage) return false;
  const text = JSON.stringify({
    version: ENTITLEMENT_RECORD_VERSION,
    fullGame: record.fullGame,
    ownership: record.ownership,
    confirmedAt: record.confirmedAt,
  });
  try {
    storage.setItem(ENTITLEMENT_STORAGE_KEY, text);
    return storage.getItem(ENTITLEMENT_STORAGE_KEY) === text;
  } catch {
    return false;
  }
}

/** 控えを消す（開発用・テスト用）。ゲームのリセットからは呼ばない。 */
export function clearEntitlementRecord(storage: StorageLike | null = getDefaultStorage()): void {
  if (!storage) return;
  try {
    storage.removeItem(ENTITLEMENT_STORAGE_KEY);
  } catch {
    // nothing to clean up if storage itself is unavailable
  }
}

export interface FullGameAccessInput {
  /** 購入の機能フラグ（`isPurchaseEnabled()`）。 */
  purchaseEnabled: boolean;
  /** Preview／DEV の上書き。本番では常に null。 */
  override: PurchaseEntitlementOverride | null;
  record: EntitlementRecord | null;
}

/**
 * 純関数の判定。順に:
 * 1. 購入の機能が OFF → 常に true（現行の挙動。全 60 品を遊べる）
 * 2. Preview／DEV の上書きがある → その値
 * 3. 控えが `fullGame: true` → true、それ以外（控えなし・壊れている・権利が外れた）→ false
 */
export function resolveFullGameAccess(input: FullGameAccessInput): boolean {
  if (!input.purchaseEnabled) return true;
  if (input.override !== null) return input.override === "owned";
  return input.record?.fullGame === true;
}

/** 実行時の判定: 本編（第2章以降・職人より上）を遊べるか。 */
export function hasFullGameAccess(storage: StorageLike | null = getDefaultStorage()): boolean {
  const purchaseEnabled = isPurchaseEnabled();
  if (!purchaseEnabled) return true;
  return resolveFullGameAccess({
    purchaseEnabled,
    override: purchaseEntitlementOverrideFromLocation(),
    record: readEntitlementRecord(storage),
  });
}
