/**
 * Issue #967 + Issue #900 (shop model only): pure view-model for the Menu Development (メニュー開発)
 * permanent top Target Card and the Research Target Picker.
 *
 * Read-only projection over existing authorities (`researchEntryViews`, `researchableEntryIds`,
 * `isValidResearchTarget`, `researchResultView`, `selectHintTarget`, `shopHintBoardFor`,
 * `researchPointBalanceOf`, `maskRecipeDescription`).
 *
 * - Never modifies discovery matching, scoring, or research-point calculation.
 * - Never exposes undiscovered recipe names, IDs, counts, or unrevealed ingredients in display text.
 * */
import { getIngredient } from "../data/ingredients";
import { getRecipe, type RecipeId } from "../data/recipes";
import { maskRecipeDescription, revealedIngredientIdsFromBoard } from "../logic/dexDescriptionMask";
import { selectHintTarget, type HintEmptyKind } from "../logic/discovery/hintTarget";
import type { ShopHintBoardView } from "../logic/progression/shopHints";
import { researchPointBalanceOf } from "../logic/progression/shopProgress";
import { shopReputationStatus } from "../logic/progression/shopStatus";
import type { RankUpRow } from "../logic/progression/rankUpConditions";
import { SHOP_HINT_COPY } from "../components/ShopHintBoard";
import type { UiIconName } from "../components/UiIcon";
import {
  isValidResearchTarget,
  researchableEntryIds,
  researchEntryViews,
  researchResultView,
} from "./discoveryHint";
import type { GameState } from "./gameReducer";
import { rankUpStatusOf } from "./rankUpState";
import { shopRankOfLevel } from "./rankUpView";
import { shopHintBoardFor } from "./shopHintState";
import { t } from "../i18n";

export type MenuDevConditionChipKind = "SHAPE" | "METHOD" | "SAUCE" | "INGREDIENT" | "COUNT";

export interface MenuDevConditionChip {
  kind: MenuDevConditionChipKind;
  labelJa: string;
  /** Present when the chip should render `<IngredientGlyph>` for this ingredient. */
  ingredientId?: string;
  /** Decorative dedicated `UiIcon` fallback when no `ingredientId` is attached. */
  icon?: UiIconName;
}

export interface MenuDevPickerOption {
  /** Opaque recipeId for callback wiring only; never rendered in DOM or aria. */
  recipeId: string;
  /** Stable anonymous label (`researchEntryLabel`): e.g. 「？？？ピザ（マッシュルーム）」. */
  labelJa: string;
  /** Revealed condition chips from `shopHintBoardFor` (unlock clue + bought hints). */
  chips: readonly MenuDevConditionChip[];
  /** Masked recipe description (`null` for `mysteryLock`). */
  maskedDescription: string | null;
  /** True when this option is currently the active `researchTargetId`. */
  selected: boolean;
  /** Issue #1433: true when at least one required ingredient has 0 stock (kept visible in picker with a shortage badge). */
  stockShortage?: boolean;
}

export type MenuDevEmptyKind = Exclude<HintEmptyKind, "OPEN_POOL">;

export type MenuDevTargetStatus =
  | {
      kind: "TARGET";
      /** Opaque recipeId for wiring only; never rendered. */
      recipeId: string;
      /**
       * Display title on the target card:
       * - Research Entry: `view.label` (e.g. 「？？？ピザ（マッシュルーム）」「？？？ピザ B（たまねぎ）」)
       * - Starter-only single candidate (e.g. Dex-0 Margherita): 「？？？」
       */
      targetLabelJa: string;
      /** Revealed condition chips from `shopHintBoardFor`. */
      chips: readonly MenuDevConditionChip[];
      /** True when this target is a registered Research Entry whose finite material is currently out of stock. */
      stockShortage: boolean;
    }
  | {
      /** Cookable Research Entries exist but no valid target is selected yet (Issue #900). */
      kind: "NEEDS_SELECTION";
    }
  | {
      /** No cookable discoverable target exists right now (`SHOP_NEW` | `REFILL` | `COMPLETE`). */
      kind: "EMPTY";
      emptyKind: MenuDevEmptyKind;
    };

