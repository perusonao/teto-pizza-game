import { afterEach, describe, expect, it, vi } from "vitest";

// 上級注文 1.0 PR-2（docs/design/TETO_ADVANCED-ORDERS_1.0_DESIGN_2026-12-11.md §4・§6・§7・§10.2）: reducer への接続。
// `ADVANCED_ORDERS_ENABLED` は OFF のまま。reducer は `state.advancedOrders` があるときだけ上級を動かす（起動時にフラグが ON のときだけ入る）。
import { STARTER_INGREDIENT_IDS } from "../data/ingredients";
import type { RecipeId } from "../data/recipes";
import { buildIdealSauceFixture, getReferencePizza } from "../data/referencePizza";
import { createEmptyPizza, type PizzaState } from "./pizzaState";
import { walkPostBakeToResult } from "./testSupport/postBakeFlow";
import { activeProgressionModel } from "../logic/progression/progressionModel";
import { activeShopCatalog, catalogChapterOf } from "../logic/progression/shopProgression";
import { EMPTY_SHOP_PROGRESS, type ShopProgressState } from "../logic/progression/shopProgress";
import type { QualityStars } from "../logic/scoring";
import type { DexEntry, DexState } from "./dex";
import { createInitialGameState, gameReducer, type GameState } from "./gameReducer";
import type { OrderBoard, OrderCondition } from "./orderBoard";
import { ADVANCED_BONUS_PITZ_BY_STARS, ADVANCED_BONUS_REPUTATION_BY_STARS, ADVANCED_MAX_ON_BOARD } from "./advancedOrdersTuning";
import { EMPTY_ADVANCED_ORDERS_SAVE, type AdvancedOrdersSaveState } from "./save/advancedOrdersSave";
import { activeKodawariRequests } from "./regulars";
import { EMPTY_REGULARS_SAVE, type RegularsSaveState } from "./save/regularsSave";


// 2026-12-13: 常連／店の規模は本番 ON。このテストは旧（OFF）経路の回帰として、両フラグを OFF に固定する。
vi.mock("./shopScaleFlag", () => import("../test/legacyShopScaleOff"));
vi.mock("./regularsFlag", () => import("../test/legacyRegularsOff"));

afterEach(() => {
  vi.restoreAllMocks();
});

const totalFor = (stars: QualityStars) => (stars >= 5 ? 95 : stars === 4 ? 80 : stars === 3 ? 65 : stars === 2 ? 45 : 20);
function score(stars: QualityStars) {
  const total = totalFor(stars);
  return { total, stars, matchScore: total, ingredientScore: total, placementScore: total, bakeScore: total };
}

function dexOf(ids: readonly string[]): DexState {
  return ids.map((recipeId): DexEntry => ({ recipeId, discovered: true, bestScore: 60, bestStars: 2, timesMade: 1 }));
}

const STAGE1 = ["margherita", "marinara", "funghi", "bismarck", "pepperoni"];
/** 一人前（ボードの段階 2・評判 40）。 */
const ICHININMAE: ShopProgressState = { ...EMPTY_SHOP_PROGRESS, reputation: 40 };

function fresh(
  advanced: AdvancedOrdersSaveState | undefined,
  shop: ShopProgressState = ICHININMAE,
  regulars?: RegularsSaveState,
): GameState {
  const s = createInitialGameState(dexOf(STAGE1), STARTER_INGREDIENT_IDS, 0, {}, [], [], {}, {}, undefined, [], {}, shop);
  const base = {
    ...s,
    ownedIngredientIds: [...STARTER_INGREDIENT_IDS, "garlic", "oregano"],
    inventory: { garlic: 60, oregano: 60 },
    unlockedForShopIngredientIds: activeProgressionModel().resolveEntitlement(s).unlockedForShopIngredientIds,
  };
  return { ...base, ...(advanced ? { advancedOrders: advanced } : {}), ...(regulars ? { regulars } : {}) };
}

function withBoard(state: GameState, orders: { recipeId: string; condition: OrderCondition | null }[], firstSeq = 1): GameState {
  const board: OrderBoard = {
    orders: orders.map((o, i) => ({ id: `board-${firstSeq + i}`, recipeId: o.recipeId as RecipeId, condition: o.condition })),
    nextSeq: firstSeq + orders.length,
  };
  return { ...state, orderBoard: board };
}

