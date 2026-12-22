/**
 * #1002 PR-B (docs/design/TETO_RANK-UP-CONDITIONS_1.0_DESIGN_2026-12-09.md §4.4 / §5.1): the rank-up check read from the game state.
 * The home screen and the verified expansion commit go through `rankUpStatusOf`, so both see the same answer.
 *
 * - `rankUpStatusOf`: null without a `shopGrowth` (a newer build's value: no checklist, design §5.5).
 * - `rankUpReadyAfter` (`GameState.lastRankUpReady`): set by the transition in which every condition of the target rank became met
 *   (before: not all met, or another target; after: all met), so RESULT can say "you can be promoted" once. Session-only; a
 *   transition after which it no longer holds (an expansion, another target) clears it. Only while the promotion is active: off,
 *   the field never appears (N-5).
 */
import { activeProgressionModel } from "../logic/progression/progressionModel";
import { clearedDinnerMissionIds, rankUpConditionsFor, regularMilestoneLevelsOf, rankUpStatus, type RankUpInputs, type RankUpStatus } from "../logic/progression/rankUpConditions";
import type { GameState } from "./gameReducer";
import type { ShopExpansionConditions } from "./save/shopExpansion";

type RankUpStateInputs = Pick<GameState, "dex" | "shop" | "shopGrowth" | "pitzBalance" | "dinnerMissionRecordsState" | "regulars">;

function sideInputsOf(state: RankUpStateInputs): Pick<RankUpInputs, "isKeyPizzaOnMenu" | "dinnerClearedMissionIds" | "regularMilestoneLevels"> {
  const progression = activeProgressionModel();
  return {
    // R-3: "on the menu" -- the same rule as every other menu reader (the stages follow the saved rank once active).
    isKeyPizzaOnMenu: (recipeId) => progression.isOnMenu(recipeId, state),
    dinnerClearedMissionIds: clearedDinnerMissionIds(state.dinnerMissionRecordsState),
    // PR-E (R-2 A): `regulars` is present exactly while the regulars are on (startup, ./regularsFlag.ts); absent -> no regulars row.
    regularMilestoneLevels: state.regulars ? regularMilestoneLevelsOf(state.regulars) : null,
  };
}

export function rankUpStatusOf(state: RankUpStateInputs): RankUpStatus | null {
  if (!state.shopGrowth) return null;
  return rankUpStatus({ ...sideInputsOf(state), growth: state.shopGrowth, reputation: state.shop.reputation, pitzBalance: state.pitzBalance });
}

/** What `runShopExpansion` checks the conditions with (M2-3's `conditionsMet` slot). */
export function rankUpConditionsOf(state: RankUpStateInputs): ShopExpansionConditions {
  return rankUpConditionsFor(sideInputsOf(state));
}

export interface RankUpReadyNotice {
  targetRank: number;
  fee: number;
}

/** The `lastRankUpReady` a transition `before` -> `after` leaves (see the header). */
export function rankUpReadyAfter(before: GameState, after: GameState): RankUpReadyNotice | null {
  const next = rankUpStatusOf(after);
  if (!next || next.targetRank === null || next.fee === null || !next.conditionsMet) return null;
  const kept = after.lastRankUpReady ?? null;
  if (kept && kept.targetRank === next.targetRank) return kept;
  const prev = rankUpStatusOf(before);
  const wasReady = prev !== null && prev.targetRank === next.targetRank && prev.conditionsMet;
  return wasReady ? null : { targetRank: next.targetRank, fee: next.fee };
}
