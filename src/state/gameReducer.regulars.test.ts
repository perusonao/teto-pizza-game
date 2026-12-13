import { afterEach, describe, expect, it, vi } from "vitest";

// 常連システム 1.0 PR-2（docs/design/TETO_REGULARS-SYSTEM_1.0_DESIGN_2026-12-06.md §4.3・§4.4・§4.5・§6.4・§6.5）: reducer への接続。
// `REGULARS_ENABLED` は本番 ON だが、このテストは reducer 単体で、フラグ OFF 固定。reducer は `state.regulars` があるときだけ常連を動かす（起動時にフラグが ON のときだけ入る）。
import { STARTER_INGREDIENT_IDS } from "../data/ingredients";
import type { RecipeId } from "../data/recipes";
import { buildIdealSauceFixture, getReferencePizza } from "../data/referencePizza";
import { activeProgressionModel } from "../logic/progression/progressionModel";
import { EMPTY_SHOP_PROGRESS, type ShopProgressState } from "../logic/progression/shopProgress";
import type { QualityStars } from "../logic/scoring";
import type { DexEntry, DexState } from "./dex";
import { createInitialGameState, gameReducer, type GameState } from "./gameReducer";
import { isOrderExecutable, type OrderBoard, type OrderCondition } from "./orderBoard";
import { buildPendingRound } from "./pendingRound";
import { settlePendingRound } from "./pendingRoundSettle";
import { createEmptyPizza, type PizzaState } from "./pizzaState";
import { activeKodawariRequests, regularRecordOf } from "./regulars";
import { MILESTONES, REQUEST_COOLDOWN_PER_REGULAR, REQUEST_GLOBAL_GAP, DECLINE_RECHARGE_ORDERS, SATISFACTION_MAX } from "./regularsTuning";
import { EMPTY_REGULARS_SAVE, type RegularRecord, type RegularsSaveState } from "./save/regularsSave";


// 2026-12-13: 常連／店の規模は本番 ON。このテストは旧（OFF）経路の回帰として、両フラグを OFF に固定する。
vi.mock("./shopScaleFlag", () => import("../test/legacyShopScaleOff"));
vi.mock("./regularsFlag", () => import("../test/legacyRegularsOff"));

afterEach(() => {
  vi.restoreAllMocks();
});

function score(stars: QualityStars, total = 80) {
  return { total, stars, matchScore: total, ingredientScore: total, placementScore: total, bakeScore: total };
}

const totalFor = (stars: QualityStars) => (stars >= 5 ? 95 : stars === 4 ? 80 : stars === 3 ? 65 : stars === 2 ? 45 : 20);

function dexOf(ids: readonly string[]): DexState {
  return ids.map((recipeId): DexEntry => ({ recipeId, discovered: true, bestScore: 60, bestStars: 2, timesMade: 1 }));
}

const STAGE1 = ["margherita", "marinara", "funghi", "bismarck", "pepperoni"];

function fresh(regulars: RegularsSaveState | undefined, pitz = 0, shop: ShopProgressState = EMPTY_SHOP_PROGRESS): GameState {
  const s = createInitialGameState(dexOf(STAGE1), STARTER_INGREDIENT_IDS, pitz, {}, [], [], {}, {}, undefined, [], {}, shop);
  const withEntitlement = {
    ...s,
    // marinara（フミさん）も在庫で作れるようにする（リクエストの候補・実行可能なカードとして使う）。
    ownedIngredientIds: [...STARTER_INGREDIENT_IDS, "garlic", "oregano"],
    inventory: { garlic: 60, oregano: 60 },
    unlockedForShopIngredientIds: activeProgressionModel().resolveEntitlement(s).unlockedForShopIngredientIds,
  };
  return regulars ? { ...withEntitlement, regulars } : withEntitlement;
}

function withBoard(state: GameState, orders: { recipeId: string; condition: OrderCondition | null }[], firstSeq = 1): GameState {
  const board: OrderBoard = {
    orders: orders.map((o, i) => ({ id: `board-${firstSeq + i}`, recipeId: o.recipeId as RecipeId, condition: o.condition })),
    nextSeq: firstSeq + orders.length,
  };
  return { ...state, orderBoard: board };
}

function atResult(state: GameState, stars: QualityStars, completedMs: number | null = 40_000): GameState {
  return {
    ...state,
    phase: "RESULT",
    score: score(stars, totalFor(stars)),
    completion: { status: "PASS" },
    cookingTiming: state.cookingTiming ? { ...state.cookingTiming, completedMs } : null,
  } as GameState;
}

/** ボードの注文 `orderId` を選んで★`stars` で提供する。 */
function serve(state: GameState, orderId: string, stars: QualityStars, completedMs: number | null = 40_000) {
  const taken = gameReducer(state, { type: "TAKE_BOARD_ORDER", orderId, now: 0 });
  expect(taken.phase).toBe("PREPARE");
  const before = atResult(taken, stars, completedMs);
  return { before, after: gameReducer(before, { type: "REGISTER_TO_DEX" }) };
}