function withMarks(marks: { orderId: string; kind: "MEMORY" | "BAKE" }[]): AdvancedOrdersSaveState {
  return { ...EMPTY_ADVANCED_ORDERS_SAVE, onBoard: marks };
}

function atResult(state: GameState, stars: QualityStars, completion: "PASS" | "FAILED" = "PASS"): GameState {
  return {
    ...state,
    phase: "RESULT",
    score: score(stars),
    completion: { status: completion },
    cookingTiming: state.cookingTiming ? { ...state.cookingTiming, completedMs: 40_000 } : null,
  } as GameState;
}

function serve(state: GameState, orderId: string, stars: QualityStars) {
  const taken = gameReducer(state, { type: "TAKE_BOARD_ORDER", orderId, now: 0 });
  expect(taken.phase).toBe("PREPARE");
  const before = atResult(taken, stars);
  return { taken, before, after: gameReducer(before, { type: "REGISTER_TO_DEX" }) };
}

const BOARD3 = [
  { recipeId: "margherita", condition: null },
  { recipeId: "marinara", condition: null },
  { recipeId: "pepperoni", condition: null },
];

/** 抽選を止める（上級が出ない。ボードの補充は後ろ寄りの候補）。 */
const noAdvancedRng = () => vi.spyOn(Math, "random").mockReturnValue(0.99);

describe("フラグ OFF（advancedOrders 無し）= 現行挙動と完全一致", () => {
  it("ボード注文を提供しても上級の状態は生まれない", () => {
    noAdvancedRng();
    const { after } = serve(withBoard(fresh(undefined), BOARD3), "board-1", 3);
    expect(after.advancedOrders).toBeUndefined();
    expect(after.activeAdvanced).toBeNull();
    expect(after.lastAdvancedCredit).toBeNull();
  });

  it("DOWNGRADE_ADVANCED_ORDER は何もしない", () => {
    const s = withBoard(fresh(undefined), BOARD3);
    expect(gameReducer(s, { type: "DOWNGRADE_ADVANCED_ORDER", orderId: "board-1" })).toBe(s);
  });

  it("上級が出ない抽選のとき、ON でも評判・Pitz・ボードは OFF と同じ", () => {
    noAdvancedRng();
    const off = serve(withBoard(fresh(undefined), BOARD3), "board-1", 4).after;
    const on = serve(withBoard(fresh(EMPTY_ADVANCED_ORDERS_SAVE), BOARD3), "board-1", 4).after;
    expect(on.pitzBalance).toBe(off.pitzBalance);
    expect(on.shop.reputation).toBe(off.shop.reputation);
    expect(on.orderBoard).toEqual(off.orderBoard);
    expect(on.lastOrderCredit).toEqual(off.lastOrderCredit);
  });
});

describe("補充での上級の抽選（§4.1・§4.3・§4.5）", () => {
  it("一人前未満（駆け出し）では出ない", () => {
    vi.spyOn(Math, "random").mockReturnValue(0);
    const s = withBoard(fresh(EMPTY_ADVANCED_ORDERS_SAVE, { ...EMPTY_SHOP_PROGRESS, reputation: 15 }), BOARD3);
    const { after } = serve(s, "board-1", 3);
    expect(after.advancedOrders!.onBoard).toEqual([]);
  });

  it("一人前で当たれば、補充された新しい注文に印が付き、条件は外れ、offered が 1 増える", () => {
    vi.spyOn(Math, "random").mockReturnValue(0);
    const { after } = serve(withBoard(fresh(EMPTY_ADVANCED_ORDERS_SAVE), BOARD3), "board-1", 3);
    const marks = after.advancedOrders!.onBoard;
    expect(marks).toHaveLength(1);
    const card = after.orderBoard!.orders.find((o) => o.id === marks[0]!.orderId)!;
    expect(card.id).not.toBe("board-1");
    expect(card.condition).toBeNull();
    const stats = after.advancedOrders!.stats;
    expect(Object.values(stats).reduce((n, k) => n + (k?.offered ?? 0), 0)).toBe(1);
  });

  it("ボード上の上級は上限（1 枚）を超えない", () => {
    vi.spyOn(Math, "random").mockReturnValue(0);
    const s = withBoard(fresh(withMarks([{ orderId: "board-2", kind: "BAKE" }])), BOARD3);
    const { after } = serve(s, "board-1", 3);
    expect(after.advancedOrders!.onBoard.length).toBeLessThanOrEqual(ADVANCED_MAX_ON_BOARD);
    expect(after.advancedOrders!.onBoard).toEqual([{ orderId: "board-2", kind: "BAKE" }]);
  });

  it("常連リクエストの枠は上級にならない（排他）", () => {
    vi.spyOn(Math, "random").mockReturnValue(0);
    const { after } = serve(withBoard(fresh(EMPTY_ADVANCED_ORDERS_SAVE, ICHININMAE, EMPTY_REGULARS_SAVE), BOARD3), "board-1", 3);
    const requestIds = new Set(activeKodawariRequests(after.regulars ?? EMPTY_REGULARS_SAVE).map((r) => r.orderId));
    for (const m of after.advancedOrders!.onBoard) expect(requestIds.has(m.orderId)).toBe(false);
  });
});

