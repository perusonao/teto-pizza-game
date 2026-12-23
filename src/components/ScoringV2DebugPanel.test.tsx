import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { ScoringV2DebugPanel } from "./ScoringV2DebugPanel";
import { computeScoringV2 } from "../logic/scoringV2";
import { getRecipe } from "../data/recipes";
import { buildIdealMargheritaSauceFixture, MARGHERITA_REFERENCE } from "../data/referencePizza";
import { createEmptyPizza } from "../state/pizzaState";

const MARGHERITA = getRecipe("margherita")!;
const [MOZZ, BASIL] = MARGHERITA_REFERENCE.pieceGroups;

function referenceResult() {
  return computeScoringV2(MARGHERITA, {
    ...createEmptyPizza(),
    sauceIds: ["tomato-sauce"],
    sauceDeposits: buildIdealMargheritaSauceFixture(),
    toppings: [
      ...MOZZ.positions.map((p, i) => ({ id: `m${i}`, ingredientId: "mozzarella", ...p })),
      ...BASIL.positions.map((p, i) => ({ id: `b${i}`, ingredientId: "basil", ...p })),
    ],
  });
}

function setUrlSearch(search: string) {
  window.history.replaceState({}, "", `/${search}`);
}

afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
  setUrlSearch("");
});

/**
 * Phase 4A-2 / A1: mirrors SauceMetricsPanel.test.tsx's own Production/Preview gating pattern
 * (Phase 4A-1B.1 Fix C) -- same `VITE_PREVIEW_MODE` SSOT, same `vi.stubEnv` mechanism. This is
 * the closest a unit test can get to "test 25: production build contains no Scoring 2.0 debug
 * panel" without actually running a production `vite build` -- see the Shadow Result report's
 * own "production debug-gating evidence" section for the real `vite build` + dist-grep
 * confirmation this test stands in for at the unit level.
 */
describe("Production/Preview gating (mirrors SauceMetricsPanel's Fix C pattern)", () => {
  it("Production (VITE_PREVIEW_MODE unset) never renders the debug panel, even with a real result", () => {
    const { container } = render(<ScoringV2DebugPanel result={referenceResult()} />);
    expect(container).toBeEmptyDOMElement();
    expect(screen.queryByText(/Scoring 2.0 Debug/)).not.toBeInTheDocument();
  });

  it("Production (VITE_PREVIEW_MODE unset) renders nothing even when result is null", () => {
    const { container } = render(<ScoringV2DebugPanel result={null} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("Preview (VITE_PREVIEW_MODE true) WITHOUT ?debug=1 renders nothing (hidden by default)", () => {
    vi.stubEnv("VITE_PREVIEW_MODE", "true");
    const { container } = render(<ScoringV2DebugPanel result={referenceResult()} />);
    expect(container).toBeEmptyDOMElement();
    expect(screen.queryByText(/Scoring 2.0 Debug/)).not.toBeInTheDocument();
  });

  it("Preview + a debug query other than exactly debug=1 (debug=0 / debug=true / other keys) renders nothing", () => {
    vi.stubEnv("VITE_PREVIEW_MODE", "true");
    for (const search of ["?debug=0", "?debug=true", "?debug=", "?inspector=1"]) {
      setUrlSearch(search);
      const { container, unmount } = render(<ScoringV2DebugPanel result={referenceResult()} />);
      expect(container, search).toBeEmptyDOMElement();
      unmount();
    }
  });

  it("Production (VITE_PREVIEW_MODE unset) renders nothing even with ?debug=1", () => {
    setUrlSearch("?debug=1");
    const { container } = render(<ScoringV2DebugPanel result={referenceResult()} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("Preview + ?debug=1 renders the debug panel with a Total line", () => {
    vi.stubEnv("VITE_PREVIEW_MODE", "true");
    setUrlSearch("?debug=1");
    render(<ScoringV2DebugPanel result={referenceResult()} />);
    expect(screen.getByText(/Scoring 2.0 Debug/)).toBeInTheDocument();
    expect(screen.getByText(/Total: \d+ \/ 100/)).toBeInTheDocument();
  });

  it("Preview + ?debug=1 + null result (no CONFIRM_BAKE yet this round) renders nothing", () => {
    vi.stubEnv("VITE_PREVIEW_MODE", "true");
    setUrlSearch("?debug=1");
    const { container } = render(<ScoringV2DebugPanel result={null} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("Preview + ?debug=1 + a Reference-unavailable recipe shows the explicit unavailable message, never a fabricated number", () => {
    vi.stubEnv("VITE_PREVIEW_MODE", "true");
    setUrlSearch("?debug=1");
    // B2 PART C2: all 7 real recipes now have a reviewed Reference -- a synthetic id
    // getReferencePizza was never taught is what exercises this branch now.
    const noReferenceRecipe = { ...MARGHERITA, id: "no-such-recipe" as typeof MARGHERITA.id };
    const result = computeScoringV2(noReferenceRecipe, createEmptyPizza());
    render(<ScoringV2DebugPanel result={result} />);
    expect(screen.getByText("Reference unavailable")).toBeInTheDocument();
    expect(screen.queryByText(/Total:/)).not.toBeInTheDocument();
  });

  it("Preview + ?debug=1 renders the heading flask icon as UiIcon SVG without raw 🧪 emoji (Issue #1134)", () => {
    vi.stubEnv("VITE_PREVIEW_MODE", "true");
    setUrlSearch("?debug=1");
    const result = referenceResult();
    const { container } = render(<ScoringV2DebugPanel result={result} />);
    const heading = container.querySelector(".scoring-v2-panel__heading");
    expect(heading).not.toBeNull();
    expect(heading!.querySelector('[data-ui-icon="flask"][aria-hidden="true"] svg')).not.toBeNull();
    expect(heading!.textContent).not.toContain("\u{1F9EA}");
    expect(heading!.textContent).toContain(`Scoring 2.0 Debug（開発用・${result.rulesetVersion}）`);
  });
});
