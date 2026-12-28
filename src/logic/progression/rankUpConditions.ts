/**
 * Issue #1002 PR-A (docs/design/TETO_RANK-UP-CONDITIONS_1.0_DESIGN_2026-12-09.md §4.2 / §4.4 / §3.4): the rank-up check as a pure
 * function. The home screen (PR-C) and the verified expansion commit (`runShopExpansion`, wired in PR-B) both call `rankUpStatus`,
 * so "the button was enabled but the commit refused" can only happen when the state changed in between (another tab).
 *
 * - Nothing about the conditions is saved (§3.4 案 A): every row is derived from records that are already saved (§1.3).
 * - The target is the SAVED rank + 1 (`nextExpansionRank`): one rank per expansion, even if the reputation is further ahead.
 * - Rows, in the table's column order: the reputation first, then key pizzas -> special orders -> kinds served -> Lunch Rush ->
 *   regulars. Every
 *   row is MONOTONIC in its records (N-4): once met, a row stays met (pinned by property tests). The fee is NOT a row (the balance
 *   goes up and down): it is `fee` / `feeMet`, shown on the button only (R-7).
 * - Regulars rows (PR-E, R-1 B / R-2 A): counted from the reached-milestone ledger (`regulars.byCustomer[k].ms`, union, never
 *   removed), so the row is monotonic too. No regulars input (`regularMilestoneLevels: null`, the regulars off) means no row.
 */
import { MENU_CATALOG } from "../../data/menuCatalog";
import { ORDER_CUSTOMERS } from "../../data/orderCustomers";
import { DINNER_MISSIONS } from "../../mission/dinner/dinnerMission";
import { nextExpansionRank, reputationFloorOf, shopExpansionFee, type ShopExpansionConditions } from "../../state/save/shopExpansion";
import type { RegularsSaveState } from "../../state/save/regularsSave";
import type { ShopGrowthSaveState } from "../../state/save/shopGrowthSave";
import { rankUpRequirementFor } from "./rankUpTuning";

/** What the check reads (a narrow view of the game state; `rankUpInputsOf(state)` builds it in PR-B). */
export interface RankUpInputs {
  /** The saved rank and #1002's records. */
  growth: ShopGrowthSaveState;
  reputation: number;
  pitzBalance: number;
  /** Whether a recipe is on the shop's menu now (R-3: its stage open, and discovered or granted). */
  isKeyPizzaOnMenu: (recipeId: string) => boolean;
  /** Special orders cleared (`clearedDinnerMissionIds`). */
  dinnerClearedMissionIds: readonly string[];
  /**
   * PR-E: each known regular's reached milestone (0 = none), from `regularMilestoneLevelsOf`. Null while the regulars are off
   * (`GameState.regulars` absent, R-2 A): the table's regulars column then makes no row.
   */
  regularMilestoneLevels: readonly number[] | null;
}

export type RankUpRowKind = "REPUTATION" | "KEY_PIZZAS" | "DINNER" | "SERVED_KINDS" | "LUNCH_RUSH" | "REGULARS";

export interface RankUpRow {
  kind: RankUpRowKind;
  current: number;
  target: number;
  met: boolean;
  /** KEY_PIZZAS only: each key pizza, in the table's order. */
  keyPizzas?: readonly { recipeId: string; met: boolean }[];
  /** REGULARS only: the milestone a regular must have reached to count (1 = 顔なじみ, 2 = 常連). */
  regularsMilestone?: number;
}

export interface RankUpStatus {
  /** The rank the next expansion promotes to; null at 匠 (the top) and at 見習い (駆け出し comes by itself). */
  targetRank: number | null;
  /** Empty when `targetRank` is null. */
  rows: readonly RankUpRow[];
  /** Every row met (the reputation included; the fee excluded). */
  conditionsMet: boolean;
  fee: number | null;
  feeMet: boolean;
}

/**
 * The part of `DinnerMissionRecordsState` (../../state/dinnerMissionRecordsSave.ts) this reads, declared structurally: that module is
 * imported only by persistence and the reducer (DM-4-3 boundary, persistence.dinnerMissionRecords.test.ts).
 */
export interface DinnerClearRecordsView {
  records: Readonly<Record<string, { clears: number }>>;
  blockedMissionIds: readonly string[];
  containerCorrupt: boolean;
}

const ADOPTED_RECIPE_IDS: ReadonlySet<string> = new Set(MENU_CATALOG.map((e) => e.recipeId as string));
const KNOWN_DINNER_MISSION_IDS: ReadonlySet<string> = new Set(DINNER_MISSIONS.map((m) => m.missionId));

/**
 * R-5: the special orders cleared (`clears > 0`), known to this build only. A blocked record or a corrupt container counts nothing
 * (fail-closed, as the Dinner screens treat them).
 */
