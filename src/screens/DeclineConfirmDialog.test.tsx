import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { DeclineConfirmDialog } from "./DeclineConfirmDialog";

afterEach(cleanup);

/**
 * 常連 1.0 — 断る確認ダイアログのフォーカス管理（PR-3 #1152 の Codex 指摘 P2）。開くと「やめる」へフォーカスが移り、
 * ボードの他の部分は inert、Tab はダイアログ内だけを巡回し、Escape は「やめる」。閉じると「断る」ボタンへ戻る。
 */
describe("DeclineConfirmDialog", () => {
  it("focuses やめる, makes the board inert, traps Tab, and cancels on Escape", async () => {
    const user = userEvent.setup();
    const onCancel = vi.fn();
    const onConfirm = vi.fn();
    render(
      <div className="order-board">
        <div data-testid="behind">
          <button type="button">ピザを作る</button>
        </div>
        <DeclineConfirmDialog messageJa="フミの注文を断りますか？（満足度は変わりません）" onCancel={onCancel} onConfirm={onConfirm} />
      </div>,
    );

    expect(screen.getByTestId("behind")).toHaveAttribute("inert");
    const dialog = screen.getByTestId("decline-dialog");
    expect(dialog).toHaveAttribute("aria-modal", "true");
    expect(dialog).toHaveTextContent("フミの注文を断りますか？");
    const cancel = within(dialog).getByRole("button", { name: "やめる" });
    const confirm = within(dialog).getByRole("button", { name: "断る" });
    expect(document.activeElement).toBe(cancel);

    await user.tab();
    expect(document.activeElement).toBe(confirm);
    await user.tab();
    expect(document.activeElement).toBe(cancel);
    await user.tab({ shift: true });
    expect(document.activeElement).toBe(confirm);

    await user.keyboard("{Escape}");
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it("restores focus to the 断る button that opened it and removes inert when closed", () => {
    const board = (open: boolean) => (
      <div className="order-board">
        <div data-testid="behind">
          <button type="button">断る</button>
        </div>
        {open && <DeclineConfirmDialog messageJa="確認" onCancel={vi.fn()} onConfirm={vi.fn()} />}
      </div>
    );
    const { rerender } = render(board(false));
    const opener = screen.getByRole("button", { name: "断る" });
    opener.focus();

    rerender(board(true));
    expect(screen.getByTestId("behind")).toHaveAttribute("inert");
    expect(document.activeElement).toBe(within(screen.getByTestId("decline-dialog")).getByRole("button", { name: "やめる" }));

    rerender(board(false));
    expect(screen.getByTestId("behind")).not.toHaveAttribute("inert");
    expect(document.activeElement).toBe(opener);
  });

  it("ignores Escape already consumed by another handler and prevents default on fresh Escape", () => {
    const onCancel = vi.fn();
    render(<DeclineConfirmDialog messageJa="確認" onCancel={onCancel} onConfirm={vi.fn()} />);

    const consumed = new KeyboardEvent("keydown", { key: "Escape", cancelable: true });
    consumed.preventDefault();
    window.dispatchEvent(consumed);
    expect(onCancel).not.toHaveBeenCalled();

    const fresh = new KeyboardEvent("keydown", { key: "Escape", cancelable: true });
    window.dispatchEvent(fresh);
    expect(fresh.defaultPrevented).toBe(true);
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it("does not steal focus back on unmount when focus has already moved outside the dialog", () => {
    const board = (open: boolean) => (
      <div>
        <button type="button">元のボタン</button>
        <button type="button">別の要素</button>
        {open && <DeclineConfirmDialog messageJa="確認" onCancel={vi.fn()} onConfirm={vi.fn()} />}
      </div>
    );
    const { rerender } = render(board(false));
    const opener = screen.getByRole("button", { name: "元のボタン" });
    const other = screen.getByRole("button", { name: "別の要素" });
    opener.focus();

    rerender(board(true));
    other.removeAttribute("inert");
    other.focus();
    expect(document.activeElement).toBe(other);

    rerender(board(false));
    expect(document.activeElement).toBe(other);
  });
});
