import { beforeEach, describe, expect, it } from "vitest";
import { gameReducer } from "./gameReducer";
import { isRegularsEnabled } from "./regularsFlag";
import { isShopScaleEnabled } from "./shopScaleFlag";
import { isAdvancedOrdersEnabled } from "./advancedOrdersFlag";
import { persistProgress, SAVE_STORAGE_KEY } from "./persistence";
import { progressionSnapshotOf } from "./roundCommit";
import { resetSaveDiagnosticsForTests } from "./saveDiagnostics";
import { resetSaveSessionsForTests } from "./saveSession";
import { EMPTY_REGULARS_SAVE } from "./save/regularsSave";
import { EMPTY_ADVANCED_ORDERS_SAVE } from "./save/advancedOrdersSave";
import { starterStockOf } from "./starterPantry";
import { buildStartup } from "./startup";
import { memoryStorage } from "./testSupport/memoryStorage";

/**
 * 常連・店の規模の本番 ON 化（Owner 決定 2026-12-13）: フラグを固定せず本番の既定のまま、
 * `regulars` / `shopGrowth` / `shopSetup` を持たない既存セーブ（ON 化前のビルドが書いた形）が壊れずに移行されることを確かめる。
 * 上級注文のフラグは今回の対象外（OFF のまま）。
 */

type Root = Record<string, unknown>;
const NOW = Date.UTC(2026, 11, 14, 0, 0, 0);
const stored = (s: ReturnType<typeof memoryStorage>) => JSON.parse(s.getItem(SAVE_STORAGE_KEY) ?? "null") as Root;
const entry = (recipeId: string) => ({ recipeId, discovered: true, bestScore: 80, bestStars: 3, timesMade: 4 });
/** ON 化前のビルドが書いたセーブ: `regulars` / `shopGrowth` / `shopSetup` は無い。 */
const legacySave = (): Root => ({
  schemaVersion: 2,
  dex: ["margherita", "marinara", "funghi"].map(entry),
  pitzBalance: 480,
  ownedIngredientIds: ["tomato-sauce", "mozzarella", "basil"],
  missionBest: { "lunch-rush": 1234 },
  shopProgress: { reputation: 25, grantedMenuRecipeIds: ["margherita"] },
});
const storageWith = (root: Root) => memoryStorage({ [SAVE_STORAGE_KEY]: JSON.stringify(root) });

beforeEach(() => {
  resetSaveSessionsForTests();
  resetSaveDiagnosticsForTests();
});

describe("本番の既定: 常連・店の規模・上級注文はすべて ON", () => {
  it("isRegularsEnabled / isShopScaleEnabled は true、isAdvancedOrdersEnabled も true（Owner 決定 2026-12-14）", () => {
    expect(isRegularsEnabled()).toBe(true);
    expect(isShopScaleEnabled()).toBe(true);
    expect(isAdvancedOrdersEnabled()).toBe(true);
  });
});