function regularsWith(byCustomer: Partial<Record<string, Partial<RegularRecord>>>, rest: Partial<RegularsSaveState> = {}): RegularsSaveState {
  const filled: Record<string, RegularRecord> = {};
  for (const [k, r] of Object.entries(byCustomer)) filled[k] = { sat: 0, served: 0, ms: [], req: 0, reqAt: 0, ...r };
  return { ...EMPTY_REGULARS_SAVE, byCustomer: filled, ...rest };
}

/** 抽選を止める（リクエストが出ない。ボードの補充は先頭の候補）。 */
const noRequestRng = () => vi.spyOn(Math, "random").mockReturnValue(0.99);

const BOARD3 = [
  { recipeId: "margherita", condition: null },
  { recipeId: "funghi", condition: null },
  { recipeId: "pepperoni", condition: null },
];

// ---------------------------------------------------------------------------------------------
// §4.3 満足度が動くラウンド
// ---------------------------------------------------------------------------------------------

describe("§4.3 満足度が動くのは、ボードから選んで提供した注文だけ", () => {
  it("フラグ OFF（regulars 無し）: ボード注文を提供しても常連は何も動かない（現行どおり）", () => {
    noRequestRng();
    const { after } = serve(withBoard(fresh(undefined), BOARD3), "board-1", 3);
    expect(after.regulars).toBeUndefined();
    expect(after.lastRegularCredit).toBeNull();
  });

  it("フラグ OFF と ON で、評判・Pitz・ボードは節目・リクエストが無ければ同じ", () => {
    noRequestRng();
    const off = serve(withBoard(fresh(undefined), BOARD3), "board-1", 3).after;
    const on = serve(withBoard(fresh(EMPTY_REGULARS_SAVE), BOARD3), "board-1", 3).after;
    expect(on.pitzBalance).toBe(off.pitzBalance);
    expect(on.shop.reputation).toBe(off.shop.reputation);
    expect(on.orderBoard).toEqual(off.orderBoard);
    expect(on.lastOrderCredit).toEqual(off.lastOrderCredit);
  });

  it("ボードの注文（通常）: ★で満足度が動き、提供回数と時計が進む", () => {
    noRequestRng();
    const { after } = serve(withBoard(fresh(EMPTY_REGULARS_SAVE), BOARD3), "board-1", 3);
    expect(after.regulars!.byCustomer.fumi).toEqual({ sat: 3, served: 1, ms: [], req: 0, reqAt: 0 });
    expect(after.regulars!.boardServed).toBe(1);
    expect(after.lastRegularCredit).toMatchObject({ customerKey: "fumi", before: 0, after: 3, delta: 3, milestones: [], request: null });
  });

  it("ボードの条件を達成した通常の注文は +1", () => {
    noRequestRng();
    const { after } = serve(withBoard(fresh(EMPTY_REGULARS_SAVE), [{ recipeId: "margherita", condition: { kind: "QUALITY", minStars: 3 } }]), "board-1", 4);
    expect(after.lastRegularCredit).toMatchObject({ delta: 4 + 1, after: 5 });
    // 通常の条件ボーナスはそのまま
    expect(after.lastOrderCredit).toMatchObject({ conditionMet: true, conditionBonusPitz: 30, conditionReputation: 1 });
  });

  it("★1・★2 は下がるが 0 で止まる", () => {
    noRequestRng();
    const one = serve(withBoard(fresh(regularsWith({ fumi: { sat: 1, served: 3 } })), BOARD3), "board-1", 1).after;
    expect(one.regulars!.byCustomer.fumi).toMatchObject({ sat: 0, served: 4 });
    expect(one.lastRegularCredit).toMatchObject({ before: 1, after: 0, delta: -2 });
  });

  it("初回誘導のマルゲリータ（ボード外）: 動かない", () => {
    const s = createInitialGameState(undefined, undefined, 0, undefined, [], [], {}, {}, undefined, [], {}, EMPTY_SHOP_PROGRESS);
    const on = { ...s, regulars: EMPTY_REGULARS_SAVE };
    const after = gameReducer(atResult(gameReducer(on, { type: "BEGIN_PREPARE", now: 0 }), 3), { type: "REGISTER_TO_DEX" });
    expect(after.phase).toBe("DISCOVERED");
    expect(after.regulars).toBe(EMPTY_REGULARS_SAVE);
    expect(after.lastRegularCredit).toBeNull();
  });

  it("練習（メニューから選んで練習）: 動かない", () => {
    const s = fresh(EMPTY_REGULARS_SAVE);
    const practice = gameReducer(s, { type: "SELECT_RECIPE", recipeId: "margherita" as RecipeId, now: 0 });
    expect(practice.roundKind).toBe("PRACTICE");
    const after = gameReducer(atResult(practice, 5), { type: "REGISTER_TO_DEX" });
    expect(after.regulars).toBe(EMPTY_REGULARS_SAVE);
    expect(after.lastRegularCredit).toBeNull();
  });

  it("ランチラッシュのラウンド（ボードの注文 id を持っていても）: 動かない", () => {
    const taken = gameReducer(withBoard(fresh(EMPTY_REGULARS_SAVE), BOARD3), { type: "TAKE_BOARD_ORDER", orderId: "board-1", now: 0 });
    const mission = { ...atResult(taken, 4), isMissionRound: true } as GameState;
    const after = gameReducer(mission, { type: "REGISTER_TO_DEX" });
    expect(after.regulars).toBe(EMPTY_REGULARS_SAVE);
    expect(after.lastRegularCredit).toBeNull();
  });

  it("メニュー開発（自由調理）のラウンド: 動かない", () => {
    const taken = gameReducer(withBoard(fresh(EMPTY_REGULARS_SAVE), BOARD3), { type: "TAKE_BOARD_ORDER", orderId: "board-1", now: 0 });
    const freeCook = { ...atResult(taken, 4), freeCook: true, roundKind: "FREE_COOK" } as GameState;
    const after = gameReducer(freeCook, { type: "REGISTER_TO_DEX" });
    expect(after.regulars).toBe(EMPTY_REGULARS_SAVE);
    expect(after.lastRegularCredit).toBeNull();
  });

  it("調理に失敗した注文（FAILED）: 動かない（カードはボードに残る）", () => {
    const taken = gameReducer(withBoard(fresh(EMPTY_REGULARS_SAVE), BOARD3), { type: "TAKE_BOARD_ORDER", orderId: "board-1", now: 0 });
    const failed = { ...atResult(taken, 1), completion: { status: "FAILED" } } as GameState;
    expect(gameReducer(failed, { type: "REGISTER_TO_DEX" })).toBe(failed);
  });

  it("R8 ジャーナルから完了したラウンド（HOME で離れて／再起動）: 動かない", () => {
    const reference = getReferencePizza("margherita")!;
    const ideal: PizzaState = {
      ...createEmptyPizza(),
      sauceIds: [reference.sauce!.ingredientId],
      sauceDeposits: buildIdealSauceFixture(),
      toppings: reference.pieceGroups.flatMap((group, gi) =>
        group.positions.map((p, i) => ({ id: `m-${gi}-${i}`, ingredientId: group.ingredientId, ...p })),
      ),
      bakeResult: 70,
    };
    const b = withBoard(fresh(EMPTY_REGULARS_SAVE), BOARD3);
    const taken = gameReducer(b, { type: "TAKE_BOARD_ORDER", orderId: "board-1", now: 0 });
    const baked = { ...taken, phase: "POST_BAKE", pizza: ideal } as GameState;
    const journal = buildPendingRound(baked, "round-1", 70, 0);
    const leave = settlePendingRound(baked, journal)!;
    const restart = settlePendingRound({ ...baked, activeBoardOrder: null }, journal)!;
    expect(leave.settled.settled?.outcome).toBe("REGISTERED");
    for (const done of [leave.state, restart.state]) {
      expect(done.regulars).toEqual(EMPTY_REGULARS_SAVE);
      expect(done.lastRegularCredit).toBeNull();
    }
  });

  it("同じ RESULT への 2 回目の REGISTER_TO_DEX は何もしない（精算は 1 回だけ）", () => {
    noRequestRng();
    const { after } = serve(withBoard(fresh(EMPTY_REGULARS_SAVE), BOARD3), "board-1", 3);
    expect(gameReducer(after, { type: "REGISTER_TO_DEX" })).toBe(after);
  });

  it("新しいラウンドで lastRegularCredit は null に戻り、regulars はラウンドをまたいで残る", () => {
    noRequestRng();
    const { after } = serve(withBoard(fresh(EMPTY_REGULARS_SAVE), BOARD3), "board-1", 3);
    const next = gameReducer(after, { type: "PLAY_AGAIN" });
    expect(next.lastRegularCredit).toBeNull();
    expect(next.regulars).toBe(after.regulars);
  });
});

