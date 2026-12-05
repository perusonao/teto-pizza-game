import { expect, test, type Page } from "@playwright/test";
import { legacyStartupSave } from "../e2e/support/legacyStartupSave";
import { buildIdealSauceFixture, getReferencePizza } from "../src/data/referencePizza";
import { createInitialDoughShape } from "../src/logic/doughShape";

const SAVE_KEY = "teto-pizza-save-v1";
const PREVIEW_KEY = "teto-pizza-preview-progression-model";
const DEV_KEY = "teto.dev.progressionModel";

async function expectShopHome(page: Page) {
  await expect(page.getByRole("heading", { name: /てっちゃんのピザ屋さん/ })).toBeVisible();
  await expect(page.getByTestId("home-reputation")).toContainText("評判 0");
  await expect(page.getByRole("button", { name: /注文を受ける/ })).toBeVisible();
}

test("the production Web build opens under its default in a clean context", async ({ page }) => {
  await page.goto("./");
  await expectShopHome(page);
  await expect(page.getByLabel("Pitz残高 0")).toBeVisible();
  await page.getByRole("button", { name: /注文を受ける/ }).click();
  await expect(page.locator(".dialogue-area")).toBeVisible();
});

test("Phase 5 PR-2a: the production ?progression=legacy is ignored and nothing is remembered", async ({ page }) => {
  await page.goto("./?progression=legacy");
  await expectShopHome(page);
  await expect(page.getByLabel("Pitz残高 0")).toBeVisible();
  await page.goto("./");
  await expectShopHome(page);
  const keys = await page.evaluate(() => Object.keys(localStorage));
  expect(keys).not.toContain(PREVIEW_KEY);
  expect(keys).not.toContain(DEV_KEY);
});

test("production startup keeps the shared save and leaves the old remembered choices untouched (K2)", async ({ page }) => {
  await page.goto("icons/icon-16.png");
  await page.evaluate((entries) => {
    for (const [key, value] of Object.entries(entries)) localStorage.setItem(key, value);
  }, { [SAVE_KEY]: JSON.stringify(legacyStartupSave), [PREVIEW_KEY]: "legacy", [DEV_KEY]: "legacy" });

  for (const search of [
    "",
    "?progression=legacy",
    "",
    "?progression=shop",
    "?progression=",
    "?progression=unknown",
    "?progression=legacy&progression=shop",
    "?progression=shop&progression=legacy",
  ] as const) {
    await test.step(`load ${search || "(no query)"}`, async () => {
      await page.goto("about:blank");
      await page.goto(`./${search}`);
      await expectShopHome(page);
      await expect(page.getByLabel("Pitz残高 731")).toBeVisible();
      await expect(page.getByLabel("ピザ図鑑 メニュー 1 / 60")).toBeVisible();
      const stored = await page.evaluate(([saveKey, previewKey, devKey]) => ({
        save: JSON.parse(localStorage.getItem(saveKey) ?? "null"),
        preview: localStorage.getItem(previewKey),
        dev: localStorage.getItem(devKey),
      }), [SAVE_KEY, PREVIEW_KEY, DEV_KEY] as const);
      expect(stored.save).toMatchObject(legacyStartupSave);
      expect(stored.save.shopProgress).toBeUndefined();
      expect(stored.preview).toBe("legacy");
      expect(stored.dev).toBe("legacy");
    });
  }
});

