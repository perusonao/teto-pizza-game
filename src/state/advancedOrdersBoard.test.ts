import { describe, expect, it } from "vitest";

// 上級注文 1.0 PR-2: ボードと上級をつなぐ純関数（設計書 §4.1・§4.5・§7.3）。
import { STARTER_INGREDIENT_IDS } from "../data/ingredients";
import type { RecipeId } from "../data/recipes";
import { advancedExcludedOrderIds, applyAdvancedOnBoardChange } from "./advancedOrdersBoard";
import { ADVANCED_MAX_ON_BOARD } from "./advancedOrdersTuning";
import type { OrderBoard, OrderBoardContext } from "./orderBoard";
import { EMPTY_ADVANCED_ORDERS_SAVE } from "./save/advancedOrdersSave";
import { EMPTY_REGULARS_SAVE, type RegularsSaveState } from "./save/regularsSave";

const board = (ids: [string, string][], nextSeq = 10): OrderBoard => ({
  orders: ids.map(([id, recipeId]) => ({ id, recipeId: recipeId as RecipeId, condition: null })),
  nextSeq,
});

function ctx(over: Partial<OrderBoardContext> = {}, owned: readonly string[] = STARTER_INGREDIENT_IDS): OrderBoardContext {
  return {
    menuRecipeIds: ["margherita", "marinara"],
    inputs: {
      dex: [],
      ownedIngredientIds: owned,
      unlockedForShopIngredientIds: [],
      inventory: {},
      pitzBalance: 0,
    },
    playerStage: 2,
    rng: () => 0,
    ...over,
  };
}

const withRequest = (orderId: string): RegularsSaveState => ({
  ...EMPTY_REGULARS_SAVE,
  requests: [{ kind: "KODAWARI", id: "req-1", customer: "fumi", orderId, line: 0 }],
});

describe("advancedExcludedOrderIds", () => {
  it("常連リクエストの枠は除く", () => {
    const b = board([["board-1", "margherita"], ["board-2", "margherita"], ["board-3", "margherita"]]);
    const ex = advancedExcludedOrderIds(b, ["board-3"], ctx(), withRequest("board-3"));
    expect(ex).toContain("board-3");
  });

  it("実行可能な注文が新しい 1 件だけのとき（詰み防止の強制枠）は除く", () => {
    // marinara は garlic・oregano が無く作れない。margherita（新しい注文）だけが作れる。
    const b = board([["board-1", "marinara"], ["board-2", "marinara"], ["board-3", "margherita"]]);
    expect(advancedExcludedOrderIds(b, ["board-3"], ctx(), undefined)).toContain("board-3");
  });

  it("他にも実行可能な注文があれば新しい注文は除かない", () => {
    const b = board([["board-1", "margherita"], ["board-2", "marinara"], ["board-3", "margherita"]]);
    expect(advancedExcludedOrderIds(b, ["board-3"], ctx(), undefined)).not.toContain("board-3");
  });
});

describe("applyAdvancedOnBoardChange", () => {
  const before = board([["board-1", "margherita"], ["board-2", "margherita"]]);
  const after = board([["board-1", "margherita"], ["board-2", "margherita"], ["board-3", "margherita"]]);

  it("新しい注文が当たれば印が付く（rng=0 は必ず当たり）", () => {
    const r = applyAdvancedOnBoardChange({
      advancedOrders: EMPTY_ADVANCED_ORDERS_SAVE,
      boardBefore: before,
      boardAfter: after,
      ctx: ctx(),
      regulars: undefined,
    });
    expect(r.advancedOrders.onBoard.map((m) => m.orderId)).toEqual(["board-3"]);
  });

  it("リクエストの枠には付かない", () => {
    const r = applyAdvancedOnBoardChange({
      advancedOrders: EMPTY_ADVANCED_ORDERS_SAVE,
      boardBefore: before,
      boardAfter: after,
      ctx: ctx(),
      regulars: withRequest("board-3"),
    });
    expect(r.advancedOrders.onBoard).toEqual([]);
  });

  it("解放前（駆け出し）は付かない", () => {
    const r = applyAdvancedOnBoardChange({
      advancedOrders: EMPTY_ADVANCED_ORDERS_SAVE,
      boardBefore: before,
      boardAfter: after,
      ctx: ctx({ playerStage: 1 }),
      regulars: undefined,
    });
    expect(r.advancedOrders.onBoard).toEqual([]);
  });

  it("新しい注文が無ければ、ボードに無い印の掃除だけをする", () => {
    const r = applyAdvancedOnBoardChange({
      advancedOrders: { ...EMPTY_ADVANCED_ORDERS_SAVE, onBoard: [{ orderId: "board-9", kind: "MEMORY" }] },
      boardBefore: after,
      boardAfter: after,
      ctx: ctx(),
      regulars: undefined,
    });
    expect(r.advancedOrders.onBoard).toEqual([]);
    expect(r.board).toBe(after);
  });

  it("上限に届いていれば追加しない", () => {
    const marks = Array.from({ length: ADVANCED_MAX_ON_BOARD }, (_, i) => ({ orderId: `board-${i + 1}`, kind: "BAKE" as const }));
    const r = applyAdvancedOnBoardChange({
      advancedOrders: { ...EMPTY_ADVANCED_ORDERS_SAVE, onBoard: marks },
      boardBefore: before,
      boardAfter: after,
      ctx: ctx(),
      regulars: undefined,
    });
    expect(r.advancedOrders.onBoard).toHaveLength(ADVANCED_MAX_ON_BOARD);
  });

  it("印を付けた注文は条件を外す（上級は条件を置き換える）", () => {
    const withCond: OrderBoard = {
      ...after,
      orders: after.orders.map((o) => (o.id === "board-3" ? { ...o, condition: { kind: "TIME" } as never } : o)),
    };
    const r = applyAdvancedOnBoardChange({
      advancedOrders: EMPTY_ADVANCED_ORDERS_SAVE,
      boardBefore: before,
      boardAfter: withCond,
      ctx: ctx(),
      regulars: undefined,
    });
    expect(r.board.orders.find((o) => o.id === "board-3")!.condition).toBeNull();
  });
});