export type MenuDevNextActionKind = "SHOP" | "HOME" | "PROMOTE";

export interface MenuDevNextStep {
  /** Concrete one-line next step shown in the target card (and HintSheet when STAGE_LOCKED). */
  hintJa: string | null;
  /** Optional 1-tap navigation CTA rendered in the card meta row. */
  action: MenuDevNextActionKind | null;
}

export interface MenuDevTargetView {
  status: MenuDevTargetStatus;
  researchPointBalance: number;
  pickerOptions: readonly MenuDevPickerOption[];
  /** True when the player must pick a research target before starting a trial (Issue #900). */
  requiresSelection: boolean;
  /** True when the player can switch targets from the Target Card (2+ cookable Research Entries). */
  canChangeTarget: boolean;
  /** Issue #1444: concrete next-step guidance and 1-tap CTA for STAGE_LOCKED / SHOP_NEW / REFILL / stockShortage. */
  nextStep?: MenuDevNextStep | null;
}

const ingredientName = (id: string) => getIngredient(id)?.nameJa ?? "";

/** Format revealed items of a `ShopHintBoardView` into compact condition chips (never unrevealed items). */
export function menuDevConditionChips(board: ShopHintBoardView | null): MenuDevConditionChip[] {
  if (!board || !board.anyRevealed) return [];
  const chips: MenuDevConditionChip[] = [];

  if (board.shape !== null) {
    chips.push({
      kind: "SHAPE",
      icon: "dough",
      labelJa: board.shape === "square" ? t("stateCopy.menuDevTarget.shapeSquare") : t("stateCopy.menuDevTarget.shapeRound"),
    });
  }

  if (board.sauceIds !== null) {
    if (board.sauceIds.length === 0) {
      chips.push({
        kind: "SAUCE",
        icon: "ban",
        labelJa: t("stateCopy.menuDevTarget.sauce", { sauce: SHOP_HINT_COPY.sauce, value: SHOP_HINT_COPY.sauceNone }),
      });
    } else {
      chips.push({
        kind: "SAUCE",
        ingredientId: board.sauceIds[0],
        labelJa: t("stateCopy.menuDevTarget.sauce", { sauce: SHOP_HINT_COPY.sauce, value: board.sauceIds.map(ingredientName).join(t("stateCopy.menuDevTarget.sauceJoin")) }),
      });
    }
  }

  if (board.method !== null) {
    const base = board.method.dough === "standard" ? SHOP_HINT_COPY.methodPlain : SHOP_HINT_COPY.methodSpecialDough;
    const late = board.method.lateCount > 0 ? t("stateCopy.menuDevTarget.methodLate", { late: SHOP_HINT_COPY.late, n: board.method.lateCount }) : "";
    const sear = board.method.searCount > 0 ? t("stateCopy.menuDevTarget.methodSear", { sear: SHOP_HINT_COPY.sear, n: board.method.searCount }) : "";
    const labelJa = t("stateCopy.menuDevTarget.method", { base, late, sear });
    chips.push({
      kind: "METHOD",
      icon: "flame",
      labelJa,
    });
  }

  for (const slot of board.slots) {
    if (slot.ingredientId === null) continue;
    chips.push({
      kind: "INGREDIENT",
      ingredientId: slot.ingredientId,
      labelJa: t("stateCopy.menuDevTarget.ingredient", { name: ingredientName(slot.ingredientId), count: slot.count !== null ? t("stateCopy.menuDevTarget.ingredientCount", { n: slot.count }) : "", late: slot.late ? t("stateCopy.menuDevTarget.ingredientMark", { mark: SHOP_HINT_COPY.late }) : "", sear: slot.sear ? t("stateCopy.menuDevTarget.ingredientMark", { mark: SHOP_HINT_COPY.sear }) : "" }),
    });
  }

  if (board.countRevealed) {
    const unknownCounts = board.slots
      .filter((slot) => slot.ingredientId === null && slot.count !== null)
      .map((slot) => slot.count);
    if (unknownCounts.length > 0) {
      chips.push({
        kind: "COUNT",
        icon: "count",
        labelJa: t("stateCopy.menuDevTarget.others", { counts: unknownCounts.join(t("stateCopy.menuDevTarget.othersJoin")) }),
      });
    }
  }

  return chips;
}

