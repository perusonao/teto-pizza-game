import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render } from "@testing-library/react";
import { getIngredient } from "../../data/ingredients";
import { IngredientPieceVisual } from "../IngredientPieceVisual";

afterEach(() => {
  cleanup();
});

/**
 * Topping Visuals 2.0 (#824, PR #1143 fix): a placed drawing that replaces a catalogue `pieceVisual` on the pizza keeps that `pieceVisual` as its
 * `data-ingredient-visual`, so every check that finds a placed piece on the stage by the catalogue key (the train-kit generated E2E specs, e.g. b23's
 * `DEDICATED` map) still finds it. Cycle 25 first shipped new keys here, and the cream cheese / spinach / artichoke pieces could no longer be found on the
 * stage after placement. The placed art is told apart from the selection icon by its class and its own `data-<id>-placed` flag.
 */
const ROWS: [id: string, placedClass: string, placedFlag: string][] = [
  ["cream-cheese", "ingredient-glyph--cream-cheese-dollops", "data-cream-cheese-placed"],
  ["spinach", "ingredient-glyph--spinach-placed", "data-spinach-placed"],
  ["artichoke", "ingredient-glyph--artichoke-quarters", "data-artichoke-placed"],
  ["fresh-tomato", "ingredient-glyph--fresh-tomato-slices", "data-fresh-tomato-placed"],
  ["bell-pepper", "ingredient-glyph--bell-pepper-strips", "data-bell-pepper-placed"],
];

describe("placed drawings keep the catalogue visual key", () => {
  it.each(ROWS)("%s: the placed piece is found by its pieceVisual and is the placed art; the selection icon is unchanged", (id, placedClass, placedFlag) => {
    const ingredient = getIngredient(id)!;
    const key = ingredient.pieceVisual!;
    expect(key).toBeTruthy();

    const placed = render(<IngredientPieceVisual ingredient={ingredient} bakeHeat={0.7} />);
    const placedSvgs = placed.container.querySelectorAll(`svg[data-ingredient-visual="${key}"]`);
    expect(placedSvgs).toHaveLength(1);
    expect(placedSvgs[0]).toHaveClass(placedClass);
    expect(placedSvgs[0].getAttribute(placedFlag)).toBe("true");
    placed.unmount();

    const selection = render(<IngredientPieceVisual ingredient={ingredient} surface="selection" />);
    const selectionSvg = selection.container.querySelector(`svg[data-ingredient-visual="${key}"]`);
    expect(selectionSvg).not.toBeNull();
    expect(selectionSvg).toHaveClass(`ingredient-glyph--${key}`);
    expect(selectionSvg!.hasAttribute(placedFlag)).toBe(false);
  });
});
