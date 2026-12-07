import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import App from "./App";
import { SAVE_STORAGE_KEY } from "./state/persistence";
import { SAVE_EXPORT_FORMAT, SAVE_EXPORT_FORMAT_VERSION } from "./state/saveExport";
import { readQuarantine } from "./state/saveQuarantine";
import { resetSaveSessionsForTests } from "./state/saveSession";

/**
 * M2-4 (docs/design/TETO_SAVE-FORMAT_M2_DESIGN_2026-12-07.md §7): Settings > データの書き出し・読み込み through the real App (real
 * reducer, real localStorage). The reload is mocked as in ./App.fullGameReset.test.tsx. Also §7.3: Full Game Reset removes the three
 * M2 items with the save key.
 */

function mockReload() {
  const reload = vi.fn();
  Object.defineProperty(window, "location", { value: { ...window.location, reload }, writable: true });
  return reload;
}

const CURRENT = {
  schemaVersion: 2,
  dex: [{ recipeId: "margherita", discovered: true, bestScore: 88, bestStars: 4, timesMade: 5 }],
  pitzBalance: 480,
  shopProgress: { reputation: 25, grantedMenuRecipeIds: ["margherita"] },
  shopGrowth: { v: 1, rank: 2, seededRank: 2, expansionsPaid: {}, servedOrderRecipeIds: ["margherita"], lunchRushBestServed: 0 },
  regulars: { v: 1, byCustomer: {} },
  shopSetup: { v: 1, rev: 1 },
};
const IMPORTED = {
  schemaVersion: 2,
  dex: [
    { recipeId: "margherita", discovered: true, bestScore: 90, bestStars: 5, timesMade: 9 },
    { recipeId: "funghi", discovered: true, bestScore: 80, bestStars: 4, timesMade: 3 },
  ],
  pitzBalance: 1234,
  shopProgress: { reputation: 120, grantedMenuRecipeIds: ["margherita", "funghi"] },
};
const fileText = (save: unknown) =>
  JSON.stringify({ format: SAVE_EXPORT_FORMAT, formatVersion: SAVE_EXPORT_FORMAT_VERSION, exportedAt: "2026-12-07T01:05:00Z", appBuild: "web", save });

async function openTransfer(user: ReturnType<typeof userEvent.setup>) {
  await user.click(within(screen.getByTestId("home-tab-bar")).getByRole("button", { name: "設定" }));
  return screen.getByTestId("settings-save-transfer");
}

async function openImport(user: ReturnType<typeof userEvent.setup>) {
  const section = await openTransfer(user);
  await user.click(within(section).getByRole("button", { name: "データを読み込む…" }));
  return screen.getByTestId("save-import-dialog");
}

async function pick(user: ReturnType<typeof userEvent.setup>, text: string) {
  await user.upload(screen.getByTestId("save-import-file"), new File([text], "save.json", { type: "application/json" }));
}

beforeEach(() => {
  window.localStorage.clear();
  resetSaveSessionsForTests();
  window.localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(CURRENT));
});

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  vi.restoreAllMocks();
});

describe("export", () => {
  it("書き出す downloads the stored save as an export file", async () => {
    const user = userEvent.setup();
    const created: Blob[] = [];
    Object.assign(URL, { createObjectURL: vi.fn((blob: Blob) => (created.push(blob), "blob:save")), revokeObjectURL: vi.fn() });
    const clicked = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => undefined);
    render(<App />);
    const section = await openTransfer(user);
    await user.click(within(section).getByRole("button", { name: "データを書き出す" }));
    expect(clicked).toHaveBeenCalledTimes(1);
    const file = JSON.parse(await created[0].text());
    expect(file).toMatchObject({ format: "teto-pizza-export", formatVersion: 1, appBuild: "web" });
    expect(file.save).toEqual(JSON.parse(window.localStorage.getItem(SAVE_STORAGE_KEY)!));
    expect(await within(section).findByTestId("save-export-status")).toHaveTextContent(/^「teto-pizza-save-\d{8}-\d{4}\.json」を書き出しました。$/);
  });

  it("テキストをコピー puts the same export on the clipboard", async () => {
    const user = userEvent.setup();
    const writeText = vi.fn(async (_text: string) => undefined);
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    render(<App />);
    const section = await openTransfer(user);
    await user.click(within(section).getByRole("button", { name: "テキストをコピー" }));
    expect(JSON.parse(writeText.mock.calls[0][0]).save).toEqual(JSON.parse(window.localStorage.getItem(SAVE_STORAGE_KEY)!));
    expect(within(section).getByTestId("save-export-status")).toHaveTextContent("コピーしました");
  });
});