function compactRankUpRowJa(row: RankUpRow): string {
  switch (row.kind) {
    case "REPUTATION":
      return t("menuDev.stageLocked.condRep", { n: Math.max(0, row.target - row.current) });
    case "KEY_PIZZAS":
      return t("menuDev.stageLocked.condKeyPizzas", { current: row.current, target: row.target });
    case "DINNER":
      return t("menuDev.stageLocked.condDinner", { current: row.current, target: row.target });
    case "SERVED_KINDS":
      return t("menuDev.stageLocked.condServed", { current: row.current, target: row.target });
    case "LUNCH_RUSH":
      return t("menuDev.stageLocked.condLunch", { current: Math.min(row.current, row.target), target: row.target });
    case "REGULARS":
      return t("menuDev.stageLocked.condRegulars", { current: Math.min(row.current, row.target), target: row.target });
  }
}

/** Issue #1444: concrete next-step guidance when undiscovered recipes are behind the next shop title. */
export function stageLockedNextStep(state: GameState): MenuDevNextStep {
  const rankUp = rankUpStatusOf(state);
  if (rankUp && rankUp.targetRank !== null && rankUp.fee !== null) {
    const target = shopRankOfLevel(rankUp.targetRank);
    if (rankUp.conditionsMet) {
      const shortBy = Math.max(0, rankUp.fee - state.pitzBalance);
      if (shortBy === 0) {
        return {
          hintJa: t("menuDev.stageLocked.promotable", { title: target.title }),
          action: "PROMOTE",
        };
      }
      return {
        hintJa: t("menuDev.stageLocked.feeShort", { title: target.title, short: shortBy.toLocaleString() }),
        action: "HOME",
      };
    }
    const unmet = rankUp.rows.filter((r) => !r.met);
    if (unmet.length > 0) {
      const shown = unmet.slice(0, 2).map(compactRankUpRowJa);
      if (unmet.length > 2) shown.push(t("menuDev.stageLocked.condMore", { n: unmet.length - 2 }));
      return {
        hintJa: t("menuDev.stageLocked.nextConditions", {
          title: target.title,
          conditions: shown.join(t("menuDev.stageLocked.condJoin")),
        }),
        action: "HOME",
      };
    }
  }
  const repStatus = shopReputationStatus(state.shop);
  if (repStatus.nextRank) {
    const remaining = Math.max(0, repStatus.nextRank.floor - repStatus.reputation);
    return {
      hintJa: t("menuDev.stageLocked.nextReputation", { title: repStatus.nextRank.title, remaining }),
      action: "HOME",
    };
  }
  return { hintJa: null, action: "HOME" };
}

