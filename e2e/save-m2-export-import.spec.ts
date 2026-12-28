import { readFile } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";

/**
 * M2-4 (docs/design/TETO_SAVE-FORMAT_M2_DESIGN_2026-12-07.md §7.1 / §7.2, M-11): Settings > データの書き出し・読み込み in a real browser.
 * Export downloads the stored save verbatim; importing a changed copy replaces the save after a confirmation, keeps the old one in the
 * quarantine, reloads into the imported progress and says the old save is kept; a newer build's file is refused and changes nothing.
 */

const SAVE_KEY = "teto-pizza-save-v1";
const SAVE = {
  schemaVersion: 2,
  dex: [
    { recipeId: "margherita", discovered: true, bestScore: 88, bestStars: 3, timesMade: 3 },
    { recipeId: "funghi", discovered: true, bestScore: 76, bestStars: 2, timesMade: 1 },
  ],
  pitzBalance: 480,
  ownedIngredientIds: ["tomato-sauce", "mozzarella", "basil"],
  inventory: {},
  missionBest: {},
  shopProgress: { reputation: 25, grantedMenuRecipeIds: [] },
  futureFeature: { kept: true },
};

async function openSettings(page: Page) {
  await page.goto("icons/icon-16.png");
  await page.evaluate(([key, value]) => {
    localStorage.clear();
    localStorage.setItem(key, value);
  }, [SAVE_KEY, JSON.stringify(SAVE)] as const);
  await page.goto("/");
  await page.getByTestId("home-tab-bar").getByRole("button", { name: "設定" }).click();
  return page.getByTestId("settings-save-transfer");
}

const stored = (page: Page) => page.evaluate((key) => localStorage.getItem(key), SAVE_KEY);

test("export -> import a changed copy -> reload into it, the old save kept", async ({ page }, testInfo) => {
  const section = await openSettings(page);
  const [download] = await Promise.all([page.waitForEvent("download"), section.getByRole("button", { name: "データを書き出す" }).click()]);
  expect(download.suggestedFilename()).toMatch(/^teto-pizza-save-\d{8}-\d{4}\.json$/);
  const exported = JSON.parse(await readFile((await download.path())!, "utf8"));
  const before = await stored(page);
  expect(exported).toMatchObject({ format: "teto-pizza-export", formatVersion: 1 });
  expect(exported.save).toEqual(JSON.parse(before!));
  expect(exported.save.futureFeature).toEqual({ kept: true });
  await expect(section.getByTestId("save-export-status")).toContainText("を書き出しました");

  const changed = { ...exported, save: { ...exported.save, pitzBalance: 1234, shopProgress: { ...exported.save.shopProgress, reputation: 120 } } };
  const file = testInfo.outputPath("changed.json");
  await import("node:fs/promises").then((fs) => fs.writeFile(file, JSON.stringify(changed)));

  await section.getByRole("button", { name: "データを読み込む…" }).click();
  const dialog = page.getByTestId("save-import-dialog");
  await dialog.getByTestId("save-import-file").setInputFiles(file);
  const summary = dialog.getByTestId("save-import-summary");
  await expect(summary).toContainText("1,234");
  // #1002: the summary shows the rank the load will give (the saved one), not the reputation's own rank (120 = 職人).
  await expect(summary).toContainText("120（駆け出し）");
  await expect(dialog.getByRole("button", { name: "置き換える" })).toBeDisabled();
  expect(await stored(page)).toBe(before);

  await dialog.getByLabel("今のデータが置き換わることを理解しました").check();
  await Promise.all([page.waitForEvent("load"), dialog.getByRole("button", { name: "置き換える" }).click()]);
  await expect(page.getByTestId("home-tab-bar")).toBeVisible();
  await expect(page.getByText("駆け出し（屋台）")).toBeVisible();
  await expect(page.locator("[data-save-notice=backup-kept]")).toContainText("読み込んだデータに置き換えました");
  const after = JSON.parse((await stored(page))!);
  expect(after.pitzBalance).toBe(1234);
  expect(after.shopProgress.reputation).toBe(120);
  expect(after.futureFeature).toEqual({ kept: true });
  const backup = await page.evaluate((key) => JSON.parse(localStorage.getItem(`${key}.quarantine-v1.first`) ?? "null"), SAVE_KEY);
  expect(backup).toMatchObject({ kind: "replaced-by-import" });
  expect(JSON.parse(backup.raw)).toEqual(JSON.parse(before!));
});

test("a newer build's file is refused and nothing changes", async ({ page }, testInfo) => {
  const section = await openSettings(page);
  const before = await stored(page);
  const file = testInfo.outputPath("newer.json");
  const newer = { format: "teto-pizza-export", formatVersion: 1, exportedAt: "2026-12-07T01:05:00Z", appBuild: "web", save: { ...SAVE, schemaVersion: 3 } };
  await import("node:fs/promises").then((fs) => fs.writeFile(file, JSON.stringify(newer)));
  await section.getByRole("button", { name: "データを読み込む…" }).click();
  const dialog = page.getByTestId("save-import-dialog");
  await dialog.getByTestId("save-import-file").setInputFiles(file);
  await expect(dialog.getByTestId("save-import-error")).toContainText("新しいバージョンのゲームで書き出したデータ");
  await expect(dialog.getByTestId("save-import-summary")).toHaveCount(0);
  await dialog.getByRole("button", { name: "キャンセル" }).click();
  await expect(dialog).toHaveCount(0);
  expect(await stored(page)).toBe(before);
});
