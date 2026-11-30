import { describe, expect, it, vi } from "vitest";

// 注文ボードの保存（Owner 2026-11-29）: the board belongs to the shop model, so the startup path runs under it.
vi.mock("../logic/progression/progressionModelFlag", () => ({
  PROGRESSION_MODEL_ID: "shop",
  PROGRESSION_MODEL_DEV_KEY: "teto.dev.progressionModel",
  progressionModelId: () => "shop",
}));

import type { RecipeId } from "../data/recipes";
import { gameReducer } from "./gameReducer";
import { sanitizeStoredOrderBoard, serializeOrderBoard, type OrderBoard } from "./orderBoard";
import { SAVE_STORAGE_KEY, loadSave, persistProgress, type ProgressionSnapshot } from "./persistence";
import { progressionSnapshotOf } from "./roundCommit";
import { buildStartup } from "./startup";
import { memoryStorage } from "./testSupport/memoryStorage";

/**
 * 注文ボードの保存: リロードで引き直せると「手動リロールなし」が崩れるため、ボード（3 枠の注文・各注文の条件・抽選の状態）をセーブの
 * top-level キー `orderBoard` に保存する。セーブキー `teto-pizza-save-v1` は不変。読み込みは fail-soft（壊れた値は新規抽選）。
 */

const entry = (recipeId: string) => ({ recipeId, discovered: true, bestScore: 60, bestStars: 2, timesMade: 1 });
const SAVE = {
  schemaVersion: 2,
  dex: ["margherita", "marinara", "funghi", "bismarck", "pepperoni"].map(entry),
  pitzBalance: 200,
  ownedIngredientIds: ["tomato-sauce", "mozzarella", "basil"],
  missionBest: {},
  shopProgress: { reputation: 45, grantedMenuRecipeIds: [] },
};

const BOARD: OrderBoard = {
  orders: [
    { id: "board-4", recipeId: "funghi" as RecipeId, condition: { kind: "QUALITY", minStars: 4 } },
    { id: "board-7", recipeId: "margherita" as RecipeId, condition: { kind: "TIME", limitMs: 60_000 } },
    { id: "board-6", recipeId: "pepperoni" as RecipeId, condition: null },
  ],
  nextSeq: 8,
};

function storageWith(extra: Record<string, unknown> = {}) {
  return memoryStorage({ [SAVE_STORAGE_KEY]: JSON.stringify({ ...SAVE, ...extra }) });
}
const stored = (storage: ReturnType<typeof memoryStorage>) => JSON.parse(storage.getItem(SAVE_STORAGE_KEY) ?? "null");

describe("保存 → 再読み込みで同じボード", () => {
  it("開いたボードを保存し、リロード（startup）で同一の 3 枠・条件・抽選状態に戻る。開き直しても引き直さない", () => {
    const storage = storageWith();
    const first = buildStartup(storage).state;
    expect(first.orderBoard).toBeNull();
    const opened = gameReducer(first, { type: "OPEN_ORDER_BOARD" });
    expect(opened.orderBoard?.orders).toHaveLength(3);
    persistProgress(progressionSnapshotOf(opened, undefined), storage);
    expect(stored(storage).orderBoard).toEqual(serializeOrderBoard(opened.orderBoard!));

    // Reload: the page starts from the save.
    const reloaded = buildStartup(storage).state;
    expect(reloaded.orderBoard).toEqual(opened.orderBoard);
    const reopened = gameReducer(reloaded, { type: "OPEN_ORDER_BOARD" });
    expect(reopened.orderBoard).toBe(reloaded.orderBoard);
    // Many reloads in a row never redraw it either.
    for (let i = 0; i < 5; i++) {
      const again = gameReducer(buildStartup(storage).state, { type: "OPEN_ORDER_BOARD" });
      expect(again.orderBoard).toEqual(opened.orderBoard);
    }
  });

  it("保存した盤面（条件つき）がそのまま戻る", () => {
    const storage = storageWith({ orderBoard: serializeOrderBoard(BOARD) });
    expect(loadSave(storage).orderBoard).toEqual(BOARD);
    const reopened = gameReducer(buildStartup(storage).state, { type: "OPEN_ORDER_BOARD" });
    expect(reopened.orderBoard).toEqual(BOARD);
  });

  it("提供で補充された盤面も次の保存で上書きされる（最新が勝つ）", () => {
    const storage = storageWith({ orderBoard: serializeOrderBoard(BOARD) });
    const next: OrderBoard = { orders: [BOARD.orders[0], { id: "board-8", recipeId: "bismarck" as RecipeId, condition: null }, BOARD.orders[2]], nextSeq: 9 };
    persistProgress({ ...(loadSave(storage) as ProgressionSnapshot), orderBoard: next }, storage);
    expect(loadSave(storage).orderBoard).toEqual(next);
  });

  it("ボードを持たない保存（legacy・未抽選）は、保存済みのボードに触れない", () => {
    const storage = storageWith({ orderBoard: serializeOrderBoard(BOARD) });
    const before = storage.getItem(SAVE_STORAGE_KEY);
    const state = buildStartup(storage).state;
    persistProgress({ ...progressionSnapshotOf({ ...state, orderBoard: null }, undefined), pitzBalance: 999 }, storage);
    expect(stored(storage).orderBoard).toEqual(JSON.parse(before!).orderBoard);
    expect(stored(storage).pitzBalance).toBe(999);
  });

  it("ボードの無いセーブにはキーを作らない。読み込んだものを書き戻しても書き込まない", () => {
    const plain = storageWith();
    persistProgress(progressionSnapshotOf(buildStartup(plain).state, undefined), plain);
    expect(stored(plain)).not.toHaveProperty("orderBoard");
    const withBoard = storageWith({ orderBoard: serializeOrderBoard(BOARD) });
    const raw = withBoard.getItem(SAVE_STORAGE_KEY);
    persistProgress(loadSave(withBoard) as ProgressionSnapshot, withBoard);
    expect(withBoard.getItem(SAVE_STORAGE_KEY)).toBe(raw);
  });
});

