import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { SauceRemainingGauge } from "./SauceRemainingGauge";

afterEach(cleanup);

describe("SauceRemainingGauge (#489 / #885)", () => {
  it("is a labelled meter reporting the remaining percentage without a visible number", () => {
    const { container } = render(<SauceRemainingGauge committedTotal={0.3} pendingTotal={0.2} />);
    const meter = screen.getByRole("meter");
    expect(meter).toHaveAttribute("aria-valuenow", "50");
    expect(meter).toHaveAttribute("aria-valuemin", "0");
    expect(meter).toHaveAttribute("aria-valuemax", "100");
    expect(container.textContent).toBe("ソース");
    expect(screen.queryByText("50%")).toBeNull();
  });
  it("is full at 100 and empty at 0 (clamped)", () => {
    const { rerender } = render(<SauceRemainingGauge committedTotal={0} pendingTotal={0} />);
    expect(screen.getByRole("meter")).toHaveAttribute("aria-valuenow", "100");
    rerender(<SauceRemainingGauge committedTotal={0.9} pendingTotal={0.9} />);
    expect(screen.getByRole("meter")).toHaveAttribute("aria-valuenow", "0");
    expect(screen.getByRole("meter")).toHaveAttribute("data-empty", "true");
  });

  it("takes the selected sauce's colour, without installing the old red fallback when none is given", () => {
    const { container, rerender } = render(<SauceRemainingGauge committedTotal={0.2} pendingTotal={0} color="#6b8e3d" />);
    expect(container.querySelector<HTMLElement>(".sauce-remaining-gauge")!.style.getPropertyValue("--sauce-gauge-color")).toBe("#6b8e3d");
    rerender(<SauceRemainingGauge committedTotal={0.2} pendingTotal={0} />);
    expect(container.querySelector<HTMLElement>(".sauce-remaining-gauge")!.style.getPropertyValue("--sauce-gauge-color")).toBe("");
  });

  it("an empty sauce and the pizza-wide limit look different: only the limit has the hatch and data-limit", () => {
    const { container, rerender } = render(<SauceRemainingGauge committedTotal={1} pendingTotal={0} />);
    expect(screen.getByRole("meter")).toHaveAttribute("data-empty", "true");
    expect(screen.getByRole("meter")).not.toHaveAttribute("data-limit");
    expect(container.querySelector(".sauce-remaining-gauge__cap")).toBeNull();
    rerender(<SauceRemainingGauge committedTotal={1} pendingTotal={0} capBlocked={0.6} />);
    expect(screen.getByRole("meter")).toHaveAttribute("data-limit", "total");
    expect(screen.getByRole("meter")).toHaveAttribute("aria-valuetext", "ピザ全体の上限に達しました");
    expect(container.querySelector<HTMLElement>(".sauce-remaining-gauge__cap")!.style.height).toBe("60%");
    expect(container.textContent).toBe("ソース");
  });

  it("a partly usable sauce with the cap in the way shows both the fill and the hatch", () => {
    const { container } = render(<SauceRemainingGauge committedTotal={0.8} pendingTotal={0} capBlocked={0.1} />);
    expect(screen.getByRole("meter")).toHaveAttribute("aria-valuenow", "20");
    expect(container.querySelector<HTMLElement>(".sauce-remaining-gauge__fill")!.style.height).toBe("20%");
    expect(container.querySelector<HTMLElement>(".sauce-remaining-gauge__cap")!.style.height).toBe("10%");
  });
});

describe("SauceRemainingGauge 適量ゾーン (#1104)", () => {
  it("marks the band where the amount scores in full, near the bottom, and flags when the fill is inside it", () => {
    const { container, rerender } = render(<SauceRemainingGauge committedTotal={0} pendingTotal={0} />);
    const zone = container.querySelector<HTMLElement>('[data-testid="sauce-gauge-zone"]');
    expect(zone).toBeInTheDocument();
    expect(zone!.style.bottom).toBe("0%");
    expect(zone!.style.height).toBe("16%"); // Reference quantity 0.92 +- 0.08
    expect(container.querySelector('[role="meter"]')).not.toHaveAttribute("data-in-zone");
    rerender(<SauceRemainingGauge committedTotal={0.9} pendingTotal={0} />);
    expect(container.querySelector('[role="meter"]')).toHaveAttribute("data-in-zone", "true");
  });

  it("lights up from the scored (inside-dough) quantity, not the dispensed amount (Codex review)", () => {
    const { container } = render(<SauceRemainingGauge committedTotal={0.9} pendingTotal={0} scoredQuantity={0.7} />);
    expect(container.querySelector('[role="meter"]')).not.toHaveAttribute("data-in-zone"); // 0.90 dispensed, only 0.70 scored
    const again = render(<SauceRemainingGauge committedTotal={0.9} pendingTotal={0} scoredQuantity={0.9} />);
    expect(again.container.querySelector('[role="meter"]')).toHaveAttribute("data-in-zone", "true");
  });
});