describe("OPEN_ORDER_BOARD（初回生成・空き埋め）", () => {
  it("ボードの無い状態で開いても、上級の印はボードの注文だけに付き、上限以下", () => {
    vi.spyOn(Math, "random").mockReturnValue(0);
    const opened = gameReducer(fresh(EMPTY_ADVANCED_ORDERS_SAVE), { type: "OPEN_ORDER_BOARD" } as never);
    const ids = new Set(opened.orderBoard!.orders.map((o) => o.id));
    expect(opened.advancedOrders!.onBoard.length).toBeLessThanOrEqual(ADVANCED_MAX_ON_BOARD);
    for (const m of opened.advancedOrders!.onBoard) expect(ids.has(m.orderId)).toBe(true);
  });

  it("ボードに無い注文の印は掃除される（食い違い）", () => {
    noAdvancedRng();
    const s = withBoard(fresh(withMarks([{ orderId: "board-99", kind: "MEMORY" }])), BOARD3);
    const opened = gameReducer(s, { type: "OPEN_ORDER_BOARD" } as never);
    expect(opened.advancedOrders!.onBoard).toEqual([]);
  });
});

describe("DOWNGRADE_ADVANCED_ORDER（普通に作る・§4.4 A）", () => {
  const marked = () => withBoard(fresh(withMarks([{ orderId: "board-2", kind: "MEMORY" }])), BOARD3);

  it("印だけが外れ、レシピ・id・条件・ボードは変わらない（リロールにならない）。downgraded が増える", () => {
    const s = marked();
    const next = gameReducer(s, { type: "DOWNGRADE_ADVANCED_ORDER", orderId: "board-2" });
    expect(next.advancedOrders!.onBoard).toEqual([]);
    expect(next.advancedOrders!.stats.MEMORY?.downgraded).toBe(1);
    expect(next.orderBoard).toBe(s.orderBoard);
  });

  it("印の無い注文・調理中の注文・ボードに無い注文では何もしない", () => {
    const s = marked();
    expect(gameReducer(s, { type: "DOWNGRADE_ADVANCED_ORDER", orderId: "board-1" })).toBe(s);
    expect(gameReducer(s, { type: "DOWNGRADE_ADVANCED_ORDER", orderId: "board-77" })).toBe(s);
    const cooking = gameReducer(s, { type: "TAKE_BOARD_ORDER", orderId: "board-2", now: 0 });
    expect(gameReducer(cooking, { type: "DOWNGRADE_ADVANCED_ORDER", orderId: "board-2" })).toBe(cooking);
  });
});

describe("TAKE_BOARD_ORDER（挑戦）", () => {
  it("上級の注文を選ぶと activeAdvanced が入り taken が増える。普通の注文では入らない", () => {
    const s = withBoard(fresh(withMarks([{ orderId: "board-2", kind: "BAKE" }])), BOARD3);
    const t = gameReducer(s, { type: "TAKE_BOARD_ORDER", orderId: "board-2", now: 0 });
    expect(t.activeAdvanced).toEqual({ orderId: "board-2", kind: "BAKE" });
    expect(t.advancedOrders!.stats.BAKE?.taken).toBe(1);
    const n = gameReducer(s, { type: "TAKE_BOARD_ORDER", orderId: "board-1", now: 0 });
    expect(n.activeAdvanced).toBeNull();
  });
});

