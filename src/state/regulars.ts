/**
 * 常連システム 1.0 — 状態と純関数（docs/design/TETO_REGULARS-SYSTEM_1.0_DESIGN_2026-12-06.md §4・§6、PR-1）。
 *
 * - 状態は M2 のセーブ形式そのもの（`RegularsSaveState`、./save/regularsSave.ts。docs/design/TETO_SAVE-FORMAT_M2_DESIGN_2026-12-07.md §4.1）。
 *   実行時用の別の形は作らない（読み書き・マージは M2-1 の実装をそのまま使う）。
 * - 常連そのものは ../data/orderCustomers.ts の `ORDER_CUSTOMERS`（10 人）と `RECIPE_CUSTOMER`（レシピ → 客）が正本（§4.1・D-17）。
 *   常連用の別リストは作らず、ここでは担当レシピを `RECIPE_CUSTOMER` から導出するだけ。
 * - 数値は ./regularsTuning.ts の定数だけが持つ。乱数は `rng` で注入する（既定は `Math.random`）。
 * - 時計は実時間ではなく `boardServed`（ボード注文の提供総数）（§4.2）。
 *
 * PR-1 時点ではゲーム（reducer・画面）からまだ呼ばれない。接続は PR-2（`REGISTER_TO_DEX`・`DECLINE_BOARD_ORDER`・補充時の抽選）で、
 * `REGULARS_ENABLED`（./regularsFlag.ts、本番 ON）を OFF に戻した間は呼ばない。
 */
import { MENU_CATALOG } from "../data/menuCatalog";
import { ORDER_CUSTOMERS, RECIPE_CUSTOMER, type OrderCustomerKey } from "../data/orderCustomers";
import type { Recipe, RecipeId } from "../data/recipes";
import type { QualityStars } from "../logic/scoring";
import { orderStagePitzMultiplier, orderTimeLimitMs, type OrderCondition } from "./orderBoard";
import {
  DECLINE_RECHARGE_ORDERS,
  MILESTONES,
  REQUEST_CHANCE_PER_REFILL,
  REQUEST_CONDITION_TABLE,
  REQUEST_COOLDOWN_PER_REGULAR,
  REQUEST_GLOBAL_GAP,
  REQUEST_MAX_ON_BOARD,
  REQUEST_REWARD,
  REQUEST_UNLOCK_MILESTONE,
  SATISFACTION_BY_STARS,
  SATISFACTION_CONDITION_BONUS,
  SATISFACTION_MAX,
  SATISFACTION_REQUEST_BONUS,
  type RegularMilestone,
} from "./regularsTuning";
import type { KodawariRequestRecord, RegularRecord, RegularsSaveState } from "./save/regularsSave";

// ---------------------------------------------------------------------------------------------
// 常連の定義（10 人・固定レシピ）
// ---------------------------------------------------------------------------------------------

export interface RegularDefinition {
  readonly key: OrderCustomerKey;
  readonly nameJa: string;
  /** 登場段階 1..5。 */
  readonly debutStage: 1 | 2 | 3 | 4 | 5;
  /** 担当レシピ（レシピ固定、P1）。`MENU_CATALOG` の並び順。 */
  readonly recipeIds: readonly RecipeId[];
}

/** 常連 10 人（`ORDER_CUSTOMERS` の並び）と、各自の担当レシピ（`RECIPE_CUSTOMER` から導出）。 */
export const REGULARS: readonly RegularDefinition[] = Object.freeze(
  ORDER_CUSTOMERS.map((c) =>
    Object.freeze({
      key: c.key,
      nameJa: c.nameJa,
      debutStage: c.debutStage,
      recipeIds: Object.freeze(MENU_CATALOG.filter((e) => RECIPE_CUSTOMER[e.recipeId] === c.key).map((e) => e.recipeId)),
    }),
  ),
);

const REGULAR_BY_KEY: ReadonlyMap<OrderCustomerKey, RegularDefinition> = new Map(REGULARS.map((r) => [r.key, r]));

export function regularByKey(key: OrderCustomerKey): RegularDefinition {
  return REGULAR_BY_KEY.get(key)!;
}

