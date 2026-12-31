import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, within } from "@testing-library/react";
import { IngredientTray } from "./IngredientTray";
import { RECIPES } from "../data/recipes";
import { FREE_COOK_RECIPE } from "../data/freeCook";
import { STARTER_INGREDIENT_IDS } from "../data/ingredients";
import { createEmptyPizza } from "../state/pizzaState";
import { FINISH_FIXTURE_RECIPE } from "../state/testSupport/finishFixture";

afterEach(cleanup);

function chipFor(container: HTMLElement, name: string): HTMLButtonElement {
  const buttons = Array.from(container.querySelectorAll<HTMLButtonElement>("button.ingredient-chip"));
  const found = buttons.find((b) => b.textContent?.includes(name));
  if (!found) throw new Error(`Chip not found for ${name}`);
  return found;
}

describe("Issue #1435 (2): multi-piece topping quantity display on IngredientTray chips", () => {
  it("shows placed/needed count on guided recipe chips (e.g. portuguesa boiled egg 1 tap = 1/N個, ham & sausage 1 tap = 1/N個)", () => {
    const portuguesa = RECIPES.find((r) => r.id === "pizza-portuguesa")!;
    const eggNeed = portuguesa.requiredIngredients.find((q) => q.ingredientId === "egg")!.minCount;
    const hamNeed = portuguesa.requiredIngredients.find((q) => q.ingredientId === "ham")!.minCount;

    const pizza = {
      ...createEmptyPizza(),
      toppings: [
        { id: "p-egg-1", ingredientId: "egg", x: 50, y: 50 },
        { id: "p-ham-1", ingredientId: "ham", x: 35, y: 50 },
      ],
    };

    const { container, unmount } = render(
      <IngredientTray
        activeCategory="topping"
        selectedIngredientId={null}
        onSelectIngredient={() => {}}
        ownedIngredientIds={[...STARTER_INGREDIENT_IDS, "egg", "ham", "onion", "black-olive"]}
        recipe={portuguesa}
        inventory={{ egg: 10, ham: 10, onion: 10, "black-olive": 10 }}
        pizza={pizza}
        showNeededCount
        showPlacedCount
      />,
    );

    const eggChip = chipFor(container, "たまご");
    const eggNeedEl = within(eggChip).getByTestId("chip-need");
    expect(eggNeedEl).toHaveTextContent(`1/${eggNeed}個`);
    if (eggNeed === 1) expect(eggNeedEl).toHaveClass("ingredient-chip__need--met");

    const hamChip = chipFor(container, "ハム");
    const hamNeedEl = within(hamChip).getByTestId("chip-need");
    expect(hamNeedEl).toHaveTextContent(`1/${hamNeed}個`);
    unmount();

    const calabresa = RECIPES.find((r) => r.id === "brazilian-calabresa")!;
    const sausageNeed = calabresa.requiredIngredients.find((q) => q.ingredientId === "sausage")!.minCount;
    const { container: calContainer } = render(
      <IngredientTray
        activeCategory="topping"
        selectedIngredientId={null}
        onSelectIngredient={() => {}}
        ownedIngredientIds={[...STARTER_INGREDIENT_IDS, "sausage", "onion", "black-olive"]}
        recipe={calabresa}
        inventory={{ sausage: 10, onion: 10, "black-olive": 10 }}
        pizza={{ ...createEmptyPizza(), toppings: [{ id: "p-sausage-1", ingredientId: "sausage", x: 50, y: 50 }] }}
        showNeededCount
        showPlacedCount
      />,
    );
    const sausageChip = chipFor(calContainer, "ソーセージ");
    expect(within(sausageChip).getByTestId("chip-need")).toHaveTextContent(`1/${sausageNeed}個`);
  });

  it("shows placed count (N個) without revealing needed count when showNeededCount is false (Menu Dev / Dinner / Memory Round)", () => {
    const pizza = {
      ...createEmptyPizza(),
      toppings: [
        { id: "p-sausage-1", ingredientId: "sausage", x: 40, y: 40 },
        { id: "p-sausage-2", ingredientId: "sausage", x: 60, y: 60 },
      ],
    };

    const { container } = render(
      <IngredientTray
        activeCategory="topping"
        selectedIngredientId={null}
        onSelectIngredient={() => {}}
        ownedIngredientIds={[...STARTER_INGREDIENT_IDS, "egg", "sausage"]}
        recipe={FREE_COOK_RECIPE}
        freeCook
        inventory={{ egg: 10, sausage: 10 }}
        pizza={pizza}
        showNeededCount={false}
        showPlacedCount
      />,
    );

    const sausageChip = chipFor(container, "ソーセージ");
    expect(within(sausageChip).queryByTestId("chip-need")).toBeNull();
    expect(within(sausageChip).getByTestId("chip-placed")).toHaveTextContent("2個");

    // 0 placed stays uncluttered
    const eggChip = chipFor(container, "たまご");
    expect(within(eggChip).queryByTestId("chip-placed")).toBeNull();
    expect(within(eggChip).queryByTestId("chip-need")).toBeNull();
  });

  it("never shows chip-need or chip-placed for sauces", () => {
    const margherita = RECIPES.find((r) => r.id === "margherita")!;
    const { container } = render(
      <IngredientTray
        activeCategory="sauce"
        selectedIngredientId={null}
        onSelectIngredient={() => {}}
        ownedIngredientIds={[...STARTER_INGREDIENT_IDS]}
        recipe={margherita}
        inventory={{}}
        pizza={createEmptyPizza()}
        showNeededCount
        showPlacedCount
      />,
    );

    expect(container.querySelector('[data-testid="chip-need"]')).toBeNull();
    expect(container.querySelector('[data-testid="chip-placed"]')).toBeNull();
  });

  it("counts only POST_BAKE pieces in FINISH while keeping finish-stock intact", () => {
    const pizza = {
      ...createEmptyPizza(),
      toppings: [
        { id: "pre-1", ingredientId: "parsley", x: 30, y: 30, stage: "pre" as const },
        { id: "post-1", ingredientId: "parsley", x: 50, y: 50, stage: "post" as const },
      ],
    };

    const { container } = render(
      <IngredientTray
        activeCategory="topping"
        selectedIngredientId={null}
        onSelectIngredient={() => {}}
        ownedIngredientIds={[...STARTER_INGREDIENT_IDS, "parsley"]}
        recipe={FINISH_FIXTURE_RECIPE}
        inventory={{ parsley: 5 }}
        pizza={pizza}
        finish
        showNeededCount
        showPlacedCount
      />,
    );

    const parsleyChip = chipFor(container, "パセリ");
    expect(within(parsleyChip).getByTestId("chip-need")).toHaveTextContent("1/2個");
    expect(within(parsleyChip).getByTestId("finish-stock")).toHaveTextContent("あと4/5");
  });
});