// ---------------------------------------------------------------------------------------------
// §4.4・§6.2 節目
// ---------------------------------------------------------------------------------------------

describe("§3.2 案 A 節目は初めて届いたときに 1 回だけ払う（評判は addReputation・Pitz は別の加算）", () => {
  function settle(record: Partial<RegularRecord>, stars: QualityStars, condition: OrderCondition | null = null) {
    noRequestRng();
    const off = serve(withBoard(fresh(undefined), [{ recipeId: "margherita", condition }]), "board-1", stars).after;
    const { before, after } = serve(withBoard(fresh(regularsWith({ fumi: record })), [{ recipeId: "margherita", condition }]), "board-1", stars);
    return { before, after, off };
  }

  it("節目 1（顔なじみ）: 評判 +2、Pitz なし", () => {
    const { before, after, off } = settle({ sat: 13 }, 3);
    expect(after.regulars!.byCustomer.fumi).toMatchObject({ sat: 16, ms: [1] });
    expect(after.lastRegularCredit!.milestones).toEqual([{ level: 1, reputation: 2, pitz: 0 }]);
    expect(after.shop.reputation - before.shop.reputation).toBe(off.shop.reputation - EMPTY_SHOP_PROGRESS.reputation + 2);
    expect(after.pitzBalance).toBe(off.pitzBalance);
    // 評判の内訳（lastReputationGain）に節目分も入る
    expect(after.lastReputationGain!.gained - off.lastReputationGain!.gained).toBe(2);
  });

  it("節目 2（常連）: 評判 +4・Pitz +100（lastPitzCredit の式は変えず、残高に別の加算）", () => {
    const { after, off } = settle({ sat: 38, ms: [1] }, 4);
    expect(after.regulars!.byCustomer.fumi).toMatchObject({ sat: 42, ms: [1, 2] });
    expect(after.lastRegularCredit).toMatchObject({ milestones: [{ level: 2, reputation: 4, pitz: 100 }], reputationTotal: 4, pitzTotal: 100 });
    expect(after.lastPitzCredit).toEqual(off.lastPitzCredit);
    expect(after.pitzBalance).toBe(off.pitzBalance + 100);
    expect(after.shop.reputation).toBe(off.shop.reputation + 4);
  });

  it("2 つの節目に同時に届いたら両方払う", () => {
    const { after, off } = settle({ sat: 37 }, 5, { kind: "QUALITY", minStars: 3 });
    expect(after.regulars!.byCustomer.fumi).toMatchObject({ sat: 43, ms: [1, 2] });
    expect(after.pitzBalance).toBe(off.pitzBalance + 100);
    expect(after.shop.reputation).toBe(off.shop.reputation + 2 + 4);
  });

  it("下がって閾値を割り、もう一度越えても二度は払わない（台帳 ms は消えない）", () => {
    const down = settle({ sat: 41, ms: [1, 2] }, 1).after;
    expect(down.regulars!.byCustomer.fumi).toMatchObject({ sat: 39, ms: [1, 2] });
    vi.restoreAllMocks();
    const { after, off } = settle({ ...down.regulars!.byCustomer.fumi }, 4);
    expect(after.regulars!.byCustomer.fumi).toMatchObject({ sat: 43, ms: [1, 2] });
    expect(after.lastRegularCredit!.milestones).toEqual([]);
    expect(after.pitzBalance).toBe(off.pitzBalance);
    expect(after.shop.reputation).toBe(off.shop.reputation);
  });

  it("上限 130 で止まり、節目 4（大ファン）は 1 回だけ", () => {
    const top = settle({ sat: 128, ms: [1, 2, 3] }, 5).after;
    expect(top.regulars!.byCustomer.fumi).toMatchObject({ sat: SATISFACTION_MAX, ms: [1, 2, 3, 4] });
    vi.restoreAllMocks();
    const again = settle({ ...top.regulars!.byCustomer.fumi }, 5).after;
    expect(again.regulars!.byCustomer.fumi).toMatchObject({ sat: SATISFACTION_MAX, ms: [1, 2, 3, 4] });
    expect(again.lastRegularCredit!.milestones).toEqual([]);
  });
});

