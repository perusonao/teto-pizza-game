import { afterEach, describe, expect, it, vi } from "vitest";

// 常連 1.0 PR-2: 起動時の読み込み（フラグ ON のときだけ）・提供／断るの後の保存・リロードで同じ状態に戻る。
import type { QualityStars } from "../logic/scoring";
import { gameReducer, type GameState } from "./gameReducer";
import { serializeOrderBoard, type OrderBoard } from "./orderBoard";
import { SAVE_STORAGE_KEY, persistProgress } from "./persistence";
import { progressionSnapshotOf } from "./roundCommit";
import { EMPTY_REGULARS_SAVE, serializeRegularsSave, type RegularsSaveState } from "./save/regularsSave";
import { buildStartup, startupRegulars } from "./startup";
import { memoryStorage } from "./testSupport/memoryStorage";
import type { RecipeId } from "../data/recipes";


// 2026-12-13: 常連／店の規模は本番 ON。このテストは旧（OFF）経路の回帰として、両フラグを OFF に固定する。
vi.mock("./shopScaleFlag", () => import("../test/legacyShopScaleOff"));
vi.mock("./regularsFlag", () => import("../test/legacyRegularsOff"));

afterEach(() => {
  vi.restoreAllMocks();
});

const entry = (recipeId: string) => ({ recipeId, discovered: true, bestScore: 60, bestStars: 2, timesMade: 1 });
const SAVE = {
  schemaVersion: 2,
  dex: ["margherita", "marinara", "funghi", "bismarck", "pepperoni"].map(entry),
  pitzBalance: 200,
  ownedIngredientIds: ["tomato-sauce", "mozzarella", "basil"],
  missionBest: {},
  shopProgress: { reputation: 0, grantedMenuRecipeIds: [] },
};

const BOARD: OrderBoard = {
  orders: [
    { id: "board-4", recipeId: "margherita" as RecipeId, condition: null },
    { id: "board-5", recipeId: "funghi" as RecipeId, condition: null },
    { id: "board-6", recipeId: "marinara" as RecipeId, condition: { kind: "QUALITY", minStars: 4 } },
  ],
  nextSeq: 7,
};

const REGULARS: RegularsSaveState = {
  ...EMPTY_REGULARS_SAVE,
  byCustomer: { fumi: { sat: 20, served: 5, ms: [1], req: 0, reqAt: 0 } },
  boardServed: 5,
  requests: [{ kind: "KODAWARI", id: "rq-1", customer: "fumi", orderId: "board-6", line: 0 }],
  nextRequestSeq: 2,
};

function storageWith(extra: Record<string, unknown> = {}) {
  return memoryStorage({ [SAVE_STORAGE_KEY]: JSON.stringify({ ...SAVE, ...extra }) });
}
const stored = (storage: ReturnType<typeof memoryStorage>) => JSON.parse(storage.getItem(SAVE_STORAGE_KEY) ?? "null");

function serve(state: GameState, orderId: string, stars: QualityStars): GameState {
  const taken = gameReducer(state, { type: "TAKE_BOARD_ORDER", orderId, now: 0 });
  expect(taken.phase).toBe("PREPARE");
  const total = stars >= 4 ? 80 : 65;
  const result = {
    ...taken,
    phase: "RESULT",
    score: { total, stars, matchScore: total, ingredientScore: total, placementScore: total, bakeScore: total },
    completion: { status: "PASS" },
  } as GameState;
  return gameReducer(result, { type: "REGISTER_TO_DEX" });
}

describe("起動時の読み込み（startupRegulars）", () => {
  it("フラグ OFF（既定）: 保存された regulars があっても、ゲームは持たない（書き込みも元の値のまま）", () => {
    const raw = serializeRegularsSave(REGULARS);
    const storage = storageWith({ regulars: raw, orderBoard: serializeOrderBoard(BOARD) });
    const s = buildStartup(storage).state;
    expect(s.regulars).toBeUndefined();
    persistProgress(progressionSnapshotOf(gameReducer(s, { type: "OPEN_ORDER_BOARD" }), undefined), storage);
    expect(stored(storage).regulars).toEqual(raw);
  });

  it("フラグ ON: 保存された値、無ければ空の状態。新しいビルドの値（v が大きい）は持たない", () => {
    expect(buildStartup(storageWith({ regulars: serializeRegularsSave(REGULARS) }), { regularsEnabled: true }).state.regulars).toEqual(REGULARS);
    expect(buildStartup(storageWith(), { regularsEnabled: true }).state.regulars).toEqual(EMPTY_REGULARS_SAVE);
    expect(buildStartup(storageWith({ regulars: { v: 2, future: true } }), { regularsEnabled: true }).state.regulars).toBeUndefined();
    expect(buildStartup(storageWith({ regulars: "broken" }), { regularsEnabled: true }).state.regulars).toEqual(EMPTY_REGULARS_SAVE);
    expect(startupRegulars(undefined, "absent", false)).toBeUndefined();
  });

  it("空の状態のまま保存しても regulars のキーは作らない", () => {
    const storage = storageWith();
    const s = gameReducer(buildStartup(storage, { regularsEnabled: true }).state, { type: "OPEN_ORDER_BOARD" });
    persistProgress(progressionSnapshotOf(s, undefined), storage);
    expect(stored(storage)).not.toHaveProperty("regulars");
  });
});

