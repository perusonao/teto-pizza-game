import { describe, expect, it } from "vitest";
import { MENU_CATALOG } from "../data/menuCatalog";
import { ORDER_CUSTOMERS, RECIPE_CUSTOMER, orderCustomerForRecipe, type OrderCustomerKey } from "../data/orderCustomers";
import { getRecipe, type Recipe, type RecipeId } from "../data/recipes";
import { orderTimeLimitMs } from "./orderBoard";
import {
  activeKodawariRequests,
  applyDecline,
  applyRegularService,
  canDeclineOrder,
  canStartRequest,
  clampSatisfaction,
  drawRequestCondition,
  EMPTY_REGULAR_RECORD,
  milestonesAtSatisfaction,
  newlyReachedMilestones,
  ordersUntilDecline,
  pickRequestCandidate,
  pruneOrphanRequests,
  regularByKey,
  regularForRecipe,
  regularHeartLevel,
  regularRecordOf,
  REGULARS,
  requestCandidates,
  requestForOrder,
  requestRewardPitz,
  requestTimeLimitMs,
  rollRequestChance,
  satisfactionDelta,
  satisfactionForStars,
  startKodawariRequest,
  type RegularServiceInput,
} from "./regulars";
import { MILESTONES, SATISFACTION_BY_STARS, SATISFACTION_MAX } from "./regularsTuning";
import {
  EMPTY_REGULARS_SAVE,
  mergeRegularsSave,
  readRegularsSave,
  serializeRegularsSave,
  type RegularRecord,
  type RegularsSaveState,
} from "./save/regularsSave";

/**
 * 常連システム 1.0 PR-1（docs/design/TETO_REGULARS-SYSTEM_1.0_DESIGN_2026-12-06.md §4・§6・§9）: 常連の定義、満足度と節目、
 * 1 回の提供（§4.4）、断る（§3.4 案 B）、リクエストの抽選の部品。最後に §6.6-3 の性質テスト（値に依存しない不変条件）。
 */

const rec = (over: Partial<RegularRecord> = {}): RegularRecord => ({ ...EMPTY_REGULAR_RECORD, ms: [], ...over });
const st = (over: Partial<RegularsSaveState> = {}): RegularsSaveState => ({ ...EMPTY_REGULARS_SAVE, ...over });
const serve = (over: Partial<RegularServiceInput> = {}): RegularServiceInput => ({
  orderId: "board-1",
  recipeId: "margherita", // フミさん・第1段階
  recipeStage: 1,
  stars: 3,
  conditionMet: false,
  ...over,
});
const recipe = (id: RecipeId): Recipe => getRecipe(id)!;

/** 決定的な疑似乱数（mulberry32）。性質テストの列を種で再現できるようにする。 */
function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------------------------------------------------------------------------------------------
// 定義
// ---------------------------------------------------------------------------------------------

