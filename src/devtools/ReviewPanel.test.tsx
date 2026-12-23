import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { SAVE_STORAGE_KEY, type StorageLike } from "../state/persistence";
import { inspectStoredSave } from "./apply";
import { productionCatalog } from "./editorCatalog";
import { createMemoryStorage } from "./memoryStorage";
import { ReviewPanel } from "./ReviewPanel";
import { freshEditableState } from "./stateModel";

const catalog = productionCatalog();
const finiteId = catalog.ingredients.find((i) => i.unlockCondition !== undefined)!.id;

afterEach(cleanup);

describe("ReviewPanel -- dedicated UiIcon SVG glyphs (#1134 slice 45)", () => {
  it("renders ban and warning UiIcon SVGs instead of raw ⛔ / ⚠ emoji in validation, orderChanged, and unreadable notices", () => {
    const base = freshEditableState();
    const draft = {
      ...base,
      pitzBalance: -1, // triggers validation error
      ownedIngredientIds: [...base.ownedIngredientIds, finiteId], // triggers orderChanged
      inventory: {
        // another finite ingredient not in ownedIngredientIds triggers validation warning
        [catalog.ingredients.find((i) => i.unlockCondition !== undefined && i.id !== finiteId)!.id]: 2,
      },
    };
    const storage = createMemoryStorage({ [SAVE_STORAGE_KEY]: "{not-json" });
    const inspection = inspectStoredSave(storage);

    render(
      <ReviewPanel
        storage={storage}
        catalog={catalog}
        base={base}
        draft={draft}
        inspection={inspection}
        originalBackupExists={false}
        onApplied={vi.fn()}
      />,
    );

    const warnGroup = screen.getByRole("group", { name: "警告" });
    expect(warnGroup.textContent).not.toContain("\u26D4");
    expect(warnGroup.textContent).not.toContain("\u26A0");

    // 2 ban icons: validation error (pitzBalance < 0) + unreadable save notice
    expect(warnGroup.querySelectorAll('[data-ui-icon="ban"][aria-hidden="true"] svg')).toHaveLength(2);
    // 2 warning icons: validation warning (inventory-not-owned) + orderChanged notice
    expect(warnGroup.querySelectorAll('[data-ui-icon="warning"][aria-hidden="true"] svg')).toHaveLength(2);

    expect(warnGroup.textContent).toContain("pitzBalance must be a finite non-negative number");
    expect(warnGroup.textContent).toContain("取得順を変えると、Research Entry の unlock fact（最後に取得した材料）が変わります。");
    expect(warnGroup.textContent).toContain("現在の save は JSON として読めません");
  });

  it("renders warning UiIcon SVG via IconText when apply fails and rollback also fails", async () => {
    const base = freshEditableState();
    const draft = { ...base, pitzBalance: base.pitzBalance + 50 };
    const inner = createMemoryStorage();
    let saveWrites = 0;
    const flakyStorage: StorageLike = {
      getItem: (k) => inner.getItem(k),
      setItem: (k, v) => {
        if (k === SAVE_STORAGE_KEY) {
          saveWrites += 1;
          if (saveWrites === 1) {
            // Leave a partial/different value before failing so rollback must restore original.
            inner.setItem(k, "partial");
          }
          throw new Error("storage-write-failed");
        }
        inner.setItem(k, v);
      },
      removeItem: (k) => {
        if (k === SAVE_STORAGE_KEY) {
          throw new Error("storage-remove-failed");
        }
        inner.removeItem(k);
      },
    };
    const user = userEvent.setup();
    const onApplied = vi.fn();

    render(
      <ReviewPanel
        storage={flakyStorage}
        catalog={catalog}
        base={base}
        draft={draft}
        inspection={inspectStoredSave(inner)}
        originalBackupExists={false}
        onApplied={onApplied}
      />,
    );

    await user.click(screen.getByRole("checkbox", { name: /上の変更内容と backup を確認しました/ }));
    await user.click(screen.getByRole("button", { name: "適用する" }));

    const status = screen.getByRole("status");
    expect(status.textContent).toContain("書き込みに失敗しました。");
    expect(status.textContent).toContain("元の save に戻せたか確認してください。");
    expect(status.textContent).not.toContain("\u26A0");
    expect(status.querySelector('[data-ui-icon="warning"][aria-hidden="true"] svg')).not.toBeNull();
    expect(onApplied).not.toHaveBeenCalled();
  });

  it("scopes .ui-icon sizing inside stateEditorShell.css since StateEditorShell does not import App.css", () => {
    const css = readFileSync(resolve(process.cwd(), "src/devtools/stateEditorShell.css"), "utf8");
    expect(css).toContain(".dse .ui-icon");
    expect(css).toContain(".dse .ui-icon--text");
  });
});
