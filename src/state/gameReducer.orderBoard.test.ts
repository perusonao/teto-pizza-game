import { describe, expect, it, vi } from "vitest";

// 注文ボード (Owner 2026-11-29): the shop model only. The flag is a per-page-load constant, so it is replaced before anything imports it.
import { STARTER_INGREDIENT_IDS } from "../data/ingredients";
import type { RecipeId } from "../data/recipes";
import { activeProgressionModel } from "../logic/progression/progressionModel";
import { EMPTY_SHOP_PROGRESS, type ShopProgressState } from "../logic/progression/shopProgress";
import { applyPitzCredit } from "../logic/pitzReward";
import type { QualityStars } from "../logic/scoring";
import { getDexEntry, type DexEntry, type DexState } from "./dex";
import { createInitialGameState, gameReducer, type GameState } from "./gameReducer";
import { isOrderExecutable, orderTimeLimitMs, type OrderBoard, type OrderCondition } from "./orderBoard";
import { getRecipe } from "../data/recipes";
import { buildIdealSauceFixture, getReferencePizza } from "../data/referencePizza";
import { buildPendingRound } from "./pendingRound";
import { settlePendingRound } from "./pendingRoundSettle";
import { createEmptyPizza, type PizzaState } from "./pizzaState";


// 2026-12-13: 常連／店の規模は本番 ON。このテストは旧（OFF）経路の回帰として、両フラグを OFF に固定する。
vi.mock("./shopScaleFlag", () => import("../test/legacyShopScaleOff"));
vi.mock("./regularsFlag", () => import("../test/legacyRegularsOff"));

function score(stars: QualityStars, total = 80) {
  return { total, stars, matchScore: total, ingredientScore: total, placementScore: total, bakeScore: total };
}

function dexOf(ids: readonly string[]): DexState {
  return ids.map((recipeId): DexEntry => ({ recipeId, discovered: true, bestScore: 60, bestStars: 2, timesMade: 1 }));
}

function fresh(shop: ShopProgressState = EMPTY_SHOP_PROGRESS, dex: DexState = [], pitz = 0): GameState {
  const s = createInitialGameState(dex, STARTER_INGREDIENT_IDS, pitz, {}, [], [], {}, {}, undefined, [], {}, shop);
  return { ...s, unlockedForShopIngredientIds: activeProgressionModel().resolveEntitlement(s).unlockedForShopIngredientIds };
}

function atResult(state: GameState, stars: QualityStars, total = 80, completedMs: number | null = 40_000): GameState {
  return {
    ...state,
    phase: "RESULT",
    score: score(stars, total),
    completion: { status: "PASS" },
    cookingTiming: state.cookingTiming ? { ...state.cookingTiming, completedMs } : null,
  } as GameState;
}

/** A board with exactly these orders (to pin the condition / recipe under test). */
function withBoard(state: GameState, orders: { recipeId: string; condition: OrderCondition | null }[]): GameState {
  const board: OrderBoard = {
    orders: orders.map((o, i) => ({ id: `board-${i + 1}`, recipeId: o.recipeId as RecipeId, condition: o.condition })),
    nextSeq: orders.length + 1,
  };
  return { ...state, orderBoard: board };
}

const STAGE1 = ["margherita", "marinara", "funghi", "bismarck", "pepperoni"];

describe("最初の注文（マルゲリータの誘導）までは、ボードを使わない", () => {
  it("新しいセーブでは OPEN_ORDER_BOARD は何もしない（現行の ORDER フェーズの誘導が続く）", () => {
    const s = fresh();
    expect(s.phase).toBe("ORDER");
    expect(s.recipe.id).toBe("margherita");
    expect(gameReducer(s, { type: "OPEN_ORDER_BOARD" })).toBe(s);
  });

  it("最初の注文を提供した後は、ボードが開く（メニューが 3 品未満の間はあるだけ）", () => {
    const served = gameReducer(atResult(fresh(), 3), { type: "REGISTER_TO_DEX" });
    expect(getDexEntry(served.dex, "margherita")?.timesMade).toBe(1);
    const opened = gameReducer(served, { type: "OPEN_ORDER_BOARD" });
    expect(opened.orderBoard?.orders.map((o) => o.recipeId)).toEqual(["margherita"]);
  });

  it("メニューが 3 品以上なら 3 件、互いに別レシピ。最低 1 件は実行可能", () => {
    const opened = gameReducer(fresh(EMPTY_SHOP_PROGRESS, dexOf(STAGE1)), { type: "OPEN_ORDER_BOARD" });
    const ids = opened.orderBoard!.orders.map((o) => o.recipeId);
    expect(ids).toHaveLength(3);
    expect(new Set(ids).size).toBe(3);
    expect(ids.some((id) => isOrderExecutable(id, opened))).toBe(true);
    // 開き直しても引き直さない（手動リロールは無い）
    expect(gameReducer(opened, { type: "OPEN_ORDER_BOARD" }).orderBoard).toBe(opened.orderBoard);
  });
});

