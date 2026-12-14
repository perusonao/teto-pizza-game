import { describe, expect, it } from "vitest";
import { STARTER_INGREDIENT_IDS } from "../data/ingredients";
import { getRecipe, RECIPES, type RecipeId } from "../data/recipes";
import { efficiencyThresholdsForRecipe } from "../logic/efficiency";
import {
  drawOrderCondition,
  ensureOrderBoard,
  evaluateOrderCredit,
  isOrderBoardUnlocked,
  isOrderConditionMet,
  isOrderExecutable,
  orderBoardCardView,
  orderFeasibility,
  orderStageBonusPitz,
  orderTimeLimitMs,
  ORDER_BOARD_SIZE,
  ORDER_CONDITION_BONUS_PITZ,
  ORDER_CONDITION_CHANCES,
  ORDER_STAGE_PITZ_MULTIPLIERS,
  replaceServedOrder,
  type OrderBoard,
  type OrderBoardContext,
  type OrderBoardInputs,
} from "./orderBoard";

/** 注文ボード（Owner 決定 2026-11-29）の純関数。設計: docs/design/TETO_ORDER-BOARD_1.0_DESIGN_2026-11-29.md */

const recipe = (id: string) => getRecipe(id as RecipeId)!;

/** A deterministic rng: cycles through `values`. */
function seq(...values: number[]): () => number {
  let i = 0;
  return () => values[i++ % values.length];
}

