import { getIngredient } from "../data/ingredients";
import { getPlayerReferencePizza } from "../data/playerReference";
import type { Recipe } from "../data/recipes";
import { doughOutlineOf } from "../logic/dough/doughOutline";
import { minimumSlotGap, PIECE_RING_POSITIONS, type ReferenceSlot } from "../logic/pizzaReferenceLayout";
import { stablePieceRotation } from "../logic/pieceDrag";
import { IngredientPieceVisual } from "./IngredientPieceVisual";

// The guide fills a fixed ring clockwise. Spread partial rings over a full turn,
// preserving its interleaved ingredients and leaving denser layouts intact.
function practiceSlot(slot: ReferenceSlot, total: number) {
  if (total === 1) return { x: 50, y: 50 };
  if (total >= PIECE_RING_POSITIONS.length) return slot;
  const index = PIECE_RING_POSITIONS.findIndex(({ x, y }) => x === slot.x && y === slot.y);
  if (index < 0) return slot;
  const angle = (2 * Math.PI * index) / total;
  return { x: 50 + 26 * Math.sin(angle), y: 50 - 26 * Math.cos(angle) };
}

export function PracticePizzaThumbnail({ recipe }: { recipe: Recipe }) {
  const { sauceIngredientId, pieceGroups } = getPlayerReferencePizza(recipe);
  const sauce = sauceIngredientId && getIngredient(sauceIngredientId);
  const total = pieceGroups.reduce((sum, group) => sum + group.positions.length, 0);
  const pieces = pieceGroups.flatMap(({ ingredientId, positions }) => {
    const ingredient = getIngredient(ingredientId);
    return ingredient ? positions.map(slot => ({ ingredient, ...practiceSlot(slot, total) })) : [];
  });
  const diameter = Math.min(26, minimumSlotGap(pieces) * 0.9 || 26);
  const oval = doughOutlineOf(null, recipe) === "oval";

  return (
    <div className={`pizza-thumbnail practice-pizza${oval ? " pizza-thumbnail--oval" : ""}`} aria-hidden="true">
      {sauce && <div className="pizza-thumbnail__base" style={{ backgroundColor: sauce.color }} />}
      {pieces.some(({ ingredient }) => ingredient.category === "cheese") && (
        <div className="practice-pizza__melt" />
      )}
      {pieces.map(({ ingredient, x, y }, index) => (
        <span
          key={index}
          className="pizza-thumbnail__piece"
          style={{
            left: `${x}%`, top: `${y}%`,
            transform: `translate(-50%, -50%) rotate(${stablePieceRotation(ingredient.id, x, y)}deg) scale(calc(var(--thumb-piece-scale) * ${diameter / 15}))`,
          }}
        >
          <IngredientPieceVisual ingredient={ingredient} surface="selection" />
        </span>
      ))}
    </div>
  );
}