describe("REGISTER_TO_DEX（精算・§6.2・§6.3）", () => {
  const stars: QualityStars[] = [3, 4, 5];
  for (const st of stars) {
    it(`★${st} で提供: 上級ボーナスが 1 回だけ入り、印は外れ、served・met が増える`, () => {
      noAdvancedRng();
      const base = withBoard(fresh(withMarks([{ orderId: "board-2", kind: "MEMORY" }])), BOARD3);
      const plain = serve(withBoard(fresh(EMPTY_ADVANCED_ORDERS_SAVE), BOARD3), "board-2", st).after;
      const { after } = serve(base, "board-2", st);
      const credit = after.lastAdvancedCredit!;
      expect(credit.met).toBe(true);
      expect(credit.bonusPitz).toBe(Math.round(ADVANCED_BONUS_PITZ_BY_STARS[st - 1]! * credit.stageMultiplier));
      expect(credit.reputation).toBe(ADVANCED_BONUS_REPUTATION_BY_STARS[st - 1]);
      expect(after.pitzBalance - plain.pitzBalance).toBe(credit.bonusPitz);
      expect(after.shop.reputation - plain.shop.reputation).toBe(credit.reputation);
      expect(after.advancedOrders!.onBoard.some((m) => m.orderId === "board-2")).toBe(false);
      expect(after.advancedOrders!.stats.MEMORY).toMatchObject({ taken: 1, served: 1, met: 1 });
      expect(after.activeAdvanced).toBeNull();
    });
  }

  it("★2 で提供: 未達。ボーナスなしで普通の注文として精算（罰なし）、served のみ", () => {
    noAdvancedRng();
    const plain = serve(withBoard(fresh(EMPTY_ADVANCED_ORDERS_SAVE), BOARD3), "board-2", 2).after;
    const { after } = serve(withBoard(fresh(withMarks([{ orderId: "board-2", kind: "BAKE" }])), BOARD3), "board-2", 2);
    expect(after.lastAdvancedCredit).toMatchObject({ met: false, bonusPitz: 0, reputation: 0 });
    expect(after.pitzBalance).toBe(plain.pitzBalance);
    expect(after.shop.reputation).toBe(plain.shop.reputation);
    expect(after.advancedOrders!.stats.BAKE).toMatchObject({ served: 1, met: 0 });
  });

  it("普通に戻してから提供しても上級ボーナスは付かない", () => {
    noAdvancedRng();
    const down = gameReducer(withBoard(fresh(withMarks([{ orderId: "board-2", kind: "MEMORY" }])), BOARD3), {
      type: "DOWNGRADE_ADVANCED_ORDER",
      orderId: "board-2",
    });
    const { after } = serve(down, "board-2", 5);
    expect(after.lastAdvancedCredit).toBeNull();
  });
});

