import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { getRecipe } from "../data/recipes";
import { createEmptyPizza } from "../state/pizzaState";
import { buildOrderIngredientCounts, OrderIngredientCounts } from "./OrderIngredientCounts";

describe("Issue #1444 (2): OrderIngredientCounts", () => {
  it("lists non-sauce PRE_BAKE required ingredients with live placed/needed status", () => {
    const margherita = getRecipe("margherita")!;
    const empty = createEmptyPizza();
    const initial = buildOrderIngredientCounts(margherita, empty, "PRE_BAKE");
    expect(initial.map((i) => i.ingredientId)).toEqual(["mozzarella", "basil"]);
    expect(initial.every((i) => i.placed === 0 && i.needed > 0 && i.status === "under")).toBe(true);

    const neededMoz = initial[0].needed;
    const neededBasil = initial[1].needed;
    const pizza = {
      ...empty,
      toppings: [
        ...Array.from({ length: neededMoz }, (_, i) => ({
          id: `m-${i}`,
          ingredientId: "mozzarella",
          x: 50,
          y: 50,
        })),
        ...Array.from({ length: neededBasil + 1 }, (_, i) => ({
          id: `b-${i}`,
          ingredientId: "basil",
          x: 50,
          y: 50,
        })),
      ],
    };

    render(<OrderIngredientCounts recipe={margherita} pizza={pizza} phase="PRE_BAKE" />);
    const items = screen.getAllByTestId("order-card-count-item");
    expect(items).toHaveLength(2);
    expect(items[0]).toHaveAttribute("data-ingredient-id", "mozzarella");
    expect(items[0]).toHaveAttribute("data-count-status", "met");
    expect(items[0].textContent).toBe(`${neededMoz}/${neededMoz}`);

    expect(items[1]).toHaveAttribute("data-ingredient-id", "basil");
    expect(items[1]).toHaveAttribute("data-count-status", "over");
    expect(items[1].textContent).toBe(`${neededBasil + 1}/${neededBasil}`);
  });

  it("renders nothing when the recipe has no non-sauce ingredients in the active phase", () => {
    const marinara = getRecipe("marinara")!;
    const { container } = render(
      <OrderIngredientCounts recipe={marinara} pizza={createEmptyPizza()} phase="POST_BAKE" />,
    );
    expect(container.firstChild).toBeNull();
  });
});
