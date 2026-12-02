import "@testing-library/jest-dom/vitest";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import App from "./App";
import { STARTER_INGREDIENT_IDS } from "./data/ingredients";
import { SAVE_STORAGE_KEY } from "./state/persistence";

/**
 * Phase 4 UI P4: under the shop model (the production default) the HOME hero's centre is the current stage's shop picture,
 * picked from the reputation's title-ladder stage (0 / 40 / 110 / 210 / 340). The hero's frame, bubble and the Mito / Blue
 * portraits stay.
 */

function seedReputation(reputation: number): void {
  window.localStorage.setItem(
    SAVE_STORAGE_KEY,
    JSON.stringify({
      schemaVersion: 2,
      dex: [{ recipeId: "margherita", discovered: true, bestScore: 70, bestStars: 3, timesMade: 1 }],
      pitzBalance: 100,
      ownedIngredientIds: [...STARTER_INGREDIENT_IDS],
      missionBest: {},
      inventory: Object.fromEntries(STARTER_INGREDIENT_IDS.map((id) => [id, 30])),
      shopProgress: { reputation, grantedMenuRecipeIds: ["margherita"] },
    }),
  );
}

beforeEach(() => window.localStorage.clear());
afterEach(() => {
  cleanup();
  window.localStorage.clear();
});

describe("P4 HOME hero (shop model): the shop picture follows the stage", () => {
  it("a fresh save shows the 屋台, with Mito and Blue still beside it", () => {
    render(<App />);
    const hero = screen.getByTestId("home-hero-shop");
    expect(hero).toHaveAttribute("data-shop-hero", "stall");
    expect(hero).toHaveAccessibleName("てっちゃんの屋台");
    expect(screen.getByAltText("ミト")).toBeInTheDocument();
    expect(screen.getByAltText("ブルー")).toBeInTheDocument();
    expect(document.querySelector(".home-hero__teto")).toBeNull();
  });

  it.each([
    [39, "stall", "屋台"],
    [40, "small", "小さな店"],
    [110, "popular", "人気店"],
    [210, "famous", "有名店"],
    [340, "legendary", "伝説の店"],
  ])("reputation %i shows %s (%s), matching the info card's rank", (reputation, key, stage) => {
    seedReputation(reputation);
    render(<App />);
    expect(screen.getByTestId("home-hero-shop")).toHaveAttribute("data-shop-hero", key);
    expect(screen.getByTestId("home-hero-shop")).toHaveAccessibleName(`てっちゃんの${stage}`);
    expect(screen.getByTestId("home-reputation").textContent).toContain(`（${stage}）`);
  });
});
