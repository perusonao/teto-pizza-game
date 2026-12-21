import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render } from "@testing-library/react";
import { Dough2Gauge } from "./Dough2Gauge";
import { dough2ReadoutStore, resetDough2SessionForTests } from "../../logic/dough2/dough2Session";
import { t } from "../../i18n";

afterEach(() => {
  cleanup();
  resetDough2SessionForTests();
});

describe("Dough2Gauge (Issue #1134)", () => {
  it("renders nothing when the readout store is inactive", () => {
    const { container } = render(<Dough2Gauge />);
    expect(container.querySelector('[data-testid="dough2-gauge"]')).toBeNull();
  });

  it("renders dedicated UiIcon arrowUp SVG without raw ↑ when roundnessUp is true, preserving aria-label and data attributes", () => {
    dough2ReadoutStore.set({
      active: true,
      square: false,
      size: 0.7,
      roundness: 0.85,
      gathering: false,
      roundnessUp: true,
      holding: false,
    });

    const { container } = render(<Dough2Gauge />);
    const gauge = container.querySelector('[data-testid="dough2-gauge"]');
    expect(gauge).not.toBeNull();

    const upItem = container.querySelector('[data-up="true"]');
    expect(upItem).not.toBeNull();
    expect(upItem?.getAttribute("data-live")).toBe("true");

    const upBadge = container.querySelector(".dough2-gauge__up");
    expect(upBadge).not.toBeNull();
    expect(upBadge?.getAttribute("aria-label")).toBe(t("referencePreview.gauge.improved"));
    expect(upBadge?.textContent ?? "").not.toContain("↑");

    const icon = upBadge?.querySelector('[data-ui-icon="arrowUp"]');
    expect(icon).not.toBeNull();
    expect(icon?.getAttribute("aria-hidden")).toBe("true");
    expect(icon?.querySelector("svg")).not.toBeNull();
  });

  it("omits the up badge and data-up attribute when roundnessUp is false", () => {
    dough2ReadoutStore.set({
      active: true,
      square: false,
      size: 0.7,
      roundness: 0.6,
      gathering: false,
      roundnessUp: false,
      holding: false,
    });

    const { container } = render(<Dough2Gauge />);
    expect(container.querySelector('[data-testid="dough2-gauge"]')).not.toBeNull();
    expect(container.querySelector(".dough2-gauge__up")).toBeNull();
    expect(container.querySelector('[data-up="true"]')).toBeNull();
  });
});
