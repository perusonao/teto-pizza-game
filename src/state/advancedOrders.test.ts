/**
 * 上級注文 1.0 PR-1 — 純関数の単体テストと性質テスト（設計書 §4〜§7・§6.5-2）。
 * docs/design/TETO_ADVANCED-ORDERS_1.0_DESIGN_2026-12-11.md
 */
import { describe, expect, it } from "vitest";
import { STARTER_INGREDIENT_IDS } from "../data/ingredients";
import { getRecipe, type RecipeId } from "../data/recipes";
import { satisfactionDelta } from "./regulars";
import { SATISFACTION_CONDITION_BONUS } from "./regularsTuning";
import {
  activeAdvancedMarks,
  advancedKindForOrder,
  canOfferAdvanced,
  downgradeAdvancedOrder,
  drawAdvancedForNewOrders,
  evaluateAdvancedCredit,
  isAdvancedEligibleRecipe,
  isAdvancedMet,
  isAdvancedOrdersUnlocked,
  markAdvancedOrder,
  newOrderIdsOf,
  noteAdvancedGateFailure,
  pickAdvancedKind,
  pruneOrphanAdvancedMarks,
  settleAdvancedServe,
  startAdvancedRound,
  totalAdvancedKindWeight,
} from "./advancedOrders";
import { ADVANCED_MAX_ON_BOARD } from "./advancedOrdersTuning";
import {
  ensureOrderBoard,
  isOrderExecutable,
  ORDER_STAGE_PITZ_MULTIPLIERS,
  replaceServedOrder,
  type OrderBoard,
  type OrderBoardContext,
  type OrderBoardInputs,
} from "./orderBoard";
import { EMPTY_ADVANCED_ORDERS_SAVE, type AdvancedOrdersSaveState } from "./save/advancedOrdersSave";

/** A deterministic rng: cycles through `values`, and counts its reads. */
function seq(...values: number[]): (() => number) & { reads: number } {
  let i = 0;
  const f = (() => {
    f.reads += 1;
    return values[i++ % values.length];
  }) as (() => number) & { reads: number };
  f.reads = 0;
  return f;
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
  return { dex: [], ownedIngredientIds: STARTER_INGREDIENT_IDS, unlockedForShopIngredientIds: [], inventory: {}, pitzBalance: 0, ...over };
}

const MENU = ["margherita", "marinara", "funghi", "bismarck", "pepperoni"];

function ctx(over: Partial<OrderBoardContext> = {}): OrderBoardContext {
  return { menuRecipeIds: MENU, inputs: inputs(), playerStage: 2, lastServedRecipeId: null, rng: lcg(1), ...over };
}

function boardOf(...orders: { id: string; recipeId: string; condition?: OrderBoard["orders"][number]["condition"] }[]): OrderBoard {
  return {
    orders: orders.map((o) => ({ id: o.id, recipeId: o.recipeId as RecipeId, condition: o.condition ?? null })),
    nextSeq: 99,
  };
}

const E = EMPTY_ADVANCED_ORDERS_SAVE;

describe("解放と対象（§3・A-1・A-23）", () => {
  it("一人前（ボードの段階 2）から解放。見習い・駆け出し（段階 1）では出ない", () => {
    expect(isAdvancedOrdersUnlocked(1)).toBe(false);
    expect(isAdvancedOrdersUnlocked(2)).toBe(true);
    expect(isAdvancedOrdersUnlocked(5)).toBe(true);
    expect(isAdvancedOrdersUnlocked(Number.NaN)).toBe(false);
  });

  it("全レシピが対象（第 1 段階のマルゲリータも）。四角い天板のレシピと未知のレシピは対象外", () => {
    expect(isAdvancedEligibleRecipe("margherita")).toBe(true);
    expect(isAdvancedEligibleRecipe("pepperoni")).toBe(true);
    expect(getRecipe("grandma-pizza" as RecipeId)?.panShape).toBe("square");
    expect(isAdvancedEligibleRecipe("grandma-pizza")).toBe(false);
    expect(isAdvancedEligibleRecipe("no-such-recipe")).toBe(false);
  });
});

