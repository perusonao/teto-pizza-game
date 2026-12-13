import { beforeEach, describe, expect, it, vi } from "vitest";
import { loadSave, SAVE_STORAGE_KEY, type StorageLike } from "./persistence";
import { resetSaveDiagnosticsForTests } from "./saveDiagnostics";
import { resetSaveSessionsForTests } from "./saveSession";
import { runShopExpansion, type ShopExpansionOptions } from "./shopExpansionCommit";
import { rankGrantId } from "./shopScaleGrants";
import { buildStartup } from "./startup";
import { memoryStorage } from "./testSupport/memoryStorage";


// 2026-12-13: 常連／店の規模は本番 ON。このテストは旧（OFF）経路の回帰として、両フラグを OFF に固定する。
vi.mock("./shopScaleFlag", () => import("../test/legacyShopScaleOff"));
vi.mock("./regularsFlag", () => import("../test/legacyRegularsOff"));

/**
 * 店の規模 P4（設計書 §6.2 原子性）: 拡張費・昇格・開店祝い（`inventory`・`ownedIngredientIds`・台帳 `grants`）は 1 回の書き込み。
 * 再読み込みしても台帳で一度きり。フラグ OFF の拡張は台帳も在庫も増やさない。
 */

const ACTIVE: ShopExpansionOptions = { promotionActive: true, conditionsMet: () => true };

function saved() {
  return {
    schemaVersion: 2,
    dex: [{ recipeId: "margherita", discovered: true, bestScore: 90, bestStars: 4, timesMade: 3 }],
    pitzBalance: 1000,
    shopProgress: { reputation: 45, grantedMenuRecipeIds: ["margherita"] },
    shopGrowth: { v: 1, rank: 2, seededRank: 2, promotionCutover: 1, expansionsPaid: {}, servedOrderRecipeIds: ["margherita"], lunchRushBestServed: 0 },
  };
}

function counted() {
  const base = memoryStorage({ [SAVE_STORAGE_KEY]: JSON.stringify(saved()) });
  const counter = { writes: 0 };
  const storage: StorageLike = {
    getItem: (k) => base.getItem(k),
    removeItem: (k) => base.removeItem(k),
    setItem: (k, v) => {
      if (k === SAVE_STORAGE_KEY) counter.writes += 1;
      base.setItem(k, v);
    },
  };
  return { storage, counter };
}

beforeEach(() => {
  resetSaveSessionsForTests();
  resetSaveDiagnosticsForTests();
});

describe("runShopExpansion + 開店祝い（P4）", () => {
  it("ON: 拡張費・昇格・支給（在庫・持っている材料・台帳）が 1 回の書き込みで、再読み込みしても残り、二重に渡らない", () => {
    const { storage, counter } = counted();
    const { state } = buildStartup(storage);
    const on = { ...state, shopScaleEnabled: true };
    const step = runShopExpansion(on, storage, ACTIVE);
    expect(step.status).toBe("committed");
    expect(counter.writes).toBe(1);
    const root = JSON.parse(storage.getItem(SAVE_STORAGE_KEY)!);
    expect(root.pitzBalance).toBeLessThan(1000);
    expect(root.shopGrowth.rank).toBe(3);
    expect(root.shopGrowth.grants).toContain(rankGrantId(3));
    const granted = Object.keys(root.inventory ?? {});
    expect(granted.length).toBeGreaterThan(0);
    for (const id of granted) expect(root.ownedIngredientIds ?? root.ownedIngredients ?? []).toContain(id);

    // 再読み込み: 台帳が残っているので、同じ拡張を重ねても何も渡さない（`already-expanded`）。
    const reloaded = loadSave(storage);
    expect(reloaded.shopGrowth?.grants).toContain(rankGrantId(3));
    // 古い画面（昇格前の state）からの再実行: 台帳と保存したランクで `already-expanded`。書き込みも支給も増えない。
    const stale = runShopExpansion(on, storage, ACTIVE);
    expect(stale.status).toBe("already-expanded");
    expect(counter.writes).toBe(1);
    expect(JSON.parse(storage.getItem(SAVE_STORAGE_KEY)!).inventory).toEqual(root.inventory);
  });

  it("OFF: 台帳も在庫も増えない（現行どおり）", () => {
    const { storage } = counted();
    const { state } = buildStartup(storage);
    const step = runShopExpansion({ ...state, shopScaleEnabled: false }, storage, ACTIVE);
    expect(step.status).toBe("committed");
    const root = JSON.parse(storage.getItem(SAVE_STORAGE_KEY)!);
    expect(root.shopGrowth.grants).toBeUndefined();
    expect(Object.keys(root.inventory ?? {})).toEqual([]);
  });
});
