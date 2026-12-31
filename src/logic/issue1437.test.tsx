import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { describePizzaStateJa } from "./pizzaStateLabel";
import { buildWeakestAxisAdvice } from "./weakestAxisAdvice";
import { pizzaResultTitleJa } from "./resultTitle";
import { clampFirstOrderBakeValue } from "./bakeAssist";
import { createEmptyPizza } from "../state/pizzaState";
import { ScoreBreakdownPanel } from "../components/ScoreBreakdownPanel";
import { ResultStarsScore } from "../components/ResultSummaryParts";
import { BakeOverlay } from "../components/BakeOverlay";
import type { BreakdownBar } from "./resultBreakdownSections";

afterEach(() => {
  cleanup();
});

describe("Issue #1437 Item 2: describePizzaStateJa", () => {
  it("transitions immediately from raw dough -> shaped dough -> sauce -> cheese -> topping", () => {
    const empty = createEmptyPizza();
    expect(describePizzaStateJa(empty, { doughShapeComplete: false })).toBe("まるい生生地");
    expect(describePizzaStateJa(empty, { doughShapeComplete: true })).toBe("もちもち生地");

    const withSauce = { ...empty, sauceIds: ["tomato-sauce"] };
    expect(describePizzaStateJa(withSauce, { doughShapeComplete: true })).toBe("トマトソース生地");

    const withCheese = {
      ...withSauce,
      toppings: [{ id: "1", ingredientId: "mozzarella", x: 50, y: 50 }],
    };
    expect(describePizzaStateJa(withCheese, { doughShapeComplete: true })).toBe("とろ〜りモッツァレラのせ");

    const withMoreCheese = {
      ...withSauce,
      toppings: [
        { id: "1", ingredientId: "mozzarella", x: 40, y: 50 },
        { id: "2", ingredientId: "mozzarella", x: 60, y: 50 },
        { id: "3", ingredientId: "mozzarella", x: 50, y: 35 },
      ],
    };
    expect(describePizzaStateJa(withMoreCheese, { doughShapeComplete: true })).toBe("とろ〜りモッツァレラたっぷり");

    const withBasil = {
      ...withMoreCheese,
      toppings: [...withMoreCheese.toppings, { id: "4", ingredientId: "basil", x: 45, y: 55 }],
    };
    expect(describePizzaStateJa(withBasil, { doughShapeComplete: true })).toBe("バジルのせピザ");

    const withMoreBasil = {
      ...withBasil,
      toppings: [...withBasil.toppings, { id: "5", ingredientId: "basil", x: 55, y: 45 }],
    };
    expect(describePizzaStateJa(withMoreBasil, { doughShapeComplete: true })).toBe("バジルたっぷりピザ");
  });

  it("reflects square pan and specialty dough kinds without leaking secret dough names", () => {
    const square = { ...createEmptyPizza(), pan: "tray" as const };
    expect(describePizzaStateJa(square, { doughShapeComplete: false })).toBe("広げる前の四角生地");
    expect(describePizzaStateJa(square, { doughShapeComplete: true })).toBe("もちもち四角生地");

    const specialty = { ...createEmptyPizza(), dough: "material-multigrain-long-ferment" as const };
    expect(describePizzaStateJa(specialty, { doughShapeComplete: false })).toBe("丸めた熟成生地");
    expect(describePizzaStateJa(specialty, { doughShapeComplete: true })).toBe("香ばし熟成生地");
  });
});

