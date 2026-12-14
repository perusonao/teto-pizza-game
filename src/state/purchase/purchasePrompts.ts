/**
 * 本編購入 1.0 PR-4（D-8）: 自動表示を出したかの記録。権利の控えと同じく、セーブとは別のキーに置く
 * （ゲームのリセットで消えず、セーブのエクスポート／インポートで運ばれない。リセットしても同じ案内を二度出さない）。
 * 読めない・壊れているときは「まだ出していない」とし、書けないときは何もしない（出すのは最大 2 回なので害が小さい）。
 */
import { getDefaultStorage, type StorageLike } from "../persistence";
import { PURCHASE_AUTO_PROMPTS, type PurchaseAutoPrompt } from "./purchaseView";

export const PURCHASE_PROMPTS_STORAGE_KEY = import.meta.env.VITE_PREVIEW_MODE
  ? "teto-pizza-preview-purchase-prompts-v1"
  : "teto-pizza-purchase-prompts-v1";

export function parseShownPurchasePrompts(raw: string | null): PurchaseAutoPrompt[] {
  if (raw === null) return [];
  try {
    const value: unknown = JSON.parse(raw);
    if (typeof value !== "object" || value === null || Array.isArray(value)) return [];
    const shown = (value as { version?: unknown; shown?: unknown }).shown;
    if ((value as { version?: unknown }).version !== 1 || !Array.isArray(shown)) return [];
    return PURCHASE_AUTO_PROMPTS.filter((p) => shown.includes(p));
  } catch {
    return [];
  }
}

export function readShownPurchasePrompts(storage: StorageLike | null = getDefaultStorage()): PurchaseAutoPrompt[] {
  if (!storage) return [];
  try {
    return parseShownPurchasePrompts(storage.getItem(PURCHASE_PROMPTS_STORAGE_KEY));
  } catch {
    return [];
  }
}

/** 出した種類を足して書く。書いたあとの一覧を返す。 */
export function markPurchasePromptsShown(
  prompts: readonly PurchaseAutoPrompt[],
  storage: StorageLike | null = getDefaultStorage(),
): PurchaseAutoPrompt[] {
  const next = PURCHASE_AUTO_PROMPTS.filter((p) => prompts.includes(p) || readShownPurchasePrompts(storage).includes(p));
  if (!storage) return next;
  try {
    storage.setItem(PURCHASE_PROMPTS_STORAGE_KEY, JSON.stringify({ version: 1, shown: next }));
  } catch {
    // 書けなくても次の HOME でまた出るだけ（最大 2 種類）。
  }
  return next;
}