// ---------------------------------------------------------------------------------------------
// §4.4 リクエストの精算
// ---------------------------------------------------------------------------------------------

describe("リクエスト（こだわり注文）を提供したとき", () => {
  const REQUEST_BOARD = [
    { recipeId: "margherita", condition: { kind: "QUALITY", minStars: 4 } as OrderCondition },
    { recipeId: "funghi", condition: null },
    { recipeId: "pepperoni", condition: null },
  ];
  const withRequest = (boardServed = 10) =>
    regularsWith(
      { fumi: { sat: 20, served: 5, ms: [1] } },
      { boardServed, requests: [{ kind: "KODAWARI", id: "rq-1", customer: "fumi", orderId: "board-1", line: 0 }], nextRequestSeq: 2 },
    );

  it("成功: 満足度 ★分＋4、評判 +2、Pitz +60×段階係数。通常の条件ボーナスは付かない（置き換え）。待ちと全体の間隔が始まる", () => {
    noRequestRng();
    const off = serve(withBoard(fresh(undefined), REQUEST_BOARD), "board-1", 4).after;
    const { after } = serve(withBoard(fresh(withRequest()), REQUEST_BOARD), "board-1", 4);
    expect(after.lastOrderCredit).toMatchObject({ conditionMet: true, conditionBonusPitz: 0, conditionReputation: 0 });
    expect(after.lastRegularCredit).toMatchObject({ delta: 4 + 4, request: { met: true, reputation: 2, pitz: 60 } });
    // 通常の注文として扱った場合（off）から: 条件ボーナス（Pitz 60・評判 1）を外し、リクエストの報酬を足す
    expect(after.pitzBalance).toBe(off.pitzBalance - 60 + 60);
    expect(after.shop.reputation).toBe(off.shop.reputation - 1 + 2);
    const r = after.regulars!;
    expect(r.byCustomer.fumi).toMatchObject({ sat: 28, served: 6, req: 1, reqAt: 11 + REQUEST_COOLDOWN_PER_REGULAR });
    expect(r.reqGapAt).toBe(11 + REQUEST_GLOBAL_GAP);
    expect(r.requests).toEqual([]);
  });

  it("未達: 通常の注文として精算（★分の満足度・基本報酬）。リクエスト分も条件ボーナスも付かず、罰もない。待ちは始まる", () => {
    noRequestRng();
    const plain = serve(withBoard(fresh(undefined), [{ recipeId: "margherita", condition: null }, ...REQUEST_BOARD.slice(1)]), "board-1", 3).after;
    const { after } = serve(withBoard(fresh(withRequest()), REQUEST_BOARD), "board-1", 3);
    expect(after.lastRegularCredit).toMatchObject({ delta: 3, request: { met: false, reputation: 0, pitz: 0 } });
    expect(after.lastOrderCredit).toMatchObject({ conditionMet: false, conditionBonusPitz: 0, conditionReputation: 0 });
    expect(after.pitzBalance).toBe(plain.pitzBalance);
    expect(after.shop.reputation).toBe(plain.shop.reputation);
    expect(after.regulars!.byCustomer.fumi).toMatchObject({ req: 0, reqAt: 11 + REQUEST_COOLDOWN_PER_REGULAR });
    expect(after.regulars!.reqGapAt).toBe(11 + REQUEST_GLOBAL_GAP);
    expect(after.regulars!.requests).toEqual([]);
  });
});

