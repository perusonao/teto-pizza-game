import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ShopPromotionConfirmDialog, ShopPromotionDialog } from "./ShopPromotionDialogs";

afterEach(cleanup);

function Harness({ busy = false, onCancel = () => {} }: { busy?: boolean; onCancel?: () => void }) {
  const [open, setOpen] = useState(false);
  return (
    <div>
      <div data-testid="behind">
        <button type="button" onClick={() => setOpen(true)}>
          昇格
        </button>
      </div>
      {open && (
        <ShopPromotionConfirmDialog
          targetRank={2}
          fee={800}
          busy={busy}
          onConfirm={() => {}}
          onCancel={() => {
            onCancel();
            setOpen(false);
          }}
        />
      )}
    </div>
  );
}

function openDialog(props: Parameters<typeof Harness>[0] = {}) {
  render(<Harness {...props} />);
  const opener = screen.getByRole("button", { name: "昇格" });
  opener.focus();
  fireEvent.click(opener);
  return opener;
}

describe("#1002: 昇格の確認ダイアログのキーボード操作", () => {
  it("開くと「やめる」にフォーカスし、背面は inert。Escape はやめると同じで、閉じたら元のボタンへ戻る", () => {
    const onCancel = vi.fn();
    const opener = openDialog({ onCancel });
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "やめる" }));
    expect(screen.getByTestId("behind").hasAttribute("inert")).toBe(true);

    fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId("shop-promotion-confirm")).toBeNull();
    expect(screen.getByTestId("behind").hasAttribute("inert")).toBe(false);
    expect(document.activeElement).toBe(opener);
  });

  it("処理中は Escape でやめない", () => {
    const onCancel = vi.fn();
    openDialog({ busy: true, onCancel });
    fireEvent.keyDown(window, { key: "Escape" });
    expect(onCancel).not.toHaveBeenCalled();
    expect(screen.queryByTestId("shop-promotion-confirm")).not.toBeNull();
  });
});

describe("ShopPromotionDialog: 昇格通知ダイアログの Escape 操作", () => {
  it("Escape キーで閉じ、背景クリックでは閉じない", () => {
    const onClose = vi.fn();
    render(<ShopPromotionDialog targetRank={3} stageOpening={null} bonusPitz={0} reputationGained={0} onClose={onClose} />);
    const backdrop = screen.getByTestId("shop-promotion-dialog");
    expect(backdrop.getAttribute("data-modal-kind")).toBe("info");

    fireEvent.click(backdrop);
    expect(onClose).not.toHaveBeenCalled();

    fireEvent.keyDown(window, { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
