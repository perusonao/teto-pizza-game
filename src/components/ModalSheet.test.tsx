import "@testing-library/jest-dom/vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ModalCloseButton } from "./ModalSheet";

afterEach(cleanup);

describe("ModalCloseButton (#1134)", () => {
  it("renders dedicated UiIcon close SVG without raw × text and preserves aria-label / data attributes", () => {
    const onClick = vi.fn();
    render(<ModalCloseButton onClick={onClick} className="dex-overlay__close dex-overlay__close--tap44" />);

    const btn = screen.getByRole("button", { name: "閉じる" });
    expect(btn).toHaveAttribute("aria-label", "閉じる");
    expect(btn).toHaveAttribute("data-modal-close", "x");
    expect(btn).toHaveClass("dex-overlay__close", "dex-overlay__close--tap44", "modal-close-x");
    expect(btn.textContent).toBe("閉じる");
    expect(btn.textContent).not.toContain("×");

    const icon = btn.querySelector('[data-ui-icon="close"]');
    expect(icon).not.toBeNull();
    expect(icon).toHaveAttribute("aria-hidden", "true");
    expect(icon?.querySelector("svg")).not.toBeNull();

    fireEvent.click(btn);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("supports custom accessible label", () => {
    render(<ModalCloseButton onClick={vi.fn()} label="シートを閉じる" />);
    const btn = screen.getByRole("button", { name: "シートを閉じる" });
    expect(btn).toHaveAttribute("aria-label", "シートを閉じる");
    expect(btn).toHaveAttribute("data-modal-close", "x");
    expect(btn.querySelector('[data-ui-icon="close"] svg')).not.toBeNull();
  });

  it("does not draw raw × via .modal-close-x::before in App.css", () => {
    const css = readFileSync(resolve(process.cwd(), "src/App.css"), "utf8");
    expect(css).not.toMatch(/\.modal-close-x::before\s*\{/);
  });
});