// ---------------------------------------------------------------------------------------------
// §6.4 補充時のリクエスト抽選
// ---------------------------------------------------------------------------------------------

describe("§6.4 補充のたびに 1 回だけリクエストを抽選する（H-1・H-2）", () => {
  // フミさんが節目 1（リクエスト解放）。ボードに marinara（フミさんの担当）は無い。
  const ready = (rest: Partial<RegularsSaveState> = {}) => regularsWith({ fumi: { sat: 20, served: 5, ms: [1] } }, { boardServed: 5, ...rest });

  it("当たれば、補充した枠そのものがフミさんの担当レシピのリクエストになる（枚数は増えない・他の枠は不変）", () => {
    vi.spyOn(Math, "random").mockReturnValue(0);
    const { before, after } = serve(withBoard(fresh(ready()), BOARD3), "board-1", 3);
    const orders = after.orderBoard!.orders;
    expect(orders).toHaveLength(3);
    expect(orders[1]).toBe(before.orderBoard!.orders[1]);
    expect(orders[2]).toBe(before.orderBoard!.orders[2]);
    // 直前に提供した margherita は外れ、フミさんのメニュー入り済み担当レシピ（marinara）だけが残る
    expect(orders[0].recipeId).toBe("marinara");
    // 到達段階 1: ★4 以上
    expect(orders[0].condition).toEqual({ kind: "QUALITY", minStars: 4 });
    const requests = activeKodawariRequests(after.regulars!);
    expect(requests).toEqual([{ kind: "KODAWARI", id: "rq-1", customer: "fumi", orderId: orders[0].id, line: 0 }]);
    expect(after.regulars!.nextRequestSeq).toBe(2);
    // 詰み防止はリクエストの後も成り立つ
    expect(orders.some((o) => isOrderExecutable(o.recipeId, after))).toBe(true);
  });

  it("外れれば（20% 以上）出ない", () => {
    vi.spyOn(Math, "random").mockReturnValue(0.2);
    const { after } = serve(withBoard(fresh(ready()), BOARD3), "board-1", 3);
    expect(after.regulars!.requests).toEqual([]);
  });

  it("全体の間隔が明けていなければ出ない", () => {
    vi.spyOn(Math, "random").mockReturnValue(0);
    const { after } = serve(withBoard(fresh(ready({ reqGapAt: 7 })), BOARD3), "board-1", 3);
    expect(after.regulars!.boardServed).toBe(6);
    expect(after.regulars!.requests).toEqual([]);
  });

  it("その常連の待ち（reqAt）が明けていなければ出ない／節目 1 未満の常連からは出ない", () => {
    vi.spyOn(Math, "random").mockReturnValue(0);
    const waiting = serve(withBoard(fresh(regularsWith({ fumi: { sat: 20, ms: [1], reqAt: 9 } }, { boardServed: 5 })), BOARD3), "board-1", 3).after;
    expect(waiting.regulars!.requests).toEqual([]);
    const notYet = serve(withBoard(fresh(regularsWith({ fumi: { sat: 10 } }, { boardServed: 5 })), BOARD3), "board-1", 3).after;
    expect(notYet.regulars!.requests).toEqual([]);
  });

  it("同時に最大 1 件: ボード上にリクエストがあれば出ない", () => {
    vi.spyOn(Math, "random").mockReturnValue(0);
    const board = [
      { recipeId: "margherita", condition: null },
      { recipeId: "funghi", condition: { kind: "QUALITY", minStars: 4 } as OrderCondition },
      { recipeId: "pepperoni", condition: null },
    ];
    const regs = regularsWith(
      { fumi: { sat: 20, ms: [1] }, kenji: { sat: 20, ms: [1] } },
      { boardServed: 5, requests: [{ kind: "KODAWARI", id: "rq-1", customer: "kenji", orderId: "board-2", line: 0 }], nextRequestSeq: 2 },
    );
    const { after } = serve(withBoard(fresh(regs), board), "board-1", 3);
    expect(activeKodawariRequests(after.regulars!)).toHaveLength(1);
    expect(activeKodawariRequests(after.regulars!)[0].id).toBe("rq-1");
  });

  it("候補のレシピが無ければ出ない（H-1）", () => {
    vi.spyOn(Math, "random").mockReturnValue(0);
    // marinara がボード上にある → フミさんの候補（メニュー入り済み・ボードに無い・直前の提供でない）が無い
    const board = [
      { recipeId: "margherita", condition: null },
      { recipeId: "marinara", condition: null },
      { recipeId: "pepperoni", condition: null },
    ];
    const { after } = serve(withBoard(fresh(ready()), board), "board-1", 3);
    expect(after.regulars!.requests).toEqual([]);
  });
});