describe("常連の定義（10 人・レシピ固定）", () => {
  it("常連は ORDER_CUSTOMERS の 10 人そのもの（別リストを持たない）", () => {
    expect(REGULARS.map((r) => [r.key, r.nameJa, r.debutStage])).toEqual(ORDER_CUSTOMERS.map((c) => [c.key, c.nameJa, c.debutStage]));
    expect(REGULARS).toHaveLength(10);
  });

  it("D-17: 客ごとの担当レシピを固定する（割り当ての変更は Owner 承認事項。設計書 §1.1 の 8/7/7/5/6/5/7/7/4/4）", () => {
    const byKey = Object.fromEntries(REGULARS.map((r) => [r.key, [...r.recipeIds]]));
    expect(byKey).toEqual({
      fumi: ["margherita", "marinara", "parmigiana-pizza", "napoletana", "grandma-pizza", "pizza-bianca", "puttanesca-pizza", "shirasu-pizza"],
      sota: ["bismarck", "breakfast-pizza", "pepperoni", "salsiccia", "bambino", "hawaiian", "curry-pizza-japan"],
      kenji: ["funghi", "melanzane-pizza", "fugazza", "tonno-e-cipolla", "vongole", "ratatouille-pizza", "veggie-supreme-pizza"],
      takuya: ["capricciosa", "brazilian-calabresa", "full-english-pizza", "goulash-pizza", "south-african-boerewors"],
      yui: ["genovese", "quattro-formaggi", "pesto-caprese", "flammkuchen", "yuzu-shrimp-pizza", "apple-cinnamon-dessert"],
      ren: ["meat-lovers", "pizza-portuguesa", "aussie", "cuban-pizza", "buffalo-chicken"],
      mika: [
        "spinach-artichoke-pizza",
        "pesto-pollo",
        "pesto-gamberi",
        "pesto-vegetariana",
        "prosciutto-funghi",
        "california-style-pizza",
        "baingan-bharta-pizza",
      ],
      akari: [
        "chilean-napolitana",
        "new-haven-apizza",
        "sichuan-eggplant-pizza",
        "peking-duck-pizza",
        "thai-chicken-pizza",
        "peruvian-aji-amarillo",
        "ikura-salmon-pizza",
      ],
      marco: ["boscaiola", "pescatore", "frutti-di-mare", "diavola-pizza"],
      gen: ["porcini-pizza", "pesto-burrata-pizza", "pesto-noci-pizza", "speck-e-brie"],
    });
  });

  it("担当レシピは採用カタログをちょうど 1 回ずつ覆い、RECIPE_CUSTOMER と一致する", () => {
    const all = REGULARS.flatMap((r) => r.recipeIds);
    expect([...all].sort()).toEqual(MENU_CATALOG.map((e) => e.recipeId as string).sort());
    for (const r of REGULARS) for (const id of r.recipeIds) expect(RECIPE_CUSTOMER[id]).toBe(r.key);
    expect(regularByKey("gen").nameJa).toBe("ゲンさん");
  });

  it("regularForRecipe は表に無いレシピを誰にも割り当てない（表示用の保険 orderCustomerForRecipe とは違う）", () => {
    expect(regularForRecipe("margherita")).toBe("fumi");
    expect(regularForRecipe("pescatore")).toBe("marco");
    expect(regularForRecipe("not-a-catalog-recipe")).toBeNull();
    expect(orderCustomerForRecipe("not-a-catalog-recipe")).toBeDefined(); // 表示側は従来どおり誰かを返す
  });
});

// ---------------------------------------------------------------------------------------------
// 満足度と節目
// ---------------------------------------------------------------------------------------------

describe("満足度の増減（§6.1）", () => {
  it("★ごとの増減", () => {
    expect([1, 2, 3, 4, 5].map((s) => satisfactionForStars(s))).toEqual([-2, -1, 3, 4, 5]);
  });

  it("通常の注文: 条件達成で +1。リクエスト: 成功で +4（条件の +1 は付かない）", () => {
    expect(satisfactionDelta({ stars: 3, conditionMet: true, isRequest: false })).toBe(4);
    expect(satisfactionDelta({ stars: 3, conditionMet: false, isRequest: false })).toBe(3);
    expect(satisfactionDelta({ stars: 4, conditionMet: true, isRequest: true })).toBe(8);
    expect(satisfactionDelta({ stars: 3, conditionMet: false, isRequest: true })).toBe(3);
    expect(satisfactionDelta({ stars: 1, conditionMet: false, isRequest: true })).toBe(-2);
  });

  it("範囲外の★は端に寄せ、満足度は 0..130 の整数に収める", () => {
    expect(satisfactionForStars(0)).toBe(-2);
    expect(satisfactionForStars(9)).toBe(5);
    expect(satisfactionForStars(Number.NaN)).toBe(-2);
    expect([-5, 0, 47, 130, 131, 12.7, Number.NaN, Infinity].map(clampSatisfaction)).toEqual([0, 0, 47, 130, 130, 12, 0, 0]);
  });
});

