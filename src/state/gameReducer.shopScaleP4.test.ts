import { describe, expect, it } from "vitest";

import { STARTER_INGREDIENT_IDS, getIngredient } from "../data/ingredients";
import { MATERIAL_MID_STAGE_ARRIVALS } from "../data/menuCatalog";
import { materialK, packQuantity } from "../logic/materialShop";
import { activeProgressionModel } from "../logic/progression/progressionModel";
import { EMPTY_SHOP_PROGRESS } from "../logic/progression/shopProgress";
import type { DexEntry } from "./dex";
import { createInitialGameState, gameReducer, type GameState } from "./gameReducer";
import { DEFAULT_SHOP_GROWTH_SAVE, type ShopGrowthSaveState } from "./save/shopGrowthSave";
import { settlePendingRound } from "./pendingRoundSettle";
import { fugazzaAtBake } from "./testSupport/r8Harness";
import { MID_STAGE_GRANT_ID, OPENING_GRANT_PIZZAS, applyOpeningGrant, midStageArrivalIds, openingGrantUnits, rankGrantId } from "./shopScaleGrants";

/**
 * 店の規模 P4（設計書 §4.2 (a)・§3.1・§6.2・C-5）: 拡張（昇格）の開店祝い・増えた枠の知らせ・評判 275 の途中入荷の支給。
 * すべて `shopScaleEnabled`（`SHOP_SCALE_ENABLED`、既定 OFF）のときだけ。OFF は現行どおり。
 */

const MID_IDS = MATERIAL_MID_STAGE_ARRIVALS.flatMap((a) => a.ingredientIds);

function fresh(opts: { dexIds?: string[]; rank: number; reputation: number; pitz?: number; scale: boolean; grants?: string[]; owned?: readonly string[] }): GameState {
  const growth: ShopGrowthSaveState = { ...DEFAULT_SHOP_GROWTH_SAVE, rank: opts.rank, ...(opts.grants ? { grants: opts.grants } : {}) };
  const dex: DexEntry[] = (opts.dexIds ?? ["margherita"]).map((recipeId) => ({ recipeId, discovered: true, bestScore: 10, bestStars: 1, timesMade: 1 })) as DexEntry[];
  const shop = { ...EMPTY_SHOP_PROGRESS, reputation: opts.reputation };
  const owned = opts.owned ?? STARTER_INGREDIENT_IDS;
  const unlocked = activeProgressionModel().resolveEntitlement({
    dex,
    ownedIngredientIds: owned,
    unlockedForShopIngredientIds: [],
    inventory: {},
    shop,
    shopGrowth: growth,
  }).unlockedForShopIngredientIds;
  const s = createInitialGameState(dex, owned, opts.pitz ?? 5000, {}, [], unlocked, {}, {}, undefined, [], {}, shop, null, growth);
  return { ...s, shopScaleEnabled: opts.scale };
}

const expand = (s: GameState, targetRank: number) => gameReducer(s, { type: "EXPAND_SHOP", targetRank });

