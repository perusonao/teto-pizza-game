import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render } from "@testing-library/react";
import { createGuidedInitialState } from "../state/testSupport/guidedRound";
import { createIdealDoughShape } from "../logic/doughShape";
import type { PlacementFeedback } from "../state/pizzaState";
import { PizzaStage } from "./PizzaStage";

function renderStage(placement: PlacementFeedback | null) {
  const state = createGuidedInitialState();
  return render(
    <PizzaStage
      pizza={{ ...state.pizza, doughShape: createIdealDoughShape() }}
      recipe={state.recipe}
      interactive
      activeIngredient={null}
      bakeProgress={null}
      placement={placement}
      resultRevealed={false}
      referenceModeEnabled={false}
      resetToken={0}
      makingStepToken={state.makingStepToken}
      makingStep="TOPPING"
      showDoughShape
      onTap={() => {}}
      onDispenseProgress={() => {}}
      onDispenseCommit={() => {}}
      onDoughStretchProgress={() => {}}
      onDoughStretchCommit={() => {}}
      cutState={state.cutState}
      onAddCutLine={() => {}}
    />,
  );
}

describe("PizzaStage reject mark UiIcon (Issue #1134)", () => {
  afterEach(() => {
    cleanup();
  });

  it("renders UiIcon cross SVG without raw ✕ character when placement is rejected", () => {
    const { container } = renderStage({ status: "rejected", x: 32, y: 64, token: 7 });

    const mark = container.querySelector(".pizza-reject-mark") as HTMLElement | null;
    expect(mark).not.toBeNull();
    expect(mark).toHaveAttribute("aria-hidden", "true");
    expect(mark?.style.left).toBe("32%");
    expect(mark?.style.top).toBe("64%");
    expect(mark?.textContent).not.toContain("✕");

    const icon = mark?.querySelector('[data-ui-icon="cross"]');
    expect(icon).not.toBeNull();
    expect(icon).toHaveAttribute("aria-hidden", "true");
    expect(icon?.querySelector("svg")).not.toBeNull();
  });

  it("does not render reject mark when placement is placed or null", () => {
    const placed = renderStage({ status: "placed", x: 50, y: 50, token: 1 });
    expect(placed.container.querySelector(".pizza-reject-mark")).toBeNull();
    cleanup();

    const empty = renderStage(null);
    expect(empty.container.querySelector(".pizza-reject-mark")).toBeNull();
  });
});