/**
 * 注文のレシピの常連（満足度が付く客）。`RECIPE_CUSTOMER` に無いレシピは `null`。
 * 表示用の `orderCustomerForRecipe` と違い、表に無いレシピを決定的に誰かへ割り当てる保険は使わない（ゲームロジックの入力なので）。
 */
export function regularForRecipe(recipeId: string): OrderCustomerKey | null {
  return RECIPE_CUSTOMER[recipeId as RecipeId] ?? null;
}

// ---------------------------------------------------------------------------------------------
// 満足度と節目
// ---------------------------------------------------------------------------------------------

/** まだ提供していない常連の状態（`byCustomer` に無い = これ）。 */
export const EMPTY_REGULAR_RECORD: RegularRecord = Object.freeze({ sat: 0, served: 0, ms: Object.freeze([]) as readonly number[], req: 0, reqAt: 0 });

export function regularRecordOf(state: RegularsSaveState, key: OrderCustomerKey): RegularRecord {
  return state.byCustomer[key] ?? EMPTY_REGULAR_RECORD;
}

/** 満足度を 0..上限に収める（整数でない値は切り捨て、数でなければ 0）。 */
export function clampSatisfaction(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(SATISFACTION_MAX, Math.max(0, Math.trunc(value)));
}

/** ★の満足度の増減（§6.1）。範囲外の★は端に寄せる。 */
export function satisfactionForStars(stars: QualityStars | number): number {
  const i = Number.isFinite(stars) ? Math.min(5, Math.max(1, Math.round(stars))) - 1 : 0;
  return SATISFACTION_BY_STARS[i];
}

/**
 * 1 回の提供での満足度の増減（§4.4 の 1）:
 * ★の増減 ＋（通常の注文で条件達成なら +1）＋（リクエストで成功なら +4）。リクエストでは条件の +1 は付かない（置き換え）。
 */
export function satisfactionDelta(input: { stars: QualityStars | number; conditionMet: boolean; isRequest: boolean }): number {
  const base = satisfactionForStars(input.stars);
  if (input.isRequest) return base + (input.conditionMet ? SATISFACTION_REQUEST_BONUS : 0);
  return base + (input.conditionMet ? SATISFACTION_CONDITION_BONUS : 0);
}

/** 満足度 `sat` で届いている節目（閾値 ≦ sat）。 */
export function milestonesAtSatisfaction(sat: number): readonly RegularMilestone[] {
  return MILESTONES.filter((m) => sat >= m.at);
}

/** 満足度 `sat` で届いていて、台帳 `ms` にまだ無い節目（= これから 1 回だけ払う節目。複数同時もありうる）。 */
export function newlyReachedMilestones(sat: number, ms: readonly number[]): readonly RegularMilestone[] {
  return milestonesAtSatisfaction(sat).filter((m) => !ms.includes(m.level));
}

/**
 * 表示の段階（ハートの数 0..4。§3.2 案 A＋表示 C）: 届いた節目の最高。満足度が閾値を割っても下がらない。
 */
export function regularHeartLevel(record: RegularRecord): number {
  return record.ms.reduce((max, m) => Math.max(max, m), 0);
}

// ---------------------------------------------------------------------------------------------
// 1 回の提供（§4.4 `applyRegularService`）
// ---------------------------------------------------------------------------------------------

export interface RegularMilestoneCredit {
  level: number;
  reputation: number;
  pitz: number;
}

/** RESULT 用の内訳（PR-2 で `GameState.lastRegularCredit` に入る予定の形）。 */
export interface RegularServiceCredit {
  customerKey: OrderCustomerKey;
  before: number;
  after: number;
  /** 増減の計算値（上限・下限で丸める前）。 */
  delta: number;
  milestones: readonly RegularMilestoneCredit[];
  /** リクエスト（こだわり注文）だったときの結果。成功の報酬は `met` のときだけ。 */
  request: { met: boolean; reputation: number; pitz: number } | null;
  /** 節目とリクエスト成功の評判の合計（評判の入口 `addReputation` へ加算で渡す）。 */
  reputationTotal: number;
  /** 節目とリクエスト成功の Pitz の合計（`pitzBalance` へ別の加算で入れる）。 */
  pitzTotal: number;
}

