import "./test/legacyProgression";
import "@testing-library/jest-dom/vitest";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import App from "./App";
import { W1_25_DISCOVERY_LADDER } from "./data/discoveryLadder";
import { STARTER_INGREDIENT_IDS } from "./data/ingredients";
import { SAVE_STORAGE_KEY } from "./state/persistence";

/**
 * Issue #880: App-level overlays are mutually exclusive. The Dex is the important transition
 * case because one of its locked recipe cards can open the Shop directly; historically that
 * set the Shop's independent boolean without clearing the Dex boolean, leaving both backdrops
 * mounted over the result/home screen.
 */

function seedDexWithShopOnlyMaterial(): void {
  const count = 6;
  const steps = W1_25_DISCOVERY_LADDER.steps.filter((step) => step.step <= count);
  const newestMaterialIds = new Set(
    steps.filter((step) => step.step === count).flatMap((step) => step.ingredientIds),
  );
  const materialIds = steps.flatMap((step) => step.ingredientIds);
  const discoveredRecipeIds = [
    "margherita",
    ...W1_25_DISCOVERY_LADDER.steps.slice(0, count - 1).map((step) => step.keyRecipeId),
  ];

  window.localStorage.setItem(
    SAVE_STORAGE_KEY,
    JSON.stringify({
      schemaVersion: 2,
      dex: discoveredRecipeIds.map((recipeId) => ({
        recipeId,
        discovered: true,
        bestScore: 60,
        bestStars: 3,
        timesMade: 1,
      })),
      pitzBalance: 100,
      ownedIngredientIds: [
        ...STARTER_INGREDIENT_IDS,
        ...materialIds.filter((ingredientId) => !newestMaterialIds.has(ingredientId)),
      ],
      unlockedForShopIngredientIds: materialIds,
      inventory: Object.fromEntries(materialIds.map((ingredientId) => [ingredientId, 10])),
      missionBest: {},
    }),
  );
}

beforeEach(() => {
  window.localStorage.clear();
  seedDexWithShopOnlyMaterial();
});

afterEach(() => {
  cleanup();
  window.localStorage.clear();
});

describe("Issue #880 global dialog stacking", () => {
  it("replaces the Dex with the Shop instead of mounting two global overlays", async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole("button", { name: /ピザ図鑑/ }));
    const dex = document.querySelector<HTMLElement>(".dex-overlay")!;
    expect(within(dex).getByRole("heading", { name: "ピザ図鑑" })).toBeInTheDocument();

    await user.click(within(dex).getAllByRole("button", { name: "お店を見る" })[0]);

    expect(document.querySelectorAll(".dex-overlay")).toHaveLength(1);
    expect(screen.queryByRole("heading", { name: "ピザ図鑑" })).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { name: /食材を仕入れる/ })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "閉じる" }));

    expect(document.querySelectorAll(".dex-overlay")).toHaveLength(1);
    expect(screen.queryByRole("heading", { name: /食材を仕入れる/ })).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "ピザ図鑑" })).toBeInTheDocument();
  });

  it("opens another overlay normally after the current overlay is closed", async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole("button", { name: /お店/ }));
    const shop = document.querySelector<HTMLElement>(".dex-overlay")!;
    await user.click(within(shop).getByRole("button", { name: "閉じる" }));
    expect(document.querySelector(".dex-overlay")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /材料/ }));
    expect(document.querySelectorAll(".dex-overlay")).toHaveLength(1);
    expect(screen.getByRole("heading", { name: /在庫/ })).toBeInTheDocument();
  });
});
