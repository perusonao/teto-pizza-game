import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { SauceMetricsPanel } from "./SauceMetricsPanel";
import { computeSauceMetrics } from "../logic/sauceField";
import { IDEAL_MARGHERITA_SAUCE_FIXTURE, MARGHERITA_REFERENCE } from "../data/referencePizza";
import { scoreSauceAgainstReference } from "../logic/referenceScoring";

const REFERENCE = MARGHERITA_REFERENCE.sauce!;

function ring(radius: number, count: number, amount = 0.02) {
  const deposits = [];
  for (let i = 0; i < count; i += 1) {
    const angle = (i / count) * Math.PI * 2;
    deposits.push({ x: 50 + Math.cos(angle) * radius, y: 50 + Math.sin(angle) * radius, amount });
  }
  return deposits;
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
 * Human Feel Fix 2 Human Feel Gate, at the component layer this time (sauceEvaluation.test.ts
 * already covers the pure derivation these render calls read from) -- confirms the panel
 * actually surfaces the right tier symbols and live message text for the same A/D scenarios,
 * and that the live message only shows while `isDispensing` is true.
 */
describe("SauceMetricsPanel: player-facing evaluation (Human Feel Fix 2)", () => {
  it("shows all three tiers as ◎ and 「いい感じ！」 while painting the reference fixture", () => {
    const metrics = computeSauceMetrics(IDEAL_MARGHERITA_SAUCE_FIXTURE);
    render(
      <SauceMetricsPanel
        metrics={metrics}
        shadowScore={scoreSauceAgainstReference(metrics, REFERENCE)}
        reference={REFERENCE}
        isDispensing
      />,
    );
    expect(screen.getAllByText("◎")).toHaveLength(3); // ◎ x3: 広さ/均一さ/ふち
    expect(screen.getByText("いい感じ！")).toBeInTheDocument();
  });

  it("shows 「もう少し広げよう」 for a center-only dab, and 広さ reads ×", () => {
    const metrics = computeSauceMetrics(ring(3, 4).concat(ring(6, 6)));
    render(
      <SauceMetricsPanel
        metrics={metrics}
        shadowScore={scoreSauceAgainstReference(metrics, REFERENCE)}
        reference={REFERENCE}
        isDispensing
      />,
    );
    expect(screen.getByText("もう少し広げよう")).toBeInTheDocument();
  });

  it("shows no live message when not currently dispensing, even for a bad state", () => {
    const metrics = computeSauceMetrics(ring(3, 4));
    render(
      <SauceMetricsPanel
        metrics={metrics}
        shadowScore={scoreSauceAgainstReference(metrics, REFERENCE)}
        reference={REFERENCE}
        isDispensing={false}
      />,
    );
    expect(screen.queryByText("もう少し広げよう")).not.toBeInTheDocument();
    expect(screen.queryByText("いい感じ！")).not.toBeInTheDocument();
  });

  // DM-3R-0 (Issue #245): the live line is laid out even while idle (empty, aria-hidden), so the
  // panel -- and the pizza stage above it -- does not change height when painting starts.
  it("keeps the live-message line laid out while idle, and fills the same line while painting", () => {
    const metrics = computeSauceMetrics(ring(3, 4));
    const props = { metrics, shadowScore: scoreSauceAgainstReference(metrics, REFERENCE), reference: REFERENCE };
    const { container, rerender } = render(<SauceMetricsPanel {...props} isDispensing={false} />);
    const idle = container.querySelector(".sauce-metrics-panel__live-row .sauce-metrics-panel__live-message")!;
    expect(idle).toBeInTheDocument();
    expect(idle).toHaveAttribute("aria-hidden", "true");
    expect(idle.textContent?.trim()).toBe("");
    rerender(<SauceMetricsPanel {...props} isDispensing />);
    const live = container.querySelector(".sauce-metrics-panel__live-row .sauce-metrics-panel__live-message")!;
    expect(live).toHaveTextContent("もう少し広げよう");
    expect(live).not.toHaveAttribute("aria-hidden");
    expect(container.querySelectorAll(".sauce-metrics-panel__live-message")).toHaveLength(1);
  });

  it("in Preview (VITE_PREVIEW_MODE), the detailed quantity/coverage/evenness/overflow numbers stay hidden until the 開発用 toggle expands", () => {
    vi.stubEnv("VITE_PREVIEW_MODE", "true");
    setUrlSearch("?debug=1");
    const metrics = computeSauceMetrics(IDEAL_MARGHERITA_SAUCE_FIXTURE);
    render(
      <SauceMetricsPanel
        metrics={metrics}
        shadowScore={scoreSauceAgainstReference(metrics, REFERENCE)}
        reference={REFERENCE}
      />,
    );
    expect(screen.queryByText("被覆")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Prototype Metrics/ }));
    expect(screen.getByText("被覆")).toBeInTheDocument();
  });
});

