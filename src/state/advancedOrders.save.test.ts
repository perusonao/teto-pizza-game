import { beforeEach, describe, expect, it } from "vitest";
import type { RecipeId } from "../data/recipes";
import { downgradeAdvancedOrder, markAdvancedOrder, settleAdvancedServe } from "./advancedOrders";
import { sanitizeStoredOrderBoard, serializeOrderBoard, type OrderBoard } from "./orderBoard";
import {
  createDefaultSave,
  loadSave,
  loadSaveForSession,
  m2ReadReportsOfRoot,
  persistDex,
  persistProgress,
  SAVE_STORAGE_KEY,
  type ProgressionSnapshot,
} from "./persistence";
import { getM2ReadReports, resetSaveDiagnosticsForTests } from "./saveDiagnostics";
import { describeM2ReadReports } from "./saveDiagnosticsCopy";
import { resetSaveSessionsForTests } from "./saveSession";
import { EMPTY_ADVANCED_ORDERS_SAVE, serializeAdvancedOrdersSave, type AdvancedOrdersSaveState } from "./save/advancedOrdersSave";
import { memoryStorage } from "./testSupport/memoryStorage";

/**
 * 上級注文 1.0 PR-1 §10「セーブの往復・fail-soft・未知の kind の保持・ロールバック」: ./advancedOrders.ts の純関数が作った状態を、
 * 新しいセーブ項目 `advancedOrders` に本物の保存層で載せる。キー `teto-pizza-save-v1`・`schemaVersion: 2`・既存の項目は変えない。
 */

const stored = (s: ReturnType<typeof memoryStorage>) => JSON.parse(s.getItem(SAVE_STORAGE_KEY) ?? "null") as Record<string, unknown>;
const snapshot = (extra: Partial<ProgressionSnapshot> = {}): ProgressionSnapshot => {
  const d = createDefaultSave();
  return {
    dex: d.dex,
    pitzBalance: d.pitzBalance,
    ownedIngredientIds: d.ownedIngredientIds,
    inventory: d.inventory,
    starterGrantClaimedRecipeIds: d.starterGrantClaimedRecipeIds,
    ...extra,
  };
};

const board: OrderBoard = {
  orders: [
    { id: "board-1", recipeId: "margherita" as RecipeId, condition: { kind: "QUALITY", minStars: 3 } },
    { id: "board-2", recipeId: "marinara" as RecipeId, condition: null },
  ],
  nextSeq: 3,
};

function markedMemory(): { state: AdvancedOrdersSaveState; board: OrderBoard } {
  return markAdvancedOrder(EMPTY_ADVANCED_ORDERS_SAVE, board, "board-1", "MEMORY")!;
}

beforeEach(() => {
  resetSaveSessionsForTests();
  resetSaveDiagnosticsForTests();
});

