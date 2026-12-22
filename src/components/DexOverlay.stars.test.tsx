import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render } from "@testing-library/react";
import type { DexState } from "../state/dex";
import { DexOverlay } from "./DexOverlay";

afterEach(cleanup);

function renderDex(dex: DexState) {
  return render(
    <DexOverlay
      dex={dex}
      newlyDiscoveredId={null}
      newBestRecipeId={null}
      onClose={vi.fn()}
    />,
  );
}

describe("DexOverlay: Issue #1134 star icons", () => {
  it("renders filled and empty stars as decorative UiIcon SVGs with accessible role/label/data-stars", () => {
    const { container } = renderDex([
      { recipeId: "margherita", discovered: true, bestScore: 84, bestStars: 4, timesMade: 3 },
    ]);
    const starsEl = container.querySelector(".dex-card__best-stars");
    expect(starsEl).not.toBeNull();
    expect(starsEl).toHaveAttribute("role", "img");
    expect(starsEl).toHaveAttribute("aria-label", "星4個 / 5個");
    expect(starsEl).toHaveAttribute("data-stars", "4");
    expect(starsEl!.textContent).toBe("");
    expect(starsEl!.querySelectorAll('[data-ui-icon="star"][aria-hidden="true"] svg')).toHaveLength(4);
    expect(starsEl!.querySelectorAll('[data-ui-icon="starEmpty"][aria-hidden="true"] svg')).toHaveLength(1);
  });

  it("renders 5 filled star SVGs and 0 empty star SVGs for a 5-star best record", () => {
    const { container } = renderDex([
      { recipeId: "margherita", discovered: true, bestScore: 98, bestStars: 5, timesMade: 5 },
    ]);
    const starsEl = container.querySelector(".dex-card__best-stars");
    expect(starsEl).not.toBeNull();
    expect(starsEl).toHaveAttribute("aria-label", "星5個 / 5個");
    expect(starsEl).toHaveAttribute("data-stars", "5");
    expect(starsEl!.textContent).toBe("");
    expect(starsEl!.querySelectorAll('[data-ui-icon="star"][aria-hidden="true"] svg')).toHaveLength(5);
    expect(starsEl!.querySelectorAll('[data-ui-icon="starEmpty"][aria-hidden="true"] svg')).toHaveLength(0);
  });

  it("keeps unrated entries showing the unrated label without star SVGs", () => {
    const { container } = renderDex([
      { recipeId: "margherita", discovered: true, bestScore: 0, bestStars: 1, timesMade: 1, unrated: true },
    ]);
    expect(container.querySelector(".dex-card__best-stars")).toBeNull();
    expect(container.querySelector(".dex-card__unrated")).not.toBeNull();
  });
});