/**
 * Phase 4A-1B.1 Fix C (Production Prototype Metrics): the 🧪 Prototype Metrics toggle and its
 * raw/debug detail (量/被覆/均一性/はみ出し/ふち量, shadow-similarity numbers, per-piece
 * detail) requires both the project's Preview/Production SSOT, `VITE_PREVIEW_MODE`, and the
 * explicit `?debug=1` opt-in used by the other debug panels. The player-facing 広さ/均一さ/ふち
 * row (and the live message while painting) stays visible in both Production and Preview.
 */
describe("Production Prototype Metrics hiding (Phase 4A-1B.1 Fix C)", () => {
  it("Production (VITE_PREVIEW_MODE unset, the real production `vite build`'s value) never renders the Prototype Metrics toggle or its detail", () => {
    const metrics = computeSauceMetrics(IDEAL_MARGHERITA_SAUCE_FIXTURE);
    render(
      <SauceMetricsPanel
        metrics={metrics}
        shadowScore={scoreSauceAgainstReference(metrics, REFERENCE)}
        reference={REFERENCE}
      />,
    );
    expect(screen.queryByRole("button", { name: /Prototype Metrics/ })).not.toBeInTheDocument();
    expect(screen.queryByText("被覆")).not.toBeInTheDocument();
    expect(screen.queryByText("はみ出し")).not.toBeInTheDocument();
  });

  it("Preview (VITE_PREVIEW_MODE true) without ?debug=1 hides the Prototype Metrics toggle", () => {
    vi.stubEnv("VITE_PREVIEW_MODE", "true");
    const metrics = computeSauceMetrics(IDEAL_MARGHERITA_SAUCE_FIXTURE);
    render(
      <SauceMetricsPanel
        metrics={metrics}
        shadowScore={scoreSauceAgainstReference(metrics, REFERENCE)}
        reference={REFERENCE}
      />,
    );
    expect(screen.queryByRole("button", { name: /Prototype Metrics/ })).not.toBeInTheDocument();
  });

  it("Preview + ?debug=1 offers the Prototype Metrics toggle", () => {
    vi.stubEnv("VITE_PREVIEW_MODE", "true");
    setUrlSearch("?debug=1");
    const metrics = computeSauceMetrics(IDEAL_MARGHERITA_SAUCE_FIXTURE);
    render(
      <SauceMetricsPanel
        metrics={metrics}
        shadowScore={scoreSauceAgainstReference(metrics, REFERENCE)}
        reference={REFERENCE}
      />,
    );
    const toggle = screen.getByRole("button", { name: /Prototype Metrics/ });
    expect(toggle).toBeInTheDocument();
    // Issue #1134 (slice 40): the 🧪 toggle glyph is the flask UiIcon SVG, not a raw emoji.
    expect(toggle.querySelector('[data-ui-icon="flask"][aria-hidden="true"] svg')).not.toBeNull();
    expect(toggle.textContent).not.toContain("\u{1F9EA}");
  });

  it.each(["?debug=0", "?debug=true"])("Preview + %s hides the Prototype Metrics toggle", (search) => {
    vi.stubEnv("VITE_PREVIEW_MODE", "true");
    setUrlSearch(search);
    const metrics = computeSauceMetrics(IDEAL_MARGHERITA_SAUCE_FIXTURE);
    render(
      <SauceMetricsPanel
        metrics={metrics}
        shadowScore={scoreSauceAgainstReference(metrics, REFERENCE)}
        reference={REFERENCE}
      />,
    );
    expect(screen.queryByRole("button", { name: /Prototype Metrics/ })).not.toBeInTheDocument();
  });

  it("Production + ?debug=1 hides the Prototype Metrics toggle", () => {
    setUrlSearch("?debug=1");
    const metrics = computeSauceMetrics(IDEAL_MARGHERITA_SAUCE_FIXTURE);
    render(
      <SauceMetricsPanel
        metrics={metrics}
        shadowScore={scoreSauceAgainstReference(metrics, REFERENCE)}
        reference={REFERENCE}
      />,
    );
    expect(screen.queryByRole("button", { name: /Prototype Metrics/ })).not.toBeInTheDocument();
  });

  it("Production still shows the player-facing 広さ/均一さ/ふち tiers -- Fix C hides only the internal-numbers block", () => {
    const metrics = computeSauceMetrics(IDEAL_MARGHERITA_SAUCE_FIXTURE);
    const { container } = render(
      <SauceMetricsPanel
        metrics={metrics}
        shadowScore={scoreSauceAgainstReference(metrics, REFERENCE)}
        reference={REFERENCE}
      />,
    );
    const playerRow = container.querySelector(".sauce-metrics-panel__player-row");
    expect(playerRow).toBeInTheDocument();
    expect(playerRow).toHaveTextContent("広さ");
    expect(playerRow).toHaveTextContent("均一さ");
    expect(playerRow).toHaveTextContent("ふち");
  });
});