describe("P4 開店祝い（拡張で開いた材料への支給）", () => {
  it("ON: 一人前への拡張で、開いた非スターター材料にピザ 3 枚分（k×3 個／ソースは 3 回分）を 1 回の遷移で渡す", () => {
    const before = fresh({ rank: 2, reputation: 45, scale: true });
    const after = expand(before, 3);
    const notice = after.lastShopExpansion!;
    expect(notice.openingGrant?.pizzas).toBe(OPENING_GRANT_PIZZAS);
    expect(notice.newMaterialIds.length).toBeGreaterThan(0);
    // 支給した材料 = 新しく開いた有限の材料。
    expect(notice.openingGrant!.items.map((i) => i.ingredientId).sort()).toEqual(
      notice.newMaterialIds.filter((id) => getIngredient(id)?.unlockCondition).sort(),
    );
    for (const item of notice.openingGrant!.items) {
      expect(item.units).toBe(openingGrantUnits(item.ingredientId));
      expect(item.units).toBeGreaterThan(0);
      expect(after.inventory[item.ingredientId]).toBe(item.units);
      expect(after.ownedIngredientIds).toContain(item.ingredientId);
    }
    expect(after.shopGrowth?.grants).toContain(rankGrantId(3));
    // 拡張費は 300（開店祝いは Pitz を動かさない）。
    expect(after.pitzBalance).toBe(5000 - 300 + notice.bonusPitz);
    // スターターのキーは inventory に入れない（M-1）。
    for (const id of STARTER_INGREDIENT_IDS) expect(after.inventory).not.toHaveProperty(id);
  });

  it("1 種あたりの量は 市場のパック（ピザ 10 枚分）の 3/10 = k×3", () => {
    const ids = [...midStageArrivalIds()];
    for (const id of ids) {
      expect(openingGrantUnits(id)).toBe(materialK(id) * OPENING_GRANT_PIZZAS);
      expect(openingGrantUnits(id)).toBe((packQuantity(id) * 3) / 10);
    }
  });

  it("枠が増えた知らせ（メニュー 8→16・仕入れ 10→20）を付ける", () => {
    const after = expand(fresh({ rank: 2, reputation: 45, scale: true }), 3);
    expect(after.lastShopExpansion?.slotGain).toEqual({ menu: { from: 8, to: 16 }, supply: { from: 10, to: 20 } });
  });

  it("一度きり: 台帳に rank-3 があれば何も渡さない（在庫は増えず、台帳も増えない）", () => {
    const before = fresh({ rank: 2, reputation: 45, scale: true, grants: [rankGrantId(3)] });
    const after = expand(before, 3);
    expect(after.inventory).toEqual(before.inventory);
    expect(after.shopGrowth?.grants).toEqual([rankGrantId(3)]);
    expect(after.lastShopExpansion?.openingGrant?.items).toEqual([]);
  });

  it("同じ拡張の再実行（同じランクへ）は同じ state を返し、二重に渡さない", () => {
    const once = expand(fresh({ rank: 2, reputation: 45, scale: true }), 3);
    expect(expand(once, 3)).toBe(once);
  });

  it("OFF（既定）: 現行どおり。支給も枠の知らせも台帳の書き込みも無い", () => {
    const before = fresh({ rank: 2, reputation: 45, scale: false });
    const after = expand(before, 3);
    expect(after.inventory).toEqual(before.inventory);
    expect(after.ownedIngredientIds).toEqual(before.ownedIngredientIds);
    expect(after.shopGrowth?.grants).toBeUndefined();
    expect(after.lastShopExpansion?.openingGrant).toBeUndefined();
    expect(after.lastShopExpansion?.slotGain).toBeUndefined();
  });

  it("すでに持っている在庫には足す（置き換えない）", () => {
    const base = fresh({ rank: 2, reputation: 45, scale: true });
    const probe = expand(base, 3).lastShopExpansion!.openingGrant!.items[0];
    const withStock: GameState = { ...base, inventory: { [probe.ingredientId]: 7 } };
    const after = expand(withStock, 3);
    expect(after.inventory[probe.ingredientId]).toBe(7 + probe.units);
  });
});