describe("上級注文 PR-1: 純関数の状態をセーブに載せる", () => {
  it("印と記録が、キーと版を変えずに advancedOrders に書かれ、そのまま読み戻せる。orderBoard の形は変わらない", () => {
    const m = markedMemory();
    const storage = memoryStorage();
    persistProgress(snapshot({ orderBoard: m.board, advancedOrders: m.state }), storage);
    const raw = stored(storage);
    expect(raw.schemaVersion).toBe(2);
    expect(raw.advancedOrders).toEqual(serializeAdvancedOrdersSave(m.state));
    expect(raw.advancedOrders).toMatchObject({ v: 1, onBoard: [{ orderId: "board-1", kind: "MEMORY" }], stats: { MEMORY: { offered: 1 } } });
    // 上級の印はボードの注文には載らない（条件が外れているだけ）。
    expect(raw.orderBoard).toEqual(serializeOrderBoard(m.board));
    expect((raw.orderBoard as { orders: Record<string, unknown>[] }).orders[0]).toEqual({ id: "board-1", recipeId: "margherita", condition: null });
    const save = loadSave(storage);
    expect(save.advancedOrders).toEqual(m.state);
    expect(save.orderBoard).toEqual(m.board);
  });

  it("既存セーブ互換: advancedOrders の無いセーブは「上級なし・記録 0」（キーは無いまま）", () => {
    const storage = memoryStorage({ [SAVE_STORAGE_KEY]: JSON.stringify({ schemaVersion: 2, dex: [], pitzBalance: 120 }) });
    expect(loadSave(storage).advancedOrders).toBeUndefined();
    persistProgress(snapshot({ pitzBalance: 120 }), storage);
    expect(stored(storage)).not.toHaveProperty("advancedOrders");
  });

  it("フラグ OFF の現状: 上級を持たない・既定値の書き込みは advancedOrders を作らない", () => {
    const storage = memoryStorage();
    persistProgress(snapshot({ pitzBalance: 30 }), storage);
    persistProgress(snapshot({ pitzBalance: 30, advancedOrders: EMPTY_ADVANCED_ORDERS_SAVE }), storage);
    expect(stored(storage)).not.toHaveProperty("advancedOrders");
  });

  it("2 タブ: 古いタブの書き込みは記録を巻き戻さない（回数は max）。印の一覧は最新の書き込み", () => {
    const storage = memoryStorage();
    const m = markedMemory();
    const served = settleAdvancedServe(m.state, { active: { orderId: "board-1", kind: "MEMORY" }, stars: 4, recipeStage: 1 }).state;
    persistProgress(snapshot({ advancedOrders: served }), storage);
    persistProgress(snapshot({ advancedOrders: m.state }), storage); // 古いタブ（提供前）
    const merged = loadSave(storage).advancedOrders!;
    expect(merged.stats.MEMORY).toMatchObject({ offered: 1, served: 1, met: 1 });
    expect(merged.onBoard).toEqual(m.state.onBoard);
  });

  it("ロールバック: advancedOrders を運ばない書き込み（図鑑だけ・古いビルドと同じボードの書き込み）でも消えない", () => {
    const storage = memoryStorage();
    const m = markedMemory();
    persistProgress(snapshot({ orderBoard: m.board, advancedOrders: m.state }), storage);
    const before = stored(storage).advancedOrders;
    // 古いビルドはボードを sanitize して書き戻すだけ（advancedOrders は未知のキーとして保持）。
    const oldBuildBoard = sanitizeStoredOrderBoard(stored(storage).orderBoard)!;
    persistProgress(snapshot({ pitzBalance: 999, orderBoard: oldBuildBoard }), storage);
    persistDex(createDefaultSave().dex, storage);
    expect(stored(storage).advancedOrders).toEqual(before);
    expect(loadSave(storage).advancedOrders).toEqual(m.state);
  });

  it("未知の種類の印・未知の記録の種類は、この build の書き込みを通っても残る", () => {
    const storage = memoryStorage({
      [SAVE_STORAGE_KEY]: JSON.stringify({
        schemaVersion: 2,
        dex: [],
        pitzBalance: 0,
        advancedOrders: { v: 1, onBoard: [{ orderId: "board-2", kind: "STEAM", hint: 1 }], stats: { STEAM: { offered: 4 } } },
      }),
    });
    const loaded = loadSave(storage).advancedOrders!;
    expect(loaded.onBoard).toEqual([{ kind: "FOREIGN", orderId: "board-2", raw: { orderId: "board-2", kind: "STEAM", hint: 1 } }]);
    const down = downgradeAdvancedOrder({ ...loaded, onBoard: [...loaded.onBoard, { kind: "BAKE", orderId: "board-1" }] }, "board-1").state;
    persistProgress(snapshot({ advancedOrders: down }), storage);
    const raw = stored(storage).advancedOrders as Record<string, unknown>;
    expect(raw.onBoard).toEqual([{ orderId: "board-2", kind: "STEAM", hint: 1 }]);
    expect((raw.stats as Record<string, unknown>).STEAM).toEqual({ offered: 4 });
    expect((raw.stats as Record<string, Record<string, number>>).BAKE.downgraded).toBe(1);
  });

  it("新しいビルドの版は上書きしない", () => {
    const newer = { v: 9, future: true };
    const storage = memoryStorage({ [SAVE_STORAGE_KEY]: JSON.stringify({ schemaVersion: 2, dex: [], pitzBalance: 0, advancedOrders: newer }) });
    expect(loadSave(storage).advancedOrders).toBeUndefined();
    persistProgress(snapshot({ pitzBalance: 5, advancedOrders: markedMemory().state }), storage);
    expect(stored(storage).advancedOrders).toEqual(newer);
  });

  it("セーブ診断: 無ければ行は出ない。読めない・壊れた行があれば「上級注文」の行で知らせる", () => {
    expect(describeM2ReadReports(m2ReadReportsOfRoot({}))).toEqual([]);
    expect(describeM2ReadReports(m2ReadReportsOfRoot({ advancedOrders: { v: 1, onBoard: [{ orderId: "x" }] } }))).toEqual([
      "上級注文：読み込み済み（壊れた 1 件を除外）",
    ]);
    expect(describeM2ReadReports(m2ReadReportsOfRoot({ advancedOrders: "x" }))).toEqual(["上級注文：読めない形式（無いものとして扱う）"]);
    // 起動時の読み込みも同じ報告を記録する
    const storage = memoryStorage({ [SAVE_STORAGE_KEY]: JSON.stringify({ schemaVersion: 2, dex: [], pitzBalance: 0, advancedOrders: { v: 7 } }) });
    loadSaveForSession(storage);
    expect(getM2ReadReports()?.advancedOrders.status).toBe("newer-version");
  });
});