describe("注文を選ぶ（TAKE_BOARD_ORDER）", () => {
  const base = () => withBoard(fresh(EMPTY_SHOP_PROGRESS, dexOf(STAGE1)), [
    { recipeId: "margherita", condition: { kind: "QUALITY", minStars: 3 } },
    { recipeId: "funghi", condition: null },
    { recipeId: "bismarck", condition: null },
  ]);

  it("材料がそろっていれば、そのまま調理開始（GUIDED・PREPARE・時間計測あり）", () => {
    const s = gameReducer(base(), { type: "TAKE_BOARD_ORDER", orderId: "board-1", now: 1000 });
    expect(s.phase).toBe("PREPARE");
    expect(s.roundKind).toBe("GUIDED");
    expect(s.recipe.id).toBe("margherita");
    expect(s.activeBoardOrder).toEqual({ orderId: "board-1", condition: { kind: "QUALITY", minStars: 3 } });
    expect(s.cookingTiming?.startedAt).toBe(1000);
    // 選んだだけではボードは変わらない（提供して初めてその枠を補充する）
    expect(s.orderBoard).toEqual(base().orderBoard);
  });

  it("不足がある注文は開始できない", () => {
    const b = base();
    expect(gameReducer(b, { type: "TAKE_BOARD_ORDER", orderId: "board-2", now: 1 })).toBe(b);
    expect(gameReducer(b, { type: "TAKE_BOARD_ORDER", orderId: "board-9", now: 1 })).toBe(b);
  });

  it("購入して材料がそろえば開始できる", () => {
    const b = { ...base(), unlockedForShopIngredientIds: ["mushroom"], pitzBalance: 60 };
    const bought = gameReducer(b, { type: "PURCHASE_INGREDIENT", ingredientId: "mushroom" });
    expect(bought.pitzBalance).toBe(0);
    const s = gameReducer(bought, { type: "TAKE_BOARD_ORDER", orderId: "board-2", now: 1 });
    expect(s.phase).toBe("PREPARE");
    expect(s.recipe.id).toBe("funghi");
  });
});