describe("節目（§6.2）", () => {
  it("閾値ちょうどで届く", () => {
    expect(milestonesAtSatisfaction(14).map((m) => m.level)).toEqual([]);
    expect(milestonesAtSatisfaction(15).map((m) => m.level)).toEqual([1]);
    expect(milestonesAtSatisfaction(80).map((m) => m.level)).toEqual([1, 2, 3]);
    expect(milestonesAtSatisfaction(130).map((m) => m.level)).toEqual([1, 2, 3, 4]);
  });

  it("新しく届いた節目は台帳に無いものだけ", () => {
    expect(newlyReachedMilestones(45, [1]).map((m) => m.level)).toEqual([2]);
    expect(newlyReachedMilestones(45, [1, 2]).map((m) => m.level)).toEqual([]);
    expect(newlyReachedMilestones(130, []).map((m) => m.level)).toEqual([1, 2, 3, 4]);
  });

  it("ハートの段階は届いた節目の最高で、満足度が下がっても下がらない", () => {
    expect(regularHeartLevel(EMPTY_REGULAR_RECORD)).toBe(0);
    expect(regularHeartLevel(rec({ sat: 3, ms: [1, 2] }))).toBe(2);
  });
});

// ---------------------------------------------------------------------------------------------
// 1 回の提供（§4.4）
// ---------------------------------------------------------------------------------------------

describe("applyRegularService（1 回の提供）", () => {
  it("初めての客: 記録ができ、提供回数と時計が 1 進む", () => {
    const { state, credit } = applyRegularService(EMPTY_REGULARS_SAVE, serve({ stars: 4 }));
    expect(state.byCustomer.fumi).toEqual({ sat: 4, served: 1, ms: [], req: 0, reqAt: 0 });
    expect(state.boardServed).toBe(1);
    expect(credit).toEqual({
      customerKey: "fumi",
      before: 0,
      after: 4,
      delta: 4,
      milestones: [],
      request: null,
      reputationTotal: 0,
      pitzTotal: 0,
    });
  });

  it("下限 0・上限 130 で止まる（delta は丸める前の値）", () => {
    const low = applyRegularService(st({ byCustomer: { fumi: rec({ sat: 1, served: 2 }) }, boardServed: 2 }), serve({ stars: 1 }));
    expect(low.state.byCustomer.fumi?.sat).toBe(0);
    expect(low.credit).toMatchObject({ before: 1, after: 0, delta: -2 });
    const high = applyRegularService(st({ byCustomer: { fumi: rec({ sat: 128, served: 40, ms: [1, 2, 3] }) } }), serve({ stars: 5 }));
    expect(high.state.byCustomer.fumi?.sat).toBe(SATISFACTION_MAX);
    expect(high.credit?.milestones).toEqual([{ level: 4, reputation: 10, pitz: 300 }]);
  });

  it("節目に初めて届いた提供で報酬を 1 回だけ返し、台帳に残す", () => {
    const s0 = st({ byCustomer: { fumi: rec({ sat: 12, served: 4 }) }, boardServed: 4 });
    const a = applyRegularService(s0, serve({ stars: 3 }));
    expect(a.state.byCustomer.fumi).toMatchObject({ sat: 15, ms: [1] });
    expect(a.credit).toMatchObject({ milestones: [{ level: 1, reputation: 2, pitz: 0 }], reputationTotal: 2, pitzTotal: 0 });
    // 下がってから上がり直しても払わない（§3.2 案 A）
    const b = applyRegularService(a.state, serve({ stars: 1 }));
    expect(b.state.byCustomer.fumi).toMatchObject({ sat: 13, ms: [1] });
    const c = applyRegularService(b.state, serve({ stars: 3 }));
    expect(c.state.byCustomer.fumi).toMatchObject({ sat: 16, ms: [1] });
    expect(c.credit?.milestones).toEqual([]);
  });

  it("台帳が欠けた高い満足度（読み込んだセーブ）では、複数の節目が同時に届く", () => {
    const { credit } = applyRegularService(st({ byCustomer: { fumi: rec({ sat: 130, served: 50 }) } }), serve({ stars: 3 }));
    expect(credit?.milestones.map((m) => m.level)).toEqual([1, 2, 3, 4]);
    expect(credit).toMatchObject({ reputationTotal: 22, pitzTotal: 600 });
  });

  it("ほかの常連は変わらない", () => {
    const s0 = st({ byCustomer: { yui: rec({ sat: 30, served: 9, ms: [1] }) }, boardServed: 9 });
    const { state } = applyRegularService(s0, serve());
    expect(state.byCustomer.yui).toBe(s0.byCustomer.yui);
  });

  it("リクエスト成功: +4・成功回数・Pitz 60×段階係数・評判 +2、リクエストは終わり、待ちと全体の間隔が始まる", () => {
    const s0 = st({
      byCustomer: { yui: rec({ sat: 20, served: 6, ms: [1] }) },
      boardServed: 10,
      requests: [{ kind: "KODAWARI", id: "rq-1", customer: "yui", orderId: "board-7", line: 0 }],
      nextRequestSeq: 2,
    });
    const { state, credit } = applyRegularService(s0, serve({ orderId: "board-7", recipeId: "genovese", recipeStage: 2, stars: 4, conditionMet: true }));
    expect(state.byCustomer.yui).toEqual({ sat: 28, served: 7, ms: [1], req: 1, reqAt: 11 + 6 });
    expect(state.boardServed).toBe(11);
    expect(state.reqGapAt).toBe(11 + 3);
    expect(state.requests).toEqual([]);
    expect(credit?.request).toEqual({ met: true, reputation: 2, pitz: 66 });
    expect(credit).toMatchObject({ delta: 8, reputationTotal: 2, pitzTotal: 66 });
  });

  it("リクエスト未達: 通常の注文として満足度だけ。報酬・成功回数なし、リクエストは終わる", () => {
    const s0 = st({
      byCustomer: { yui: rec({ sat: 20, served: 6, ms: [1] }) },
      boardServed: 10,
      requests: [{ kind: "KODAWARI", id: "rq-1", customer: "yui", orderId: "board-7", line: 0 }],
    });
    const { state, credit } = applyRegularService(s0, serve({ orderId: "board-7", recipeId: "genovese", stars: 3, conditionMet: false }));
    expect(state.byCustomer.yui).toEqual({ sat: 23, served: 7, ms: [1], req: 0, reqAt: 17 });
    expect(state.requests).toEqual([]);
    expect(credit?.request).toEqual({ met: false, reputation: 0, pitz: 0 });
    expect(credit).toMatchObject({ reputationTotal: 0, pitzTotal: 0 });
  });

  it("別の注文を提供してもリクエストは残る。未知の種類の依頼は触らない", () => {
    const foreign = { kind: "FOREIGN" as const, id: "rq-9", raw: { id: "rq-9", kind: "NEW_RECIPE", customer: "yui" } };
    const kodawari = { kind: "KODAWARI" as const, id: "rq-1", customer: "yui" as OrderCustomerKey, orderId: "board-7", line: 0 };
    const { state } = applyRegularService(st({ requests: [kodawari, foreign] }), serve({ orderId: "board-2" }));
    expect(state.requests).toEqual([kodawari, foreign]);
  });

  it("表に無いレシピは時計だけ進め、客は動かさない", () => {
    const { state, credit } = applyRegularService(EMPTY_REGULARS_SAVE, serve({ recipeId: "not-a-catalog-recipe" }));
    expect(credit).toBeNull();
    expect(state.byCustomer).toEqual({});
    expect(state.boardServed).toBe(1);
  });

  it("入力の状態を書き換えない", () => {
    const s0 = st({ byCustomer: { fumi: rec({ sat: 12, served: 4 }) }, boardServed: 4 });
    const frozen = JSON.stringify(s0);
    applyRegularService(s0, serve());
    expect(JSON.stringify(s0)).toBe(frozen);
  });
});