// ---------------------------------------------------------------------------------------------
// §3.4 案 B・§6.5 断る
// ---------------------------------------------------------------------------------------------

describe("DECLINE_BOARD_ORDER（断る）", () => {
  it("フラグ OFF（regulars 無し）では何もしない", () => {
    const s = withBoard(fresh(undefined), BOARD3);
    expect(gameReducer(s, { type: "DECLINE_BOARD_ORDER", orderId: "board-2" })).toBe(s);
  });

  it("通常の注文: 権利があれば断れる。その枠だけを補充（断ったレシピ・他の枠のレシピは外す）。満足度・評判・提供数は変わらない", () => {
    noRequestRng();
    const s = withBoard(fresh(regularsWith({ kenji: { sat: 9, served: 3 } }, { boardServed: 3 })), BOARD3);
    const after = gameReducer(s, { type: "DECLINE_BOARD_ORDER", orderId: "board-2" });
    const orders = after.orderBoard!.orders;
    expect(orders[0]).toBe(s.orderBoard!.orders[0]);
    expect(orders[2]).toBe(s.orderBoard!.orders[2]);
    expect(orders[1].id).toBe("board-4");
    expect(["funghi", "margherita", "pepperoni"]).not.toContain(orders[1].recipeId);
    expect(after.regulars!.declineAt).toBe(3 + DECLINE_RECHARGE_ORDERS);
    expect(after.regulars!.byCustomer).toEqual(s.regulars!.byCustomer);
    expect(after.regulars!.boardServed).toBe(3);
    expect(after.shop).toBe(s.shop);
    expect(after.pitzBalance).toBe(s.pitzBalance);
  });

  it("続けては断れない（リロール化しない）。ボードの注文を 2 件提供すると、また断れる", () => {
    noRequestRng();
    let s = withBoard(fresh(EMPTY_REGULARS_SAVE), BOARD3);
    s = gameReducer(s, { type: "DECLINE_BOARD_ORDER", orderId: "board-2" });
    const refused = gameReducer(s, { type: "DECLINE_BOARD_ORDER", orderId: "board-3" });
    expect(refused).toBe(s);
    s = serve(s, "board-1", 3).after;
    expect(gameReducer(s, { type: "DECLINE_BOARD_ORDER", orderId: "board-3" })).toBe(s);
    // 2 件目もマルゲリータ（ボードを固定し直す）
    s = serve(withBoard(s, BOARD3, 20), "board-20", 3).after;
    expect(s.regulars!.boardServed).toBe(2);
    const again = gameReducer(s, { type: "DECLINE_BOARD_ORDER", orderId: s.orderBoard!.orders[2].id });
    expect(again).not.toBe(s);
    expect(again.regulars!.declineAt).toBe(2 + DECLINE_RECHARGE_ORDERS);
  });

  it("リクエストはいつでも断れる（権利を使わない）。リクエストは終わり、その常連の待ちと全体の間隔が始まる", () => {
    noRequestRng();
    const regs = regularsWith(
      { fumi: { sat: 20, served: 5, ms: [1] } },
      { boardServed: 5, declineAt: 99, requests: [{ kind: "KODAWARI", id: "rq-3", customer: "fumi", orderId: "board-2", line: 0 }], nextRequestSeq: 4 },
    );
    const s = withBoard(fresh(regs), [
      { recipeId: "funghi", condition: null },
      { recipeId: "marinara", condition: { kind: "QUALITY", minStars: 4 } },
      { recipeId: "pepperoni", condition: null },
    ]);
    const after = gameReducer(s, { type: "DECLINE_BOARD_ORDER", orderId: "board-2" });
    expect(after.regulars!.requests).toEqual([]);
    expect(after.regulars!.declineAt).toBe(99);
    expect(after.regulars!.byCustomer.fumi).toMatchObject({ sat: 20, served: 5, reqAt: 5 + REQUEST_COOLDOWN_PER_REGULAR });
    expect(after.regulars!.reqGapAt).toBe(5 + REQUEST_GLOBAL_GAP);
    expect(after.orderBoard!.orders[1].recipeId).not.toBe("marinara");
  });

  it("調理中の注文・ボードに無い注文は断れない", () => {
    const s = withBoard(fresh(EMPTY_REGULARS_SAVE), BOARD3);
    const taken = gameReducer(s, { type: "TAKE_BOARD_ORDER", orderId: "board-1", now: 0 });
    expect(gameReducer(taken, { type: "DECLINE_BOARD_ORDER", orderId: "board-1" })).toBe(taken);
    expect(gameReducer(s, { type: "DECLINE_BOARD_ORDER", orderId: "board-9" })).toBe(s);
  });

  it("詰み防止: 唯一の実行可能な注文を断っても、補充後に実行可能な注文がある", () => {
    noRequestRng();
    // 所持金 0、funghi・pepperoni は材料が無く買えない。margherita だけが実行可能。
    const s = withBoard({ ...fresh(EMPTY_REGULARS_SAVE), ownedIngredientIds: STARTER_INGREDIENT_IDS, inventory: {} }, BOARD3);
    expect(s.orderBoard!.orders.filter((o) => isOrderExecutable(o.recipeId, s)).map((o) => o.recipeId)).toEqual(["margherita"]);
    const after = gameReducer(s, { type: "DECLINE_BOARD_ORDER", orderId: "board-1" });
    expect(after.orderBoard!.orders).toHaveLength(3);
    expect(after.orderBoard!.orders.some((o) => isOrderExecutable(o.recipeId, after))).toBe(true);
  });

  it("断った後の補充でもリクエストの抽選が 1 回ある", () => {
    vi.spyOn(Math, "random").mockReturnValue(0);
    const s = withBoard(fresh(regularsWith({ fumi: { sat: 20, served: 5, ms: [1] } }, { boardServed: 5 })), BOARD3);
    const after = gameReducer(s, { type: "DECLINE_BOARD_ORDER", orderId: "board-2" });
    const requests = activeKodawariRequests(after.regulars!);
    expect(requests).toHaveLength(1);
    expect(after.orderBoard!.orders[1].id).toBe(requests[0].orderId);
    expect(after.orderBoard!.orders[1].recipeId).toBe("marinara");
  });
});

