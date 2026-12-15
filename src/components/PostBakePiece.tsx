import { SHISO_ROTATION_RANGE_DEGREES } from "./placedVisuals/shisoLeafData";
import type { CSSProperties } from "react";
import { getIngredient } from "../data/ingredients";
import { stablePieceRotation } from "../logic/pieceDrag";
import type { PlacedTopping } from "../state/pizzaState";
import { IngredientPieceVisual } from "./IngredientPieceVisual";

/**
 * Cooking Steps 2.0 FINISH D2-1 (Issue #294): one piece placed after the bake (`stage === "post"`), drawn as its own
 * element -- never through the pre-bake topping path, so the bake-derived styling (`toppingPieceStyle`, the cheese
 * melt frame, the Canvas mozzarella) cannot reach it. It went on after the oven, so it keeps its fresh look: no
 * `style` is passed to `IngredientPieceVisual`, the same unstyled look PREPARE uses. Position, rotation and size
 * class (and the RESULT phase scale) match a pre-bake piece, so a cut re-draws it the same way (`half` = the sliced part in a neighbouring piece).
 *
 * Nothing renders it until a round places a `stage: "post"` piece, which only a FINISH round can do (D1b); no
 * Production recipe has one yet.
 */
export function PostBakePiece({
  topping,
  half,
  rankScale,
  phaseScale = 1,
  glyphPx,
}: {
  topping: PlacedTopping;
  half: boolean;
  rankScale: number;
  /** the RESULT-only multiplier (#514); 1 elsewhere, and then no variable is set, as on a pre-bake piece */
  phaseScale?: number;
  /**
   * Topping Visuals 2.0 (Cycle 54): the piece's own dough-relative size in px, for the few post-bake ingredients whose placed drawing is
   * sized against the dough (shiso) instead of by the `toppingSizeClass` -- set as the glyph's font size, exactly as a pre-bake piece's
   * `toppingPieceStyle` does (a size only, never a bake filter: it went on after the oven). Undefined for every other post-bake piece (unchanged).
   */
  glyphPx?: number;
}) {
  const ingredient = getIngredient(topping.ingredientId);
  if (!ingredient) return null;
  return (
    <span
      className={half ? "pizza-topping-half" : `pizza-topping pizza-topping--${ingredient.id}`}
      data-topping-id={topping.id}
      data-topping-stage="post"
      style={
        {
          left: `${topping.x}%`,
          top: `${topping.y}%`,
          "--piece-rotation": `${stablePieceRotation(topping.ingredientId, topping.x, topping.y)}deg`,
          "--piece-rank-scale": rankScale,
          ...(phaseScale === 1 ? {} : { "--piece-phase-scale": phaseScale }),
          ...(glyphPx !== undefined ? { "--piece-rank-scale": 1, "--piece-phase-scale": 1 } : {}),
          ...(ingredient.id === "shiso" ? { "--shiso-rotation": `${stablePieceRotation(topping.ingredientId, topping.x, topping.y, SHISO_ROTATION_RANGE_DEGREES)}deg` } : {}),
        } as CSSProperties
      }
    >
      <IngredientPieceVisual ingredient={ingredient} style={glyphPx === undefined ? undefined : { fontSize: glyphPx }} />
    </span>
  );
}
