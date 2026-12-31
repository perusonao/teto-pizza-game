/**
 * First-pizza bake assist (play-test follow-up, 2026-12-11; Owner decision: "焼きを全体に遅くする案は、上級注文の難しさとぶつかります。
 * 最初の1枚だけ補助する形で進めてください。"). On the very first order only, when the needle is inside the green window, てっちゃん says
 * 「今だよ！」 and 「取り出す！」 glows (../components/BakeOverlay.tsx). The needle's speed, the window and scoring are unchanged for
 * everyone, this round included -- the assist only points at the moment the player could already see.
 *
 * "The first pizza" = the guided Margherita a save cooks before its order board opens (./../state/orderBoard.ts
 * `isOrderBoardUnlocked`: no Margherita served yet). It stays on for a retry of that same first order and switches off for good
 * once one Margherita has been served. Practice, Lunch Rush, Dinner and Free Cooking rounds never get it, whatever the save.
 * This is a deliberate, scoped exception to Issue #419's "the caption never reflects raw / perfect / burnt; the CTA has no glow".
 */
import { isOrderBoardUnlocked } from "../state/orderBoard";
import type { DexState } from "../state/dex";
import type { RoundKind } from "../state/roundKind";
import { t } from "../i18n";

export const FIRST_ORDER_BAKE_ASSIST_RECIPE_ID = "margherita";
export const FIRST_ORDER_BAKE_NOW_CAPTION = t("logicLabels.bakeAssist.nowCaption");

export function isFirstOrderBakeAssist(state: {
  readonly roundKind: RoundKind;
  readonly recipe: { readonly id: string };
  readonly dex: DexState;
}): boolean {
  return (
    state.roundKind === "GUIDED" &&
    state.recipe.id === FIRST_ORDER_BAKE_ASSIST_RECIPE_ID &&
    !isOrderBoardUnlocked(state.dex)
  );
}

/** Whether a bake position is inside the green window (inclusive, the same edges the gauge draws). */
export function isInBakeWindow(position: number, targetStart: number, targetEnd: number): boolean {
  return position >= targetStart && position <= targetEnd;
}

/**
 * Issue #1437 (Item 6): on the save's very first order (`firstOrderAssist`), prevents a raw/burnt
 * failure if the player taps too early or hesitates past the window, clamping to the nearest edge
 * of the safe zone so they still get underdone/overdone feedback without failing their first pizza.
 */
export function clampFirstOrderBakeValue(position: number, targetStart: number, targetEnd: number): number {
  if (!Number.isFinite(position)) return (targetStart + targetEnd) / 2;
  if (position < targetStart) return targetStart;
  if (position > targetEnd) return targetEnd;
  return position;
}
