import { render } from "@testing-library/react";
import { expect, it } from "vitest";
import { getRecipe } from "../data/recipes";
import { PracticePizzaThumbnail } from "./PracticePizzaThumbnail";

it("spreads three mozzarella and two basil pieces evenly over the sauce and melt", () => {
  const { container, unmount } = render(<PracticePizzaThumbnail recipe={getRecipe("margherita")!} />);
  expect(container.querySelector(".pizza-thumbnail__base")).toBeTruthy();
  expect(container.querySelector(".practice-pizza__melt")).toBeTruthy();
  expect(container.querySelectorAll(".pizza-cheese--mozzarella")).toHaveLength(3);
  expect(container.querySelectorAll(".ingredient-piece-visual__emoji")).toHaveLength(2);
  const angles = Array.from(container.querySelectorAll<HTMLElement>(".pizza-thumbnail__piece"), ({ style }) =>
    Math.atan2(parseFloat(style.top) - 50, parseFloat(style.left) - 50),
  ).sort((a, b) => a - b);
  for (let i = 1; i < angles.length; i++) {
    expect(angles[i] - angles[i - 1]).toBeCloseTo(2 * Math.PI / 5);
  }
  unmount();
});

it("leaves the sauce exposed on cheese-free marinara", () => {
  const { container, unmount } = render(<PracticePizzaThumbnail recipe={getRecipe("marinara")!} />);
  expect(container.querySelector(".pizza-thumbnail__base")).toBeTruthy();
  expect(container.querySelector(".practice-pizza__melt")).toBeNull();
  unmount();
});
