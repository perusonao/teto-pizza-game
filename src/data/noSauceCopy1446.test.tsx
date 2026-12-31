import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { buildTetoOrderLine } from "./dialogue";
import { getPlayerReferencePizza } from "./playerReference";
import { getReferencePizza } from "./referencePizza";
import { getRecipe, RECIPES } from "./recipes";
import { recipeMaterialsOfCategory } from "./recipeMaterials";
import { PlayerReferencePreview } from "../components/PlayerReferencePreview";
import { ReferencePreview } from "../components/ReferencePreview";
import { executionAdviceJa } from "../state/executionAdvice";
import { createEmptyPizza } from "../state/pizzaState";
import { buildResultBreakdownSections } from "../logic/resultBreakdownSections";
import type { ScoreBreakdown } from "../logic/scoring";

afterEach(() => {
  cleanup();
});

describe("Issue #1446: no-sauce recipes never show misleading sauce-painting copy or improvement text", () => {
  it("buildTetoOrderLine never mentions sauce or painting for any no-sauce recipe", () => {
    const noSauceRecipes = RECIPES.filter(
      (r) => recipeMaterialsOfCategory(r, "sauce", { preBakeOnly: true }).length === 0,
    );
    expect(noSauceRecipes.length).toBeGreaterThan(0);
    for (const recipe of noSauceRecipes) {
      const line = buildTetoOrderLine(recipe);
      expect(line.textJa, recipe.id).not.toMatch(/ソース|塗/);
    }
  });

  it("PlayerReferencePreview omits the sauce-painting clause for chilean-napolitana", () => {
    const chilean = getRecipe("chilean-napolitana")!;
    const playerRef = getPlayerReferencePizza(chilean);
    render(<PlayerReferencePreview reference={playerRef} isOpen onOpenChange={() => {}} />);
    const dialog = screen.getByRole("dialog");
    expect(dialog.textContent).not.toMatch(/ソース|塗/);
    expect(dialog.textContent).toContain("を目安に配置しよう。");
  });

  it("ReferencePreview omits the sauce-painting clause and sauce bars for chilean-napolitana", () => {
    const chilean = getRecipe("chilean-napolitana")!;
    const ref = getReferencePizza(chilean.id)!;
    render(<ReferencePreview reference={ref} recipeNameJa={chilean.nameJa} isOpen onOpenChange={() => {}} />);
    const dialog = screen.getByRole("dialog");
    expect(dialog.textContent).not.toMatch(/ソース|塗/);
  });

  it("executionAdviceJa and NO_SAUCE result breakdown emit no sauce advice or sauce bar", () => {
    const pizza = createEmptyPizza();
    expect(executionAdviceJa(pizza)).toBeNull();
    const score: ScoreBreakdown = {
      ingredientScore: 80,
      placementScore: 80,
      bakeScore: 100,
      matchScore: 80,
      total: 85,
      stars: 4,
    };
    const sections = buildResultBreakdownSections({
      score,
      sauceScore: null,
      scoringV3: {
        available: true,
        weightProfile: "NO_SAUCE",
        axisPoints: { dough: 15, sauce: 0, count: 25, layout: 25, bake: 20 },
      },
    });
    const total = sections.find((s) => s.id === "total")!;
    expect(total.bars?.some((b) => b.key === "sauce")).toBe(false);
  });
});
