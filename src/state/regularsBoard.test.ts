import { describe, expect, it } from "vitest";

// 常連 1.0 PR-2: ボードとリクエストをつなぐ純関数（./regularsBoard.ts）と、ボード側の追加（./orderBoard.ts）。
import { STARTER_INGREDIENT_IDS } from "../data/ingredients";
import type { RecipeId } from "../data/recipes";
import {
  ensureOrderBoard,
  ensureOrderBoardDetailed,
  isOrderExecutable,
  replaceServedOrder,
  replaceSlotWithOrder,
  type OrderBoard,
  type OrderBoardContext,
} from "./orderBoard";
import { activeKodawariRequests } from "./regulars";
import { drawRequestOnRefill, reconcileRequestsWithBoard, withdrawRequest } from "./regularsBoard";
import { REQUEST_COOLDOWN_PER_REGULAR, REQUEST_GLOBAL_GAP } from "./regularsTuning";
import { EMPTY_REGULARS_SAVE, type RegularsSaveState } from "./save/regularsSave";

const board = (...recipeIds: string[]): OrderBoard => ({
  orders: recipeIds.map((recipeId, i) => ({ id: `board-${i + 1}`, recipeId: recipeId as RecipeId, condition: null })),
  nextSeq: recipeIds.length + 1,
});

/** 所持金 0・常備材料だけ（margherita だけが作れる）。`withMarinara` なら marinara・bismarck の材料も在庫あり。 */
function ctxOf(menuRecipeIds: string[], rngValues: number[] | number, extra: Partial<OrderBoardContext> = {}, withMarinara = false): OrderBoardContext {
  const values = Array.isArray(rngValues) ? [...rngValues] : null;
  return {
    menuRecipeIds,
    inputs: {
      dex: [],
      ownedIngredientIds: withMarinara ? [...STARTER_INGREDIENT_IDS, "garlic", "oregano", "egg"] : STARTER_INGREDIENT_IDS,
      unlockedForShopIngredientIds: [],
      inventory: withMarinara ? { garlic: 30, oregano: 30, egg: 30 } : {},
      pitzBalance: 0,
    },
    playerStage: 1,
    lastServedRecipeId: null,
    rng: () => (values ? (values.length > 1 ? values.shift()! : values[0]) : (rngValues as number)),
    ...extra,
  };
}

const fumiReady: RegularsSaveState = {
  ...EMPTY_REGULARS_SAVE,
  byCustomer: { fumi: { sat: 20, served: 5, ms: [1], req: 0, reqAt: 0 } },
  boardServed: 5,
};

describe("orderBoard: ensureOrderBoardDetailed / replaceSlotWithOrder", () => {
  it("ensureOrderBoard は従来どおり（Detailed の board と同じ）。強制枠で差し替えた注文の id を返す", () => {
    const b = board("funghi", "pepperoni", "marinara");
    const ctx = ctxOf(["margherita", "marinara", "funghi", "pepperoni"], 0);
    const detailed = ensureOrderBoardDetailed(b, ctx);
    expect(ensureOrderBoard(b, ctxOf(["margherita", "marinara", "funghi", "pepperoni"], 0))).toEqual(detailed.board);
    expect(detailed.forcedOutOrderId).not.toBeNull();
    expect(detailed.board.orders.map((o) => o.id)).not.toContain(detailed.forcedOutOrderId);
    expect(detailed.board.orders.some((o) => o.recipeId === "margherita")).toBe(true);
  });

  it("実行可能な注文があれば強制枠は無い（forcedOutOrderId = null・同じ board）", () => {
    const b = board("margherita", "funghi", "pepperoni");
    const detailed = ensureOrderBoardDetailed(b, ctxOf(["margherita", "funghi", "pepperoni"], 0));
    expect(detailed).toEqual({ board: b, forcedOutOrderId: null });
    expect(detailed.board).toBe(b);
  });

  it("replaceSlotWithOrder: 指定の枠だけを差し替える（位置・枚数は不変、id は新しい連番）", () => {
    const b = board("margherita", "funghi", "pepperoni");
    const out = replaceSlotWithOrder(b, "board-2", { recipeId: "marinara" as RecipeId, condition: { kind: "QUALITY", minStars: 4 } }, ctxOf(["margherita", "marinara", "funghi", "pepperoni"], 0));
    expect(out.orderId).toBe("board-4");
    expect(out.board.orders.map((o) => o.recipeId)).toEqual(["margherita", "marinara", "pepperoni"]);
    expect(out.board.orders[1].condition).toEqual({ kind: "QUALITY", minStars: 4 });
    expect(out.board.nextSeq).toBe(5);
  });

  it("replaceSlotWithOrder: 他の枠と同じレシピ・無い枠は何もしない", () => {
    const b = board("margherita", "funghi", "pepperoni");
    const ctx = ctxOf(["margherita", "funghi", "pepperoni"], 0);
    expect(replaceSlotWithOrder(b, "board-2", { recipeId: "pepperoni" as RecipeId, condition: null }, ctx)).toEqual({ board: b, orderId: null });
    expect(replaceSlotWithOrder(b, "board-9", { recipeId: "marinara" as RecipeId, condition: null }, ctx)).toEqual({ board: b, orderId: null });
  });

  it("replaceSlotWithOrder: 差し替えで実行可能な注文が無くなれば、その枠が強制枠に替わり orderId = null", () => {
    const b = board("margherita", "funghi", "pepperoni");
    const out = replaceSlotWithOrder(b, "board-1", { recipeId: "napoletana" as RecipeId, condition: null }, ctxOf(["margherita", "funghi", "pepperoni", "napoletana"], 0));
    expect(out.orderId).toBeNull();
    expect(out.board.orders.some((o) => isOrderExecutable(o.recipeId, ctxOf([], 0).inputs))).toBe(true);
  });
});