describe("種類の配分（A-5・A-19）", () => {
  it("50:50 の重みで rng の前半は記憶注文、後半は焼き上級", () => {
    expect(pickAdvancedKind(() => 0)).toBe("MEMORY");
    expect(pickAdvancedKind(() => 0.49)).toBe("MEMORY");
    expect(pickAdvancedKind(() => 0.5)).toBe("BAKE");
    expect(pickAdvancedKind(() => 0.999)).toBe("BAKE");
  });

  it("重みで片方だけを無効にできる（0 の種類は出ない）。全部 0 なら null で rng を読まない", () => {
    for (let i = 0; i < 20; i++) {
      expect(pickAdvancedKind(() => i / 20, { MEMORY: 0, BAKE: 50 })).toBe("BAKE");
      expect(pickAdvancedKind(() => i / 20, { MEMORY: 50, BAKE: 0 })).toBe("MEMORY");
    }
    const rng = seq(0.1);
    expect(pickAdvancedKind(rng, { MEMORY: 0, BAKE: 0 })).toBeNull();
    expect(rng.reads).toBe(0);
    expect(totalAdvancedKindWeight({ MEMORY: -5, BAKE: Number.NaN })).toBe(0);
  });
});

describe("抽選（§4.1〜§4.3）", () => {
  const board = boardOf(
    { id: "board-1", recipeId: "margherita", condition: { kind: "QUALITY", minStars: 3 } },
    { id: "board-2", recipeId: "marinara" },
    { id: "board-3", recipeId: "funghi", condition: { kind: "TIME", limitMs: 60_000 } },
  );

  it("当たった注文は条件を外して印を付け、出た回数（offered）を数える。レシピ・id・位置は変えない", () => {
    // 0.1 < 0.25 で当たり、種類は 0.1 → MEMORY。
    const out = drawAdvancedForNewOrders({ state: E, board, newOrderIds: ["board-1"], excludedOrderIds: [], playerStage: 2, rng: seq(0.1) });
    expect(out.state.onBoard).toEqual([{ kind: "MEMORY", orderId: "board-1" }]);
    expect(out.state.stats.MEMORY.offered).toBe(1);
    expect(out.state.stats.BAKE.offered).toBe(0);
    expect(out.board.orders.map((o) => [o.id, o.recipeId])).toEqual(board.orders.map((o) => [o.id, o.recipeId]));
    expect(out.board.orders[0].condition).toBeNull();
    expect(out.board.orders[2].condition).toEqual({ kind: "TIME", limitMs: 60_000 });
    expect(out.board.nextSeq).toBe(board.nextSeq);
  });

  it("外れたら何も変えない（入力をそのまま返す）", () => {
    const out = drawAdvancedForNewOrders({ state: E, board, newOrderIds: ["board-1"], excludedOrderIds: [], playerStage: 2, rng: seq(0.25) });
    expect(out.state).toBe(E);
    expect(out.board).toBe(board);
  });

  it("解放前は rng を読まずに何もしない", () => {
    const rng = seq(0);
    const out = drawAdvancedForNewOrders({ state: E, board, newOrderIds: ["board-1", "board-2"], excludedOrderIds: [], playerStage: 1, rng });
    expect(out.state).toBe(E);
    expect(rng.reads).toBe(0);
  });

  it("重みが全部 0 なら rng を読まずに何もしない", () => {
    const rng = seq(0);
    const out = drawAdvancedForNewOrders({
      state: E,
      board,
      newOrderIds: ["board-1"],
      excludedOrderIds: [],
      playerStage: 3,
      rng,
      weights: { MEMORY: 0, BAKE: 0 },
    });
    expect(out.state).toBe(E);
    expect(rng.reads).toBe(0);
  });

  it("A-3: ボード上は最大 1 枚。上限に届いたら残りは抽選しない", () => {
    const rng = seq(0);
    const out = drawAdvancedForNewOrders({
      state: E,
      board,
      newOrderIds: ["board-1", "board-2", "board-3"],
      excludedOrderIds: [],
      playerStage: 2,
      rng,
    });
    expect(activeAdvancedMarks(out.state)).toHaveLength(ADVANCED_MAX_ON_BOARD);
    expect(rng.reads).toBe(2); // 1 件目の確率と種類だけ
    expect(canOfferAdvanced(out.state)).toBe(false);
  });

  it("§4.5: 強制枠・常連リクエストの枠（excluded）は上級にしない", () => {
    const rng = seq(0);
    const out = drawAdvancedForNewOrders({
      state: E,
      board,
      newOrderIds: ["board-1", "board-2"],
      excludedOrderIds: ["board-1"],
      playerStage: 2,
      rng,
    });
    expect(out.state.onBoard).toEqual([{ kind: "MEMORY", orderId: "board-2" }]);
  });

  it("A-23: 四角い天板のレシピは抽選しない（rng を読まない）", () => {
    const rng = seq(0);
    const square = boardOf({ id: "board-7", recipeId: "grandma-pizza" });
    const out = drawAdvancedForNewOrders({ state: E, board: square, newOrderIds: ["board-7"], excludedOrderIds: [], playerStage: 5, rng });
    expect(out.state).toBe(E);
    expect(rng.reads).toBe(0);
  });

  it("ボードに無い id・既に印のある注文は抽選しない", () => {
    const marked = markAdvancedOrder(E, board, "board-2", "BAKE")!;
    const free: AdvancedOrdersSaveState = { ...marked.state, onBoard: [{ kind: "FOREIGN", orderId: "board-2", raw: { kind: "STEAM", orderId: "board-2" } }] };
    const rng = seq(0);
    const out = drawAdvancedForNewOrders({ state: free, board, newOrderIds: ["board-9", "board-2"], excludedOrderIds: [], playerStage: 2, rng });
    expect(out.state).toBe(free);
    expect(rng.reads).toBe(0);
  });

  it("未知の種類の印は上限に数えない（ゲームでは無視）", () => {
    const foreign: AdvancedOrdersSaveState = { ...E, onBoard: [{ kind: "FOREIGN", orderId: "board-2", raw: { kind: "STEAM", orderId: "board-2" } }] };
    expect(canOfferAdvanced(foreign)).toBe(true);
    expect(advancedKindForOrder(foreign, "board-2")).toBeNull();
    const out = drawAdvancedForNewOrders({ state: foreign, board, newOrderIds: ["board-3"], excludedOrderIds: [], playerStage: 2, rng: seq(0, 0.9) });
    expect(out.state.onBoard).toEqual([foreign.onBoard[0], { kind: "BAKE", orderId: "board-3" }]);
  });

  it("markAdvancedOrder は既に印のある注文・ボードに無い注文には付けない", () => {
    const once = markAdvancedOrder(E, board, "board-1", "BAKE")!;
    expect(markAdvancedOrder(once.state, once.board, "board-1", "MEMORY")).toBeNull();
    expect(markAdvancedOrder(E, board, "board-42", "MEMORY")).toBeNull();
    // 条件の無い注文ではボードは同じもの。
    expect(markAdvancedOrder(E, board, "board-2", "MEMORY")!.board).toBe(board);
  });

  it("newOrderIdsOf は後のボードにだけある id を並び順で返す", () => {
    const after = boardOf({ id: "board-1", recipeId: "margherita" }, { id: "board-4", recipeId: "pepperoni" }, { id: "board-5", recipeId: "bismarck" });
    expect(newOrderIdsOf(board, after)).toEqual(["board-4", "board-5"]);
    expect(newOrderIdsOf(null, after)).toEqual(["board-1", "board-4", "board-5"]);
  });
});