export interface RegularServiceInput {
  /** 提供したボード注文の id（リクエストの照合に使う）。 */
  orderId: string;
  recipeId: string;
  /** 注文レシピの段階 1..5（リクエスト成功の Pitz の段階係数）。 */
  recipeStage: number;
  stars: QualityStars | number;
  /** その注文の `condition` を満たしたか（条件なしなら false）。リクエストではこれが成否になる。 */
  conditionMet: boolean;
}

/** リクエスト成功の Pitz: 60 × 注文レシピの段階係数（四捨五入）。 */
export function requestRewardPitz(recipeStage: number): number {
  return Math.round(REQUEST_REWARD.pitz * orderStagePitzMultiplier(recipeStage));
}

function kodawariForOrder(state: RegularsSaveState, orderId: string): KodawariRequestRecord | null {
  for (const r of state.requests) if (r.kind === "KODAWARI" && r.orderId === orderId) return r;
  return null;
}

/** リクエスト 1 件を一覧から外し、その常連の待ちと全体の間隔を始める（成功・未達・断る・ボードからの消失で共通）。 */
function endRequest(state: RegularsSaveState, request: KodawariRequestRecord): RegularsSaveState {
  const record = state.byCustomer[request.customer];
  const byCustomer = record
    ? { ...state.byCustomer, [request.customer]: { ...record, reqAt: Math.max(record.reqAt, state.boardServed + REQUEST_COOLDOWN_PER_REGULAR) } }
    : state.byCustomer;
  return {
    ...state,
    byCustomer,
    reqGapAt: Math.max(state.reqGapAt, state.boardServed + REQUEST_GLOBAL_GAP),
    requests: state.requests.filter((r) => r.id !== request.id),
  };
}

/**
 * ボードの注文を 1 件提供したときの常連の更新（§4.4）。満足度・提供回数・時計・節目の台帳・リクエストの終了をまとめて行い、
 * 新しく届いた節目の報酬を 1 回だけ返す（台帳 `ms` が支払い済みの記録を兼ねる）。
 *
 * 呼び出し側（PR-2）の責務: 対象は「注文ボードから選んで提供した注文」だけ（§4.3。初回誘導・練習・メニュー開発・ランチラッシュ・
 * 特別注文・R8 ジャーナル完了では呼ばない）。評判・Pitz の精算より前に呼び、返した合計を同じ精算に加える。
 *
 * `RECIPE_CUSTOMER` に無いレシピ（採用 60 品では起きない）は、時計だけ進めて客は動かさない（`credit = null`）。
 */
export function applyRegularService(
  state: RegularsSaveState,
  input: RegularServiceInput,
): { state: RegularsSaveState; credit: RegularServiceCredit | null } {
  const boardServed = state.boardServed + 1;
  let next: RegularsSaveState = { ...state, boardServed };
  const key = regularForRecipe(input.recipeId);
  const found = kodawariForOrder(state, input.orderId);
  // 客が食い違うリクエスト（壊れた組み合わせ）はリクエストとして扱わない（終了だけする）。
  const request = found && found.customer === key ? found : null;

  if (key === null) {
    if (found) next = endRequest(next, found);
    return { state: next, credit: null };
  }

  const before = regularRecordOf(state, key);
  const delta = satisfactionDelta({ stars: input.stars, conditionMet: input.conditionMet, isRequest: request !== null });
  const sat = clampSatisfaction(before.sat + delta);
  const reached = newlyReachedMilestones(sat, before.ms);
  const ms = [...before.ms, ...reached.map((m) => m.level)].sort((a, b) => a - b);
  const requestMet = request !== null && input.conditionMet;
  const record: RegularRecord = {
    sat,
    served: before.served + 1,
    ms,
    req: before.req + (requestMet ? 1 : 0),
    reqAt: before.reqAt,
  };
  next = { ...next, byCustomer: { ...next.byCustomer, [key]: record } };
  if (found) next = endRequest(next, found);

  const milestones = reached.map((m) => ({ level: m.level, reputation: m.reputation, pitz: m.pitz }));
  const requestCredit = request
    ? requestMet
      ? { met: true, reputation: REQUEST_REWARD.reputation, pitz: requestRewardPitz(input.recipeStage) }
      : { met: false, reputation: 0, pitz: 0 }
    : null;
  const reputationTotal = milestones.reduce((s, m) => s + m.reputation, 0) + (requestCredit?.reputation ?? 0);
  const pitzTotal = milestones.reduce((s, m) => s + m.pitz, 0) + (requestCredit?.pitz ?? 0);
  return {
    state: next,
    credit: { customerKey: key, before: before.sat, after: sat, delta, milestones, request: requestCredit, reputationTotal, pitzTotal },
  };
}

