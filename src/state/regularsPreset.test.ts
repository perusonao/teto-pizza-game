/**
 * 常連 1.0 PR-5（設計書 §6.6-5）: 検証用プリセット `presetRegularRequest` と reducer の `PRESET_REGULAR_REQUEST`、
 * 常連 stats の一覧（`regularsStatsView`）。
 */
import { describe, expect, it } from "vitest";
import { STARTER_INGREDIENT_IDS } from "../data/ingredients";
import type { RecipeId } from "../data/recipes";
import { createInitialGameState, gameReducer } from "./gameReducer";
import type { OrderBoard, OrderBoardContext } from "./orderBoard";
import { activeKodawariRequests, regularByKey } from "./regulars";
import { presetRegularRequest } from "./regularsBoard";
import { regularsStatsView } from "./regularsStats";
import { EMPTY_REGULARS_SAVE, type RegularsSaveState } from "./save/regularsSave";

const board = (...recipeIds: string[]): OrderBoard => ({
  orders: recipeIds.map((recipeId, i) => ({ id: `board-${i + 1}`, recipeId: recipeId as RecipeId, condition: null })),
  nextSeq: recipeIds.length + 1,
});
const ctx = (menuRecipeIds: string[]): OrderBoardContext => ({
  menuRecipeIds,
  inputs: { dex: [], ownedIngredientIds: STARTER_INGREDIENT_IDS, unlockedForShopIngredientIds: [], inventory: {}, pitzBalance: 0 },
  playerStage: 1,
  lastServedRecipeId: null,
});
const fumiReady: RegularsSaveState = {
  ...EMPTY_REGULARS_SAVE,
  byCustomer: { fumi: { sat: 20, served: 5, ms: [1], req: 0, reqAt: 0 } },
  boardServed: 5,
};
const MENU = ["margherita", "marinara", "funghi", "bismarck", "pepperoni"];

describe("presetRegularRequest（§6.6-5）", () => {
  it("turns one board card into a request of a ready regular, ignoring the chance and the global gap", () => {
    const gapped = { ...fumiReady, reqGapAt: 99 }; // 全体の間隔の途中（通常の抽選なら出ない）
    const r = presetRegularRequest({ regulars: gapped, board: board("marinara", "funghi", "bismarck"), ctx: ctx(MENU) });
    expect(r).not.toBeNull();
    const reqs = activeKodawariRequests(r!.regulars);
    expect(reqs).toHaveLength(1);
    expect(reqs[0].customer).toBe("fumi");
    expect(r!.board.orders.some((o) => o.id === reqs[0].orderId)).toBe(true);
    expect(r!.board.orders).toHaveLength(3);
  });

  it("is a no-op when a request is already on the board (a re-run never stacks)", () => {
    const first = presetRegularRequest({ regulars: fumiReady, board: board("marinara", "funghi", "bismarck"), ctx: ctx(MENU) })!;
    expect(presetRegularRequest({ regulars: first.regulars, board: first.board, ctx: ctx(MENU) })).toBeNull();
  });

  it("keeps the per-regular rules: no milestone 1 / still waiting / no menu recipe -> null", () => {
    const b = board("marinara", "funghi", "bismarck");
    expect(presetRegularRequest({ regulars: EMPTY_REGULARS_SAVE, board: b, ctx: ctx(MENU) })).toBeNull();
    const waiting = { ...fumiReady, byCustomer: { fumi: { sat: 20, served: 5, ms: [1], req: 0, reqAt: 50 } } };
    expect(presetRegularRequest({ regulars: waiting, board: b, ctx: ctx(MENU) })).toBeNull();
    expect(presetRegularRequest({ regulars: fumiReady, board: b, ctx: ctx(MENU.filter((id) => !(regularByKey("fumi").recipeIds as readonly string[]).includes(id))) })).toBeNull();
  });

  it("never replaces the order being cooked", () => {
    const r = presetRegularRequest({ regulars: fumiReady, board: board("marinara", "funghi", "bismarck"), ctx: ctx(MENU), exceptOrderId: "board-3" });
    expect(r).not.toBeNull();
    expect(r!.board.orders.find((o) => o.id === "board-3")).toBeDefined();
    expect(activeKodawariRequests(r!.regulars)[0].orderId).not.toBe("board-3");
  });
});

describe("PRESET_REGULAR_REQUEST (reducer)", () => {
  const base = createInitialGameState([], [], 0, {}, [], [], {}, {}, undefined, [], {});
  const withBoard = (regulars?: RegularsSaveState) => ({ ...base, orderBoard: board("marinara", "funghi", "bismarck"), ...(regulars ? { regulars } : {}) });
  it("does nothing while the regulars are off (no `regulars`) -- today's behaviour", () => {
    const s = withBoard();
    expect(gameReducer(s, { type: "PRESET_REGULAR_REQUEST" })).toBe(s);
  });
  it("does nothing without a board", () => {
    const s = { ...base, regulars: fumiReady };
    expect(gameReducer(s, { type: "PRESET_REGULAR_REQUEST" })).toBe(s);
  });
});

describe("regularsStatsView（§6.6-6）", () => {
  it("lists the 10 regulars in cast order, 0 while nothing is counted, and no active request", () => {
    const v = regularsStatsView(EMPTY_REGULARS_SAVE);
    expect(v.rows).toHaveLength(10);
    expect(v.rows.every((r) => r.satisfaction === 0 && r.served === 0 && r.milestones === 0)).toBe(true);
    expect(v.activeRequests).toEqual([]);
    expect(v.declineOrders).toBe(0);
  });
  it("reads the clocks and the active request without changing the state", () => {
    const s: RegularsSaveState = {
      ...fumiReady,
      boardServed: 10,
      reqGapAt: 12,
      declineAt: 14,
      byCustomer: { fumi: { sat: 40, served: 12, ms: [1, 2], req: 1, reqAt: 16 } },
      requests: [{ kind: "KODAWARI", id: "rq-3", customer: "fumi", orderId: "board-7", line: 0 }],
    };
    const frozen = JSON.stringify(s);
    const v = regularsStatsView(s);
    const fumi = v.rows.find((r) => r.key === "fumi")!;
    expect(fumi).toMatchObject({ satisfaction: 40, served: 12, milestones: 2, requests: 1, requestWaitOrders: 6 });
    expect(v.requestGapOrders).toBe(2);
    expect(v.declineOrders).toBe(4);
    expect(v.activeRequests).toEqual([{ nameJa: fumi.nameJa, orderId: "board-7" }]);
    expect(JSON.stringify(s)).toBe(frozen);
  });
});