function emptyNextStep(state: GameState, emptyKind: MenuDevEmptyKind): MenuDevNextStep | null {
  switch (emptyKind) {
    case "STAGE_LOCKED":
      return stageLockedNextStep(state);
    case "SHOP_NEW":
    case "REFILL":
      return { hintJa: null, action: "SHOP" };
    case "COMPLETE":
      return null;
  }
}
export function menuDevTargetView(state: GameState): MenuDevTargetView | null {
  if (!state.freeCook) return null;

  const researchPointBalance = researchPointBalanceOf(state.shop);
  const cookableResearchIds = new Set(researchableEntryIds(state));
  const entryViews = researchEntryViews(state);

  // Issue #1433: keep stock-shortage Research Entries in the picker list (marked `stockShortage: true`)
  // instead of dropping them so players never feel like their research progress disappeared when an ingredient hits 0.
  const pickerOptions: MenuDevPickerOption[] = entryViews.map((entry) => {
    const board = shopHintBoardFor(state, entry.recipeId);
    const recipe = getRecipe(entry.recipeId as RecipeId);
    const maskedDescription = recipe
      ? maskRecipeDescription(recipe, revealedIngredientIdsFromBoard(board, entry.knownExactIngredientIds))
      : null;
    return {
      recipeId: entry.recipeId,
      labelJa: entry.label,
      chips: menuDevConditionChips(board),
      maskedDescription,
      selected: state.researchTargetId === entry.recipeId,
      stockShortage: !cookableResearchIds.has(entry.recipeId),
    };
  });

  const cookableOptionCount = pickerOptions.filter((option) => !option.stockShortage).length;
  const validTarget = isValidResearchTarget(state, state.researchTargetId);

  // Issue #900: whenever at least one cookable Research Entry exists, a valid target must be chosen
  // before the player cooks so trial feedback (○×) is never silently missing.
  if (cookableOptionCount > 0 && !validTarget) {
    return {
      status: { kind: "NEEDS_SELECTION" },
      researchPointBalance,
      pickerOptions,
      requiresSelection: true,
      canChangeTarget: false,
    };
  }

  // Case A: valid Research Target is selected.
  if (validTarget && state.researchTargetId) {
    const activeEntry = entryViews.find((entry) => entry.recipeId === state.researchTargetId);
    const board = shopHintBoardFor(state, state.researchTargetId);
    return {
      status: {
        kind: "TARGET",
        recipeId: state.researchTargetId,
        targetLabelJa: activeEntry?.label ?? "？？？",
        chips: menuDevConditionChips(board),
        stockShortage: false,
      },
      researchPointBalance,
      pickerOptions,
      requiresSelection: false,
      canChangeTarget: pickerOptions.length >= 2,
    };
  }

  // Case B: no cookable Research Entries (pickerOptions.length === 0).
  // B1: last-stock retry — `researchTargetId` is still an undiscovered Research Entry whose stock ran out.
  const retainedEntry = researchResultView(state);
  if (retainedEntry) {
    const board = shopHintBoardFor(state, retainedEntry.recipeId);
    return {
      status: {
        kind: "TARGET",
        recipeId: retainedEntry.recipeId,
        targetLabelJa: retainedEntry.label,
        chips: menuDevConditionChips(board),
        stockShortage: true,
      },
      researchPointBalance,
      pickerOptions,
      requiresSelection: false,
      canChangeTarget: false,
      nextStep: { hintJa: null, action: "SHOP" },
    };
  }

  // B2: starter-only discoverable candidate (e.g. Dex-0 Margherita) or hint session target.
  const autoTarget = selectHintTarget(state, {
    stickyRecipeId: state.hintSession?.targetId ?? null,
    researchTargetId: state.researchTargetId,
  });
  if (autoTarget.kind === "TARGET") {
    const board = shopHintBoardFor(state, autoTarget.recipeId);
    return {
      status: {
        kind: "TARGET",
        recipeId: autoTarget.recipeId,
        targetLabelJa: "？？？",
        chips: menuDevConditionChips(board),
        stockShortage: false,
      },
      researchPointBalance,
      pickerOptions,
      requiresSelection: false,
      canChangeTarget: false,
    };
  }

  // B3: no cookable discoverable target exists right now (SHOP_NEW / REFILL / STAGE_LOCKED / COMPLETE).
  const emptyKind: MenuDevEmptyKind = autoTarget.kind === "OPEN_POOL" ? "SHOP_NEW" : autoTarget.kind;
  return {
    status: { kind: "EMPTY", emptyKind },
    researchPointBalance,
    pickerOptions,
    requiresSelection: false,
    canChangeTarget: false,
    nextStep: emptyNextStep(state, emptyKind),
  };
}

/**
 * Issue #944 Phase 5 (Owner F-8, 2026-12-10, low priority): the ingredients the player has ALREADY uncovered as "placed after the
 * bake" for this target -- a revealed slot and the bought METHOD hint, exactly the board's `slot.late` that the target card shows
 * as 「（後乗せ）」. Read-only projection of disclosed hints: nothing new is revealed, an unrevealed slot never appears.
 */
export function knownLateIngredientIdsOf(board: ShopHintBoardView | null): string[] {
  if (!board) return [];
  return board.slots.filter((slot) => slot.ingredientId !== null && slot.late).map((slot) => slot.ingredientId as string);
}