// ---------------------------------------------------------------------------------------------
// 断る（§3.4 案 B・§6.5・D-1）
// ---------------------------------------------------------------------------------------------

/** 通常の注文を断る権利があるか（貯めは 1 回）。 */
export function canDeclineOrder(state: RegularsSaveState): boolean {
  return state.boardServed >= state.declineAt;
}

/** 通常の注文の権利が回復するまでに、あと何件ボードの注文を提供する必要があるか（権利があれば 0）。 */
export function ordersUntilDecline(state: RegularsSaveState): number {
  return Math.max(0, state.declineAt - state.boardServed);
}

export type DeclineOutcome = { kind: "REQUEST"; customerKey: OrderCustomerKey } | { kind: "ORDER" } | { kind: "REFUSED"; ordersUntil: number };

/**
 * ボードの注文 `orderId` を断ったときの常連側の更新。満足度・評判・提供回数・`boardServed` は変えない（P2・P3）。
 * - リクエストのカード: いつでも断れる。権利は使わず、リクエストを終了して待ちを始める。
 * - 通常の注文: 権利があれば使い、`DECLINE_RECHARGE_ORDERS` 件の提供で回復。権利が無ければ `REFUSED`（状態は変えない）。
 * 断った枠の補充と詰み防止は呼び出し側（PR-2 の `DECLINE_BOARD_ORDER`）。
 */
export function applyDecline(state: RegularsSaveState, orderId: string): { state: RegularsSaveState; outcome: DeclineOutcome } {
  const request = kodawariForOrder(state, orderId);
  if (request) return { state: endRequest(state, request), outcome: { kind: "REQUEST", customerKey: request.customer } };
  if (!canDeclineOrder(state)) return { state, outcome: { kind: "REFUSED", ordersUntil: ordersUntilDecline(state) } };
  return { state: { ...state, declineAt: state.boardServed + DECLINE_RECHARGE_ORDERS }, outcome: { kind: "ORDER" } };
}

// ---------------------------------------------------------------------------------------------
// 常連リクエスト（こだわり注文）（§3.3・§6.4・M2 §4.1）
// ---------------------------------------------------------------------------------------------

/** 進行中のこだわり注文（未知の種類の依頼は数えない）。 */
export function activeKodawariRequests(state: RegularsSaveState): readonly KodawariRequestRecord[] {
  return state.requests.filter((r): r is KodawariRequestRecord => r.kind === "KODAWARI");
}

/** ボードの注文 `orderId` がリクエストなら、そのリクエスト。 */
export function requestForOrder(state: RegularsSaveState, orderId: string): KodawariRequestRecord | null {
  return kodawariForOrder(state, orderId);
}

/** いま新しいリクエストを出してよいか（ボード上は同時に最大 1 件・全体の間隔）。 */
export function canStartRequest(state: RegularsSaveState): boolean {
  return activeKodawariRequests(state).length < REQUEST_MAX_ON_BOARD && state.boardServed >= state.reqGapAt;
}

/** 補充 1 回ぶんの発生の抽選（`rng` を 1 回だけ読む）。`canStartRequest` を満たすときだけ呼ぶ。 */
export function rollRequestChance(rng: () => number = Math.random): boolean {
  return rng() < REQUEST_CHANCE_PER_REFILL;
}

export interface RequestCandidate {
  customerKey: OrderCustomerKey;
  /** 届いた節目の数（少ない常連を優先する）。 */
  milestoneCount: number;
  /** 依頼できる担当レシピ（メニューにあり、ボード上に無いもの。`MENU_CATALOG` の並び）。 */
  recipeIds: readonly RecipeId[];
}

/**
 * リクエストを出せる常連（§6.4「対象の常連」）: 節目 1 以上・その常連の待ち（`reqAt`）が明けている・
 * メニューに担当レシピがあり、そのレシピがボード上に無い。
 * `menuRecipeIds`（メニュー）と `boardRecipeIds`（ボード上のレシピ）は呼び出し側が渡す。
 */