describe("リロード: 提供・断る・リクエストの後、保存 → 再読み込みで同じ状態", () => {
  it("リクエストのカードと一覧は、リロードしても結び付いたまま（開き直しても変わらない）", () => {
    const storage = storageWith({ regulars: serializeRegularsSave(REGULARS), orderBoard: serializeOrderBoard(BOARD) });
    const s = buildStartup(storage, { regularsEnabled: true }).state;
    const opened = gameReducer(s, { type: "OPEN_ORDER_BOARD" });
    expect(opened.regulars).toBe(s.regulars);
    expect(opened.orderBoard).toEqual(BOARD);
  });

  it("提供して保存 → リロードで満足度・時計・ボードが戻る（節目は二度払わない）", () => {
    vi.spyOn(Math, "random").mockReturnValue(0.99);
    const storage = storageWith({
      regulars: serializeRegularsSave({ ...EMPTY_REGULARS_SAVE, byCustomer: { fumi: { sat: 13, served: 4, ms: [], req: 0, reqAt: 0 } }, boardServed: 4 }),
      orderBoard: serializeOrderBoard({ orders: BOARD.orders.slice(0, 2), nextSeq: 7 }),
    });
    const start = gameReducer(buildStartup(storage, { regularsEnabled: true }).state, { type: "OPEN_ORDER_BOARD" });
    const served = serve(start, "board-4", 3);
    expect(served.regulars!.byCustomer.fumi).toMatchObject({ sat: 16, served: 5, ms: [1] });
    persistProgress(progressionSnapshotOf(served, undefined), storage);

    const reloaded = buildStartup(storage, { regularsEnabled: true }).state;
    expect(reloaded.regulars).toEqual(served.regulars);
    expect(reloaded.orderBoard).toEqual(served.orderBoard);
    expect(reloaded.shop.reputation).toBe(served.shop.reputation);
    // リロードしても節目の評判は増えない（精算はトランジションの 1 回だけ）
    const reopened = gameReducer(reloaded, { type: "OPEN_ORDER_BOARD" });
    expect(reopened.shop.reputation).toBe(served.shop.reputation);
    expect(reopened.regulars).toEqual(served.regulars);
  });

  it("断って保存 → リロードしても権利は戻らない（リロードで断り直せない）", () => {
    vi.spyOn(Math, "random").mockReturnValue(0.99);
    const storage = storageWith({ regulars: serializeRegularsSave({ ...EMPTY_REGULARS_SAVE, boardServed: 3 }), orderBoard: serializeOrderBoard(BOARD) });
    const start = buildStartup(storage, { regularsEnabled: true }).state;
    const declined = gameReducer(start, { type: "DECLINE_BOARD_ORDER", orderId: "board-5" });
    expect(declined.regulars!.declineAt).toBe(5);
    persistProgress(progressionSnapshotOf(declined, undefined), storage);

    const reloaded = buildStartup(storage, { regularsEnabled: true }).state;
    expect(reloaded.orderBoard).toEqual(declined.orderBoard);
    expect(reloaded.regulars!.declineAt).toBe(5);
    expect(gameReducer(reloaded, { type: "DECLINE_BOARD_ORDER", orderId: reloaded.orderBoard!.orders[0].id })).toBe(reloaded);
  });

  it("リクエストを断って保存 → リロードでもリクエストは終わったまま（待ちも残る）", () => {
    vi.spyOn(Math, "random").mockReturnValue(0.99);
    const storage = storageWith({ regulars: serializeRegularsSave(REGULARS), orderBoard: serializeOrderBoard(BOARD) });
    const declined = gameReducer(buildStartup(storage, { regularsEnabled: true }).state, { type: "DECLINE_BOARD_ORDER", orderId: "board-6" });
    expect(declined.regulars!.requests).toEqual([]);
    persistProgress(progressionSnapshotOf(declined, undefined), storage);
    const reloaded = buildStartup(storage, { regularsEnabled: true }).state;
    expect(reloaded.regulars).toEqual(declined.regulars);
    expect(reloaded.orderBoard!.orders.map((o) => o.id)).not.toContain("board-6");
  });
});
