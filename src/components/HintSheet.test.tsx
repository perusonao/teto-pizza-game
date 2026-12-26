import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { HintSheetView } from "../state/discoveryHint";
import { HintSheet } from "./HintSheet";

// Phase 5 PR-3 (K7): the Pitz hint purchase bodies are gone; the sheet is the research point hint board only.
function renderSheet(view: HintSheetView, shopBoard: null = null) {
  const onClose = vi.fn();
  const utils = render(<HintSheet view={view} shopHint={{ board: shopBoard }} onClose={onClose} />);
  return { ...utils, onClose };
}

afterEach(() => cleanup());

describe("HintSheet -- target view", () => {
  it("a target with no research point hints says so and sells nothing; focus lands on 閉じる", () => {
    renderSheet({ kind: "TARGET" });
    expect(screen.getByRole("dialog", { name: /ヒント/ })).toHaveAttribute("aria-modal", "true");
    expect(screen.getByText(/このピザのヒントは今は出せないよ/)).toBeInTheDocument();
    expect(screen.queryByText(/Pitz/)).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "閉じる" })).toHaveFocus();
  });

  it("closes from 閉じる, the backdrop and Escape -- not from a tap inside the sheet", () => {
    const { onClose, container } = renderSheet({ kind: "TARGET" });
    fireEvent.click(screen.getByRole("dialog"));
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "閉じる" }));
    fireEvent.click(container.querySelector(".hint-sheet__backdrop")!);
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(3);
  });

  it("closes on window Escape even when focus is outside the dialog, calls preventDefault, and respects defaultPrevented", () => {
    const { onClose } = renderSheet({ kind: "TARGET" });
    (document.activeElement as HTMLElement | null)?.blur();

    const prevented = new KeyboardEvent("keydown", { key: "Escape", cancelable: true, bubbles: true });
    prevented.preventDefault();
    fireEvent(window, prevented);
    expect(onClose).not.toHaveBeenCalled();

    const esc = new KeyboardEvent("keydown", { key: "Escape", cancelable: true, bubbles: true });
    fireEvent(window, esc);
    expect(esc.defaultPrevented).toBe(true);
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

describe("HintSheet -- empty states", () => {
  it.each([
    ["SHOP_NEW", /市場に入荷した材料/],
    ["REFILL", /材料が足りない/],
    ["COMPLETE", /メニュー開発コンプリート/],
  ] as const)("%s shows its message and no Pitz price", (kind, text) => {
    renderSheet({ kind });
    expect(screen.getByRole("dialog")).toHaveAttribute("data-hint-kind", kind);
    expect(screen.getByText(text)).toBeInTheDocument();
    expect(screen.queryByText(/Pitz/)).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "閉じる" })).toHaveFocus();
  });
});

describe("HintSheet -- research point balance", () => {
  it("shows the balance on a sheet without a target board, never on the board itself", () => {
    const { rerender } = render(<HintSheet view={{ kind: "CHOOSE_RESEARCH" }} shopHint={{ board: null }} researchPointBalance={4} onClose={vi.fn()} />);
    expect(screen.getByTestId("hint-research-points")).toHaveTextContent("研究ポイント 4");
    rerender(<HintSheet view={{ kind: "TARGET" }} shopHint={{ board: null }} researchPointBalance={4} onClose={vi.fn()} />);
    expect(screen.queryByTestId("hint-research-points")).toBeNull();
    rerender(<HintSheet view={{ kind: "CHOOSE_RESEARCH" }} shopHint={{ board: null }} researchPointBalance={null} onClose={vi.fn()} />);
    expect(screen.queryByTestId("hint-research-points")).toBeNull();
  });
});

describe("HintSheet -- researchDetails known-ingredient check icon (#1134)", () => {
  it("renders dedicated check SVG for exact known ingredients without plain ✓", () => {
    const { container } = render(
      <HintSheet
        view={{ kind: "TARGET" }}
        shopHint={{ board: null }}
        researchLabelJa="？？？ピザ（チキン）"
        researchDetails={{
          knownItems: [
            { kind: "exact", textJa: "チキンを使う" },
            { kind: "exact", textJa: "ジェノベーゼソースを使う" },
            { kind: "class", textJa: "野菜" },
            { kind: "other", textJa: "全部で4種類" },
          ],
          guidanceJa: "材料を足して試そう。",
        }}
        onClose={vi.fn()}
      />,
    );
    const details = container.querySelector("[data-hint-research-details]")!;
    expect(details).not.toBeNull();
    expect(details.textContent).toContain("わかっていること：");
    expect(details.textContent).toContain("チキンを使う");
    expect(details.textContent).toContain("ジェノベーゼソースを使う");
    expect(details.textContent).toContain("野菜");
    expect(details.textContent).toContain("全部で4種類");
    expect(details.textContent).not.toContain("✓");
    expect(details.textContent).not.toContain("△");
    expect(details.querySelectorAll('[data-hint-known-check] [data-ui-icon="check"] svg')).toHaveLength(2);
    expect(details.querySelectorAll('[data-hint-known-triangle][aria-hidden="true"] [data-ui-icon="triangle"] svg')).toHaveLength(1);
  });
});

describe("HintSheet -- CHOOSE_RESEARCH button search icon (#1134)", () => {
  it("renders dedicated search SVG on the choose-research button without raw 🔎 emoji", () => {
    const onChooseResearch = vi.fn();
    render(
      <HintSheet
        view={{ kind: "CHOOSE_RESEARCH" }}
        shopHint={{ board: null }}
        onChooseResearch={onChooseResearch}
        onClose={vi.fn()}
      />,
    );
    const button = screen.getByRole("button", { name: "研究するピザを選ぶ" });
    expect(button.textContent).toContain("研究するピザを選ぶ");
    expect(button.textContent).not.toContain("\u{1F50E}");
    expect(button.querySelector('[data-ui-icon="search"][aria-hidden="true"] svg')).not.toBeNull();
    fireEvent.click(button);
    expect(onChooseResearch).toHaveBeenCalledTimes(1);
  });
});