export function requestCandidates(
  state: RegularsSaveState,
  inputs: { menuRecipeIds: readonly string[]; boardRecipeIds: readonly string[] },
): readonly RequestCandidate[] {
  const menu = new Set(inputs.menuRecipeIds);
  const board = new Set(inputs.boardRecipeIds);
  const out: RequestCandidate[] = [];
  for (const regular of REGULARS) {
    const record = state.byCustomer[regular.key];
    if (!record || !record.ms.includes(REQUEST_UNLOCK_MILESTONE) || state.boardServed < record.reqAt) continue;
    const recipeIds = regular.recipeIds.filter((id) => menu.has(id) && !board.has(id));
    if (recipeIds.length === 0) continue;
    out.push({ customerKey: regular.key, milestoneCount: record.ms.length, recipeIds });
  }
  return out;
}

/** 候補のうち届いた節目が少ない常連を優先し、同数なら一様に 1 人選ぶ（§6.4・§3.5。`rng` を 1 回だけ読む）。 */
export function pickRequestCandidate(candidates: readonly RequestCandidate[], rng: () => number = Math.random): RequestCandidate | null {
  if (candidates.length === 0) return null;
  const fewest = candidates.reduce((min, c) => Math.min(min, c.milestoneCount), Infinity);
  const pool = candidates.filter((c) => c.milestoneCount === fewest);
  const i = Math.min(pool.length - 1, Math.floor(rng() * pool.length));
  return pool[i];
}

/** リクエストの時間条件の制限時間: 通常の時間条件の 85% を 5 秒単位で切り上げ。 */
export function requestTimeLimitMs(recipe: Recipe): number {
  const { timeFactor, timeRoundMs } = REQUEST_CONDITION_TABLE;
  return Math.ceil((orderTimeLimitMs(recipe) * timeFactor) / timeRoundMs) * timeRoundMs;
}

/** リクエストの条件（プレイヤーの到達段階で決める。段階 3 以上でだけ `rng` を 1 回読む）。 */
export function drawRequestCondition(recipe: Recipe, playerStage: number, rng: () => number = Math.random): OrderCondition {
  const stage = Number.isFinite(playerStage) ? Math.floor(playerStage) : 1;
  if (stage >= REQUEST_CONDITION_TABLE.timeFromStage && rng() < REQUEST_CONDITION_TABLE.timeShare) {
    return { kind: "TIME", limitMs: requestTimeLimitMs(recipe) };
  }
  return { kind: "QUALITY", minStars: REQUEST_CONDITION_TABLE.minStars };
}

/**
 * リクエストを 1 件始める（一覧に足し、id の連番を進める）。ボードの注文 `orderId` に結び付ける（条件はその注文の `condition`）。
 * 出してよいか（`canStartRequest`）と候補かどうかは呼び出し側が先に確かめる。ここでは同じ注文に 2 件目を付けない（`null`）。
 */
export function startKodawariRequest(
  state: RegularsSaveState,
  input: { customerKey: OrderCustomerKey; orderId: string; line: number },
): { state: RegularsSaveState; request: KodawariRequestRecord } | null {
  if (kodawariForOrder(state, input.orderId)) return null;
  const request: KodawariRequestRecord = {
    kind: "KODAWARI",
    id: `rq-${state.nextRequestSeq}`,
    customer: input.customerKey,
    orderId: input.orderId,
    line: Math.max(0, Math.trunc(input.line)),
  };
  return { state: { ...state, requests: [...state.requests, request], nextRequestSeq: state.nextRequestSeq + 1 }, request };
}

/**
 * 食い違いの掃除（M2 §4.1）: ボードに対応する注文が無いこだわり注文を終了扱いにして一覧から外す（その常連の待ちと全体の間隔を始める）。
 * 未知の種類の依頼はそのまま残す。何も外さなければ同じ `state` を返す。
 */
export function pruneOrphanRequests(state: RegularsSaveState, boardOrderIds: readonly string[]): RegularsSaveState {
  const onBoard = new Set(boardOrderIds);
  let next = state;
  for (const request of activeKodawariRequests(state)) {
    if (!onBoard.has(request.orderId)) next = endRequest(next, request);
  }
  return next;
}
