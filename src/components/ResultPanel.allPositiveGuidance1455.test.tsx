import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import type { DiscoveryOutcome } from "../logic/discovery/matcher";
import type { ResearchResultRow } from "../logic/discovery/researchResultRows";
import { ALL_POSITIVE_GUIDANCE_JA, ResultPanel } from "./ResultPanel";

const ORDINARY: DiscoveryOutcome = { kind: "ORIGINAL", blockedTargetIds: [] };
const AMBIGUOUS: DiscoveryOutcome = { kind: "AMBIGUOUS", targetIds: ["shipped:a", "shipped:b"] };
const INCOMPLETE: DiscoveryOutcome = { kind: "INCOMPLETE_MATCH", recipeId: "quattro-formaggi", targetId: "shipped:quattro-formaggi" };
const row = (ingredientId: string, category: ResearchResultRow["category"], verdict: ResearchResultRow["verdict"]): ResearchResultRow => ({
  ingredientId,
  category,
  verdict,
});

function renderPanel(
  props: Partial<Parameters<typeof ResultPanel>[0]> = {},
  discovery: DiscoveryOutcome = ORDINARY,
) {
  cleanup();
  return render(
    <ResultPanel
      completion={{ status: "PASS" }}
      score={null}
      bakeState="perfect"
      sauceScore={null}
      headingJa="x"
      recipeNameJa="ROUND-SENTINEL"
      justDiscovered={false}
      justGotNewBest={false}
      pitzCredit={null}
      freeCook
      discovery={discovery}
      usedIngredientIds={["tomato-sauce", "mozzarella"]}
      researchLabelJa="？？？ピザ（イカ）"
      researchRows={{
        rows: [row("tomato-sauce", "sauce", "POSITIVE"), row("mozzarella", "cheese", "POSITIVE")],
        toppingOverCap: false,
        knownIngredientIds: [],
      }}
      onRetrySameRecipe={vi.fn()}
      onBackToPizzaSelect={vi.fn()}
      onShowHint={vi.fn()}
      onOpenAttemptLog={vi.fn()}
      {...props}
    />,
  );
}

afterEach(cleanup);

describe("Issue #1455: メニュー開発で全材料○/✓でも未発見のときの案内", () => {
  it("shows guidance when all used ingredients are POSITIVE (○) and undiscovered", () => {
    renderPanel();
    const guidance = screen.getByTestId("result-all-positive-guidance");
    expect(guidance).toHaveTextContent(ALL_POSITIVE_GUIDANCE_JA);
  });

  it("shows guidance when all used ingredients are a mix of known (✓) and POSITIVE (○)", () => {
    renderPanel({
      usedIngredientIds: ["tomato-sauce", "mozzarella", "squid"],
      researchRows: {
        rows: [row("mozzarella", "cheese", "POSITIVE")],
        toppingOverCap: false,
        knownIngredientIds: ["tomato-sauce", "squid"],
      },
    });
    expect(screen.getByTestId("result-all-positive-guidance")).toHaveTextContent(ALL_POSITIVE_GUIDANCE_JA);
  });

  it("shows guidance when all used ingredients are already known (✓) with zero new rows", () => {
    renderPanel({
      usedIngredientIds: ["tomato-sauce", "squid"],
      researchRows: {
        rows: [],
        toppingOverCap: false,
        knownIngredientIds: ["tomato-sauce", "squid"],
      },
    });
    expect(screen.getByTestId("result-all-positive-guidance")).toHaveTextContent(ALL_POSITIVE_GUIDANCE_JA);
  });

  it("hides guidance when any ingredient is NEGATIVE (×)", () => {
    renderPanel({
      usedIngredientIds: ["tomato-sauce", "egg"],
      researchRows: {
        rows: [row("tomato-sauce", "sauce", "POSITIVE"), row("egg", "topping", "NEGATIVE")],
        toppingOverCap: false,
        knownIngredientIds: [],
      },
    });
    expect(screen.queryByTestId("result-all-positive-guidance")).toBeNull();
  });

  it("hides guidance when toppingOverCap is true (unjudged toppings exist)", () => {
    renderPanel({
      usedIngredientIds: ["tomato-sauce", "squid"],
      researchRows: {
        rows: [row("tomato-sauce", "sauce", "POSITIVE")],
        toppingOverCap: true,
        knownIngredientIds: ["squid"],
      },
    });
    expect(screen.queryByTestId("result-all-positive-guidance")).toBeNull();
  });

  it("hides guidance when L1 howLayer line is already shown", () => {
    renderPanel({
      researchRows: {
        rows: [row("tomato-sauce", "sauce", "POSITIVE"), row("mozzarella", "cheese", "POSITIVE")],
        toppingOverCap: false,
        knownIngredientIds: [],
        howLayer: 1,
      },
    });
    expect(screen.queryByTestId("result-all-positive-guidance")).toBeNull();
  });

  it("hides guidance when executionAdviceJa (thin sauce) is already shown so thin-sauce trials stay oracle-neutral", () => {
    renderPanel({
      executionAdviceJa: "ソースが少なめかも。もう少し広く塗ってみよう。",
    });
    expect(screen.queryByTestId("result-all-positive-guidance")).toBeNull();
  });

  it("hides guidance for targetless free-cook rounds or empty usedIngredientIds", () => {
    renderPanel({ researchLabelJa: null });
    expect(screen.queryByTestId("result-all-positive-guidance")).toBeNull();

    renderPanel({ usedIngredientIds: [] });
    expect(screen.queryByTestId("result-all-positive-guidance")).toBeNull();
  });

  it("preserves Anti-Oracle byte-identity across ORIGINAL / AMBIGUOUS / INCOMPLETE_MATCH and uses no forbidden words", () => {
    const o = renderPanel({}, ORDINARY).container.innerHTML;
    const a = renderPanel({}, AMBIGUOUS).container.innerHTML;
    const i = renderPanel({}, INCOMPLETE).container.innerHTML;
    expect(a).toBe(o);
    expect(i).toBe(o);
    expect(ALL_POSITIVE_GUIDANCE_JA).not.toMatch(/[0-9０-９]|個中|全部|あと|残り|不足|足りない|正解|完全一致|構成|おしい|近い|遠い|なし|使わない|類似|距離/);
  });
});
