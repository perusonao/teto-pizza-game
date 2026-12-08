/** B案再構成 Phase 2a (Issue #901): what the UI reads about the shop model. */
import { completeReputationTable } from "./progressionModel";
import type { CompleteReputationTable } from "./reputationTable";
import type { ShopProgressState } from "./shopProgress";
import { chapterForReputation, nextChapterFloor } from "./shopProgression";
import { nextRankAbove, rankAtFloor, rankForReputation, type ShopRank } from "./shopRank";

export interface ShopReputationStatus {
  reputation: number;
  /** The open chapter (1..5). */
  chapter: number;
  /** The next chapter's floor, or `null` once the last chapter is open. */
  nextFloor: number | null;
  /** B案 Phase 2b: the owner's title (./shopRank.ts) -- what the screens show instead of the chapter. */
  rank: ShopRank;
  /** The next title, or `null` at the top of the ladder. */
  nextRank: ShopRank | null;
  /** The title the next chapter (new materials) opens with, or `null` once the last chapter is open. */
  nextMaterialRank: ShopRank | null;
}

/** The HOME line's numbers (Phase 5: never `null` -- the legacy model that returned `null` is gone). */
export function shopReputationStatus(shop: ShopProgressState): ShopReputationStatus {
  return buildShopReputationStatus(shop.reputation, completeReputationTable());
}

/** The status of a reputation under a complete table (pure; the screens' tests build it directly). */
export function buildShopReputationStatus(reputation: number, table: CompleteReputationTable): ShopReputationStatus {
  const nextFloor = nextChapterFloor(reputation, table.chapterFloors);
  return {
    reputation,
    chapter: chapterForReputation(reputation, table.chapterFloors),
    nextFloor,
    rank: rankForReputation(reputation),
    nextRank: nextRankAbove(reputation),
    nextMaterialRank: nextFloor === null ? null : rankAtFloor(nextFloor),
  };
}
