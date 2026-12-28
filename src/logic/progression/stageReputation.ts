/**
 * Issue #1002 PR-A (docs/design/TETO_RANK-UP-CONDITIONS_1.0_DESIGN_2026-12-09.md §3.3, Owner R-6 = M2 M-3 final form): the
 * "stage reputation" -- the reputation the shop's STAGE readers (materials, menu, awaiting recipes, hints, the player's stage) are
 * given once the promotion is active, so the stages follow the SAVED rank rather than the reputation.
 *
 *   stageReputation = min(reputation, floor of (saved rank + 1) - 1)      (匠: no cap)
 *
 * - 見習い / 駆け出し are capped below 一人前 (駆け出し is title-only and opens nothing), so a save at either is in stage 1.
 * - The stage-4 mid-stage arrivals (reputation 275) then mean "達人 and reputation 275" (達人's cap is 339). R-6.
 * - With the promotion off, or without a saved rank (a newer build's `shopGrowth`, design §5.5), it is the reputation itself: N-5,
 *   nothing changes until #1002 is turned on.
 * - The saved rank never exceeds the reputation's rank (N-2), so the value always lies in the saved rank's chapter.
 *
 * PR-A: defined and tested only; no reader uses it yet (PR-B wires it).
 */
import { SHOP_RANKS } from "./shopRank";

/** A reputation clipped for the stage readers. Branded so a call site cannot mix it up with the raw reputation by accident. */
export type StageReputation = number & { readonly __stageReputation: true };

/** 駆け出し: title-only (no stage, no expansion). Mirrors `KAKEDASHI_RANK` of the save layer. */
const TITLE_ONLY_RANK = 2;

/**
 * The shop state as the STAGE readers see it (design §3.3 note): the reputation replaced by the stage reputation. Read-only -- never
 * written back. The SAME object when nothing is clipped (always, while the promotion is off).
 */
export function stageShopView<S extends { reputation: number }>(shop: S, growth: { rank: number } | undefined, promotionActive: boolean): S {
  const reputation = stageReputationFor(shop.reputation, growth?.rank, promotionActive);
  return reputation === shop.reputation ? shop : { ...shop, reputation };
}

export function stageReputationFor(reputation: number, savedRank: number | null | undefined, promotionActive: boolean): StageReputation {
  // +Infinity is a sentinel, not dirty data: `stageCapOf` passes it in to read the cap itself. NaN / -Infinity / negative -> 0.
  const safeReputation = reputation >= 0 ? reputation : 0;
  if (!promotionActive || savedRank === null || savedRank === undefined) return safeReputation as StageReputation;
  const effectiveLevel = Number.isFinite(savedRank)
    ? Math.max(Math.floor(savedRank), TITLE_ONLY_RANK)
    : TITLE_ONLY_RANK;
  const capRank = SHOP_RANKS.find((r) => r.level === effectiveLevel + 1);
  if (!capRank) return safeReputation as StageReputation;
  return Math.min(safeReputation, capRank.floor - 1) as StageReputation;
}