describe("既存セーブ（regulars / shopGrowth 未保存）から ON への移行", () => {
  it("起動: 常連は空の状態、店の規模は有限スターターの初回配布＋お知らせ 1 回。既存の項目はそのまま", () => {
    const boot = buildStartup(storageWith(legacySave()), { now: NOW });
    const s = boot.state;
    expect(s.shopScaleEnabled).toBe(true);
    expect(s.regulars).toEqual(EMPTY_REGULARS_SAVE);
    expect(s.advancedOrders).toEqual(EMPTY_ADVANCED_ORDERS_SAVE);
    expect(boot.starterInitialGrantNotice).toBe(true);
    expect(starterStockOf(s.shopGrowth, "tomato-sauce")).toBe(10);
    expect(starterStockOf(s.shopGrowth, "mozzarella")).toBe(30);
    expect(starterStockOf(s.shopGrowth, "basil")).toBe(20);
    expect(s.shopGrowth).toMatchObject({ rank: 2, seededRank: 2 });
    expect(s.dex.map((d) => d.recipeId)).toEqual(["margherita", "marinara", "funghi"]);
    expect(s.pitzBalance).toBe(480);
    expect(s.shop.reputation).toBe(25);
    expect(s.phase).toBe("ORDER");
  });

  it("保存: キーと schemaVersion は同じ。常連・店の規模の項目が加わり、既存の項目は書き戻される", () => {
    const storage = storageWith(legacySave());
    const { state } = buildStartup(storage, { now: NOW });
    persistProgress(progressionSnapshotOf(state, undefined), storage);
    const root = stored(storage);
    expect(root.schemaVersion).toBe(2);
    expect(root.pitzBalance).toBe(480);
    expect(root.missionBest).toEqual({ "lunch-rush": 1234 });
    expect((root.dex as unknown[]).length).toBe(3);
    expect(root.shopGrowth).toBeDefined();
    expect(root).not.toHaveProperty("advancedOrders");
  });

  it("2 回目の起動: 初回配布のお知らせは出ず、スターターは配り直されない", () => {
    const storage = storageWith(legacySave());
    const first = buildStartup(storage, { now: NOW });
    persistProgress(progressionSnapshotOf(first.state, undefined), storage);
    resetSaveSessionsForTests();
    const second = buildStartup(storage, { now: NOW });
    expect(second.starterInitialGrantNotice).toBe(false);
    expect(starterStockOf(second.state.shopGrowth, "mozzarella")).toBe(30);
    expect(second.state.regulars).toEqual(EMPTY_REGULARS_SAVE);
  });

  it("注文ボードを開いて保存しても壊れず、リロードで同じ常連の状態に戻る", () => {
    const storage = storageWith(legacySave());
    const opened = gameReducer(buildStartup(storage, { now: NOW }).state, { type: "OPEN_ORDER_BOARD" });
    expect(opened.regulars).toBeDefined();
    persistProgress(progressionSnapshotOf(opened, undefined), storage);
    resetSaveSessionsForTests();
    const reloaded = buildStartup(storage, { now: NOW }).state;
    expect(reloaded.regulars).toEqual(opened.regulars);
    expect(reloaded.orderBoard).toEqual(opened.orderBoard);
  });

  it("読めない／新しいビルドの regulars・shopGrowth があっても起動できる（fail-soft）", () => {
    for (const extra of [{ regulars: "broken" }, { regulars: { v: 99, future: true } }, { shopGrowth: "broken" }, { shopGrowth: { v: 99 } }]) {
      const boot = buildStartup(storageWith({ ...legacySave(), ...extra }), { now: NOW });
      expect(boot.state.pitzBalance).toBe(480);
      expect(boot.state.dex).toHaveLength(3);
    }
  });

  it("新しいセーブ: 空の常連、お知らせなし、有限スターター", () => {
    const boot = buildStartup(memoryStorage(), { now: NOW });
    expect(boot.starterInitialGrantNotice).toBe(false);
    expect(boot.state.regulars).toEqual(EMPTY_REGULARS_SAVE);
    expect(starterStockOf(boot.state.shopGrowth, "tomato-sauce")).toBe(10);
  });
});

describe("ロールバック（フラグを戻す）: ON で保存した値は消えず、起動も壊れない", () => {
  it("両フラグ OFF で起動して保存しても、保存済みの regulars は元のまま", () => {
    const storage = storageWith(legacySave());
    const on = gameReducer(buildStartup(storage, { now: NOW }).state, { type: "OPEN_ORDER_BOARD" });
    persistProgress(progressionSnapshotOf(on, undefined), storage);
    const savedRegulars = stored(storage).regulars;
    resetSaveSessionsForTests();
    const off = buildStartup(storage, { now: NOW, shopScaleEnabled: false, regularsEnabled: false }).state;
    expect(off.regulars).toBeUndefined();
    expect(off.shopScaleEnabled).toBe(false);
    persistProgress(progressionSnapshotOf(gameReducer(off, { type: "OPEN_ORDER_BOARD" }), undefined), storage);
    expect(stored(storage).regulars).toEqual(savedRegulars);
  });
});
