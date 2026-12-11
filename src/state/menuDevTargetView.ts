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
import { SHOP_HINT_COPY } from "../components/ShopHintBoard";
import {
  isValidResearchTarget,
  researchableEntryIds,
  researchEntryViews,
  researchResultView,
} from "./discoveryHint";
import type { GameState } from "./gameReducer";
import { shopHintBoardFor } from "./shopHintState";

export type MenuDevConditionChipKind = "SHAPE" | "METHOD" | "SAUCE" | "INGREDIENT" | "COUNT";

export interface MenuDevConditionChip {
  kind: MenuDevConditionChipKind;
  labelJa: string;
  /** Present when the chip should render `<IngredientGlyph>` for this ingredient. */
  ingredientId?: string;
  /** Decorative emoji fallback when no `ingredientId` is attached. */
  icon?: string;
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

export interface MenuDevTargetView {
  status: MenuDevTargetStatus;
  researchPointBalance: number;
  pickerOptions: readonly MenuDevPickerOption[];
  /** True when the player must pick a research target before starting a trial (Issue #900). */
  requiresSelection: boolean;
  /** True when the player can switch targets from the Target Card (2+ cookable Research Entries). */
  canChangeTarget: boolean;
}

const ingredientName = (id: string) => getIngredient(id)?.nameJa ?? "";

/** Format revealed items of a `ShopHintBoardView` into compact condition chips (never unrevealed items). */
export function menuDevConditionChips(board: ShopHintBoardView | null): MenuDevConditionChip[] {
  if (!board || !board.anyRevealed) return [];
  const chips: MenuDevConditionChip[] = [];

  if (board.shape !== null) {
    chips.push({
      kind: "SHAPE",
      icon: "\u{1FAD3}",
      labelJa: board.shape === "square" ? "生地：しかく型" : "生地：まる型",
    });
  }

  if (board.sauceIds !== null) {
    if (board.sauceIds.length === 0) {
      chips.push({
        kind: "SAUCE",
        icon: "\u{1F6AB}",
        labelJa: `${SHOP_HINT_COPY.sauce}：${SHOP_HINT_COPY.sauceNone}`,
      });
    } else {
      chips.push({
        kind: "SAUCE",
        ingredientId: board.sauceIds[0],
        labelJa: `${SHOP_HINT_COPY.sauce}：${board.sauceIds.map(ingredientName).join("＋")}`,
      });
    }
  }

  if (board.method !== null) {
    const base = board.method.dough === "standard" ? SHOP_HINT_COPY.methodPlain : SHOP_HINT_COPY.methodSpecialDough;
    const late = board.method.lateCount > 0 ? `＋${SHOP_HINT_COPY.late}${board.method.lateCount}種` : "";
    const sear = board.method.searCount > 0 ? `＋${SHOP_HINT_COPY.sear}${board.method.searCount}種` : "";
    const labelJa = `調理法：${base}${late}${sear}`;
    chips.push({
      kind: "METHOD",
      icon: "\u{1F525}",
      labelJa,
    });
  }

  for (const slot of board.slots) {
    if (slot.ingredientId === null) continue;
    chips.push({
      kind: "INGREDIENT",
      ingredientId: slot.ingredientId,
      labelJa: `${ingredientName(slot.ingredientId)}${slot.count !== null ? `×${slot.count}` : ""}${slot.late ? `（${SHOP_HINT_COPY.late}）` : ""}${slot.sear ? `（${SHOP_HINT_COPY.sear}）` : ""}`,
    });
  }

  if (board.countRevealed) {
    const unknownCounts = board.slots
      .filter((slot) => slot.ingredientId === null && slot.count !== null)
      .map((slot) => slot.count);
    if (unknownCounts.length > 0) {
      chips.push({
        kind: "COUNT",
        icon: "\u{1F522}",
        labelJa: `ほか×${unknownCounts.join("・")}`,
      });
    }
  }

  return chips;
}

/**
 * Derive the Menu Development Target Card & Research Target Picker view for `state`.
 * Returns `null` when not in shop-model Menu Development (`freeCook`).
 */
export function menuDevTargetView(state: GameState): MenuDevTargetView | null {
  if (!state.freeCook) return null;

  const researchPointBalance = researchPointBalanceOf(state.shop);
  const cookableResearchIds = new Set(researchableEntryIds(state));
  const entryViews = researchEntryViews(state);

  const pickerOptions: MenuDevPickerOption[] = entryViews
    .filter((entry) => cookableResearchIds.has(entry.recipeId))
    .map((entry) => {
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
      };
    });

  const validTarget = isValidResearchTarget(state, state.researchTargetId);

  // Issue #900: whenever at least one cookable Research Entry exists, a valid target must be chosen
  // before the player cooks so trial feedback (○×) is never silently missing.
  if (pickerOptions.length > 0 && !validTarget) {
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

  // B3: no cookable discoverable target exists right now (SHOP_NEW / REFILL / COMPLETE).
  const emptyKind: MenuDevEmptyKind = autoTarget.kind === "OPEN_POOL" ? "SHOP_NEW" : autoTarget.kind;
  return {
    status: { kind: "EMPTY", emptyKind },
    researchPointBalance,
    pickerOptions,
    requiresSelection: false,
    canChangeTarget: false,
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
