import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { MarketPane, marketRows } from "./MarketPane";
import { IngredientGlyph } from "./IngredientGlyph";
import { getIngredient, INGREDIENTS, STARTER_INGREDIENT_IDS } from "../data/ingredients";
import { starterStockMapOf } from "../state/starterPantry";
import { DEFAULT_SHOP_GROWTH_SAVE } from "../state/save/shopGrowthSave";

afterEach(cleanup);

describe("Issue #1435 (1): cucumber selection icon in MarketPane / IngredientGlyph", () => {
  it("renders the dedicated cucumber-icon SVG instead of the kiwi emoji (🥝) in IngredientGlyph", () => {
    const cucumber = getIngredient("cucumber")!;
    expect(cucumber.iconVisual).toBe("cucumber-icon");
    expect(cucumber.pieceVisual).toBeUndefined();
    const html = renderToStaticMarkup(<IngredientGlyph ingredient={cucumber} />);
    expect(html).toContain('data-ingredient-visual="cucumber-icon"');
    expect(html).toContain('viewBox="0 0 64 64"');
    expect(html).not.toContain("\u{1F95D}");
    expect(html).not.toMatch(/<defs|linearGradient|radialGradient|url\(#|\sid=/);
  });

  it("renders the cucumber SVG icon (and never 🥝) on the cucumber row in MarketPane", () => {
    const allIds = INGREDIENTS.map((i) => i.id);
    const rows = marketRows({
      ownedIngredientIds: [...STARTER_INGREDIENT_IDS, "cucumber"],
      unlockedForShopIngredientIds: allIds,
      starterForSale: true,
    });
    const { container } = render(
      <MarketPane
        rows={rows}
        cart={{}}
        pitzBalance={1000}
        inventory={{ cucumber: 5 }}
        starterStock={starterStockMapOf(DEFAULT_SHOP_GROWTH_SAVE)}
        nowMs={1_000_000}
        highlightIds={[]}
        boughtPacks={{}}
        onSetPacks={vi.fn()}
      />,
    );

    const cucumberRow = container.querySelector<HTMLElement>('[data-ingredient-id="cucumber"]');
    expect(cucumberRow).not.toBeNull();
    const emojiSlot = cucumberRow!.querySelector(".shop-item__emoji");
    expect(emojiSlot).not.toBeNull();
    expect(emojiSlot!.querySelector('svg[data-ingredient-visual="cucumber-icon"]')).not.toBeNull();
    expect(emojiSlot!.textContent).not.toContain("\u{1F95D}");
  });
});