describe("壊れた保存値でも落ちない（新規抽選にフォールバック）", () => {
  const broken: [string, unknown][] = [
    ["文字列", "board"],
    ["数値", 3],
    ["配列", [1, 2, 3]],
    ["null", null],
    ["版が違う", { ...serializeOrderBoard(BOARD), v: 2 }],
    ["orders が配列でない", { v: 1, orders: {}, nextSeq: 3 }],
  ];
  for (const [name, value] of broken) {
    it(`${name}: 読み込みはボードなし、開くと新しく引いて 3 枠・実行可能 1 件以上`, () => {
      const storage = storageWith({ orderBoard: value });
      expect(() => loadSave(storage)).not.toThrow();
      expect(loadSave(storage)).not.toHaveProperty("orderBoard");
      const state = buildStartup(storage).state;
      expect(state.orderBoard).toBeNull();
      const opened = gameReducer(state, { type: "OPEN_ORDER_BOARD" });
      expect(opened.orderBoard?.orders).toHaveLength(3);
    });
  }

  it("壊れた注文だけを捨て、残りは保ち、空いた枠は開いたときに埋まる", () => {
    const raw = {
      v: 1,
      nextSeq: "x",
      orders: [
        { id: "board-2", recipeId: "funghi", condition: { kind: "QUALITY", minStars: 3 } },
        { id: "board-3", recipeId: "no-such-pizza", condition: null },
        { id: "board-4", recipeId: "marinara", condition: { kind: "QUALITY", minStars: 5 } },
        { id: "board-5", recipeId: "funghi", condition: null },
        { id: "oops", recipeId: "bismarck", condition: null },
        { id: "board-9", recipeId: "margherita", condition: { kind: "TIME", limitMs: -1 } },
        "junk",
        { id: "board-6", recipeId: "pepperoni" },
      ],
    };
    const board = sanitizeStoredOrderBoard(raw)!;
    expect(board.orders.map((o) => [o.id, o.recipeId, o.condition])).toEqual([
      ["board-2", "funghi", { kind: "QUALITY", minStars: 3 }],
      ["board-6", "pepperoni", null],
    ]);
    expect(board.nextSeq).toBe(7); // never reuses an id
    const storage = storageWith({ orderBoard: raw });
    const opened = gameReducer(buildStartup(storage).state, { type: "OPEN_ORDER_BOARD" });
    expect(opened.orderBoard!.orders).toHaveLength(3);
    expect(opened.orderBoard!.orders.slice(0, 2)).toEqual(board.orders);
    expect(opened.orderBoard!.orders[2].id).toBe("board-7");
  });

  it("ボード外のセーブ項目は壊れたボードの影響を受けない", () => {
    const storage = storageWith({ orderBoard: { v: 1, orders: [{ id: 1 }] } });
    const save = loadSave(storage);
    expect(save.pitzBalance).toBe(200);
    expect(save.shopProgress?.reputation).toBe(45);
  });
});