// ---------------------------------------------------------------------------------------------
// 断る（§3.4 案 B・§6.5）
// ---------------------------------------------------------------------------------------------

describe("断る", () => {
  it("通常の注文: 権利を使うと 2 件提供するまで断れない（貯め 1）", () => {
    const s0 = st({ boardServed: 5 });
    expect(canDeclineOrder(s0)).toBe(true);
    const a = applyDecline(s0, "board-3");
    expect(a.outcome).toEqual({ kind: "ORDER" });
    expect(a.state.declineAt).toBe(7);
    const refused = applyDecline(a.state, "board-4");
    expect(refused.outcome).toEqual({ kind: "REFUSED", ordersUntil: 2 });
    expect(refused.state).toBe(a.state);
    const once = applyRegularService(a.state, serve()).state;
    expect(ordersUntilDecline(once)).toBe(1);
    const twice = applyRegularService(once, serve()).state;
    expect(canDeclineOrder(twice)).toBe(true);
    // 何件提供しても貯まるのは 1 回分
    let many = twice;
    for (let i = 0; i < 10; i++) many = applyRegularService(many, serve()).state;
    const used = applyDecline(many, "board-9");
    expect(used.outcome.kind).toBe("ORDER");
    expect(applyDecline(used.state, "board-10").outcome.kind).toBe("REFUSED");
  });

  it("リクエスト: 権利を使わずいつでも断れ、待ちと全体の間隔が始まる。満足度・提供回数・時計は変わらない", () => {
    const yui = rec({ sat: 20, served: 6, ms: [1] });
    const s0 = st({
      byCustomer: { yui },
      boardServed: 10,
      declineAt: 12, // 通常の権利は無い
      requests: [{ kind: "KODAWARI", id: "rq-1", customer: "yui", orderId: "board-7", line: 0 }],
    });
    const { state, outcome } = applyDecline(s0, "board-7");
    expect(outcome).toEqual({ kind: "REQUEST", customerKey: "yui" });
    expect(state.byCustomer.yui).toEqual({ ...yui, reqAt: 16 });
    expect(state).toMatchObject({ boardServed: 10, declineAt: 12, reqGapAt: 13, requests: [] });
  });
});