describe("普通に作る・挑戦・失敗・掃除（§4.4・§5.2.4・§10.2）", () => {
  const board = boardOf({ id: "board-1", recipeId: "margherita" }, { id: "board-2", recipeId: "marinara" });
  const marked = markAdvancedOrder(E, board, "board-1", "MEMORY")!.state;

  it("A-6: 「普通に作る」は印だけを外し、downgraded を数える。印が無ければ何もしない", () => {
    const out = downgradeAdvancedOrder(marked, "board-1");
    expect(out.kind).toBe("MEMORY");
    expect(out.state.onBoard).toEqual([]);
    expect(out.state.stats.MEMORY).toMatchObject({ offered: 1, downgraded: 1 });
    expect(downgradeAdvancedOrder(out.state, "board-1")).toEqual({ state: out.state, kind: null });
    expect(downgradeAdvancedOrder(marked, "board-2").state).toBe(marked);
  });

  it("調理を始めると taken を数え、ラウンドの一時的な値を返す。印が無ければ null", () => {
    const out = startAdvancedRound(marked, "board-1");
    expect(out.active).toEqual({ orderId: "board-1", kind: "MEMORY" });
    expect(out.state.stats.MEMORY.taken).toBe(1);
    expect(out.state.onBoard).toEqual(marked.onBoard);
    expect(startAdvancedRound(marked, "board-2")).toEqual({ state: marked, active: null });
  });

  it("A-11: ゲートの失敗は failed を数え、印は残す", () => {
    const after = noteAdvancedGateFailure(marked, { orderId: "board-1", kind: "MEMORY" });
    expect(after.stats.MEMORY.failed).toBe(1);
    expect(after.onBoard).toEqual(marked.onBoard);
  });

  it("ボードに無い注文の印は掃除で外す（未知の種類も）。記録は変えない。変化が無ければ同じ state", () => {
    const withForeign: AdvancedOrdersSaveState = {
      ...marked,
      onBoard: [...marked.onBoard, { kind: "FOREIGN", orderId: "board-8", raw: { kind: "STEAM", orderId: "board-8" } }],
    };
    expect(pruneOrphanAdvancedMarks(withForeign, ["board-1"]).onBoard).toEqual(marked.onBoard);
    expect(pruneOrphanAdvancedMarks(withForeign, [])).toEqual({ ...marked, onBoard: [] });
    expect(pruneOrphanAdvancedMarks(marked, ["board-1", "board-2"])).toBe(marked);
  });
});