describe("P4 評判 275 の途中入荷（C-5）", () => {
  it("達人に昇格済み（rank 5）で、評判が 275 を超えた遷移で開店祝いを渡し、台帳 mid-275 に載せる", () => {
    const base = fresh({ rank: 5, reputation: 274, scale: true });
    const midOwnedBefore = MID_IDS.filter((id) => base.unlockedForShopIngredientIds.includes(id));
    expect(midOwnedBefore).toEqual([]);
    // 実際の遷移: 評判が 275 に届く提供の結果。
    const atResult = {
      ...base,
      phase: "RESULT",
      score: { total: 95, stars: 5, matchScore: 95, ingredientScore: 95, placementScore: 95, bakeScore: 95 },
      completion: { status: "PASS" },
      cookingTiming: { startedAt: 0, pausedAt: null, accumulatedPauseMs: 0, completedMs: 30_000 },
    } as GameState;
    const settled = gameReducer(atResult, { type: "REGISTER_TO_DEX" });
    expect(settled.shop.reputation).toBeGreaterThanOrEqual(275);
    expect(settled.shopGrowth?.grants).toContain(MID_STAGE_GRANT_ID);
    expect(settled.lastMidStageGrant?.items.length).toBeGreaterThan(0);
    for (const item of settled.lastMidStageGrant!.items) {
      expect(MID_IDS).toContain(item.ingredientId);
      expect(settled.inventory[item.ingredientId]).toBe(item.units);
      expect(settled.ownedIngredientIds).toContain(item.ingredientId);
    }
    // 次の提供では、もう渡さない（台帳で一度きり）。
    const again = gameReducer({ ...settled, phase: "RESULT", lastMidStageGrant: null } as GameState, { type: "REGISTER_TO_DEX" });
    for (const item of settled.lastMidStageGrant!.items) expect(again.inventory[item.ingredientId]).toBe(settled.inventory[item.ingredientId]);
  });

  it("純関数: 台帳 mid-275 が無ければ渡し、あれば渡さない（入力と同じ参照）", () => {
    const growth = { ...DEFAULT_SHOP_GROWTH_SAVE, rank: 5 };
    const ids = MID_IDS.slice(0, 3);
    const first = applyOpeningGrant({ grantIds: [MID_STAGE_GRANT_ID], materialIds: ids, inventory: {}, ownedIngredientIds: [], shopGrowth: growth });
    expect(first.items.map((i) => i.ingredientId)).toEqual(ids);
    expect(first.shopGrowth.grants).toEqual([MID_STAGE_GRANT_ID]);
    const second = applyOpeningGrant({ grantIds: [MID_STAGE_GRANT_ID], materialIds: ids, inventory: first.inventory, ownedIngredientIds: first.ownedIngredientIds, shopGrowth: first.shopGrowth });
    expect(second.items).toEqual([]);
    expect(second.inventory).toBe(first.inventory);
    expect(second.shopGrowth).toBe(first.shopGrowth);
  });

  it("人気店（rank 4）のまま評判が 275 を超えても、入荷しない・渡さない（達人に昇格済みが条件）", () => {
    const base = fresh({ rank: 4, reputation: 300, scale: true });
    expect(MID_IDS.some((id) => base.unlockedForShopIngredientIds.includes(id))).toBe(false);
    expect(base.shopGrowth?.grants).toBeUndefined();
  });

  it("評判 275 に届いてから達人に昇格したとき、拡張の支給 1 回で mid-275 も済ませる（二重に渡さない）", () => {
    const before = fresh({ rank: 4, reputation: 300, scale: true, pitz: 5000 });
    const after = expand(before, 5);
    expect(after.shopGrowth?.grants).toEqual(expect.arrayContaining([rankGrantId(5), MID_STAGE_GRANT_ID]));
    const granted = after.lastShopExpansion!.openingGrant!.items.map((i) => i.ingredientId);
    expect(MID_IDS.some((id) => granted.includes(id))).toBe(true);
    expect(new Set(granted).size).toBe(granted.length);
  });

  it("OFF: 評判 275 でも支給しない", () => {
    const after = expand(fresh({ rank: 4, reputation: 300, scale: false, pitz: 5000 }), 5);
    expect(after.shopGrowth?.grants).toBeUndefined();
    expect(after.lastMidStageGrant ?? null).toBeNull();
  });

  it("R8 のジャーナル精算（再読み込み・ホームへ戻る）で 275 に届いた場合も渡し、在庫に残る", () => {
    const base = fresh({ rank: 5, reputation: 274, scale: true, dexIds: ["margherita", "fugazza"] });
    const atBake = fugazzaAtBake({ onion: 20 }, { base: { ...base, ownedIngredientIds: [...base.ownedIngredientIds, "onion"] } });
    const baked = gameReducer(atBake, { type: "CONFIRM_BAKE", value: 70, roundId: "round-1", now: 5 });
    const settled = settlePendingRound(baked, baked.pendingRound!)!.state;
    expect(settled.shop.reputation).toBeGreaterThanOrEqual(275);
    expect(settled.shopGrowth?.grants).toContain(MID_STAGE_GRANT_ID);
    const mids = MID_IDS.filter((id) => (settled.inventory[id] ?? 0) > 0);
    expect(mids.length).toBeGreaterThan(0);
    for (const id of mids) {
      expect(settled.inventory[id]).toBe(openingGrantUnits(id));
      expect(settled.ownedIngredientIds).toContain(id);
    }
    // 既存の在庫（焼成で消費済みの玉ねぎ）は、そのまま保たれる。
    expect(settled.inventory.onion).toBe(baked.inventory.onion);
  });
});