// ---------------------------------------------------------------------------------------------
// リクエストの部品（§6.4）
// ---------------------------------------------------------------------------------------------

describe("リクエストの抽選の部品", () => {
  const menu = MENU_CATALOG.map((e) => e.recipeId as string);

  it("同時に 1 件まで・全体の間隔が明けるまで出さない", () => {
    expect(canStartRequest(EMPTY_REGULARS_SAVE)).toBe(true);
    expect(canStartRequest(st({ boardServed: 4, reqGapAt: 5 }))).toBe(false);
    expect(canStartRequest(st({ boardServed: 5, reqGapAt: 5 }))).toBe(true);
    const one = startKodawariRequest(EMPTY_REGULARS_SAVE, { customerKey: "fumi", orderId: "board-1", line: 0 })!.state;
    expect(canStartRequest(one)).toBe(false);
    // 未知の種類の依頼は数えない
    const foreign = st({ requests: [{ kind: "FOREIGN", id: "rq-4", raw: { id: "rq-4", kind: "NEW_RECIPE" } }] });
    expect(canStartRequest(foreign)).toBe(true);
  });

  it("発生確率 20%（rng を 1 回読む）", () => {
    expect(rollRequestChance(() => 0.19)).toBe(true);
    expect(rollRequestChance(() => 0.2)).toBe(false);
  });

  it("候補: 節目 1 以上・待ちが明けている・メニューにあってボードに無い担当レシピがある", () => {
    const s0 = st({
      byCustomer: {
        fumi: rec({ sat: 20, served: 5, ms: [1] }),
        sota: rec({ sat: 10, served: 4 }), // 節目なし
        yui: rec({ sat: 50, served: 12, ms: [1, 2], reqAt: 21 }), // 待ち中
        gen: rec({ sat: 16, served: 4, ms: [1] }),
      },
      boardServed: 20,
    });
    const c = requestCandidates(s0, { menuRecipeIds: menu.filter((id) => id !== "porcini-pizza"), boardRecipeIds: ["margherita", "pesto-burrata-pizza"] });
    expect(c.map((x) => x.customerKey)).toEqual(["fumi", "gen"]);
    expect(c[0].recipeIds).not.toContain("margherita");
    expect(c[1].recipeIds).toEqual(["pesto-noci-pizza", "speck-e-brie"]);
    expect(requestCandidates(s0, { menuRecipeIds: ["margherita"], boardRecipeIds: ["margherita"] })).toEqual([]);
    expect(requestCandidates({ ...s0, boardServed: 21 }, { menuRecipeIds: menu, boardRecipeIds: [] }).map((x) => x.customerKey)).toEqual([
      "fumi",
      "yui",
      "gen",
    ]);
  });

  it("届いた節目が少ない常連を優先し、同数なら一様に選ぶ", () => {
    const cand = [
      { customerKey: "fumi" as const, milestoneCount: 2, recipeIds: ["margherita" as RecipeId] },
      { customerKey: "sota" as const, milestoneCount: 1, recipeIds: ["pepperoni" as RecipeId] },
      { customerKey: "gen" as const, milestoneCount: 1, recipeIds: ["speck-e-brie" as RecipeId] },
    ];
    expect(pickRequestCandidate(cand, () => 0)?.customerKey).toBe("sota");
    expect(pickRequestCandidate(cand, () => 0.99)?.customerKey).toBe("gen");
    expect(pickRequestCandidate([], () => 0)).toBeNull();
  });

  it("条件: 到達段階 1〜2 は ★4 以上、3 以上は ★4 と時間が半々（時間は通常の 85% を 5 秒単位で切り上げ）", () => {
    const m = recipe("margherita");
    expect(drawRequestCondition(m, 1, () => 0)).toEqual({ kind: "QUALITY", minStars: 4 });
    expect(drawRequestCondition(m, 2, () => 0)).toEqual({ kind: "QUALITY", minStars: 4 });
    expect(drawRequestCondition(m, 3, () => 0.49)).toEqual({ kind: "TIME", limitMs: requestTimeLimitMs(m) });
    expect(drawRequestCondition(m, 5, () => 0.5)).toEqual({ kind: "QUALITY", minStars: 4 });
    for (const { recipeId } of MENU_CATALOG) {
      const r = recipe(recipeId);
      const limit = requestTimeLimitMs(r);
      expect(limit % 5000).toBe(0);
      expect(limit).toBeGreaterThanOrEqual(orderTimeLimitMs(r) * 0.85);
      expect(limit - orderTimeLimitMs(r) * 0.85).toBeLessThan(5000);
      expect(limit).toBeLessThanOrEqual(orderTimeLimitMs(r));
    }
  });

  it("成功の Pitz は 60 × 段階係数（1.0/1.1/1.25/1.45/1.7）", () => {
    expect([1, 2, 3, 4, 5].map(requestRewardPitz)).toEqual([60, 66, 75, 87, 102]);
  });

  it("開始: id を使い回さず、同じ注文に 2 件目を付けない", () => {
    const a = startKodawariRequest(st({ nextRequestSeq: 3 }), { customerKey: "yui", orderId: "board-4", line: 1 })!;
    expect(a.request).toEqual({ kind: "KODAWARI", id: "rq-3", customer: "yui", orderId: "board-4", line: 1 });
    expect(a.state.nextRequestSeq).toBe(4);
    expect(requestForOrder(a.state, "board-4")).toEqual(a.request);
    expect(startKodawariRequest(a.state, { customerKey: "fumi", orderId: "board-4", line: 0 })).toBeNull();
  });

  it("掃除: ボードに無い注文のこだわり注文を終了扱いにする（待ちを始める）。未知の種類は残す", () => {
    const foreign = { kind: "FOREIGN" as const, id: "rq-9", raw: { id: "rq-9", kind: "NEW_RECIPE" } };
    const s0 = st({
      byCustomer: { yui: rec({ sat: 20, served: 6, ms: [1] }), fumi: rec({ sat: 20, served: 6, ms: [1] }) },
      boardServed: 12,
      requests: [{ kind: "KODAWARI", id: "rq-1", customer: "yui", orderId: "board-7", line: 0 }, foreign],
    });
    expect(pruneOrphanRequests(s0, ["board-7", "board-8"])).toBe(s0);
    const pruned = pruneOrphanRequests(s0, ["board-8"]);
    expect(pruned.requests).toEqual([foreign]);
    expect(pruned.byCustomer.yui?.reqAt).toBe(18);
    expect(pruned.reqGapAt).toBe(15);
    expect(activeKodawariRequests(pruned)).toEqual([]);
  });
});