describe("import", () => {
  it("file -> summary -> acknowledgement -> 置き換える: the save is replaced, the old one kept, the page reloads once", async () => {
    const reload = mockReload();
    const user = userEvent.setup();
    render(<App />);
    const before = window.localStorage.getItem(SAVE_STORAGE_KEY)!;
    const dialog = await openImport(user);
    expect(dialog.querySelector("[role=alertdialog]")).toHaveAttribute("aria-modal", "true");
    await pick(user, fileText(IMPORTED));
    const summary = await screen.findByTestId("save-import-summary");
    expect(summary).toHaveTextContent("1,234");
    expect(summary).toHaveTextContent("120（職人）");
    expect(summary).toHaveTextContent("2 種類");
    const replace = within(dialog).getByRole("button", { name: "置き換える" });
    expect(replace).toBeDisabled();
    expect(window.localStorage.getItem(SAVE_STORAGE_KEY)).toBe(before);

    await user.click(within(dialog).getByLabelText("今のデータが置き換わることを理解しました"));
    fireEvent.click(replace);
    fireEvent.click(replace);
    await waitFor(() => expect(reload).toHaveBeenCalledTimes(1));
    expect(JSON.parse(window.localStorage.getItem(SAVE_STORAGE_KEY)!)).toEqual(IMPORTED);
    const held = readQuarantine(window.localStorage, "first", SAVE_STORAGE_KEY);
    expect(held.kind === "ok" && held.entry).toMatchObject({ kind: "replaced-by-import", raw: before });
  });

  it("a refused file says why and changes nothing (a newer build's save, not an export, broken JSON)", async () => {
    const reload = mockReload();
    const user = userEvent.setup();
    render(<App />);
    const before = window.localStorage.getItem(SAVE_STORAGE_KEY);
    await openImport(user);
    for (const [text, message] of [
      [fileText({ ...IMPORTED, schemaVersion: 3 }), "新しいバージョンのゲームで書き出したデータ"],
      [JSON.stringify({ hello: 1 }), "このゲームのセーブデータのファイルではありません"],
      ["{broken", "ファイルを読み込めませんでした"],
    ] as const) {
      await pick(user, text);
      const error = await screen.findByTestId("save-import-error");
      expect(error).toHaveTextContent(message);
      expect(error).toHaveTextContent("今のデータはそのままです");
    }
    expect(screen.queryByTestId("save-import-summary")).not.toBeInTheDocument();
    expect(window.localStorage.getItem(SAVE_STORAGE_KEY)).toBe(before);
    expect(reload).not.toHaveBeenCalled();
  });

  it("pasted text works like a file; キャンセル closes without changing anything", async () => {
    const reload = mockReload();
    const user = userEvent.setup();
    render(<App />);
    const before = window.localStorage.getItem(SAVE_STORAGE_KEY);
    const dialog = await openImport(user);
    fireEvent.change(within(dialog).getByLabelText("セーブデータのテキスト"), { target: { value: fileText(IMPORTED) } });
    await user.click(within(dialog).getByRole("button", { name: "この内容を確認する" }));
    expect(await screen.findByTestId("save-import-summary")).toHaveTextContent("1,234");
    await user.click(within(dialog).getByRole("button", { name: "キャンセル" }));
    expect(screen.queryByTestId("save-import-dialog")).not.toBeInTheDocument();
    expect(window.localStorage.getItem(SAVE_STORAGE_KEY)).toBe(before);
    expect(reload).not.toHaveBeenCalled();
  });

  it("a failed replacement shows the reason, keeps the dialog and the save, and does not reload", async () => {
    const reload = mockReload();
    const user = userEvent.setup();
    render(<App />);
    const before = window.localStorage.getItem(SAVE_STORAGE_KEY);
    const dialog = await openImport(user);
    await pick(user, fileText(IMPORTED));
    await screen.findByTestId("save-import-summary");
    await user.click(within(dialog).getByLabelText("今のデータが置き換わることを理解しました"));
    const setItem = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw Object.assign(new Error("full"), { name: "QuotaExceededError" });
    });
    await user.click(within(dialog).getByRole("button", { name: "置き換える" }));
    expect(await within(dialog).findByTestId("save-import-error")).toHaveTextContent("今のデータを退避できなかったため、置き換えませんでした");
    setItem.mockRestore();
    expect(window.localStorage.getItem(SAVE_STORAGE_KEY)).toBe(before);
    expect(reload).not.toHaveBeenCalled();
  });
});

describe("Full Game Reset (§7.3)", () => {
  it("removes the three M2 items with the save key", async () => {
    mockReload();
    const user = userEvent.setup();
    render(<App />);
    expect(JSON.parse(window.localStorage.getItem(SAVE_STORAGE_KEY)!)).toMatchObject({ regulars: {}, shopGrowth: {}, shopSetup: {} });
    await user.click(within(screen.getByTestId("home-tab-bar")).getByRole("button", { name: "設定" }));
    await user.click(screen.getByRole("button", { name: "ゲームデータをリセット" }));
    await user.click(screen.getByRole("button", { name: "最初からやり直す" }));
    expect(window.localStorage.getItem(SAVE_STORAGE_KEY)).toBeNull();
  });
});
