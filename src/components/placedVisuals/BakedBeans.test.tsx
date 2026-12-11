import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { getIngredient } from "../../data/ingredients";
import { IngredientPieceVisual } from "../IngredientPieceVisual";
import { BakedBeans } from "./BakedBeans";
import {
  BAKED_BEANS,
  BAKED_BEANS_GLYPH_DIAMETER_RATIO,
  BAKED_BEANS_PALETTE,
  bakedBeansState,
} from "./bakedBeansData";
import { renderPlacedVisual } from "./registry";

describe("BakedBeans (#824 Cycle 26)", () => {
  it("draws one sauce pool with twelve beans, self-contained and hidden from assistive tech", () => {
    const { container } = render(<BakedBeans />);
    const svg = container.querySelector('svg[data-ingredient-visual="baked-beans"]')!;
    expect(svg.getAttribute("viewBox")).toBe("0 0 64 64");
    expect(svg.getAttribute("aria-hidden")).toBe("true");
    expect(svg.querySelectorAll('[data-baked-beans-part="sauce"]')).toHaveLength(1);
    expect(svg.querySelectorAll('[data-baked-beans-part="bean"]')).toHaveLength(12);
    expect(container.innerHTML).not.toMatch(/\sid=|url\(#|<defs|Gradient/);
  });

  it("keeps every bean inside the viewBox", () => {
    for (const bean of BAKED_BEANS) {
      const reach = 7 * bean.scale;
      expect(Math.min(bean.cx, bean.cy) - reach).toBeGreaterThanOrEqual(0);
      expect(Math.max(bean.cx, bean.cy) + reach).toBeLessThanOrEqual(64);
    }
  });

  it("is a generous spoonful relative to the dough", () => {
    expect(BAKED_BEANS_GLYPH_DIAMETER_RATIO).toBe(0.3);
  });

  it.each([
    [0, "raw"],
    [0.24, "raw"],
    [0.25, "warmed"],
    [0.65, "roasted"],
    [1, "roasted"],
    [1.35, "charred"],
    [2, "charred"],
  ] as const)("bakeHeat %s -> %s", (heat, state) => {
    expect(bakedBeansState(heat)).toBe(state);
    const { container } = render(<BakedBeans bakeHeat={heat} />);
    expect(container.querySelector("svg")!.getAttribute("data-baked-beans-state")).toBe(state);
    expect(container.querySelector('[data-baked-beans-part="sauce"]')!.getAttribute("fill")).toBe(BAKED_BEANS_PALETTE[state].sauce);
  });

  it("shows toasted skins only once heated", () => {
    expect(render(<BakedBeans />).container.querySelectorAll('[data-baked-beans-part="toast-spot"]')).toHaveLength(0);
    expect(render(<BakedBeans bakeHeat={1} />).container.querySelectorAll('[data-baked-beans-part="toast-spot"]').length).toBeGreaterThan(0);
  });

  it("is used on the pizza surface with bake heat, while the selection surface keeps the emoji", () => {
    expect(renderPlacedVisual("baked-beans", 1)?.props).toEqual({ bakeHeat: 1 });
    const ingredient = getIngredient("baked-beans")!;
    expect(render(<IngredientPieceVisual ingredient={ingredient} />).container.querySelector('svg[data-ingredient-visual="baked-beans"]')).not.toBeNull();
    const selection = render(<IngredientPieceVisual ingredient={ingredient} surface="selection" />).container;
    expect(selection.querySelector('svg[data-ingredient-visual="baked-beans"]')).toBeNull();
    expect(selection.textContent).toContain("\u{1FAD8}");
  });
});
