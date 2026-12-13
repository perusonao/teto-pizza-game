import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { ReferencePreview } from "./ReferencePreview";
import { getReferencePizza } from "../data/referencePizza";

/** 上級注文 1.0 PR-3（記憶注文・設計書 §9.2）: 見本ポップオーバーの「覚える」画面。通常は従来どおり閉じられる。 */
afterEach(cleanup);

const REF = getReferencePizza("margherita")!;
const memorize = () => ({ noteJa: "記憶注文：この見本は調理中は見られないよ", startLabelJa: "覚えたら始める", onStart: vi.fn() });

describe("ReferencePreview memorize mode", () => {
  it("shows the note and the start button, no close button, and only the start button ends it", () => {
    const m = memorize();
    const onOpenChange = vi.fn();
    render(<ReferencePreview reference={REF} recipeNameJa="マルゲリータ" isOpen onOpenChange={onOpenChange} renderTrigger={false} memorize={m} />);
    expect(screen.getByTestId("memorize-note")).toHaveTextContent("記憶注文");
    expect(screen.queryByRole("button", { name: /閉じる/ })).toBeNull();
    fireEvent.click(document.querySelector(".reference-preview__backdrop")!);
    fireEvent.keyDown(window, { key: "Escape" });
    expect(onOpenChange).not.toHaveBeenCalled();
    fireEvent.click(screen.getByTestId("memorize-start"));
    expect(m.onStart).toHaveBeenCalledTimes(1);
  });

  it("PR-5: the Teto line shows under the note only when given", () => {
    const withTeto = { ...memorize(), tetoJa: "見本はいったんしまっておくね。いまのうちに、よく見て覚えておこう" };
    render(<ReferencePreview reference={REF} recipeNameJa="マルゲリータ" isOpen onOpenChange={vi.fn()} renderTrigger={false} memorize={withTeto} />);
    expect(screen.getByTestId("memorize-teto")).toHaveTextContent("見本はいったんしまっておくね");
    cleanup();
    render(<ReferencePreview reference={REF} recipeNameJa="マルゲリータ" isOpen onOpenChange={vi.fn()} renderTrigger={false} memorize={memorize()} />);
    expect(screen.queryByTestId("memorize-teto")).toBeNull();
  });

  it("without memorize it behaves as before: close button, backdrop and Escape close it; no start button", () => {
    const onOpenChange = vi.fn();
    render(<ReferencePreview reference={REF} recipeNameJa="マルゲリータ" isOpen onOpenChange={onOpenChange} renderTrigger={false} />);
    expect(screen.queryByTestId("memorize-start")).toBeNull();
    expect(screen.queryByTestId("memorize-note")).toBeNull();
    fireEvent.click(document.querySelector(".reference-preview__backdrop")!);
    expect(onOpenChange).toHaveBeenLastCalledWith(false);
    fireEvent.keyDown(window, { key: "Escape" });
    expect(onOpenChange).toHaveBeenCalledTimes(2);
    expect(screen.getByRole("button", { name: /閉じる/ })).toBeInTheDocument();
  });
});