test("production startup settles a shop-origin journal exactly once", async ({ page }) => {
  const reference = getReferencePizza("margherita")!;
  const save = {
    ...legacyStartupSave,
    shopProgress: {
      reputation: 39, grantedMenuRecipeIds: [], awaitingMenuRecipeIds: ["meat-lovers"], menuEntryPaidRecipeIds: [],
    },
    pendingRound: {
      v: 2, id: "prod-shop-order", status: "pending", kind: "GUIDED", originMode: "shop", recipeId: "margherita",
      bakeValue: 70, createdAt: 1,
      pizza: {
        doughShape: createInitialDoughShape(),
        sauceIds: ["tomato-sauce"],
        sauceOrigin: null,
        sauceDeposits: buildIdealSauceFixture(),
        toppings: reference.pieceGroups.flatMap((group, g) => group.positions.map((position, i) => ({
          ...position, id: `piece-${g}-${i}`, ingredientId: group.ingredientId,
        }))),
      },
    },
  };
  await page.goto("icons/icon-16.png");
  await page.evaluate(([key, raw]) => localStorage.setItem(key, raw), [SAVE_KEY, JSON.stringify(save)] as const);

  const readSave = () => page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? "null"), SAVE_KEY);
  const expected = {
    pitzBalance: 901,
    dex: [expect.objectContaining({ recipeId: "margherita", timesMade: 2 })],
    inventory: legacyStartupSave.inventory,
    discoveryHintPurchases: legacyStartupSave.discoveryHintPurchases,
    dinnerMissionRecords: legacyStartupSave.dinnerMissionRecords,
    shopProgress: { ...save.shopProgress, reputation: 50, menuEntryPaidRecipeIds: ["meat-lovers"] },
  };
  const notice = page.locator('[data-round-notice="settled"]');
  await page.goto("./");
  await expect(page.getByRole("button", { name: /注文を受ける/ })).toBeVisible();
  await expect(notice).toBeVisible();
  await expect.poll(readSave).toMatchObject({ ...expected, pendingRound: { originMode: "shop", status: "settled" } });

  await page.reload();
  await expect(notice).toBeVisible();
  expect(await readSave()).toMatchObject(expected);
  await notice.getByRole("button", { name: "確認した" }).click();
  await expect.poll(async () => (await readSave()).pendingRound).toBeUndefined();
  expect(await readSave()).toMatchObject(expected);
});

test("Phase 5 PR-2a (K4): a pending legacy-origin journal is held untouched and can be discarded", async ({ page }) => {
  const reference = getReferencePizza("margherita")!;
  const legacyJournal = {
    id: "prod-legacy-order", status: "pending", kind: "GUIDED", recipeId: "margherita", bakeValue: 70, createdAt: 1,
    pizza: {
      doughShape: createInitialDoughShape(),
      sauceIds: ["tomato-sauce"],
      sauceOrigin: null,
      sauceDeposits: buildIdealSauceFixture(),
      toppings: reference.pieceGroups.flatMap((group, g) => group.positions.map((position, i) => ({
        ...position, id: `piece-${g}-${i}`, ingredientId: group.ingredientId,
      }))),
    },
  };
  for (const [label, journal] of [
    ["v2 originMode legacy", { v: 2, originMode: "legacy", ...legacyJournal }],
    ["v1 (no origin)", { v: 1, ...legacyJournal }],
  ] as const) {
    await test.step(label, async () => {
      const raw = JSON.stringify({ ...legacyStartupSave, pendingRound: journal });
      await page.goto("icons/icon-16.png");
      await page.evaluate(([key, text]) => { localStorage.clear(); localStorage.setItem(key, text); }, [SAVE_KEY, raw] as const);
      await page.goto("./");
      await expectShopHome(page);
      const held = page.locator('[data-round-notice="held"]');
      await expect(held).toBeVisible();
      await expect(page.locator('[data-round-notice="settled"]')).toHaveCount(0);
      const stored = await page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? "null"), SAVE_KEY);
      expect(stored.pendingRound).toEqual(journal);
      expect(stored.pitzBalance).toBe(legacyStartupSave.pitzBalance);
      expect(stored.dex).toEqual(legacyStartupSave.dex);

      await page.reload();
      await expect(held).toBeVisible();
      await held.getByRole("button", { name: "この記録を退避して破棄…" }).click();
      for (const check of await page.locator("[data-held-discard-check]").all()) await check.check();
      await page.locator("[data-held-discard-confirm]").click();
      await expect(held).toHaveCount(0);
      const after = await page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? "null"), SAVE_KEY);
      expect(after.pendingRound).toBeUndefined();
      expect(after.pitzBalance).toBe(legacyStartupSave.pitzBalance);
      expect(after.dex).toEqual(legacyStartupSave.dex);
      expect(after.inventory).toEqual(legacyStartupSave.inventory);
    });
  }
});