describe("達成と報酬（§6・§7・A-12・A-13・A-16）", () => {
  it("★3 以上で達成。★3 +40／★4 +60／★5 +90 Pitz × 段階係数、評判 +1／+2／+2", () => {
    expect(evaluateAdvancedCredit({ kind: "MEMORY", stars: 3, recipeStage: 1 })).toMatchObject({ met: true, bonusPitz: 40, reputation: 1 });
    expect(evaluateAdvancedCredit({ kind: "BAKE", stars: 4, recipeStage: 1 })).toMatchObject({ met: true, bonusPitz: 60, reputation: 2 });
    expect(evaluateAdvancedCredit({ kind: "MEMORY", stars: 5, recipeStage: 1 })).toMatchObject({ met: true, bonusPitz: 90, reputation: 2 });
    // §9.4 の例: ★4・×1.1 → +66
    expect(evaluateAdvancedCredit({ kind: "MEMORY", stars: 4, recipeStage: 2 })).toMatchObject({ bonusPitz: 66, stageMultiplier: 1.1 });
    for (let stage = 1; stage <= 5; stage++) {
      expect(evaluateAdvancedCredit({ kind: "BAKE", stars: 5, recipeStage: stage }).bonusPitz).toBe(
        Math.round(90 * ORDER_STAGE_PITZ_MULTIPLIERS[stage - 1]),
      );
    }
  });

  it("★1・★2 は未達: ボーナスも評判も 0（罰なし）", () => {
    for (const stars of [1, 2]) {
      expect(evaluateAdvancedCredit({ kind: "MEMORY", stars, recipeStage: 5 })).toMatchObject({
        met: false,
        bonusPitz: 0,
        reputation: 0,
        satisfactionConditionMet: false,
      });
    }
    expect(isAdvancedMet(Number.NaN)).toBe(false);
  });

  it("A-16: 上級達成は常連の満足度で条件達成と同じ +1（新しい入力を足さない）", () => {
    const credit = evaluateAdvancedCredit({ kind: "BAKE", stars: 4, recipeStage: 1 });
    const withBonus = satisfactionDelta({ stars: 4, conditionMet: credit.satisfactionConditionMet, isRequest: false });
    const plain = satisfactionDelta({ stars: 4, conditionMet: false, isRequest: false });
    expect(withBonus - plain).toBe(SATISFACTION_CONDITION_BONUS);
  });

  it("提供で印を外し served・met を数え、ボーナスは 1 回だけ（2 回目は印が無いので null）", () => {
    const board = boardOf({ id: "board-1", recipeId: "margherita" });
    const marked = markAdvancedOrder(E, board, "board-1", "BAKE")!.state;
    const active = { orderId: "board-1", kind: "BAKE" as const };
    const first = settleAdvancedServe(marked, { active, stars: 4, recipeStage: 1 });
    expect(first.credit).toMatchObject({ met: true, bonusPitz: 60 });
    expect(first.state.onBoard).toEqual([]);
    expect(first.state.stats.BAKE).toMatchObject({ offered: 1, served: 1, met: 1 });
    const second = settleAdvancedServe(first.state, { active, stars: 4, recipeStage: 1 });
    expect(second.credit).toBeNull();
    expect(second.state).toBe(first.state);
  });

  it("未達の提供は served だけを数える", () => {
    const marked = markAdvancedOrder(E, boardOf({ id: "board-1", recipeId: "margherita" }), "board-1", "MEMORY")!.state;
    const out = settleAdvancedServe(marked, { active: { orderId: "board-1", kind: "MEMORY" }, stars: 2, recipeStage: 1 });
    expect(out.credit?.met).toBe(false);
    expect(out.state.stats.MEMORY).toMatchObject({ served: 1, met: 0 });
  });

  it("ラウンドの種類と印が食い違えば上級として精算しない（印の掃除だけ）", () => {
    const marked = markAdvancedOrder(E, boardOf({ id: "board-1", recipeId: "margherita" }), "board-1", "MEMORY")!.state;
    const out = settleAdvancedServe(marked, { active: { orderId: "board-1", kind: "BAKE" }, stars: 5, recipeStage: 1 });
    expect(out.credit).toBeNull();
    expect(out.state.onBoard).toEqual([]);
    expect(out.state.stats).toEqual(marked.stats);
  });
});

