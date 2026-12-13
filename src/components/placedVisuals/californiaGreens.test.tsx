import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { getIngredient } from "../../data/ingredients";
import { IngredientPieceVisual } from "../IngredientPieceVisual";

describe.each(["avocado", "arugula"] as const)("%s on the pizza (#824)", (id) => {
  const ingredient = getIngredient(id)!;
  it("keeps tray art separate", () => {
    const tray = renderToStaticMarkup(<IngredientPieceVisual ingredient={ingredient} surface="selection" />);
    expect(tray).not.toContain("data-placed-greens");
    expect(tray).toContain(id === "avocado" ? "🥑" : "arugula-leaves");
  });
  it.each([[0, "raw"], [0.25, "warming"], [0.65, "roasted"], [1.25, "charred"]] as const)(
    "renders heat %s as %s",
    (bakeHeat, state) => {
      const html = renderToStaticMarkup(<IngredientPieceVisual ingredient={ingredient} bakeHeat={bakeHeat} />);
      expect(html).toContain(`data-placed-greens="${id}"`);
      expect(html).toContain(`data-bake-state="${state}"`);
    },
  );
});