// ---------------------------------------------------------------------------------------------
// OPEN_ORDER_BOARD: 食い違いの掃除（H-3・H-4）
// ---------------------------------------------------------------------------------------------

describe("OPEN_ORDER_BOARD とリクエスト", () => {
  it("カードがボードから消えていたリクエスト（壊れたボードの読み込みなど）は終了扱い（H-4: 待ちと全体の間隔を始める）", () => {
    noRequestRng();
    const regs = regularsWith(
      { fumi: { sat: 20, served: 5, ms: [1] } },
      { boardServed: 5, requests: [{ kind: "KODAWARI", id: "rq-1", customer: "fumi", orderId: "board-40", line: 0 }], nextRequestSeq: 2 },
    );
    const opened = gameReducer(withBoard(fresh(regs), BOARD3), { type: "OPEN_ORDER_BOARD" });
    expect(opened.regulars!.requests).toEqual([]);
    expect(opened.regulars!.byCustomer.fumi!.reqAt).toBe(5 + REQUEST_COOLDOWN_PER_REGULAR);
    expect(opened.regulars!.reqGapAt).toBe(5 + REQUEST_GLOBAL_GAP);
  });

  it("詰み防止の強制枠でリクエストのカードが差し替えられたら、発生しなかった扱い（H-3: 待ちを始めない）", () => {
    noRequestRng();
    const regs = regularsWith(
      { fumi: { sat: 20, served: 5, ms: [1] } },
      { boardServed: 5, requests: [{ kind: "KODAWARI", id: "rq-1", customer: "fumi", orderId: "board-3", line: 0 }], nextRequestSeq: 2 },
    );
    // 材料・所持金が無く、どれも実行可能でない。リクエスト（marinara、材料なし）が最後の枠で「最も遠い」ので差し替えられる。
    const s = withBoard({ ...fresh(regs), ownedIngredientIds: STARTER_INGREDIENT_IDS, inventory: {} }, [
      { recipeId: "funghi", condition: null },
      { recipeId: "pepperoni", condition: null },
      { recipeId: "marinara", condition: { kind: "QUALITY", minStars: 4 } },
    ]);
    expect(s.orderBoard!.orders.some((o) => isOrderExecutable(o.recipeId, s))).toBe(false);
    const opened = gameReducer(s, { type: "OPEN_ORDER_BOARD" });
    expect(opened.orderBoard!.orders.map((o) => o.id)).not.toContain("board-3");
    expect(opened.orderBoard!.orders.some((o) => isOrderExecutable(o.recipeId, opened))).toBe(true);
    expect(opened.regulars!.requests).toEqual([]);
    expect(opened.regulars!.byCustomer.fumi).toEqual(regs.byCustomer.fumi);
    expect(opened.regulars!.reqGapAt).toBe(0);
  });

  it("ボードと一致していれば何も変えない（同じ state）", () => {
    const regs = regularsWith(
      { fumi: { sat: 20, ms: [1] } },
      { requests: [{ kind: "KODAWARI", id: "rq-1", customer: "fumi", orderId: "board-1", line: 0 }], nextRequestSeq: 2 },
    );
    const s = withBoard(fresh(regs), [
      { recipeId: "marinara", condition: { kind: "QUALITY", minStars: 4 } },
      { recipeId: "funghi", condition: null },
      { recipeId: "pepperoni", condition: null },
    ]);
    expect(gameReducer(s, { type: "OPEN_ORDER_BOARD" })).toBe(s);
  });
});