describe("提供と精算（REGISTER_TO_DEX）", () => {
  function served(condition: OrderCondition | null, stars: QualityStars, completedMs: number | null = 40_000, pitz = 0) {
    const b = { ...withBoard(fresh(EMPTY_SHOP_PROGRESS, dexOf(STAGE1), pitz), [
      { recipeId: "margherita", condition },
      { recipeId: "funghi", condition: null },
      { recipeId: "bismarck", condition: null },
    ]) };
    const taken = gameReducer(b, { type: "TAKE_BOARD_ORDER", orderId: "board-1", now: 0 });
    const before = atResult(taken, stars, stars >= 4 ? 80 : stars === 3 ? 65 : 45, completedMs);
    return { before, after: gameReducer(before, { type: "REGISTER_TO_DEX" }) };
  }

  it("条件達成: 基本報酬＋条件ボーナス、評判は★連動＋1", () => {
    const { before, after } = served({ kind: "QUALITY", minStars: 3 }, 3);
    const base = applyPitzCredit(100, 65, 0);
    expect(after.lastOrderCredit).toMatchObject({ recipeStage: 1, stageBonusPitz: 0, conditionMet: true, conditionBonusPitz: 30, conditionReputation: 1 });
    expect(after.pitzBalance).toBe(base.balanceAfter + (after.lastEfficiencyCredit?.bonusPitz ?? 0) + 30);
    expect(after.shop.reputation - before.shop.reputation).toBe(3 + 1);
  });

  it("条件未達でも提供は成立し、基本報酬は従来どおり（ボーナスと評判 +1 だけが無い）", () => {
    const { before, after } = served({ kind: "QUALITY", minStars: 4 }, 3);
    expect(after.phase).toBe("DISCOVERED");
    expect(after.lastOrderCredit).toMatchObject({ conditionMet: false, conditionBonusPitz: 0, conditionReputation: 0 });
    expect(after.pitzBalance).toBe(applyPitzCredit(100, 65, 0).balanceAfter + (after.lastEfficiencyCredit?.bonusPitz ?? 0));
    expect(after.shop.reputation - before.shop.reputation).toBe(3);
  });

  it("時間条件の注文は手際ボーナスを払わない（条件ボーナスに置き換え）。計測は手際と同じ completedMs", () => {
    const limit = orderTimeLimitMs(getRecipe("margherita")!);
    const met = served({ kind: "TIME", limitMs: limit }, 5, 20_000).after;
    expect(met.lastEfficiencyCredit).toMatchObject({ tier: "GOOD", bonusPitz: 0, replacedByTimeCondition: true });
    expect(met.lastOrderCredit).toMatchObject({ conditionMet: true, conditionBonusPitz: 40 });
    expect(met.pitzBalance).toBe(applyPitzCredit(100, 80, 0).balanceAfter + 40);
    const missed = served({ kind: "TIME", limitMs: limit }, 5, limit + 1).after;
    expect(missed.lastOrderCredit).toMatchObject({ conditionMet: false, conditionBonusPitz: 0 });
    expect(missed.lastEfficiencyCredit?.bonusPitz).toBe(0);
  });

  it("条件なし・品質条件の注文では、手際ボーナスは従来どおり", () => {
    const none = served(null, 5, 20_000).after;
    expect(none.lastEfficiencyCredit?.bonusPitz).toBeGreaterThan(0);
    expect(none.lastEfficiencyCredit?.replacedByTimeCondition).toBeUndefined();
    const quality = served({ kind: "QUALITY", minStars: 3 }, 5, 20_000).after;
    expect(quality.lastEfficiencyCredit?.bonusPitz).toBe(none.lastEfficiencyCredit?.bonusPitz);
  });

  it("提供した枠だけが補充され、直前に提供したレシピは補充されない", () => {
    const { before, after } = served(null, 3);
    expect(after.orderBoard!.orders[1]).toBe(before.orderBoard!.orders[1]);
    expect(after.orderBoard!.orders[2]).toBe(before.orderBoard!.orders[2]);
    expect(after.orderBoard!.orders[0].id).not.toBe("board-1");
    expect(after.orderBoard!.orders[0].recipeId).not.toBe("margherita");
    expect(after.activeBoardOrder).toBeNull();
    // 補充後も最低 1 件は実行可能（margherita が抜けても、詰み防止が効く）
    expect(after.orderBoard!.orders.some((o) => isOrderExecutable(o.recipeId, after))).toBe(true);
  });

  it("調理に失敗した注文はボードに残る（評判は下がらない）", () => {
    const b = withBoard(fresh(EMPTY_SHOP_PROGRESS, dexOf(STAGE1)), [{ recipeId: "margherita", condition: null }]);
    const taken = gameReducer(b, { type: "TAKE_BOARD_ORDER", orderId: "board-1", now: 0 });
    const failed = { ...atResult(taken, 1, 10), completion: { status: "FAILED" } } as GameState;
    const after = gameReducer(failed, { type: "REGISTER_TO_DEX" });
    expect(after).toBe(failed);
    const home = gameReducer(after, { type: "PLAY_AGAIN" });
    expect(home.orderBoard).toBe(b.orderBoard);
    expect(home.shop.reputation).toBe(b.shop.reputation);
  });

  it("段階係数: 第 2 段階の注文は基本報酬 ×1.1", () => {
    const dex = dexOf([...STAGE1, "napoletana"]);
    const shop = { ...EMPTY_SHOP_PROGRESS, reputation: 40 };
    const b = withBoard(
      { ...fresh(shop, dex), ownedIngredientIds: [...STARTER_INGREDIENT_IDS, "anchovy", "oregano"], inventory: { anchovy: 30, oregano: 20 } },
      [{ recipeId: "napoletana", condition: null }],
    );
    const taken = gameReducer(b, { type: "TAKE_BOARD_ORDER", orderId: "board-1", now: 0 });
    expect(taken.phase).toBe("PREPARE");
    const after = gameReducer(atResult(taken, 4, 80, 200_000), { type: "REGISTER_TO_DEX" });
    const base = applyPitzCredit(100, 80, 0);
    expect(after.lastOrderCredit).toMatchObject({ recipeStage: 2, stageMultiplier: 1.1, stageBonusPitz: 10 });
    expect(after.pitzBalance).toBe(base.balanceAfter + 10 + (after.lastEfficiencyCredit?.bonusPitz ?? 0));
  });

  it("練習（メニューから選んで練習）には段階係数も条件も付かない", () => {
    const s = fresh(EMPTY_SHOP_PROGRESS, dexOf(STAGE1));
    const practice = gameReducer(s, { type: "SELECT_RECIPE", recipeId: "margherita" as RecipeId, now: 0 });
    expect(practice.roundKind).toBe("PRACTICE");
    const after = gameReducer(atResult(practice, 5), { type: "REGISTER_TO_DEX" });
    expect(after.lastOrderCredit).toBeNull();
    expect(after.pitzBalance).toBe(s.pitzBalance);
  });

  it("ボード以外の注文（最初の誘導注文）にも段階係数は掛かるが、条件は無い", () => {
    const after = gameReducer(atResult(fresh(), 3), { type: "REGISTER_TO_DEX" });
    expect(after.lastOrderCredit).toMatchObject({ recipeStage: 1, stageBonusPitz: 0, condition: null, conditionMet: null });
  });
});

