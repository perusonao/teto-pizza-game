import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import App from "./App";
import { SAVE_STORAGE_KEY } from "./state/persistence";
import { getSaveAttempts, resetSaveDiagnosticsForTests } from "./state/saveDiagnostics";
import { beginSaveSession, resetSaveSessionsForTests } from "./state/saveSession";

/**
 * Issue #1091 (#1089 案A): when ANOTHER tab changes the save, this page shows the existing stale-save notice at once (the browser's
 * `storage` event), instead of only at its next write. The decision stays the save session's (`checkSaveSession`): the event is a
 * prompt to look, not a verdict. Real App, real (jsdom) localStorage; "another tab" = writing the storage directly and dispatching
 * the `storage` event a browser would deliver to this page.
 */

const SAVED = {
  schemaVersion: 2,
  dex: [{ recipeId: "margherita", discovered: true, bestScore: 88, bestStars: 4, timesMade: 5 }],
  pitzBalance: 480,
  shopProgress: { reputation: 25, grantedMenuRecipeIds: ["margherita"] },
};

/** What another tab does: change the stored text, then the browser tells this page. */
function otherTabWrites(key: string | null, newValue: string | null) {
  const storage = window.localStorage;
  const oldValue = key === null ? null : storage.getItem(key);
  act(() => {
    if (key === null) storage.clear();
    else if (newValue === null) storage.removeItem(key);
    else storage.setItem(key, newValue);
    window.dispatchEvent(new StorageEvent("storage", { key, oldValue, newValue, storageArea: storage }));
  });
}

const notice = () => document.querySelector("[data-save-notice]");

beforeEach(() => {
  window.localStorage.clear();
  resetSaveSessionsForTests();
  resetSaveDiagnosticsForTests();
});
afterEach(() => {
  vi.restoreAllMocks();
  cleanup();
  window.localStorage.clear();
  resetSaveSessionsForTests();
  resetSaveDiagnosticsForTests();
});

describe("Issue #1091: another tab changed the save", () => {
  it("HOME shows the stale-save notice at once, and this page does not write over the other tab's save", () => {
    window.localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(SAVED));
    render(<App />);
    expect(notice()).toBeNull();

    const theirs = JSON.stringify({ ...SAVED, pitzBalance: 9999 });
    otherTabWrites(SAVE_STORAGE_KEY, theirs);

    const alert = screen.getByRole("alert");
    expect(alert).toHaveAttribute("data-save-notice", "stale-save");
    expect(within(alert).getByRole("button", { name: "再読み込み" })).toBeInTheDocument();
    expect(window.localStorage.getItem(SAVE_STORAGE_KEY)).toBe(theirs);
  });

  it("the save removed elsewhere (storage cleared) is reported too", () => {
    window.localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(SAVED));
    render(<App />);
    otherTabWrites(null, null);
    expect(notice()).toHaveAttribute("data-save-notice", "stale-save");
    expect(window.localStorage.getItem(SAVE_STORAGE_KEY)).toBeNull();
  });

  it("the same text written back is not a change: no notice, and this page keeps saving", async () => {
    window.localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(SAVED));
    render(<App />);
    const ours = window.localStorage.getItem(SAVE_STORAGE_KEY);
    otherTabWrites(SAVE_STORAGE_KEY, ours);
    expect(notice()).toBeNull();
  });

  it("another key changing is ignored", () => {
    window.localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(SAVED));
    render(<App />);
    otherTabWrites("some-other-key", "x");
    otherTabWrites("teto-pizza-preview-save-v1", JSON.stringify({ ...SAVED, pitzBalance: 1 }));
    expect(notice()).toBeNull();
  });

  it("a `storage` event for another storage area (sessionStorage) is ignored", () => {
    window.localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(SAVED));
    render(<App />);
    act(() => {
      window.dispatchEvent(
        new StorageEvent("storage", { key: SAVE_STORAGE_KEY, newValue: "x", storageArea: window.sessionStorage }),
      );
    });
    expect(notice()).toBeNull();
  });

  it("mid-round (GAME) the same notice shows before the bake commit", async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole("button", { name: /注文を受ける/ }));
    expect(screen.queryByTestId("home-tab-bar")).toBeNull();
    expect(notice()).toBeNull();

    otherTabWrites(SAVE_STORAGE_KEY, JSON.stringify({ ...SAVED, pitzBalance: 9999 }));

    const alert = screen.getByRole("alert");
    expect(alert).toHaveAttribute("data-save-notice", "stale-save");
    expect(within(alert).getByRole("button", { name: "再読み込み" })).toBeInTheDocument();
  });
});

describe("Issue #1100: startup migration reconciliation and diagnostics", () => {
  it("records storage-event in saveDiagnostics (metadata only, no save text) on a real external change", () => {
    window.localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(SAVED));
    render(<App />);
    const theirs = JSON.stringify({ ...SAVED, pitzBalance: 9999 });
    otherTabWrites(SAVE_STORAGE_KEY, theirs);

    expect(notice()).toHaveAttribute("data-save-notice", "stale-save");
    const last = getSaveAttempts().at(-1);
    expect(last).toMatchObject({ step: "storage-event", outcome: "blocked", reason: "stale-save", length: null });
    expect(JSON.stringify(getSaveAttempts())).not.toContain("9999");
    expect(JSON.stringify(getSaveAttempts())).not.toContain("pitzBalance");
  });

  it("ignores a storage event whose text equals this tab's exact deterministic startup migration (reputation 156 -> shopGrowth rank 4)", () => {
    const preMigration = JSON.stringify({
      schemaVersion: 2,
      dex: [{ recipeId: "margherita", discovered: true, bestScore: 92, bestStars: 5, timesMade: 12 }],
      pitzBalance: 2221,
      missionBest: {},
      shopProgress: { reputation: 156, grantedMenuRecipeIds: ["margherita"] },
    });
    window.localStorage.setItem(SAVE_STORAGE_KEY, preMigration);
    render(<App />);
    const migrated = window.localStorage.getItem(SAVE_STORAGE_KEY)!;
    expect(migrated).not.toBe(preMigration);

    // Simulate the concurrent race: this tab's session was still at `preMigration` when another tab wrote `migrated`.
    beginSaveSession(window.localStorage, { ok: true, raw: preMigration });
    otherTabWrites(SAVE_STORAGE_KEY, migrated);

    expect(notice()).toBeNull();
    expect(getSaveAttempts()).toHaveLength(0);
  });
});