// ---------------------------------------------------------------------------------------------
// 性質テスト（§6.6-3）: 提供と断るをランダムに続けても不変条件が成り立つ
// ---------------------------------------------------------------------------------------------

describe("性質: 提供・断るを続けても、リクエストは最大 1 件・カードと一致・詰み防止・満足度の範囲・節目は 1 回払い", () => {
  function lcg(seed: number) {
    let x = seed >>> 0;
    return () => {
      x = (Math.imul(x, 1664525) + 1013904223) >>> 0;
      return x / 2 ** 32;
    };
  }

  for (const seed of [1, 7, 42, 2026]) {
    it(`seed ${seed}`, () => {
      const rng = lcg(seed);
      vi.spyOn(Math, "random").mockImplementation(rng);
      // 初めから全員節目 1 にして、リクエストがよく出る状態にする。
      let s = gameReducer(
        fresh(regularsWith({ fumi: { sat: 15, ms: [1] }, sota: { sat: 15, ms: [1] }, kenji: { sat: 15, ms: [1] } }), 500),
        { type: "OPEN_ORDER_BOARD" },
      );
      const paidReputation: Record<string, number> = {};
      let requestsSeen = 0;
      for (let step = 0; step < 120; step++) {
        const board = s.orderBoard!;
        const cookable = board.orders.filter((o) => gameReducer(s, { type: "TAKE_BOARD_ORDER", orderId: o.id, now: 0 }).phase === "PREPARE");
        if (rng() < 0.3 || cookable.length === 0) {
          const target = board.orders[Math.floor(rng() * board.orders.length)];
          s = gameReducer(s, { type: "DECLINE_BOARD_ORDER", orderId: target.id });
        } else {
          const target = cookable[Math.floor(rng() * cookable.length)];
          const stars = (1 + Math.floor(rng() * 5)) as QualityStars;
          s = serve(s, target.id, stars).after;
          const credit = s.lastRegularCredit!;
          for (const m of credit.milestones) paidReputation[credit.customerKey] = (paidReputation[credit.customerKey] ?? 0) + m.reputation;
          s = gameReducer(s, { type: "OPEN_ORDER_BOARD" });
        }
        const r = s.regulars!;
        const active = activeKodawariRequests(r);
        requestsSeen += active.length;
        expect(active.length).toBeLessThanOrEqual(1);
        for (const q of active) {
          const card = s.orderBoard!.orders.find((o) => o.id === q.orderId);
          expect(card).toBeDefined();
          expect(regularRecordOf(r, q.customer).ms).toContain(1);
        }
        expect(s.orderBoard!.orders.some((o) => isOrderExecutable(o.recipeId, s))).toBe(true);
        expect(new Set(s.orderBoard!.orders.map((o) => o.recipeId)).size).toBe(s.orderBoard!.orders.length);
        for (const rec of Object.values(r.byCustomer)) {
          expect(rec!.sat).toBeGreaterThanOrEqual(0);
          expect(rec!.sat).toBeLessThanOrEqual(SATISFACTION_MAX);
          expect(new Set(rec!.ms).size).toBe(rec!.ms.length);
        }
        expect(r.boardServed).toBe(Object.values(r.byCustomer).reduce((sum, rec) => sum + rec!.served, 0));
      }
      // 節目の評判は台帳 ms と一致（二重払いなし。初めから持っていた節目 1 は払っていない）
      for (const [key, rec] of Object.entries(s.regulars!.byCustomer)) {
        const initial = ["fumi", "sota", "kenji"].includes(key) ? [1] : [];
        const expected = MILESTONES.filter((m) => rec!.ms.includes(m.level) && !initial.includes(m.level)).reduce((sum, m) => sum + m.reputation, 0);
        expect(paidReputation[key] ?? 0).toBe(expected);
      }
      expect(requestsSeen).toBeGreaterThan(0);
    });
  }
});
