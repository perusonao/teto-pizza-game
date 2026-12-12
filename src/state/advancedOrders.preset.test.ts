/**
 * 上級注文 1.0 PR-5（設計書 §6.5-6）: 検証用プリセット `presetAdvancedOrder` と、reducer の `PRESET_ADVANCED_ORDER`、
 * stats の一覧（`advancedStatsRows`）。
 */
import { describe, expect, it } from "vitest";
import type { RecipeId } from "../data/recipes";
import { advancedKindForOrder, presetAdvancedOrder } from "./advancedOrders";
import { advancedStatsRows, formatRate } from "./advancedOrdersStats";
import { createInitialGameState, gameReducer } from "./gameReducer";
import type { OrderBoard } from "./orderBoard";
import { EMPTY_ADVANCED_ORDERS_SAVE, type AdvancedOrdersSaveState } from "./save/advancedOrdersSave";

const board = (...ids: [string, string][]): OrderBoard => ({
  orders: ids.map(([id, recipeId]) => ({ id, recipeId: recipeId as RecipeId, condition: null })),
  nextSeq: 50,
});
const B3 = board(["board-1", "margherita"], ["board-2", "marinara"], ["board-3", "pepperoni"]);
const E = EMPTY_ADVANCED_ORDERS_SAVE;

describe("presetAdvancedOrder（§6.5-6）", () => {
  it("marks the first eligible order with the kind and counts `offered` (no unlock stage / chance involved)", () => {
    const r = presetAdvancedOrder(E, B3, "BAKE");
    expect(r).not.toBeNull();
    expect(r!.state.onBoard).toEqual([{ kind: "BAKE", orderId: "board-1" }]);
    expect(r!.state.stats.BAKE.offered).toBe(1);
    expect(r!.state.stats.MEMORY.offered).toBe(0);
    expect(r!.board.orders.map((o) => o.recipeId)).toEqual(B3.orders.map((o) => o.recipeId));
  });

  it("is a no-op when the board already holds a mark of that kind (a re-run never stacks or recounts)", () => {
    const first = presetAdvancedOrder(E, B3, "MEMORY")!;
    expect(presetAdvancedOrder(first.state, first.board, "MEMORY")).toBeNull();
  });

  it("switching the kind moves the mark (the board holds one advanced order) without touching other counts", () => {
    const first = presetAdvancedOrder(E, B3, "MEMORY")!;
    const second = presetAdvancedOrder(first.state, first.board, "BAKE")!;
    expect(second.state.onBoard).toEqual([{ kind: "BAKE", orderId: "board-1" }]);
    expect(second.state.stats.MEMORY.offered).toBe(1);
    expect(second.state.stats.BAKE.offered).toBe(1);
  });

  it("skips the order being cooked and keeps its mark", () => {
    const first = presetAdvancedOrder(E, B3, "MEMORY")!; // board-1 MEMORY
    const r = presetAdvancedOrder(first.state, first.board, "BAKE", "board-1")!;
    expect(advancedKindForOrder(r.state, "board-1")).toBe("MEMORY");
    expect(advancedKindForOrder(r.state, "board-2")).toBe("BAKE");
  });

  it("returns null when no order can take it", () => {
    expect(presetAdvancedOrder(E, board(), "BAKE")).toBeNull();
    expect(presetAdvancedOrder(E, board(["board-1", "margherita"]), "BAKE", "board-1")).toBeNull();
  });
});

describe("PRESET_ADVANCED_ORDER (reducer)", () => {
  const base = createInitialGameState([], [], 0, {}, [], [], {}, {}, undefined, [], {});
  it("does nothing while the advanced orders are off (no `advancedOrders`) -- today's behaviour", () => {
    const s = { ...base, orderBoard: B3 };
    expect(gameReducer(s, { type: "PRESET_ADVANCED_ORDER", kind: "BAKE" })).toBe(s);
  });
  it("does nothing without a board", () => {
    const s = { ...base, advancedOrders: E };
    expect(gameReducer(s, { type: "PRESET_ADVANCED_ORDER", kind: "BAKE" })).toBe(s);
  });
  it("marks one order while on, and a second dispatch of the same kind changes nothing", () => {
    const s = { ...base, orderBoard: B3, advancedOrders: E };
    const a = gameReducer(s, { type: "PRESET_ADVANCED_ORDER", kind: "MEMORY" });
    expect(a.advancedOrders?.onBoard).toEqual([{ kind: "MEMORY", orderId: "board-1" }]);
    expect(gameReducer(a, { type: "PRESET_ADVANCED_ORDER", kind: "MEMORY" })).toBe(a);
  });
  it("never marks the order being cooked", () => {
    const marked: AdvancedOrdersSaveState = { ...E, onBoard: [{ kind: "MEMORY", orderId: "board-1" }] };
    const s = { ...base, orderBoard: B3, advancedOrders: marked, activeBoardOrder: { orderId: "board-1" } } as unknown as typeof base;
    const a = gameReducer(s, { type: "PRESET_ADVANCED_ORDER", kind: "BAKE" });
    expect(advancedKindForOrder(a.advancedOrders!, "board-1")).toBe("MEMORY");
    expect(advancedKindForOrder(a.advancedOrders!, "board-2")).toBe("BAKE");
  });
});

describe("advancedStatsRows（§6.5-3・§6.5-4）", () => {
  const zero = { offered: 0, taken: 0, downgraded: 0, served: 0, met: 0, failed: 0 };
  it("has both kinds, with `-` rates while nothing is counted", () => {
    const rows = advancedStatsRows(E);
    expect(rows.map((r) => r.kind)).toEqual(["MEMORY", "BAKE"]);
    expect(rows.every((r) => r.downgradeRate === null && r.failRate === null && r.metRate === null)).toBe(true);
    expect(formatRate(null)).toBe("-");
  });
  it("derives the downgrade / fail / met rates from the counts", () => {
    const state: AdvancedOrdersSaveState = {
      ...E,
      stats: { MEMORY: { ...zero, taken: 6, downgraded: 2, served: 5, met: 4, failed: 1 }, BAKE: { ...zero, taken: 1, downgraded: 3, served: 1, met: 0, failed: 1 } },
    };
    const [m, b] = advancedStatsRows(state);
    expect(m.downgradeRate).toBeCloseTo(2 / 8);
    expect(m.failRate).toBeCloseTo(1 / 6);
    expect(m.metRate).toBeCloseTo(4 / 5);
    expect(b.downgradeRate).toBeCloseTo(3 / 4);
    expect(formatRate(b.downgradeRate)).toBe("75%");
    expect(formatRate(m.metRate)).toBe("80%");
  });
});