describe("Completion Gate の失敗（§5.2.4・A-11）", () => {
  function failedBake(advanced: AdvancedOrdersSaveState) {
    noAdvancedRng();
    const s = withBoard(fresh(advanced), BOARD3);
    const taken = gameReducer(s, { type: "TAKE_BOARD_ORDER", orderId: "board-1", now: 0 });
    // 理想のピザを大きな生焼け（窓の外）で焼く → Completion Gate の失敗。
    const reference = getReferencePizza("margherita")!;
    const pizza: PizzaState = {
      ...createEmptyPizza(),
      sauceIds: [reference.sauce!.ingredientId],
      sauceDeposits: buildIdealSauceFixture(),
      toppings: reference.pieceGroups.flatMap((g, gi) => g.positions.map((p, i) => ({ id: `m-${gi}-${i}`, ingredientId: g.ingredientId, ...p }))),
      bakeResult: 20,
    };
    let st: GameState = { ...taken, pizza };
    st = gameReducer(st, { type: "START_BAKE" });
    st = gameReducer(st, { type: "CONFIRM_BAKE", value: 20 });
    return { taken, result: walkPostBakeToResult(st) };
  }

  it("上級の注文が失敗すると failed が 1 回だけ増え、印とカードはボードに残る", () => {
    const { result } = failedBake(withMarks([{ orderId: "board-1", kind: "BAKE" }]));
    expect(result.completion?.status).toBe("FAILED");
    expect(result.advancedOrders!.stats.BAKE?.failed).toBe(1);
    expect(result.advancedOrders!.onBoard).toEqual([{ orderId: "board-1", kind: "BAKE" }]);
    expect(result.orderBoard!.orders.some((o) => o.id === "board-1")).toBe(true);
    // 失敗は精算されない（ボーナスなし・上級の served も増えない）。
    const after = gameReducer(result, { type: "REGISTER_TO_DEX" });
    expect(after.lastAdvancedCredit).toBeNull();
    expect(after.advancedOrders!.stats.BAKE?.served ?? 0).toBe(0);
    expect(after.advancedOrders!.stats.BAKE?.failed).toBe(1);
  });

  it("普通の注文の失敗では上級の記録は増えない", () => {
    const { result } = failedBake(EMPTY_ADVANCED_ORDERS_SAVE);
    expect(result.completion?.status).toBe("FAILED");
    expect(result.advancedOrders!.stats.BAKE?.failed ?? 0).toBe(0);
    expect(result.advancedOrders!.stats.MEMORY?.failed ?? 0).toBe(0);
  });
});

describe("説明文の入手（Issue #945・上級注文の初回達成）", () => {
  it("その種類で初めて達成（★3+）したとき 1 件だけ説明文が入る。評判・Pitz のボーナスは別のまま", () => {
    noAdvancedRng();
    const { after } = serve(withBoard(fresh(withMarks([{ orderId: "board-2", kind: "MEMORY" }])), BOARD3), "board-2", 4);
    expect(after.lastDescriptionReward).toMatchObject({ source: "ADVANCED_ORDER", kind: "description" });
    const id = (after.lastDescriptionReward as { recipeId: string }).recipeId;
    expect(after.shop.acquiredDescriptionIds).toEqual([id]);
    expect(STAGE1).not.toContain(id); // 発見済みのレシピは候補にならない
    expect(after.dex.some((e) => e.recipeId === id)).toBe(false); // 発見は変えない
  });

  it("同じ種類の 2 回目の達成・未達（★2）・別の種類の初回: 2 回目と未達は何も入らず、別の種類は入る", () => {
    noAdvancedRng();
    const metOnce: AdvancedOrdersSaveState = {
      ...EMPTY_ADVANCED_ORDERS_SAVE,
      onBoard: [{ orderId: "board-2", kind: "MEMORY" }],
      stats: { ...EMPTY_ADVANCED_ORDERS_SAVE.stats, MEMORY: { ...EMPTY_ADVANCED_ORDERS_SAVE.stats.MEMORY, met: 1, served: 1, taken: 1 } },
    };
    expect(serve(withBoard(fresh(metOnce), BOARD3), "board-2", 4).after.lastDescriptionReward).toBeNull();
    expect(serve(withBoard(fresh(withMarks([{ orderId: "board-2", kind: "BAKE" }])), BOARD3), "board-2", 2).after.lastDescriptionReward).toBeNull();
    expect(serve(withBoard(fresh({ ...metOnce, onBoard: [{ orderId: "board-2", kind: "BAKE" }] }), BOARD3), "board-2", 4).after.lastDescriptionReward).toMatchObject({ kind: "description" });
  });

  it("候補は称号で開いている段階まで（一人前＝評判 40 では 3 章以降は入らない）", () => {
    noAdvancedRng();
    const { after } = serve(withBoard(fresh(withMarks([{ orderId: "board-2", kind: "MEMORY" }])), BOARD3), "board-2", 4);
    const id = (after.lastDescriptionReward as { recipeId: string }).recipeId;
    const chapter = catalogChapterOf(id, activeShopCatalog());
    expect(chapter).not.toBeNull();
    expect(chapter!).toBeLessThanOrEqual(2);
  });
});