// ---------------------------------------------------------------------------------------------
// 性質テスト（§6.6-3: 値に依存しない不変条件）
// ---------------------------------------------------------------------------------------------

const CATALOG_IDS = MENU_CATALOG.map((e) => e.recipeId as string);

/** ランダムな操作列（提供・断る・リクエスト開始）を回す。 */
function randomRun(seed: number, steps: number) {
  const rng = seeded(seed);
  let state: RegularsSaveState = EMPTY_REGULARS_SAVE;
  let seq = 1;
  const board = () => [`board-${seq}`, `board-${seq + 1}`, `board-${seq + 2}`];
  const paid: Array<{ key: OrderCustomerKey; level: number }> = [];
  const snapshots: RegularsSaveState[] = [state];
  for (let i = 0; i < steps; i++) {
    const r = rng();
    if (r < 0.75) {
      const orderId = board()[Math.floor(rng() * 3)];
      const request = requestForOrder(state, orderId);
      const recipeId = request
        ? regularByKey(request.customer).recipeIds[0]
        : CATALOG_IDS[Math.floor(rng() * CATALOG_IDS.length)];
      const out = applyRegularService(state, {
        orderId,
        recipeId,
        recipeStage: 1 + Math.floor(rng() * 5),
        stars: 1 + Math.floor(rng() * 5),
        conditionMet: rng() < 0.4,
      });
      for (const m of out.credit?.milestones ?? []) paid.push({ key: out.credit!.customerKey, level: m.level });
      state = out.state;
      seq += 1;
    } else if (r < 0.9) {
      state = applyDecline(state, board()[Math.floor(rng() * 3)]).state;
    } else if (canStartRequest(state)) {
      const cand = pickRequestCandidate(requestCandidates(state, { menuRecipeIds: CATALOG_IDS, boardRecipeIds: [] }), rng);
      if (cand) state = startKodawariRequest(state, { customerKey: cand.customerKey, orderId: board()[0], line: 0 })?.state ?? state;
    }
    state = pruneOrphanRequests(state, board());
    snapshots.push(state);
  }
  return { state, paid, snapshots };
}