describe("drawRequestOnRefill（H-1・H-2・H-3）", () => {
  const menu = ["margherita", "marinara", "funghi", "pepperoni"];

  function refill(regulars: RegularsSaveState, rng: number[] | number, withMarinara = true, menuIds = menu) {
    const before = board("margherita", "funghi", "pepperoni");
    const ctx = ctxOf(menuIds, rng, { lastServedRecipeId: "margherita" }, withMarinara);
    const after = replaceServedOrder(before, "board-1", ctx);
    return { before, after, out: drawRequestOnRefill({ regulars, boardBefore: before, boardAfter: after, replacedOrderId: "board-1", ctx }) };
  }

  it("当たり: 補充した枠をリクエストに差し替え、一覧に足す", () => {
    const { after, out } = refill(fumiReady, 0);
    expect(out.board.orders).toHaveLength(3);
    expect(out.board.orders[0].recipeId).toBe("marinara");
    expect(out.board.orders[0].id).not.toBe(after.orders[0].id);
    expect(out.regulars.requests).toEqual([{ kind: "KODAWARI", id: "rq-1", customer: "fumi", orderId: out.board.orders[0].id, line: 0 }]);
    // 待ち・間隔は始まらない（始まるのは終わったとき）
    expect(out.regulars.reqGapAt).toBe(0);
    expect(out.regulars.byCustomer).toBe(fumiReady.byCustomer);
  });

  it("外れ・出せない状態では、補充後のボードと同じ regulars をそのまま返す", () => {
    const miss = refill(fumiReady, 0.5);
    expect(miss.out).toEqual({ regulars: fumiReady, board: miss.after });
    const gap = refill({ ...fumiReady, reqGapAt: 6 }, 0);
    expect(gap.out.regulars).toEqual({ ...fumiReady, reqGapAt: 6 });
    expect(gap.out.board).toBe(gap.after);
  });

  it("H-3: リクエストの枠が詰み防止の強制枠で差し替えられたら、発生しなかった扱い（regulars も補充後のボードも元のまま）", () => {
    // marinara の材料が無く、ボード上で作れるのは補充枠だけ → リクエスト（marinara）に替えると実行可能が無くなる
    const { after, out } = refill(fumiReady, 0, false);
    expect(after.orders.some((o) => isOrderExecutable(o.recipeId, ctxOf([], 0).inputs))).toBe(true);
    expect(out.regulars).toBe(fumiReady);
    expect(out.board).toBe(after);
  });

  it("節目の少ない常連を優先する（§6.4）: フミさん（節目 2・並びが先）よりソウタ（節目 1・bismarck）", () => {
    const both: RegularsSaveState = {
      ...fumiReady,
      byCustomer: { fumi: { sat: 45, served: 9, ms: [1, 2], req: 0, reqAt: 0 }, sota: { sat: 20, served: 5, ms: [1], req: 0, reqAt: 0 } },
    };
    // rng 0 なら同数のときは並びの先頭（フミさん）になるが、節目の少ないソウタだけが候補に残る。
    const { out } = refill(both, 0, true, [...menu, "bismarck"]);
    const [request] = activeKodawariRequests(out.regulars);
    expect(request).toMatchObject({ customer: "sota" });
    expect(out.board.orders.find((o) => o.id === request.orderId)?.recipeId).toBe("bismarck");
  });
});

describe("withdrawRequest / reconcileRequestsWithBoard（H-3 と H-4 の区別）", () => {
  const withRequest: RegularsSaveState = {
    ...fumiReady,
    requests: [{ kind: "KODAWARI", id: "rq-1", customer: "fumi", orderId: "board-3", line: 0 }],
    nextRequestSeq: 2,
  };

  it("withdrawRequest: 一覧から外すだけ（待ち・間隔・連番は変えない）", () => {
    const out = withdrawRequest(withRequest, "board-3");
    expect(out).toEqual({ ...withRequest, requests: [] });
    expect(withdrawRequest(withRequest, "board-9")).toBe(withRequest);
  });

  it("強制枠で外れたリクエストは発生しなかった扱い（H-3）", () => {
    const out = reconcileRequestsWithBoard(withRequest, board("margherita", "funghi"), "board-3");
    expect(out).toEqual({ ...withRequest, requests: [] });
  });

  it("それ以外でボードに無いリクエストは終了扱い（H-4: 待ちと全体の間隔）", () => {
    const out = reconcileRequestsWithBoard(withRequest, board("margherita", "funghi"), null);
    expect(out.requests).toEqual([]);
    expect(out.byCustomer.fumi!.reqAt).toBe(5 + REQUEST_COOLDOWN_PER_REGULAR);
    expect(out.reqGapAt).toBe(5 + REQUEST_GLOBAL_GAP);
  });

  it("ボード上にあれば何もしない（同じ値）", () => {
    expect(reconcileRequestsWithBoard(withRequest, board("margherita", "funghi", "marinara"), null)).toBe(withRequest);
  });
});
