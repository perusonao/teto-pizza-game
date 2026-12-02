import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { LeaveHomeConfirmDialog } from "./LeaveHomeConfirmDialog";

afterEach(cleanup);

describe("LeaveHomeConfirmDialog (Issue #939)", () => {
  it("renders unbaked copy, focuses 続ける safely, and fires onContinue / onConfirm", async () => {
    const user = userEvent.setup();
    const onContinue = vi.fn();
    const onConfirm = vi.fn();
    render(<LeaveHomeConfirmDialog baked={false} onContinue={onContinue} onConfirm={onConfirm} />);

    const dialog = screen.getByRole("alertdialog");
    expect(dialog).toHaveAttribute("aria-modal", "true");
    expect(dialog).toHaveAttribute("data-leave-kind", "unbaked");
    expect(dialog).toHaveTextContent("ピザ作りを中断してホームに戻りますか？");
    expect(dialog).toHaveTextContent("作りかけのピザは失われます。");

    const continueBtn = within(dialog).getByRole("button", { name: "続ける" });
    const leaveBtn = within(dialog).getByRole("button", { name: "ホームに戻る" });
    expect(document.activeElement).toBe(continueBtn);

    await user.click(continueBtn);
    expect(onContinue).toHaveBeenCalledTimes(1);
    expect(onConfirm).not.toHaveBeenCalled();

    await user.click(leaveBtn);
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it("renders the R8 baked copy when baked=true", () => {
    render(<LeaveHomeConfirmDialog baked onContinue={vi.fn()} onConfirm={vi.fn()} />);

    const dialog = screen.getByRole("alertdialog");
    expect(dialog).toHaveAttribute("data-leave-kind", "baked");
    expect(dialog).toHaveTextContent("ホームに戻りますか？");
    expect(dialog).toHaveTextContent(
      "焼き上がったピザは、いまの状態でそのまま完成としてピザ図鑑に登録されます（残りの工程は行われません）。",
    );
  });

  it("cancels on Escape, traps Tab focus inside the dialog, makes siblings inert, and ignores backdrop taps", async () => {
    const user = userEvent.setup();
    const onContinue = vi.fn();
    const onConfirm = vi.fn();
    render(
      <div className="app-frame">
        <div data-testid="behind">
          <button type="button">背景のボタン</button>
        </div>
        <LeaveHomeConfirmDialog baked={false} onContinue={onContinue} onConfirm={onConfirm} />
      </div>,
    );

    const behind = screen.getByTestId("behind");
    expect(behind).toHaveAttribute("inert");

    const dialog = screen.getByRole("alertdialog");
    const continueBtn = within(dialog).getByRole("button", { name: "続ける" });
    const leaveBtn = within(dialog).getByRole("button", { name: "ホームに戻る" });

    // Tab / Shift+Tab cycle strictly between the two buttons.
    expect(document.activeElement).toBe(continueBtn);
    await user.tab();
    expect(document.activeElement).toBe(leaveBtn);
    await user.tab();
    expect(document.activeElement).toBe(continueBtn);
    await user.tab({ shift: true });
    expect(document.activeElement).toBe(leaveBtn);

    // Backdrop tap does nothing (matches DinnerAbandonDialog / HeldJournalDiscardDialog),
    // and pressing Tab afterwards pulls focus right back into the dialog.
    await user.click(dialog);
    expect(onContinue).not.toHaveBeenCalled();
    expect(onConfirm).not.toHaveBeenCalled();
    await user.tab();
    expect(document.activeElement).toBe(continueBtn);

    // Escape cancels cleanly.
    await user.keyboard("{Escape}");
    expect(onContinue).toHaveBeenCalledTimes(1);
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it("removes inert and restores focus to the trigger when unmounted", async () => {
    const user = userEvent.setup();
    const { rerender } = render(
      <div className="app-frame">
        <div data-testid="behind">
          <button type="button">ホーム</button>
        </div>
      </div>,
    );
    const trigger = screen.getByRole("button", { name: "ホーム" });
    trigger.focus();
    expect(document.activeElement).toBe(trigger);

    rerender(
      <div className="app-frame">
        <div data-testid="behind">
          <button type="button">ホーム</button>
        </div>
        <LeaveHomeConfirmDialog baked={false} onContinue={vi.fn()} onConfirm={vi.fn()} />
      </div>,
    );
    expect(screen.getByTestId("behind")).toHaveAttribute("inert");
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "続ける" }));

    rerender(
      <div className="app-frame">
        <div data-testid="behind">
          <button type="button">ホーム</button>
        </div>
      </div>,
    );
    expect(screen.getByTestId("behind")).not.toHaveAttribute("inert");
    expect(document.activeElement).toBe(trigger);
    await user.keyboard("{Enter}");
  });
});
