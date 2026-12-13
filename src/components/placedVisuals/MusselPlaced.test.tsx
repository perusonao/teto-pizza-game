import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderPlacedVisual } from "./registry";

describe.each(["pescatore", "frutti-di-mare"])("%s mussels", (recipeId) => {
  it("keeps one shell per placement as the meat contracts", () => {
    const { container, rerender } = render(renderPlacedVisual("mussel", undefined, recipeId));
    const svg = container.querySelector('svg[data-ingredient-visual="mussel-shell"]')!;
    expect(svg.getAttribute("data-mussel-state")).toBe("raw");
    const valve = svg.querySelector("path")!.getAttribute("d");
    let scale = 1;
    for (const [heat, state] of [[0.25, "warmed"], [0.65, "cooked"], [1.35, "charred"]] as const) {
      rerender(renderPlacedVisual("mussel", heat, recipeId));
      expect(svg.getAttribute("data-mussel-state")).toBe(state);
      expect(svg.querySelector("path")!.getAttribute("d")).toBe(valve);
      const next = Number(svg.querySelector("g")!.getAttribute("transform")!.match(/scale\(([\d.]+)\)/)?.[1]);
      expect(next).toBeLessThan(scale);
      scale = next;
    }
  });
});