describe("性質テスト（§6.5-2）: 実際のボードの生成・補充と組み合わせる", () => {
  it("どの乱数でも: 上級は上限以下・印はボード上の注文だけ・上級の注文は条件なし・詰み防止が成り立つ・印でレシピは変わらない", () => {
    for (let seed = 1; seed <= 150; seed++) {
      const rng = lcg(seed);
      const c = ctx({ rng, playerStage: 2 + (seed % 4) });
      let board = ensureOrderBoard(null, c);
      let state: AdvancedOrdersSaveState = E;
      ({ state, board } = drawAdvancedForNewOrders({ state, board, newOrderIds: newOrderIdsOf(null, board), excludedOrderIds: [], playerStage: c.playerStage, rng }));
      for (let step = 0; step < 25; step++) {
        const recipesBefore = board.orders.map((o) => o.recipeId);
        // ときどき「普通に作る」（レシピは変えない）
        if (rng() < 0.2) {
          const target = activeAdvancedMarks(state)[0];
          if (target) {
            state = downgradeAdvancedOrder(state, target.orderId).state;
            expect(board.orders.map((o) => o.recipeId)).toEqual(recipesBefore);
          }
        }
        // 1 件提供して補充
        const served = board.orders[Math.floor(rng() * board.orders.length)];
        const active = advancedKindForOrder(state, served.id);
        if (active) state = settleAdvancedServe(state, { active: { orderId: served.id, kind: active }, stars: 1 + Math.floor(rng() * 5), recipeStage: 1 }).state;
        const before = board;
        const refilled = replaceServedOrder(board, served.id, { ...c, lastServedRecipeId: served.recipeId });
        state = pruneOrphanAdvancedMarks(state, refilled.orders.map((o) => o.id));
        const drawn = drawAdvancedForNewOrders({
          state,
          board: refilled,
          newOrderIds: newOrderIdsOf(before, refilled),
          excludedOrderIds: [],
          playerStage: c.playerStage,
          rng,
        });
        // 上級の印は実行可能性を変えない（レシピ・並びは同じ）
        expect(drawn.board.orders.map((o) => o.recipeId)).toEqual(refilled.orders.map((o) => o.recipeId));
        state = drawn.state;
        board = drawn.board;

        const marks = activeAdvancedMarks(state);
        expect(marks.length).toBeLessThanOrEqual(ADVANCED_MAX_ON_BOARD);
        const ids = new Set(board.orders.map((o) => o.id));
        for (const m of marks) {
          expect(ids.has(m.orderId)).toBe(true);
          expect(board.orders.find((o) => o.id === m.orderId)!.condition).toBeNull();
        }
        expect(board.orders.some((o) => isOrderExecutable(o.recipeId, c.inputs))).toBe(true);
        // 記録は単調で、達成 ≦ 提供
        for (const k of ["MEMORY", "BAKE"] as const) expect(state.stats[k].met).toBeLessThanOrEqual(state.stats[k].served);
      }
    }
  });

  it("出現の割合: 上限で飛ばす分があるので、新しく引いた注文に占める上級は 25% 以下で、0 ではない", () => {
    let offered = 0;
    let drawnOrders = 0;
    for (let seed = 1; seed <= 60; seed++) {
      const rng = lcg(seed * 7919);
      const c = ctx({ rng, playerStage: 3 });
      let board = ensureOrderBoard(null, c);
      let state: AdvancedOrdersSaveState = E;
      for (let step = 0; step < 40; step++) {
        const served = board.orders[Math.floor(rng() * board.orders.length)];
        const kind = advancedKindForOrder(state, served.id);
        if (kind) state = settleAdvancedServe(state, { active: { orderId: served.id, kind }, stars: 4, recipeStage: 1 }).state;
        const before = board;
        const refilled = replaceServedOrder(board, served.id, { ...c, lastServedRecipeId: served.recipeId });
        state = pruneOrphanAdvancedMarks(state, refilled.orders.map((o) => o.id));
        const newIds = newOrderIdsOf(before, refilled);
        drawnOrders += newIds.length;
        ({ state, board } = drawAdvancedForNewOrders({ state, board: refilled, newOrderIds: newIds, excludedOrderIds: [], playerStage: 3, rng }));
      }
      offered += state.stats.MEMORY.offered + state.stats.BAKE.offered;
    }
    const share = offered / drawnOrders;
    expect(share).toBeGreaterThan(0.1);
    expect(share).toBeLessThanOrEqual(0.25 + 0.03);
  });
});