export function clearedDinnerMissionIds(records: DinnerClearRecordsView): string[] {
  if (records.containerCorrupt) return [];
  const blocked = new Set(records.blockedMissionIds);
  return Object.keys(records.records).filter((id) => {
    if (!KNOWN_DINNER_MISSION_IDS.has(id) || blocked.has(id)) return false;
    const clears = records.records[id]?.clears;
    return typeof clears === "number" && Number.isFinite(clears) && clears > 0;
  });
}

/** K2 / R-4: distinct adopted recipes served as normal orders (any stage). */
export function servedKindsCount(growth: ShopGrowthSaveState): number {
  return new Set(growth.servedOrderRecipeIds.filter((id) => ADOPTED_RECIPE_IDS.has(id))).size;
}

const KNOWN_REGULAR_KEYS = ORDER_CUSTOMERS.map((c) => c.key);

/**
 * PR-E (design §4.2 / §4.3): each of the 10 known regulars' reached milestone -- the largest level in its ledger `ms` (the ledger is
 * a union that is never taken back, so a lower satisfaction later does not lower it). Unknown keys are not read.
 */
export function regularMilestoneLevelsOf(regulars: Pick<RegularsSaveState, "byCustomer">): number[] {
  return KNOWN_REGULAR_KEYS.map((key) => (regulars.byCustomer[key]?.ms ?? []).reduce((max, m) => (Number.isInteger(m) && m > max ? m : max), 0));
}

const NO_TARGET: Omit<RankUpStatus, "fee" | "feeMet"> = Object.freeze({ targetRank: null, rows: Object.freeze([]), conditionsMet: false });

export function rankUpStatus(inputs: RankUpInputs): RankUpStatus {
  const targetRank = nextExpansionRank(inputs.growth);
  const requirement = targetRank === null ? null : rankUpRequirementFor(targetRank);
  const fee = targetRank === null ? null : shopExpansionFee(targetRank);
  if (targetRank === null || requirement === null || fee === null) return { ...NO_TARGET, fee: null, feeMet: false };

  const rows: RankUpRow[] = [];
  const floor = reputationFloorOf(targetRank);
  const reputation = Number.isFinite(inputs.reputation) && inputs.reputation > 0 ? inputs.reputation : 0;
  rows.push({ kind: "REPUTATION", current: reputation, target: floor, met: reputation >= floor });

  if (requirement.keyPizzaRecipeIds && requirement.keyPizzaRecipeIds.length > 0) {
    const keyPizzas = requirement.keyPizzaRecipeIds.map((recipeId) => ({ recipeId, met: inputs.isKeyPizzaOnMenu(recipeId) }));
    const current = keyPizzas.filter((k) => k.met).length;
    rows.push({ kind: "KEY_PIZZAS", current, target: keyPizzas.length, met: current >= keyPizzas.length, keyPizzas });
  }
  if (requirement.dinnerKindsCleared !== undefined) {
    const current = new Set(inputs.dinnerClearedMissionIds).size;
    rows.push({ kind: "DINNER", current, target: requirement.dinnerKindsCleared, met: current >= requirement.dinnerKindsCleared });
  }
  if (requirement.servedKinds !== undefined) {
    const current = servedKindsCount(inputs.growth);
    rows.push({ kind: "SERVED_KINDS", current, target: requirement.servedKinds, met: current >= requirement.servedKinds });
  }
  if (requirement.lunchRushBestServed !== undefined) {
    const current =
      Number.isFinite(inputs.growth.lunchRushBestServed) && inputs.growth.lunchRushBestServed > 0
        ? Math.floor(inputs.growth.lunchRushBestServed)
        : 0;
    rows.push({ kind: "LUNCH_RUSH", current, target: requirement.lunchRushBestServed, met: current >= requirement.lunchRushBestServed });
  }
  if (requirement.regulars !== undefined && inputs.regularMilestoneLevels !== null) {
    const { milestone, count } = requirement.regulars;
    const current = inputs.regularMilestoneLevels.filter((level) => Number.isFinite(level) && level >= milestone).length;
    rows.push({ kind: "REGULARS", current, target: count, met: current >= count, regularsMilestone: milestone });
  }

  return {
    targetRank,
    rows,
    conditionsMet: rows.every((r) => r.met),
    fee,
    feeMet: Number.isInteger(inputs.pitzBalance) && inputs.pitzBalance >= fee,
  };
}

/**
 * The adapter for `checkShopExpansion` / `runShopExpansion` (`conditionsMet`, M2-3's slot): #1002's conditions for `targetRank`,
 * with the growth / reputation / Pitz the expansion is checking and the rest of the inputs from the caller.
 */
export function rankUpConditionsFor(rest: Pick<RankUpInputs, "isKeyPizzaOnMenu" | "dinnerClearedMissionIds" | "regularMilestoneLevels">): ShopExpansionConditions {
  return (input, targetRank) => {
    const status = rankUpStatus({ ...rest, growth: input.growth, reputation: input.reputation, pitzBalance: input.pitzBalance });
    return status.targetRank === targetRank && status.conditionsMet;
  };
}
