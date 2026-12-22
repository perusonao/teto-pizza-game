import "@testing-library/jest-dom/vitest";
import { createRef } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { buildResultBreakdownSections } from "../logic/resultBreakdownSections";
import type { ScoreBreakdown } from "../logic/scoring";
import { ScoreBreakdownPanel } from "./ScoreBreakdownPanel";

afterEach(cleanup);

const SAMPLE_SCORE: ScoreBreakdown = {
  matchScore: 80,
  ingredientScore: 90,
  placementScore: 53,
  bakeScore: 100,
  total: 72,
  stars: 3,
};

describe("ScoreBreakdownPanel (Issue #956 PR-1)", () => {
  it("renders all 4 Scoring 2.0 axes from buildResultBreakdownSections in order with icons and no denominator", () => {
    const [total] = buildResultBreakdownSections({ score: SAMPLE_SCORE, sauceScore: 72 });
    const { container } = render(<ScoreBreakdownPanel bars={total.bars ?? []} notesJa={total.notesJa} />);

    const panel = screen.getByRole("region", { name: "点数の内訳" });
    expect(within(panel).getByText("点数の内訳")).toBeInTheDocument();
    expect(within(panel).getByText("各 100 点満点")).toBeInTheDocument();

    const rows = Array.from(container.querySelectorAll<HTMLLIElement>(".score-breakdown-panel__row"));
    expect(rows.map((r) => r.getAttribute("data-bar"))).toEqual(["sauce", "ingredients", "placement", "bake"]);

    // Owner decision O-10: keep current 2.0 labels (ソース / 具材の数 / 並べ方 / 焼き) and §6.1 icons (UiIcon SVGs, #1134).
    const expected = [
      { key: "sauce", icon: "tomato", label: "ソース", value: 72 },
      { key: "ingredients", icon: "pizza", label: "具材の数", value: 83 },
      { key: "placement", icon: "grid", label: "並べ方", value: 53 },
      { key: "bake", icon: "flame", label: "焼き", value: 100 },
    ];
    for (const [idx, item] of expected.entries()) {
      const row = rows[idx];
      const iconEl = row.querySelector(".score-breakdown-panel__icon");
      expect(iconEl).toHaveAttribute("aria-hidden", "true");
      expect(iconEl?.querySelector(`[data-ui-icon="${item.icon}"] svg`)).not.toBeNull();
      expect(iconEl?.textContent).toBe("");
      expect(row.querySelector(".score-breakdown-panel__label-text")).toHaveTextContent(item.label);

      const valueEl = screen.getByTestId(`score-breakdown-value-${item.key}`);
      expect(valueEl).toHaveTextContent(String(item.value));
      // Scoring 2.0 provisional display (§6.2): never render a denominator such as "/25pt" or "/100".
      expect(valueEl.textContent).not.toMatch(/\/|pt/i);

      const progressbar = within(row).getByRole("progressbar", { name: item.label });
      expect(progressbar).toHaveAttribute("aria-valuemin", "0");
      expect(progressbar).toHaveAttribute("aria-valuemax", "100");
      expect(progressbar).toHaveAttribute("aria-valuenow", String(item.value));
      const fill = progressbar.querySelector<HTMLDivElement>(".score-breakdown-panel__fill");
      expect(fill).toHaveStyle({ width: `${item.value}%` });
    }
  });

  it("renders dedicated UiIcon SVGs for dough, count, and layout axis keys too (#1134)", () => {
    const { container } = render(
      <ScoreBreakdownPanel
        bars={[
          { key: "dough", labelJa: "生地", value: 90 },
          { key: "count", labelJa: "具材の数", value: 80 },
          { key: "layout", labelJa: "レイアウト", value: 70 },
        ]}
      />,
    );
    const expected = [
      { key: "dough", icon: "dough" },
      { key: "count", icon: "pizza" },
      { key: "layout", icon: "grid" },
    ];
    for (const item of expected) {
      const row = container.querySelector(`[data-bar="${item.key}"]`);
      const iconEl = row?.querySelector(".score-breakdown-panel__icon");
      expect(iconEl).toHaveAttribute("aria-hidden", "true");
      expect(iconEl?.querySelector(`[data-ui-icon="${item.icon}"] svg`)).not.toBeNull();
      expect(iconEl?.textContent).toBe("");
    }
  });

  it("omits the ソース row cleanly when sauceScore is null (3 rows only, no placeholder 4th row)", () => {
    const [total] = buildResultBreakdownSections({ score: SAMPLE_SCORE, sauceScore: null });
    const { container } = render(<ScoreBreakdownPanel bars={total.bars ?? []} />);

    const rows = Array.from(container.querySelectorAll<HTMLLIElement>(".score-breakdown-panel__row"));
    expect(rows.map((r) => r.getAttribute("data-bar"))).toEqual(["ingredients", "placement", "bake"]);
    expect(screen.queryByText("ソース")).toBeNull();
  });

  it("renders quantityNoteJa (notesJa) at the bottom of the panel and omits the notes block when empty", () => {
    const [withNote] = buildResultBreakdownSections({
      score: SAMPLE_SCORE,
      sauceScore: 72,
      quantityNoteJa: "モッツァレラがお手本より少なめ",
    });
    const { rerender } = render(<ScoreBreakdownPanel bars={withNote.bars ?? []} notesJa={withNote.notesJa} />);
    const notesBlock = screen.getByTestId("score-breakdown-panel-notes");
    expect(notesBlock).toHaveTextContent("モッツァレラがお手本より少なめ");

    rerender(<ScoreBreakdownPanel bars={withNote.bars ?? []} notesJa={[]} />);
    expect(screen.queryByTestId("score-breakdown-panel-notes")).toBeNull();

    rerender(<ScoreBreakdownPanel bars={withNote.bars ?? []} notesJa={["   "]} />);
    expect(screen.queryByTestId("score-breakdown-panel-notes")).toBeNull();
  });

  it("shows the top-right 「📊 くわしく」 button only when onOpenDetails is provided, invokes it, and forwards ref", () => {
    const [total] = buildResultBreakdownSections({ score: SAMPLE_SCORE, sauceScore: 72 });
    const { rerender } = render(<ScoreBreakdownPanel bars={total.bars ?? []} />);
    expect(screen.queryByTestId("score-breakdown-panel-details-btn")).toBeNull();

    const onOpenDetails = vi.fn();
    const btnRef = createRef<HTMLButtonElement>();
    rerender(
      <ScoreBreakdownPanel
        bars={total.bars ?? []}
        onOpenDetails={onOpenDetails}
        detailsButtonRef={btnRef}
      />,
    );

    const btn = screen.getByRole("button", { name: /くわしく/ });
    expect(btn).toHaveAttribute("aria-haspopup", "dialog");
    expect(btnRef.current).toBe(btn);
    fireEvent.click(btn);
    expect(onOpenDetails).toHaveBeenCalledTimes(1);
  });

  it("clamps out-of-range and non-finite bar values safely to 0–100", () => {
    render(
      <ScoreBreakdownPanel
        bars={[
          { key: "sauce", labelJa: "ソース", value: -15 },
          { key: "ingredients", labelJa: "具材の数", value: 145 },
          { key: "placement", labelJa: "並べ方", value: Number.NaN },
          { key: "bake", labelJa: "焼き", value: 66.6 },
        ]}
      />,
    );

    expect(screen.getByTestId("score-breakdown-value-sauce")).toHaveTextContent("0");
    expect(screen.getByRole("progressbar", { name: "ソース" }).firstChild).toHaveStyle({ width: "0%" });

    expect(screen.getByTestId("score-breakdown-value-ingredients")).toHaveTextContent("100");
    expect(screen.getByRole("progressbar", { name: "具材の数" }).firstChild).toHaveStyle({ width: "100%" });

    expect(screen.getByTestId("score-breakdown-value-placement")).toHaveTextContent("0");
    expect(screen.getByRole("progressbar", { name: "並べ方" }).firstChild).toHaveStyle({ width: "0%" });

    expect(screen.getByTestId("score-breakdown-value-bake")).toHaveTextContent("67");
    expect(screen.getByRole("progressbar", { name: "焼き" }).firstChild).toHaveStyle({ width: "67%" });
  });

  it("supports custom subtitle (including omitting it with null), custom className, and unknown axis keys", () => {
    const { container } = render(
      <ScoreBreakdownPanel
        bars={[{ key: "custom", labelJa: "カスタム", value: 42 }]}
        subtitleJa={null}
        className="my-panel"
      />,
    );
    const panel = screen.getByTestId("score-breakdown-panel");
    expect(panel).toHaveClass("score-breakdown-panel", "my-panel");
    expect(screen.queryByText("各 100 点満点")).toBeNull();
    expect(container.querySelector(".score-breakdown-panel__icon")).toBeNull();
    expect(screen.getByText("カスタム")).toBeInTheDocument();
    expect(screen.getByTestId("score-breakdown-value-custom")).toHaveTextContent("42");
  });

  it("renders nothing when bars is empty", () => {
    const { container } = render(<ScoreBreakdownPanel bars={[]} notesJa={["ignored"]} onOpenDetails={vi.fn()} />);
    expect(container.firstChild).toBeNull();
  });
  it("renders a CUT deduction row as 「−N」 (0 for a clean cut) and marks the panel so its rows can be tightened", () => {
    const bars = [
      { key: "bake", labelJa: "焼き", value: 100, points: 20, maxPoints: 20 },
      { key: "cutDeduction", labelJa: "カット減点", value: 50, points: 5, maxPoints: 10, deduction: true },
    ];
    const { container, rerender } = render(<ScoreBreakdownPanel bars={bars} />);
    expect(screen.getByTestId("score-breakdown-value-cutDeduction")).toHaveTextContent("−5");
    expect(container.querySelector('[data-bar="cutDeduction"]')).toHaveClass("score-breakdown-panel__row--deduction");
    expect(screen.getByTestId("score-breakdown-panel")).toHaveClass("score-breakdown-panel--deduction");
    rerender(<ScoreBreakdownPanel bars={[bars[0], { ...bars[1], value: 0, points: 0 }]} />);
    expect(screen.getByTestId("score-breakdown-value-cutDeduction")).toHaveTextContent(/^0$/);
    rerender(<ScoreBreakdownPanel bars={[bars[0]]} />);
    expect(screen.getByTestId("score-breakdown-panel")).not.toHaveClass("score-breakdown-panel--deduction");
  });
});
