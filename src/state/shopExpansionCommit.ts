/**
 * M2-3 (docs/design/TETO_SAVE-FORMAT_M2_DESIGN_2026-12-07.md §5, I-6, M-13): the shop expansion as ONE verified save -- the R8
 * pattern of ./roundCommit.ts (`runBake`, `runHomeMenuSettlement`).
 *
 *   1. (UI, #1002) the button is disabled while this runs.
 *   2. `checkShopExpansion`: the target rank t = stored rank + 1, #1002's conditions, enough Pitz. Otherwise nothing happens.
 *   3. the next state from the reducer (`EXPAND_SHOP { targetRank: t }`): Pitz - fee(t), rank t, `expansionsPaid[t]` = fee(t).
 *   4. right before writing, in the same synchronous step: the SAVED shop growth already at t or above, or with t in its ledger ->
 *      nothing is written ("already-expanded"; the caller reloads the saved state). The idempotency key is t.
 *   5. `commitProgress`: Pitz and `shopGrowth` (with everything else the save effect would write) in one `setItem`, read back.
 *   6. only an `ok` write returns the action to dispatch; the reducer is idempotent on t as well.
 *   7. any refusal (stale-save, quota, storage, mismatch) dispatches nothing: no fee taken, no promotion.
 *   8. (app build, M-13) `confirmSaveDurable` -- the native store's `flush()` -- before the promotion is shown.
 *
 * #1002 PR-B: step 2 checks #1002's conditions (`rankUpConditionsOf(state)`, the same `rankUpStatus` the home screen shows), and
 * the reducer opens the new rank's stages in the same transition (design §8.1). While the promotion is off
 * (`isShopPromotionActive()`: `SHOP_PROMOTION_ACTIVE`, or the Preview / DEV switch) it is `ignored`, so no production build can
 * charge an expansion while the rank still follows the reputation on every load. The home button is PR-C.
 */
import { getDefaultStorage, loadSave, type StorageLike } from "./persistence";
import { gameReducer, type GameAction, type GameState } from "./gameReducer";
import { commitStep, type CommittedStep, type IgnoredStep, type RefusedStep } from "./roundCommit";
import { rankUpConditionsOf } from "./rankUpState";
import { checkShopExpansion, hasExpandedTo, type ShopExpansionCheck, type ShopExpansionConditions } from "./save/shopExpansion";
import { isShopPromotionActive } from "./save/shopGrowthRecords";

export type ShopExpansionStep =
  | (CommittedStep & { targetRank: number; fee: number })
  | RefusedStep
  | IgnoredStep
  /** The save already holds this expansion (another tab, a repeated tap after a reload): nothing written, nothing charged. */
  | { status: "already-expanded"; targetRank: number }
  /** Step 2 refused it (no next rank, #1002's conditions, not enough Pitz): nothing written. */
  | { status: "not-eligible"; check: Extract<ShopExpansionCheck, { ok: false }> };

export interface ShopExpansionOptions {
  /** #1002's conditions; default `rankUpConditionsOf(state)` -- the same check the home screen shows (PR-B). */
  conditionsMet?: ShopExpansionConditions;
  /** Defaults to `isShopPromotionActive()` (false until #1002, or the Preview / DEV switch): while off, the expansion is `ignored`. */
  promotionActive?: boolean;
}

export function runShopExpansion(
  state: GameState,
  storage: StorageLike | null = getDefaultStorage(),
  { conditionsMet, promotionActive = isShopPromotionActive() }: ShopExpansionOptions = {},
): ShopExpansionStep {
  // No growth: a newer build's value (the game holds none and records nothing). Dinner / Lunch Rush: not from inside a round.
  if (!promotionActive || !state.shopGrowth || state.dinner !== null || state.isMissionRound) return { status: "ignored" };
  const check = checkShopExpansion(
    { growth: state.shopGrowth, reputation: state.shop.reputation, pitzBalance: state.pitzBalance },
    conditionsMet ?? rankUpConditionsOf(state),
  );
  if (!check.ok) return { status: "not-eligible", check };

  const saved = loadSave(storage).shopGrowth;
  if (saved && hasExpandedTo(saved, check.targetRank)) return { status: "already-expanded", targetRank: check.targetRank };

  const action: GameAction = { type: "EXPAND_SHOP", targetRank: check.targetRank };
  const next = gameReducer(state, action);
  if (next === state) return { status: "ignored" };
  const step = commitStep(next, undefined, [action], storage, "shop-expansion", null);
  return step.status === "committed" ? { ...step, targetRank: check.targetRank, fee: check.fee } : step;
}

/** §5.1-8 / M-13 (moved to ./saveDurability.ts in M2-4, which uses it for the import too). */
export { confirmSaveDurable } from "./saveDurability";
