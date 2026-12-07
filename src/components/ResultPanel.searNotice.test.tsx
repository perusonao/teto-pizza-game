import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render } from "@testing-library/react";
import type { DiscoveryOutcome } from "../logic/discovery/matcher";
import { SEAR_UNSEARED_NOTICE_JA } from "../state/searNotice";
import { ResultPanel } from "./ResultPanel";

const ORDINARY: DiscoveryOutcome = { kind: "ORIGINAL", blockedTargetIds: [] };
const AMBIGUOUS: DiscoveryOutcome = { kind: "AMBIGUOUS", targetIds: ["a", "b"] };
const INCOMPLETE: DiscoveryOutcome = { kind: "INCOMPLETE_MATCH", recipeId: "salsiccia", targetId: "shipped:salsiccia" };

function html(discovery: DiscoveryOutcome, notice: string | null, over: { freeCook?: boolean } = {}): string {
  cleanup();
  const { container } = render(
    <ResultPanel
      completion={{ status: "PASS" }}
      score={null}
      bakeState="perfect"
      sauceScore={null}
      headingJa="x"
      recipeNameJa="x"
      justDiscovered={false}
      justGotNewBest={false}
      pitzCredit={null}
      freeCook={over.freeCook ?? true}
      discovery={discovery}
      usedIngredientIds={["tomato-sauce", "mozzarella", "sausage"]}
      onRetrySameRecipe={vi.fn()}
      onBackToPizzaSelect={vi.fn()}
      searNoticeJa={notice}
    />,
  );
  return container.innerHTML;
}

afterEach(cleanup);

describe("ResultPanel: searNoticeJa is Anti-Oracle byte-identical across unidentified outcomes", () => {
  it("ORIGINAL / AMBIGUOUS / INCOMPLETE_MATCH render byte-identically with the sear notice", () => {
    const a = html(ORDINARY, SEAR_UNSEARED_NOTICE_JA);
    expect(a).toContain(SEAR_UNSEARED_NOTICE_JA);
    expect(html(AMBIGUOUS, SEAR_UNSEARED_NOTICE_JA)).toBe(a);
    expect(html(INCOMPLETE, SEAR_UNSEARED_NOTICE_JA)).toBe(a);
  });

  it("renders nothing when searNoticeJa is null or outside Free Cooking", () => {
    expect(html(ORDINARY, null)).not.toContain("original-pizza__sear-notice");
    expect(html(ORDINARY, SEAR_UNSEARED_NOTICE_JA, { freeCook: false })).not.toContain(SEAR_UNSEARED_NOTICE_JA);
  });
});