/** A seeded LCG for the property tests. */
function lcg(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

function inputs(over: Partial<OrderBoardInputs> = {}): OrderBoardInputs {
  return {
    dex: [],
    ownedIngredientIds: STARTER_INGREDIENT_IDS,
    unlockedForShopIngredientIds: [],
    inventory: {},
    pitzBalance: 0,
    ...over,
  };
}

// Stage-1 menu recipes: margherita (starters only), funghi (mushroom 60/30), bismarck (egg 60/30), marinara (garlic + oregano 80/40 each).
const MENU = ["margherita", "marinara", "funghi", "bismarck", "pepperoni"];

function ctx(over: Partial<OrderBoardContext> = {}): OrderBoardContext {
  return { menuRecipeIds: MENU, inputs: inputs(), playerStage: 1, lastServedRecipeId: null, rng: seq(0.1, 0.5, 0.9), ...over };
}

describe("実行可能性（いま作れる／不足分の合計購入額 ≤ 残高）", () => {
  it("常備材料だけのマルゲリータは、在庫も Pitz も無くても作れる", () => {
    expect(orderFeasibility(recipe("margherita"), inputs())).toEqual({ shortages: [], totalCost: 0, readiness: "READY" });
    expect(isOrderExecutable("margherita", inputs())).toBe(true);
  });

  it("未入荷（LOCKED）の材料があれば買えない", () => {
    const f = orderFeasibility(recipe("funghi"), inputs({ pitzBalance: 999 }));
    expect(f.readiness).toBe("UNBUYABLE");
    expect(f.totalCost).toBeNull();
    expect(isOrderExecutable("funghi", inputs({ pitzBalance: 999 }))).toBe(false);
  });

  it("入荷済み・未所持なら初回パック価格、所持なら補充価格を合計する", () => {
    const newMushroom = inputs({ unlockedForShopIngredientIds: ["mushroom"], pitzBalance: 60 });
    expect(orderFeasibility(recipe("funghi"), newMushroom)).toMatchObject({ totalCost: 60, readiness: "BUYABLE" });
    const ownedEmpty = inputs({ ownedIngredientIds: [...STARTER_INGREDIENT_IDS, "mushroom"], inventory: { mushroom: 1 }, pitzBalance: 29 });
    const f = orderFeasibility(recipe("funghi"), ownedEmpty);
    expect(f).toMatchObject({ totalCost: 30, readiness: "SHORT_OF_PITZ" });
    expect(f.shortages).toEqual([{ ingredientId: "mushroom", need: 3, have: 1, price: 30 }]);
    const marinara = inputs({ unlockedForShopIngredientIds: ["garlic", "oregano"], pitzBalance: 160 });
    expect(orderFeasibility(recipe("marinara"), marinara)).toMatchObject({ totalCost: 160, readiness: "BUYABLE" });
  });

  it("在庫が足りていれば READY", () => {
    const stocked = inputs({ ownedIngredientIds: [...STARTER_INGREDIENT_IDS, "mushroom"], inventory: { mushroom: 3 } });
    expect(orderFeasibility(recipe("funghi"), stocked).readiness).toBe("READY");
  });
});

describe("ボードの生成と補充", () => {
  it("3 件は互いに別レシピで、メニューの中から選ばれる。在庫は候補の条件にしない", () => {
    for (let seed = 1; seed <= 200; seed++) {
      const board = ensureOrderBoard(null, ctx({ rng: lcg(seed) }));
      expect(board.orders).toHaveLength(ORDER_BOARD_SIZE);
      const ids = board.orders.map((o) => o.recipeId);
      expect(new Set(ids).size).toBe(ORDER_BOARD_SIZE);
      for (const id of ids) expect(MENU).toContain(id);
    }
    // 在庫の無いレシピも並ぶ（候補から外さない）
    const seen = new Set<string>();
    for (let seed = 1; seed <= 200; seed++) ensureOrderBoard(null, ctx({ rng: lcg(seed) })).orders.forEach((o) => seen.add(o.recipeId));
    expect(seen).toEqual(new Set(MENU));
  });

  it("メニューが 3 品未満なら、あるだけ並べる", () => {
    expect(ensureOrderBoard(null, ctx({ menuRecipeIds: ["margherita"] })).orders.map((o) => o.recipeId)).toEqual(["margherita"]);
    const two = ensureOrderBoard(null, ctx({ menuRecipeIds: ["margherita", "funghi"] }));
    expect(two.orders.map((o) => o.recipeId).sort()).toEqual(["funghi", "margherita"]);
    // メニューが増えたら、次に開いたときに空き枠を埋める（既存の注文はそのまま）
    const grown = ensureOrderBoard(two, ctx());
    expect(grown.orders).toHaveLength(3);
    expect(grown.orders.slice(0, 2)).toEqual(two.orders);
  });

  it("何も変わらなければ同じボードを返す（開き直しでは引き直さない）", () => {
    const board = ensureOrderBoard(null, ctx());
    expect(ensureOrderBoard(board, ctx({ rng: lcg(99) }))).toBe(board);
  });

  it("提供した枠だけを差し替える。他の 2 枠と位置は変わらない", () => {
    const board = ensureOrderBoard(null, ctx({ rng: lcg(7) }));
    const served = board.orders[1];
    const next = replaceServedOrder(board, served.id, ctx({ rng: lcg(8), lastServedRecipeId: served.recipeId }));
    expect(next.orders[0]).toBe(board.orders[0]);
    expect(next.orders[2]).toBe(board.orders[2]);
    expect(next.orders[1].id).not.toBe(served.id);
    expect(new Set(next.orders.map((o) => o.recipeId)).size).toBe(3);
  });

  it("直前に提供したレシピは補充の抽選から外す", () => {
    for (let seed = 1; seed <= 200; seed++) {
      const board = ensureOrderBoard(null, ctx({ rng: lcg(seed) }));
      const served = board.orders[0];
      const next = replaceServedOrder(board, served.id, ctx({ rng: lcg(seed + 1000), lastServedRecipeId: served.recipeId }));
      expect(next.orders[0].recipeId).not.toBe(served.recipeId);
    }
  });

  it("候補が直前の提供レシピしか無いときは、それを戻す（ボードを空けない）", () => {
    const menu = ["margherita", "funghi", "bismarck"];
    const board = ensureOrderBoard(null, ctx({ menuRecipeIds: menu }));
    const served = board.orders.find((o) => o.recipeId === "margherita")!;
    const next = replaceServedOrder(board, served.id, ctx({ menuRecipeIds: menu, lastServedRecipeId: "margherita" }));
    expect(next.orders.map((o) => o.recipeId).sort()).toEqual([...menu].sort());
  });

  it("最初の注文（マルゲリータの誘導）を提供するまでは使わない", () => {
    expect(isOrderBoardUnlocked([])).toBe(false);
    expect(isOrderBoardUnlocked([{ recipeId: "margherita", discovered: true, bestScore: 0, bestStars: 1, timesMade: 0 }])).toBe(false);
    expect(isOrderBoardUnlocked([{ recipeId: "margherita", discovered: true, bestScore: 70, bestStars: 2, timesMade: 1 }])).toBe(true);
  });
});

describe("詰み防止（必須要件）: 3 件のうち最低 1 件は実行可能", () => {
  /** Random but reachable shapes: Pitz 0-200, some materials unlocked / owned with random stock. */
  function randomInputs(rng: () => number): OrderBoardInputs {
    const materials = ["mushroom", "egg", "garlic", "oregano", "pepperoni"];
    const unlocked = materials.filter(() => rng() < 0.6);
    const owned = unlocked.filter(() => rng() < 0.5);
    const inventory = Object.fromEntries(owned.map((id) => [id, Math.floor(rng() * 5)]));
    return inputs({
      unlockedForShopIngredientIds: unlocked,
      ownedIngredientIds: [...STARTER_INGREDIENT_IDS, ...owned],
      inventory,
      pitzBalance: Math.floor(rng() * 200),
    });
  }

  it("生成直後のボードは、メニューのどれかが実行可能なら必ず 1 件以上実行可能", () => {
    for (let seed = 1; seed <= 500; seed++) {
      const rng = lcg(seed);
      const i = randomInputs(rng);
      const board = ensureOrderBoard(null, ctx({ inputs: i, rng, menuRecipeIds: MENU.filter((id) => id !== "margherita") }));
      const anyExecutable = MENU.filter((id) => id !== "margherita").some((id) => isOrderExecutable(id, i));
      if (anyExecutable) expect(board.orders.some((o) => isOrderExecutable(o.recipeId, i))).toBe(true);
    }
  });

  it("提供後の補充でも、開き直しでも保証が続く（在庫と残高が減った後を含む）", () => {
    for (let seed = 1; seed <= 300; seed++) {
      const rng = lcg(seed);
      let board: OrderBoard = ensureOrderBoard(null, ctx({ inputs: randomInputs(rng), rng }));
      for (let step = 0; step < 6; step++) {
        const after = randomInputs(rng);
        const served = board.orders[Math.floor(rng() * board.orders.length)];
        board = replaceServedOrder(board, served.id, ctx({ inputs: after, rng, lastServedRecipeId: served.recipeId }));
        expect(board.orders.some((o) => isOrderExecutable(o.recipeId, after))).toBe(true);
        const later = randomInputs(rng);
        board = ensureOrderBoard(board, ctx({ inputs: later, rng }));
        expect(board.orders.some((o) => isOrderExecutable(o.recipeId, later))).toBe(true);
        expect(new Set(board.orders.map((o) => o.recipeId)).size).toBe(board.orders.length);
      }
    }
  });

  it("通常の抽選で実行可能が無ければ、いちばん安く実行可能にできるメニューを 1 枠に強制で入れる", () => {
    // margherita is not on this menu. Only funghi (mushroom 60) and marinara (garlic 80 + oregano 80) can be bought; 100 Pitz
    // affords funghi only. The rng would draw marinara / bismarck / pepperoni (none executable).
    const i = inputs({ unlockedForShopIngredientIds: ["mushroom", "garlic", "oregano"], pitzBalance: 100 });
    const menu = ["marinara", "funghi", "bismarck", "pepperoni"];
    const rngPicksNonExecutable = seq(0, 0.99, 0.99, 0.6, 0.99, 0.99);
    const board = ensureOrderBoard(null, ctx({ inputs: i, menuRecipeIds: menu, rng: rngPicksNonExecutable }));
    expect(board.orders.map((o) => o.recipeId)).toContain("funghi");
    expect(board.orders.filter((o) => isOrderExecutable(o.recipeId, i))).toHaveLength(1);
  });

  it("失敗して残った注文が作れなくなっても、次に開いたときに 1 枠を実行可能なものへ差し替える", () => {
    const i0 = inputs({ ownedIngredientIds: [...STARTER_INGREDIENT_IDS, "mushroom", "egg"], inventory: { mushroom: 3, egg: 1 } });
    const menu = ["funghi", "bismarck", "marinara", "margherita"];
    const board: OrderBoard = {
      orders: [
        { id: "board-1", recipeId: "funghi" as RecipeId, condition: null },
        { id: "board-2", recipeId: "bismarck" as RecipeId, condition: null },
        { id: "board-3", recipeId: "marinara" as RecipeId, condition: null },
      ],
      nextSeq: 4,
    };
    expect(ensureOrderBoard(board, ctx({ inputs: i0, menuRecipeIds: menu }))).toBe(board);
    // The stock is gone (a failed bake consumed it) and there is no Pitz: nothing on the board can be made.
    const i1 = inputs({ ownedIngredientIds: [...STARTER_INGREDIENT_IDS, "mushroom", "egg"], inventory: {} });
    const next = ensureOrderBoard(board, ctx({ inputs: i1, menuRecipeIds: menu }));
    expect(next.orders.map((o) => o.recipeId)).toContain("margherita");
    // Only the slot farthest from executable (marinara: unbuyable) is replaced.
    expect(next.orders[0]).toBe(board.orders[0]);
    expect(next.orders[1]).toBe(board.orders[1]);
  });
});

describe("条件（ボーナス型）", () => {
  it("第 1 段階は ★3 だけ、第 2 段階から時間、第 3 段階から ★4", () => {
    const margherita = recipe("margherita");
    const kinds = (stage: number) =>
      new Set(Array.from({ length: 100 }, (_, k) => drawOrderCondition(margherita, stage, () => k / 100)).map((c) => (c ? (c.kind === "TIME" ? "TIME" : `Q${c.minStars}`) : "none")));
    expect(kinds(1)).toEqual(new Set(["Q3", "none"]));
    expect(kinds(2)).toEqual(new Set(["Q3", "TIME", "none"]));
    expect(kinds(3)).toEqual(new Set(["Q3", "Q4", "TIME", "none"]));
  });

  it("付与確率は段階で上がり、表の値どおり", () => {
    const total = ORDER_CONDITION_CHANCES.map((c) => c.quality3 + c.quality4 + c.time);
    for (let i = 1; i < total.length; i++) expect(total[i]).toBeGreaterThanOrEqual(total[i - 1]);
    const margherita = recipe("margherita");
    const count = (stage: number) => Array.from({ length: 1000 }, (_, k) => drawOrderCondition(margherita, stage, () => k / 1000)).filter(Boolean).length;
    expect(count(1)).toBe(250);
    expect(count(5)).toBe(700);
  });

  it("時間条件 N は手際の comfortableMs ＋ 15 秒を 5 秒単位で切り上げた値", () => {
    for (const id of ["margherita", "marinara", "bismarck", "pepperoni", "quattro-formaggi"]) {
      const r = recipe(id);
      const n = orderTimeLimitMs(r);
      expect(n % 5000).toBe(0);
      expect(n).toBeGreaterThanOrEqual(efficiencyThresholdsForRecipe(r).comfortableMs + 15_000);
      expect(n).toBeLessThan(efficiencyThresholdsForRecipe(r).comfortableMs + 20_000);
    }
  });

  it("達成判定: 品質は★、時間は completedMs（未計測は未達）", () => {
    expect(isOrderConditionMet({ kind: "QUALITY", minStars: 3 }, { stars: 3, completedMs: null })).toBe(true);
    expect(isOrderConditionMet({ kind: "QUALITY", minStars: 4 }, { stars: 3, completedMs: null })).toBe(false);
    expect(isOrderConditionMet({ kind: "TIME", limitMs: 60_000 }, { stars: 1, completedMs: 60_000 })).toBe(true);
    expect(isOrderConditionMet({ kind: "TIME", limitMs: 60_000 }, { stars: 5, completedMs: 60_001 })).toBe(false);
    expect(isOrderConditionMet({ kind: "TIME", limitMs: 60_000 }, { stars: 5, completedMs: null })).toBe(false);
  });
});

describe("報酬", () => {
  it("段階係数は 1.0 / 1.1 / 1.25 / 1.45 / 1.7", () => {
    expect(ORDER_STAGE_PITZ_MULTIPLIERS).toEqual([1.0, 1.1, 1.25, 1.45, 1.7]);
    expect(orderStageBonusPitz(100, 1)).toBe(0);
    expect(orderStageBonusPitz(100, 2)).toBe(10);
    expect(orderStageBonusPitz(120, 3)).toBe(30);
    expect(orderStageBonusPitz(80, 4)).toBe(36);
    expect(orderStageBonusPitz(20, 5)).toBe(14); // 下限 20 に係数
  });

  it("条件ボーナスは ★3 +30 / ★4 +60 / 時間 +40、評判 +1。未達は 0（基本報酬はそのまま）", () => {
    expect(ORDER_CONDITION_BONUS_PITZ).toEqual({ QUALITY_3: 30, QUALITY_4: 60, TIME: 40 });
    const base = { recipeStage: 2, earnedPitz: 100, completedMs: 50_000 };
    expect(evaluateOrderCredit({ ...base, condition: { kind: "QUALITY", minStars: 3 }, stars: 3 })).toMatchObject({
      stageBonusPitz: 10,
      conditionMet: true,
      conditionBonusPitz: 30,
      conditionReputation: 1,
    });
    expect(evaluateOrderCredit({ ...base, condition: { kind: "QUALITY", minStars: 4 }, stars: 5 })).toMatchObject({ conditionBonusPitz: 60 });
    expect(evaluateOrderCredit({ ...base, condition: { kind: "TIME", limitMs: 60_000 }, stars: 1 })).toMatchObject({ conditionBonusPitz: 40 });
    expect(evaluateOrderCredit({ ...base, condition: { kind: "QUALITY", minStars: 4 }, stars: 3 })).toMatchObject({
      conditionMet: false,
      conditionBonusPitz: 0,
      conditionReputation: 0,
    });
    expect(evaluateOrderCredit({ ...base, condition: null, stars: 3 })).toMatchObject({ conditionMet: null, conditionBonusPitz: 0 });
  });
});

describe("カードの表示", () => {
  it("必要材料と在庫状況（✓／✗不足）、合計購入額、報酬見込み、条件", () => {
    const i = inputs({ unlockedForShopIngredientIds: ["mushroom"], pitzBalance: 100 });
    const view = orderBoardCardView({ id: "board-1", recipeId: "funghi" as RecipeId, condition: { kind: "QUALITY", minStars: 3 } }, i, 2)!;
    expect(view.ingredients.map((x) => [x.ingredientId, x.ok, x.need, x.have])).toEqual([
      ["tomato-sauce", true, 1, null],
      ["mozzarella", true, 2, null],
      ["mushroom", false, 3, 0],
    ]);
    expect(view.feasibility).toMatchObject({ readiness: "BUYABLE", totalCost: 60 });
    expect(view.rewardEstimatePitz).toBe(110);
    expect(view.conditionLabelJa).toBe("★3 以上で提供");
    expect(view.conditionBonusPitz).toBe(30);
  });
});

describe("Issue #1207: the ✓ on an order card means stock >= the recipe's ideal count (minCount), for every recipe", () => {
  it.each([-1, 0, 1])("stock = minCount %+d: ok exactly when have >= minCount, and the card shows the need it checked", (delta) => {
    for (const r of RECIPES) {
      const nonStarter = r.requiredIngredients.map((q) => q.ingredientId).filter((id) => !STARTER_INGREDIENT_IDS.includes(id));
      const stock: Record<string, number> = {};
      for (const q of r.requiredIngredients) stock[q.ingredientId] = Math.max(0, q.minCount + delta);
      const inputs = {
        dex: [],
        ownedIngredientIds: [...STARTER_INGREDIENT_IDS, ...nonStarter],
        unlockedForShopIngredientIds: [],
        inventory: stock,
        pitzBalance: 999,
        starterStock: stock,
      } as OrderBoardInputs;
      const view = orderBoardCardView({ id: "b", recipeId: r.id, condition: null }, inputs, 1)!;
      for (const ing of view.ingredients) {
        const ideal = r.requiredIngredients.find((q) => q.ingredientId === ing.ingredientId)!.minCount;
        const need = ing.need;
        expect(need, `${r.id}/${ing.ingredientId}`).toBeGreaterThanOrEqual(1);
        expect(ing.ok, `${r.id}/${ing.ingredientId} have ${ing.have} ideal ${ideal}`).toBe((ing.have ?? 0) >= need);
        // scatter ingredients are checked against the whole ideal count, never a lower gate minimum of 1.
        if (need > 1) expect(need).toBe(ideal);
        if (ing.ok) expect(ing.have ?? 0).toBeGreaterThanOrEqual(ideal > 0 ? Math.min(ideal, need) : 0);
      }
    }
  });
});
