import "@testing-library/jest-dom/vitest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { getIngredient } from "../data/ingredients";
import { getRecipe } from "../data/recipes";
import type { MakingStep } from "../state/gameReducer";
import { createEmptyPizza, type SauceDeposit } from "../state/pizzaState";
import { PizzaStage } from "./PizzaStage";

/** Issue #489 Phase 2: the remaining-sauce gauge is wired into PizzaStage on the SAUCE step only. */
function stageProps(pizza: ReturnType<typeof createEmptyPizza>, makingStep: MakingStep = "SAUCE") {
  return {
    pizza,
    recipe: getRecipe("margherita")!,
    interactive: true,
    activeIngredient: getIngredient("tomato-sauce")!,
    bakeProgress: null,
    placement: null,
    resultRevealed: false,
    referenceModeEnabled: true,
    resetToken: 0,
    makingStepToken: 0,
    makingStep,
    showDoughShape: true,
    onTap: () => {},
    onDispenseProgress: () => {},
    onDispenseCommit: () => {},
    onDoughStretchProgress: () => {},
    onDoughStretchCommit: () => {},
    cutState: { lines: [] } as never,
    onAddCutLine: () => {},
  };
}

function renderStage(makingStep: MakingStep, amounts: number[] = [], extra: { resultCompact?: boolean } = {}) {
  const pizza = {
    ...createEmptyPizza(),
    sauceIds: amounts.length > 0 ? ["tomato-sauce"] : [],
    sauceDeposits: amounts.map<SauceDeposit>((amount) => ({ x: 50, y: 50, amount })),
  };
  return render(
    <PizzaStage
      pizza={pizza}
      recipe={getRecipe("margherita")!}
      interactive
      activeIngredient={getIngredient("tomato-sauce")!}
      bakeProgress={null}
      placement={null}
      resultRevealed={false}
      referenceModeEnabled
      resetToken={0}
      makingStepToken={0}
      makingStep={makingStep}
      showDoughShape
      onTap={() => {}}
      onDispenseProgress={() => {}}
      onDispenseCommit={() => {}}
      onDoughStretchProgress={() => {}}
      onDoughStretchCommit={() => {}}
      cutState={{ lines: [] } as never}
      onAddCutLine={() => {}}
      {...extra}
    />,
  );
}

beforeEach(() => {
  vi.stubGlobal("requestAnimationFrame", vi.fn(() => 1));
  vi.stubGlobal("cancelAnimationFrame", vi.fn());
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("PizzaStage sauce remaining gauge", () => {
  it("shows a full labelled gauge on the SAUCE step after a sauce is selected", () => {
    renderStage("SAUCE");
    expect(screen.getByRole("meter", { name: "ソースの残り" })).toHaveAttribute("aria-valuenow", "100");
    expect(screen.getByText("ソース")).toBeInTheDocument();
  });

  it("hides the gauge before a sauce is selected", () => {
    const pizza = createEmptyPizza();
    const { container } = render(<PizzaStage {...stageProps(pizza)} activeIngredient={null} />);
    expect(screen.queryByRole("meter")).toBeNull();
    expect(container.querySelector(".pizza-stage--sauce-gauge")).toBeNull();
  });

  it("reflects committed deposits", () => {
    renderStage("SAUCE", [0.25, 0.25]);
    expect(screen.getByRole("meter", { name: "ソースの残り" })).toHaveAttribute("aria-valuenow", "50");
  });

  it("is empty once the cap is reached", () => {
    renderStage("SAUCE", [0.6, 0.6]);
    expect(screen.getByRole("meter", { name: "ソースの残り" })).toHaveAttribute("aria-valuenow", "0");
  });

  it("reads the active kind's own bottle on a multi-sauce pizza (B1 ledger, per kind)", () => {
    const base = createEmptyPizza();
    const multi = {
      ...base,
      sauceIds: ["pesto", "tomato-sauce"],
      sauceDeposits: [
        { x: 50, y: 50, amount: 0.5, ingredientId: "pesto" },
        { x: 50, y: 50, amount: 0.1, ingredientId: "tomato-sauce" },
      ],
    };
    // active ingredient is tomato-sauce: 0.1 of its own 1.0 used
    render(<PizzaStage {...stageProps(multi)} />);
    expect(screen.getByRole("meter")).toHaveAttribute("aria-valuenow", "90");
  });

  it.each(["DOUGH", "CHEESE", "TOPPING", "CUT"] as const)("is absent on the %s step", (step) => {
    renderStage(step);
    expect(screen.queryByRole("meter")).toBeNull();
  });

  it("is absent in the compact result stage", () => {
    renderStage("SAUCE", [], { resultCompact: true });
    expect(screen.queryByRole("meter")).toBeNull();
  });

  it("never takes pointer events and sits outside the dough's hit area", () => {
    const { container } = renderStage("SAUCE");
    const gauge = container.querySelector(".pizza-stage__sauce-gauge")!;
    expect(gauge.closest('[data-pizza-drop-target="true"]')).toBeNull();
    expect(container.querySelector(".pizza-stage")!).toHaveClass("pizza-stage--sauce-gauge");
  });
});
