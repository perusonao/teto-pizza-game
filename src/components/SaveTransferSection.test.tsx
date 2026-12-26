import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { SaveTransferSection } from "./SaveTransferSection";
import * as saveFileTransfer from "./saveFileTransfer";
import { SAVE_EXPORT_FORMAT, SAVE_EXPORT_FORMAT_VERSION } from "../state/saveExport";

const VALID_EXPORT_TEXT = JSON.stringify({
  format: SAVE_EXPORT_FORMAT,
  formatVersion: SAVE_EXPORT_FORMAT_VERSION,
  exportedAt: "2026-12-07T01:05:00Z",
  appBuild: "web",
  save: {
    schemaVersion: 2,
    dex: [{ recipeId: "margherita", discovered: true, bestScore: 90, bestStars: 5, timesMade: 3 }],
    pitzBalance: 500,
    shopProgress: { reputation: 30, grantedMenuRecipeIds: ["margherita"] },
  },
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("SaveTransferSection", () => {
  it("recovers from onImportSave rejection so the user can retry or cancel", async () => {
    const onImportSave = vi
      .fn()
      .mockRejectedValueOnce(new Error("boom"))
      .mockResolvedValueOnce({ ok: false, reason: "write-failed" as const });

    render(<SaveTransferSection onImportSave={onImportSave} />);

    // Open import dialog and paste valid export JSON
    fireEvent.click(screen.getByRole("button", { name: "データを読み込む…" }));
    fireEvent.change(screen.getByLabelText("セーブデータのテキスト"), { target: { value: VALID_EXPORT_TEXT } });
    fireEvent.click(screen.getByRole("button", { name: "この内容を確認する" }));

    // Acknowledge and confirm replacement (first call rejects)
    fireEvent.click(screen.getByRole("checkbox"));
    fireEvent.click(screen.getByRole("button", { name: "置き換える" }));

    // Must recover from rejection: show error, re-enable replace and cancel buttons
    expect(await screen.findByTestId("save-import-error")).toBeInTheDocument();
    const retryBtn = screen.getByRole("button", { name: "置き換える" });
    expect(retryBtn).not.toBeDisabled();
    expect(screen.getByRole("button", { name: "キャンセル" })).not.toBeDisabled();

    // Retry must actually call onImportSave again (importInFlight released)
    fireEvent.click(retryBtn);
    await waitFor(() => expect(onImportSave).toHaveBeenCalledTimes(2));
  });

  it("does not re-open the import dialog if a slow file read finishes after cancel", async () => {
    let resolveRead: (value: string | null) => void = () => {};
    vi.spyOn(saveFileTransfer, "readPickedFile").mockImplementation(
      () => new Promise<string | null>((resolve) => { resolveRead = resolve; }),
    );

    render(<SaveTransferSection onImportSave={vi.fn()} />);

    fireEvent.click(screen.getByRole("button", { name: "データを読み込む…" }));
    const fileInput = screen.getByTestId("save-import-file");
    fireEvent.change(fileInput, {
      target: { files: [new File([VALID_EXPORT_TEXT], "save.json", { type: "application/json" })] },
    });

    // User cancels while the file is still being read
    fireEvent.click(screen.getByRole("button", { name: "キャンセル" }));
    expect(screen.queryByTestId("save-import-dialog")).toBeNull();

    // Now the stale file read completes
    await act(async () => {
      resolveRead(VALID_EXPORT_TEXT);
      await Promise.resolve();
    });

    // Dialog must remain closed
    expect(screen.queryByTestId("save-import-dialog")).toBeNull();
  });
});
