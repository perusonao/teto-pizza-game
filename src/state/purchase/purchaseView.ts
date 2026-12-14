/**
 * 本編購入 1.0 PR-4（docs/design/TETO_PURCHASE_1.0_DESIGN_2026-12-14.md §7・§2 D-8）: 購入画面と入口が出す中身。純関数だけ。
 *
 * - 判明済みの数: 本編を買ったらすぐメニューに入る、第2章以降の判明済みレシピの数（§7「判明している{n}品は…」）。
 *   HOME の精算（`runHomeMenuSettlement`）と同じ計算を、本編あり（章の上限なし）と本編なし（第1章まで）で比べる。
 * - 自動表示（D-8）: 最大 2 回。評判が職人の目安（110）に届いたときと、職人の条件がそろったとき。どちらも 1 回だけで、
 *   同時にそろったら条件の方だけ出して、両方を出したことにする。出すのは HOME だけ（上級注文の画面からは出さない）。
 * - 未購入の昇格ボタン: 次の段位が無料範囲（一人前）より上なら、昇格ボタンの代わりに「本編を見る（職人への昇格）」。
 */
import { completeReputationTable } from "../../logic/progression/progressionModel";
import { activeShopCatalog, settleAwaitingMenu } from "../../logic/progression/shopProgression";
import { SHOP_RANKS } from "../../logic/progression/shopRank";
import type { RankUpStatus } from "../../logic/progression/rankUpConditions";
import type { ShopProgressState } from "../../logic/progression/shopProgress";
import { FREE_CHAPTER_MAX, FREE_RANK_LEVEL_MAX, isRankLevelOpenFor } from "./freeScope";

/** 自動表示の種類（D-8）。 */
export type PurchaseAutoPrompt = "reputation" | "conditions";

export const PURCHASE_AUTO_PROMPTS: readonly PurchaseAutoPrompt[] = ["reputation", "conditions"];

/** 職人（無料範囲の一つ上の段位）。 */
const FIRST_PAID_RANK = SHOP_RANKS.find((r) => r.level === FREE_RANK_LEVEL_MAX + 1);
/** 職人の評判の目安（110）。 */
export const FIRST_PAID_RANK_FLOOR = FIRST_PAID_RANK ? FIRST_PAID_RANK.floor : Number.POSITIVE_INFINITY;

/** 本編を買ったらすぐメニューに入る、第2章以降の判明済みレシピの数。 */
export function purchaseWaitingCount(shop: ShopProgressState, stageCap: number): number {
  if (!shop.awaitingMenuRecipeIds?.length) return 0;
  const table = completeReputationTable();
  const catalog = activeShopCatalog();
  const owned = settleAwaitingMenu(shop, table, catalog, stageCap, Number.POSITIVE_INFINITY).enteredRecipeIds.length;
  const free = settleAwaitingMenu(shop, table, catalog, stageCap, FREE_CHAPTER_MAX).enteredRecipeIds.length;
  return Math.max(0, owned - free);
}

/** 次の昇格に本編が要るか（未購入で、次の段位が一人前より上）。 */
export function rankUpNeedsFullGame(status: RankUpStatus | null, fullGame: boolean): boolean {
  if (fullGame || status === null || status.targetRank === null) return false;
  return !isRankLevelOpenFor(status.targetRank, false);
}

export interface PurchaseAutoPromptInputs {
  purchaseEnabled: boolean;
  fullGame: boolean;
  /** 保存された段位（`shopGrowth.rank`）。無ければ null。 */
  savedRank: number | null;
  reputation: number;
  rankUpStatus: RankUpStatus | null;
  /** これまでに出した自動表示。 */
  shown: readonly PurchaseAutoPrompt[];
}

/**
 * いま出す自動表示。出さないなら null。`markShown` は、出したら「出した」と記録する種類（同時にそろったときは両方）。
 * 一人前より上の段位にすでにいるセーブ（Web で先へ進んだ等）には出さない。
 */
export function duePurchaseAutoPrompt(input: PurchaseAutoPromptInputs): { prompt: PurchaseAutoPrompt; markShown: PurchaseAutoPrompt[] } | null {
  if (!input.purchaseEnabled || input.fullGame) return null;
  if (input.savedRank === null || input.savedRank > FREE_RANK_LEVEL_MAX) return null;
  const shown = new Set(input.shown);
  const status = input.rankUpStatus;
  const conditionsDue =
    !shown.has("conditions") && status !== null && status.targetRank === FREE_RANK_LEVEL_MAX + 1 && status.conditionsMet;
  const reputationDue = !shown.has("reputation") && input.reputation >= FIRST_PAID_RANK_FLOOR;
  if (conditionsDue) return { prompt: "conditions", markShown: reputationDue ? ["reputation", "conditions"] : ["conditions"] };
  if (reputationDue) return { prompt: "reputation", markShown: ["reputation"] };
  return null;
}
