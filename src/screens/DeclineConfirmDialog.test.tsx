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
});