describe("Issue #1437 Item 3: buildWeakestAxisAdvice & ScoreBreakdownPanel", () => {
  const sampleBars: BreakdownBar[] = [
    { key: "dough", labelJa: "生地", value: 78, points: 11.7, maxPoints: 15 },
    { key: "sauce", labelJa: "ソース量", value: 41, points: 10.3, maxPoints: 25 },
    { key: "count", labelJa: "個数", value: 100, points: 20, maxPoints: 20 },
    { key: "layout", labelJa: "レイアウト", value: 65, points: 13, maxPoints: 20 },
    { key: "bake", labelJa: "焼き", value: 100, points: 20, maxPoints: 20 },
    { key: "cutDeduction", labelJa: "カット減点", value: 0, points: 0, maxPoints: 10, deduction: true },
  ];

  it("picks the weakest axis and renders one-line advice in ScoreBreakdownPanel", () => {
    const advice = buildWeakestAxisAdvice(sampleBars);
    expect(advice).toEqual({
      axisKey: "sauce",
      textJa: "ソースをふち近くまで均一に塗るとアップ！",
    });

    render(<ScoreBreakdownPanel bars={sampleBars} />);
    const el = screen.getByTestId("score-breakdown-advice");
    expect(el).toHaveAttribute("data-advice-axis", "sauce");
    expect(el).toHaveTextContent("ソースをふち近くまで均一に塗るとアップ！");
  });

  it("picks cutDeduction when cut loss is the weakest dimension", () => {
    const cutWeakBars: BreakdownBar[] = [
      { key: "dough", labelJa: "生地", value: 96, points: 14.4, maxPoints: 15 },
      { key: "sauce", labelJa: "ソース量", value: 98, points: 24.5, maxPoints: 25 },
      { key: "bake", labelJa: "焼き", value: 100, points: 20, maxPoints: 20 },
      { key: "cutDeduction", labelJa: "カット減点", value: 60, points: 6, maxPoints: 10, deduction: true },
    ];
    expect(buildWeakestAxisAdvice(cutWeakBars)?.axisKey).toBe("cutDeduction");
  });

  it("returns null when all axes are near-perfect (>= 95%)", () => {
    const perfectBars: BreakdownBar[] = [
      { key: "dough", labelJa: "生地", value: 96, points: 14.4, maxPoints: 15 },
      { key: "sauce", labelJa: "ソース量", value: 100, points: 25, maxPoints: 25 },
      { key: "bake", labelJa: "焼き", value: 100, points: 20, maxPoints: 20 },
    ];
    expect(buildWeakestAxisAdvice(perfectBars)).toBeNull();
    render(<ScoreBreakdownPanel bars={perfectBars} />);
    expect(screen.queryByTestId("score-breakdown-advice")).toBeNull();
  });
});

describe("Issue #1437 Item 4: pizzaResultTitleJa & ResultStarsScore", () => {
  it("maps stars and total score to craftsman titles", () => {
    expect(pizzaResultTitleJa(5, 98)).toBe("伝説の匠");
    expect(pizzaResultTitleJa(5, 91)).toBe("ピザの達人");
    expect(pizzaResultTitleJa(4, 80)).toBe("凄腕職人");
    expect(pizzaResultTitleJa(3, 73)).toBe("一人前");
    expect(pizzaResultTitleJa(2, 50)).toBe("見習い職人");
    expect(pizzaResultTitleJa(1, 25)).toBe("かけだし");
  });

  it("renders title badge paired with score in ResultStarsScore", () => {
    render(<ResultStarsScore stars={4} total={84} />);
    expect(screen.getByTestId("result-title-score")).toBeInTheDocument();
    expect(screen.getByTestId("result-title-badge")).toHaveTextContent("凄腕職人");
    expect(screen.getByText("84点")).toBeInTheDocument();
  });
});

describe("Issue #1437 Item 6: first-order bake safety guard", () => {
  it("clamps too-early and too-late positions into [targetStart, targetEnd] while preserving in-window values", () => {
    expect(clampFirstOrderBakeValue(0, 60, 80)).toBe(60);
    expect(clampFirstOrderBakeValue(59.5, 60, 80)).toBe(60);
    expect(clampFirstOrderBakeValue(72, 60, 80)).toBe(72);
    expect(clampFirstOrderBakeValue(100, 60, 80)).toBe(80);
  });

  it("prevents early raw failure on BakeOverlay when firstOrderAssist is true", () => {
    const onConfirm = vi.fn();
    render(<BakeOverlay targetStart={60} targetEnd={80} firstOrderAssist onConfirm={onConfirm} />);
    // Immediate tap at 0% on the first pizza clamps to targetStart (60) instead of failing raw
    fireEvent.click(screen.getByRole("button", { name: "取り出す！" }));
    expect(onConfirm).toHaveBeenCalledWith(60);
  });

  it("does not clamp when firstOrderAssist is false", () => {
    const onConfirm = vi.fn();
    render(<BakeOverlay targetStart={60} targetEnd={80} onConfirm={onConfirm} />);
    fireEvent.click(screen.getByRole("button", { name: "取り出す！" }));
    expect(onConfirm).toHaveBeenCalledWith(0);
  });
});