describe("最初に開くボード", () => {
  it("起動直後の待機中の注文（マルゲリータ）は「直前に提供した」扱いにしない", () => {
    const s = fresh(EMPTY_SHOP_PROGRESS, dexOf(STAGE1));
    expect(s.phase).toBe("ORDER");
    expect(s.recipe.id).toBe("margherita");
    // rng 0 always draws the first candidate (menu order), so margherita is drawn unless it is excluded as "just served".
    const spy = vi.spyOn(Math, "random").mockReturnValue(0);
    try {
      const opened = gameReducer(s, { type: "OPEN_ORDER_BOARD" });
      expect(opened.orderBoard!.orders.map((o) => o.recipeId)).toContain("margherita");
      // Right after serving margherita, the first fill does avoid it.
      const served = gameReducer(atResult(gameReducer(s, { type: "BEGIN_PREPARE", now: 0 }), 3), { type: "REGISTER_TO_DEX" });
      expect(served.phase).toBe("DISCOVERED");
      const reopened = gameReducer(served, { type: "OPEN_ORDER_BOARD" });
      expect(reopened.orderBoard!.orders.map((o) => o.recipeId)).not.toContain("margherita");
    } finally {
      spy.mockRestore();
    }
  });
});

describe("R8 ジャーナルからの完了（Codex P2 on PR #934）", () => {
  /** A Reference-matching margherita that scores ★4+ (the same shape as the completion-gate tests' ideal pizza). */
  function idealMargherita(): PizzaState {
    const reference = getReferencePizza("margherita")!;
    return {
      ...createEmptyPizza(),
      sauceIds: [reference.sauce!.ingredientId],
      sauceDeposits: buildIdealSauceFixture(),
      toppings: reference.pieceGroups.flatMap((group, gi) =>
        group.positions.map((p, i) => ({ id: `m-${gi}-${i}`, ingredientId: group.ingredientId, ...p })),
      ),
      bakeResult: 70,
    };
  }

  it("HOME で離れて完了しても、再起動で完了しても同じ: 条件ボーナスなし・枠は差し替えない", () => {
    const b = withBoard(fresh(EMPTY_SHOP_PROGRESS, dexOf(STAGE1)), [
      { recipeId: "margherita", condition: { kind: "QUALITY", minStars: 3 } },
      { recipeId: "funghi", condition: null },
      { recipeId: "bismarck", condition: null },
    ]);
    const taken = gameReducer(b, { type: "TAKE_BOARD_ORDER", orderId: "board-1", now: 0 });
    const baked = { ...taken, phase: "POST_BAKE", pizza: idealMargherita() } as GameState;
    const journal = buildPendingRound(baked, "round-1", 70, 0);

    // Leaving for HOME (runLeaveRound) settles from the live state, which still holds the active board order.
    const leave = settlePendingRound(baked, journal)!;
    // A restart settles from a state without one (the board itself is restored from the save).
    const restart = settlePendingRound({ ...baked, activeBoardOrder: null }, journal)!;

    expect(leave.settled.settled?.outcome).toBe("REGISTERED");
    expect(leave.settled.settled?.stars).toBeGreaterThanOrEqual(3);
    expect(leave.state.pitzBalance).toBe(restart.state.pitzBalance);
    expect(leave.state.shop.reputation).toBe(restart.state.shop.reputation);
    expect(leave.state.orderBoard).toEqual(b.orderBoard);
    expect(restart.state.orderBoard).toEqual(b.orderBoard);
  });
});