describe("性質テスト（§6.6-3）", () => {
  const SEEDS = Array.from({ length: 40 }, (_, i) => i + 1);

  it("（前提）操作列は節目の支払い・リクエスト・断るを実際に通る", () => {
    let paid = 0;
    let requested = 0;
    let declined = 0;
    for (const seed of SEEDS) {
      const run = randomRun(seed, 300);
      paid += run.paid.length;
      requested += run.state.nextRequestSeq - 1;
      declined += run.snapshots.filter((s, i) => i > 0 && s.declineAt > run.snapshots[i - 1].declineAt).length;
    }
    expect(paid).toBeGreaterThan(100);
    expect(requested).toBeGreaterThan(20);
    expect(declined).toBeGreaterThan(20);
  });

  it("下げ幅の最大 < 上げ幅の最小（P3）", () => {
    const downs = SATISFACTION_BY_STARS.filter((v) => v < 0).map(Math.abs);
    const ups = SATISFACTION_BY_STARS.filter((v) => v > 0);
    expect(Math.max(...downs)).toBeLessThan(Math.min(...ups));
  });

  it("満足度は常に 0..上限の整数、提供回数と時計は単調、提供回数の合計 = 時計", () => {
    for (const seed of SEEDS) {
      const { snapshots } = randomRun(seed, 300);
      for (let i = 1; i < snapshots.length; i++) {
        const prev = snapshots[i - 1];
        const cur = snapshots[i];
        expect(cur.boardServed).toBeGreaterThanOrEqual(prev.boardServed);
        for (const c of ORDER_CUSTOMERS) {
          const r = cur.byCustomer[c.key];
          if (!r) continue;
          expect(Number.isInteger(r.sat) && r.sat >= 0 && r.sat <= SATISFACTION_MAX).toBe(true);
          expect(r.served).toBeGreaterThanOrEqual(regularRecordOf(prev, c.key).served);
          // 届いた節目は消えない
          for (const m of regularRecordOf(prev, c.key).ms) expect(r.ms).toContain(m);
        }
        const servedSum = Object.values(cur.byCustomer).reduce((s, r) => s + (r?.served ?? 0), 0);
        expect(servedSum).toBe(cur.boardServed);
      }
    }
    // 全種 × 300 手の走査で単独でも約 4 秒かかり、並列負荷で既定の 5 秒を超えるため余裕を持たせる（期待値は不変）。
  }, 30_000);

  it("節目は 1 人 1 段階につき 1 回だけ払われ、台帳と一致する", () => {
    for (const seed of SEEDS) {
      const { state, paid } = randomRun(seed, 400);
      const keys = paid.map((p) => `${p.key}:${p.level}`);
      expect(new Set(keys).size).toBe(keys.length);
      for (const c of ORDER_CUSTOMERS) {
        const ledger = regularRecordOf(state, c.key).ms;
        expect(paid.filter((p) => p.key === c.key).map((p) => p.level).sort()).toEqual([...ledger]);
        // 満足度が届いている節目は必ず台帳にある（払い漏れがない）
        for (const m of milestonesAtSatisfaction(regularRecordOf(state, c.key).sat)) expect(ledger).toContain(m.level);
      }
    }
  });

  it("リクエストは同時に 1 件まで", () => {
    for (const seed of SEEDS) {
      for (const s of randomRun(seed, 300).snapshots) expect(activeKodawariRequests(s).length).toBeLessThanOrEqual(1);
    }
  });

  it("断るのリロール化が起きない: 提供をはさまずに通常の注文を 2 回続けて断れない", () => {
    for (const seed of SEEDS) {
      for (const s of randomRun(seed, 200).snapshots) {
        const first = applyDecline(s, "board-x");
        if (first.outcome.kind !== "ORDER") continue;
        expect(applyDecline(first.state, "board-y").outcome.kind).toBe("REFUSED");
      }
    }
  });

  it("リロード（保存形式の往復）をはさんでも、同じ節目は 2 回払われない", () => {
    for (const seed of SEEDS.slice(0, 10)) {
      const { state } = randomRun(seed, 200);
      const reloaded = readRegularsSave(JSON.parse(JSON.stringify(serializeRegularsSave(state)))).state!;
      expect(reloaded).toEqual(state);
      let s = reloaded;
      const paid = new Set<string>();
      for (const c of ORDER_CUSTOMERS) for (const m of regularRecordOf(s, c.key).ms) paid.add(`${c.key}:${m}`);
      for (let i = 0; i < 50; i++) {
        const out = applyRegularService(s, serve({ recipeId: CATALOG_IDS[i % CATALOG_IDS.length], orderId: `board-z${i}`, stars: 5 }));
        for (const m of out.credit?.milestones ?? []) {
          const k = `${out.credit!.customerKey}:${m.level}`;
          expect(paid.has(k)).toBe(false);
          paid.add(k);
        }
        s = out.state;
      }
    }
  });

  it("2 タブのマージ（served が大きい方・ms は union）の後も、どちらかのタブで払った節目は再び払われない", () => {
    for (const seed of SEEDS.slice(0, 20)) {
      const rng = seeded(seed * 7919);
      const { state: shared } = randomRun(seed, 60);
      // 同じ保存から 2 つのタブが別々に進む
      let a = shared;
      let b = shared;
      for (let i = 0; i < 40; i++) {
        const tab = rng() < 0.5 ? "a" : "b";
        const input = serve({
          orderId: `board-t${i}`,
          recipeId: CATALOG_IDS[Math.floor(rng() * 12)],
          stars: 1 + Math.floor(rng() * 5),
          conditionMet: rng() < 0.5,
        });
        const out = applyRegularService(tab === "a" ? a : b, input);
        if (tab === "a") a = out.state;
        else b = out.state;
      }
      const merged = mergeRegularsSave(a, b);
      for (const c of ORDER_CUSTOMERS) for (const m of [...regularRecordOf(a, c.key).ms, ...regularRecordOf(b, c.key).ms]) expect(regularRecordOf(merged, c.key).ms).toContain(m);
      let s = merged;
      for (let i = 0; i < 80; i++) {
        const out = applyRegularService(s, serve({ recipeId: CATALOG_IDS[i % 12], orderId: `board-m${i}`, stars: 5 }));
        for (const m of out.credit?.milestones ?? []) {
          expect(regularRecordOf(merged, out.credit!.customerKey).ms.includes(m.level)).toBe(false);
        }
        s = out.state;
      }
      // マージは冪等
      expect(mergeRegularsSave(merged, merged)).toEqual(merged);
    }
  });

  it("MILESTONES の閾値は昇順で、上限で最後の節目まで届く", () => {
    for (let i = 1; i < MILESTONES.length; i++) expect(MILESTONES[i].at).toBeGreaterThan(MILESTONES[i - 1].at);
    expect(milestonesAtSatisfaction(SATISFACTION_MAX)).toHaveLength(MILESTONES.length);
  });
});
