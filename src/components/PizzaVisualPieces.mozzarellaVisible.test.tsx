import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { RECIPES } from "../data/recipes";
import { getReferencePizza } from "../data/referencePizza";
import { isMozzarellaCovered, renderPizzaVisualPieces } from "./PizzaVisualPieces";

/** テストプレイ88回目: salsiccia's 見本 showed only one of its two mozzarella -- the other sat under a sausage. */
describe("見本: a mozzarella piece under a topping is drawn on top", () => {
  it("is exactly salsiccia's second piece today", () => {
    const covered = RECIPES.flatMap((recipe) => {
      const groups = getReferencePizza(recipe.id)?.pieceGroups ?? [];
      return (groups.find((g) => g.ingredientId === "mozzarella")?.positions ?? [])
        .filter((p) => isMozzarellaCovered(p, groups))
        .map((p) => `${recipe.id} ${p.x},${p.y}`);
    });
    expect(covered).toEqual(["salsiccia 65,65"]);
  });

  it("raises only that piece", () => {
    const { container } = render(
      <>
        {renderPizzaVisualPieces({
          pieceGroups: getReferencePizza("salsiccia")!.pieceGroups,
          wrapperClassName: (id) => `piece-${id}`,
        })}
      </>,
    );
    const z = [...container.querySelectorAll<HTMLElement>(".piece-mozzarella")].map((el) => el.style.zIndex);
    expect(z).toEqual(["", "1"]);
  });
});
