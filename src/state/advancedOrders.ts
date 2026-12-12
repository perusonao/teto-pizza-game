/**
 * 上級注文 1.0 — 状態と純関数（docs/design/TETO_ADVANCED-ORDERS_1.0_DESIGN_2026-12-11.md §3〜§7・§10、PR-1）。
 *
 * 上級は新しい種類の注文ではなく、注文ボードに入る注文に付ける「印」（記憶注文 MEMORY／焼き上級 BAKE）。
 * - 状態は M2 形式のセーブ項目そのもの（`AdvancedOrdersSaveState`、./save/advancedOrdersSave.ts）。実行時用の別の形は作らない。
 * - 数値は ./advancedOrdersTuning.ts の定数だけが持つ。乱数は `rng` で注入する（既定は `Math.random`）。実時間は使わない。
 * - Scoring 3.0 の式・Completion Gate は変えない（§8）。上級ボーナスは点数の外の加算（Pitz・評判）。
 *
 * PR-1 時点ではゲーム（reducer・画面）からまだ呼ばれない。接続は PR-2（ボードの補充での抽選・`DOWNGRADE_ADVANCED_ORDER`・
 * `REGISTER_TO_DEX` の精算）で、`ADVANCED_ORDERS_ENABLED`（./advancedOrdersFlag.ts）が OFF の間は呼ばない。
 *
 * 呼び出し側（PR-2）の責務:
 * - 抽選の順は「レシピと条件を決める → 詰み防止 → 常連リクエストの抽選 → 上級の抽選」（§4.1・§7.3）。リクエストの枠と詰み防止の
 *   強制枠は `excludedOrderIds` で渡す（§4.5）。
 * - 対象はボードの注文だけ（特別注文・ランチラッシュ・練習・メニュー開発・自由調理・初回誘導には出さない、§2.2・A-21）。
 * - 「普通に作る」は調理を始める前だけ（§4.4）。
 * - R8 ジャーナルから完了したラウンドは上級として精算しない（印は残る、§6.3）。
 */
import { getRecipe, type RecipeId } from "../data/recipes";
import { effectivePanShape } from "../logic/pan/effectivePan";
import type { QualityStars } from "../logic/scoring";
import { orderStagePitzMultiplier, type OrderBoard } from "./orderBoard";
import {
  ADVANCED_BONUS_PITZ_BY_STARS,
  ADVANCED_BONUS_REPUTATION_BY_STARS,
  ADVANCED_CHANCE_PER_NEW_ORDER,
  ADVANCED_KIND_WEIGHTS,
  ADVANCED_MAX_ON_BOARD,
  ADVANCED_MET_MIN_STARS,
  ADVANCED_ORDER_KINDS,
  ADVANCED_UNLOCK_PLAYER_STAGE,
  type AdvancedOrderKind,
} from "./advancedOrdersTuning";
import type {
  AdvancedKindStats,
  AdvancedOrdersSaveState,
  AdvancedStatField,
  KnownAdvancedMark,
} from "./save/advancedOrdersSave";

export type { AdvancedOrderKind } from "./advancedOrdersTuning";

/** 進行中のラウンドが上級の注文なら、その注文と種類（`GameState.activeAdvanced` に入る予定の形。保存しない、§10.2）。 */
export interface ActiveAdvancedOrder {
  orderId: string;
  kind: AdvancedOrderKind;
}

// ---------------------------------------------------------------------------------------------
// 解放・対象
// ---------------------------------------------------------------------------------------------

/** A-1: 一人前（ボードの段階 2）から両方の種類が出る。 */
export function isAdvancedOrdersUnlocked(playerStage: number): boolean {
  return Number.isFinite(playerStage) && Math.floor(playerStage) >= ADVANCED_UNLOCK_PLAYER_STAGE;
}

/**
 * 上級になりうるレシピか（§3.2）。ボードに載りうるレシピは全部対象（段階・作った回数・★では絞らない、P1）。
 * 例外は四角い天板のレシピだけ（A-23: Scoring 3.0 O-6 で採点しないため、v1 は対象外）。判定は Scoring 3.0 と同じ `effectivePanShape`。
 */
export function isAdvancedEligibleRecipe(recipeId: string): boolean {
  const recipe = getRecipe(recipeId as RecipeId);
  if (!recipe) return false;
  return effectivePanShape(recipe, null) !== "square";
}

// ---------------------------------------------------------------------------------------------
// 印の読み取り
// ---------------------------------------------------------------------------------------------

/** この build が知っている種類の印（未知の種類の印はゲームでは無視する、§10.2）。 */
export function activeAdvancedMarks(state: AdvancedOrdersSaveState): readonly KnownAdvancedMark[] {
  return state.onBoard.filter((m): m is KnownAdvancedMark => m.kind !== "FOREIGN");
}

/** ボードの注文 `orderId` の上級の種類（印が無い・未知の種類なら `null`）。 */
export function advancedKindForOrder(state: AdvancedOrdersSaveState, orderId: string): AdvancedOrderKind | null {
  for (const m of state.onBoard) if (m.orderId === orderId && m.kind !== "FOREIGN") return m.kind;
  return null;
}

/** A-3: いま新しい上級を出せるか（ボード上の上級が上限未満）。 */
export function canOfferAdvanced(state: AdvancedOrdersSaveState): boolean {
  return activeAdvancedMarks(state).length < ADVANCED_MAX_ON_BOARD;
}

// ---------------------------------------------------------------------------------------------
// 記録（stats）
// ---------------------------------------------------------------------------------------------

function bumpStat(state: AdvancedOrdersSaveState, kind: AdvancedOrderKind, ...fields: AdvancedStatField[]): AdvancedOrdersSaveState {
  const before: AdvancedKindStats = state.stats[kind];
  const after: Record<AdvancedStatField, number> = { ...before };
  for (const f of fields) after[f] = before[f] + 1;
  return { ...state, stats: { ...state.stats, [kind]: after } };
}

// ---------------------------------------------------------------------------------------------
// 抽選（§4）
// ---------------------------------------------------------------------------------------------

/** A-2: 新しく引いた注文 1 件ぶんの抽選（`rng` を 1 回だけ読む）。 */
export function rollAdvancedChance(rng: () => number = Math.random): boolean {
  return rng() < ADVANCED_CHANCE_PER_NEW_ORDER;
}

function usableWeight(value: number | undefined): number {
  return typeof value === "number" && Number.isFinite(value) && value > 0 ? value : 0;
}

/** 重みの合計（0 以下なら上級は出ない）。 */
export function totalAdvancedKindWeight(weights: Readonly<Record<AdvancedOrderKind, number>> = ADVANCED_KIND_WEIGHTS): number {
  return ADVANCED_ORDER_KINDS.reduce((sum, k) => sum + usableWeight(weights[k]), 0);
}

/** A-5: 種類を重みで 1 つ選ぶ（`rng` を 1 回だけ読む）。重みの合計が 0 なら `null`（`rng` は読まない）。 */
export function pickAdvancedKind(
  rng: () => number = Math.random,
  weights: Readonly<Record<AdvancedOrderKind, number>> = ADVANCED_KIND_WEIGHTS,
): AdvancedOrderKind | null {
  const total = totalAdvancedKindWeight(weights);
  if (total <= 0) return null;
  const r = rng() * total;
  let edge = 0;
  let last: AdvancedOrderKind | null = null;
  for (const k of ADVANCED_ORDER_KINDS) {
    const w = usableWeight(weights[k]);
    if (w <= 0) continue;
    last = k;
    edge += w;
    if (r < edge) return k;
  }
  return last;
}

/** 補充・生成の前後のボードで、新しく引かれた注文の id（後のボードの並び順）。 */
export function newOrderIdsOf(before: OrderBoard | null, after: OrderBoard): string[] {
  const seen = new Set((before?.orders ?? []).map((o) => o.id));
  return after.orders.filter((o) => !seen.has(o.id)).map((o) => o.id);
}

/**
 * 注文に上級の印を付ける（§4.1: 条件を外して印を付ける）。ボードの注文の位置・レシピ・id は変えない。
 * 既に印のある注文・ボードに無い注文には付けない（`null`）。上限・対象の確認は呼び出し側（`drawAdvancedForNewOrders`）。
 */
export function markAdvancedOrder(
  state: AdvancedOrdersSaveState,
  board: OrderBoard,
  orderId: string,
  kind: AdvancedOrderKind,
): { state: AdvancedOrdersSaveState; board: OrderBoard } | null {
  if (state.onBoard.some((m) => m.orderId === orderId)) return null;
  if (!board.orders.some((o) => o.id === orderId)) return null;
  const orders = board.orders.map((o) => (o.id === orderId && o.condition !== null ? { ...o, condition: null } : o));
  const changed = orders.some((o, i) => o !== board.orders[i]);
  const nextBoard = changed ? { orders, nextSeq: board.nextSeq } : board;
  const next = bumpStat({ ...state, onBoard: [...state.onBoard, { kind, orderId }] }, kind, "offered");
  return { state: next, board: nextBoard };
}

export interface AdvancedDrawInput {
  state: AdvancedOrdersSaveState;
  /** 補充・生成・詰み防止・常連リクエストの抽選が済んだ後のボード。 */
  board: OrderBoard;
  /** 新しく引かれた注文の id（`newOrderIdsOf`）。この順に 1 件ずつ抽選する。 */
  newOrderIds: readonly string[];
  /** 上級にしない注文: 詰み防止の強制枠・常連リクエストの枠（§4.5・A-15）。 */
  excludedOrderIds: readonly string[];
  /** ボードの段階（`OrderBoardContext.playerStage`）。 */
  playerStage: number;
  rng?: () => number;
  /** 種類の重み（既定は `ADVANCED_KIND_WEIGHTS`。テストと PR-5 のプリセット用）。 */
  weights?: Readonly<Record<AdvancedOrderKind, number>>;
}

/**
 * 新しく引いた注文ごとの上級の抽選（§4.1〜§4.3）。当たった注文は条件を外して印を付け、`stats.offered` を数える。
 * - 解放前（A-1）・重みの合計が 0 なら何もしない（`rng` を読まない）。
 * - ボード上の上級が上限（A-3）に届いたら、そこで抽選をやめる（残りの `rng` を読まない）。
 * - 対象外の注文（強制枠・リクエスト・四角い天板・既に印あり・ボードに無い）は抽選しない（`rng` を読まない）。
 * - 対象の注文では確率で `rng` を 1 回、当たれば種類で 1 回読む。
 * 何も変わらなければ入力の `state` と `board` をそのまま返す。
 */
export function drawAdvancedForNewOrders(input: AdvancedDrawInput): { state: AdvancedOrdersSaveState; board: OrderBoard } {
  const { excludedOrderIds, newOrderIds, playerStage } = input;
  const weights = input.weights ?? ADVANCED_KIND_WEIGHTS;
  let state = input.state;
  let board = input.board;
  if (!isAdvancedOrdersUnlocked(playerStage) || totalAdvancedKindWeight(weights) <= 0) return { state, board };
  const rng = input.rng ?? Math.random;
  const excluded = new Set(excludedOrderIds);
  for (const orderId of newOrderIds) {
    if (!canOfferAdvanced(state)) break;
    if (excluded.has(orderId) || state.onBoard.some((m) => m.orderId === orderId)) continue;
    const order = board.orders.find((o) => o.id === orderId);
    if (!order || !isAdvancedEligibleRecipe(order.recipeId)) continue;
    if (!rollAdvancedChance(rng)) continue;
    const kind = pickAdvancedKind(rng, weights);
    if (kind === null) continue;
    const marked = markAdvancedOrder(state, board, orderId, kind);
    if (!marked) continue;
    state = marked.state;
    board = marked.board;
  }
  return { state, board };
}

// ---------------------------------------------------------------------------------------------
// 普通に作る・挑戦・失敗・掃除（§4.4・§5.2.4・§10.2）
// ---------------------------------------------------------------------------------------------

/**
 * 検証用プリセット（PR-5・Preview／DEV のみ。§6.5-6）: ボードの注文 1 枚を `kind` の上級にする。
 * すでに `kind` の印がボードにあれば何もしない（`null`）。それ以外は、調理中の注文を除く既存の印を（記録を変えずに）外してから付ける（ボード上の上級は 1 枚）。
 * 対象は、上級にできるレシピ（`isAdvancedEligibleRecipe`）の注文で、`exceptOrderId`（調理中の注文）でないもののうち先頭。無ければ `null`。
 * 解放の段階・上限・確率は見ない（プリセットは体験用）。付けた注文は条件を外し、`stats.offered` を数える（`markAdvancedOrder` と同じ）。
 */
export function presetAdvancedOrder(
  state: AdvancedOrdersSaveState,
  board: OrderBoard,
  kind: AdvancedOrderKind,
  exceptOrderId: string | null = null,
): { state: AdvancedOrdersSaveState; board: OrderBoard } | null {
  if (state.onBoard.some((m) => m.kind === kind && board.orders.some((o) => o.id === m.orderId))) return null;
  const target = board.orders.find((o) => o.id !== exceptOrderId && isAdvancedEligibleRecipe(o.recipeId));
  if (!target) return null;
  const cleared: AdvancedOrdersSaveState = { ...state, onBoard: state.onBoard.filter((m) => m.orderId === exceptOrderId) };
  return markAdvancedOrder(cleared, board, target.id, kind);
}

/**
 * A-6「普通に作る」: 印だけを外して普通の注文に戻す（同じレシピ・同じ枠・条件は付けない。リロールにならない）。
 * `stats.downgraded` を数える。印が無ければ何もしない（`kind = null`）。調理を始める前だけ呼ぶ（呼び出し側の責務）。
 */
export function downgradeAdvancedOrder(
  state: AdvancedOrdersSaveState,
  orderId: string,
): { state: AdvancedOrdersSaveState; kind: AdvancedOrderKind | null } {
  const kind = advancedKindForOrder(state, orderId);
  if (kind === null) return { state, kind: null };
  const onBoard = state.onBoard.filter((m) => m.orderId !== orderId);
  return { state: bumpStat({ ...state, onBoard }, kind, "downgraded"), kind };
}

/**
 * 上級の注文で調理を始めた（PREPARE に入った）: `stats.taken` を数え、ラウンドの一時的な値（`activeAdvanced`）を返す。
 * 印が無ければ `active = null`（状態は変えない）。中断して選び直すと、もう一度数える（挑戦の回数）。
 */
export function startAdvancedRound(
  state: AdvancedOrdersSaveState,
  orderId: string,
): { state: AdvancedOrdersSaveState; active: ActiveAdvancedOrder | null } {
  const kind = advancedKindForOrder(state, orderId);
  if (kind === null) return { state, active: null };
  return { state: bumpStat(state, kind, "taken"), active: { orderId, kind } };
}

/**
 * 上級の注文が Completion Gate で失敗した（§5.2.4・A-11）: `stats.failed` を数える。印は残る（カードは上級のままボードに残る）。
 */
export function noteAdvancedGateFailure(state: AdvancedOrdersSaveState, active: ActiveAdvancedOrder): AdvancedOrdersSaveState {
  return bumpStat(state, active.kind, "failed");
}

/**
 * 食い違いの掃除（§10.2）: ボードに無い注文の印を外す（未知の種類の印も同じ）。記録は変えない。
 * 何も外さなければ同じ `state` を返す。
 */
export function pruneOrphanAdvancedMarks(state: AdvancedOrdersSaveState, boardOrderIds: readonly string[]): AdvancedOrdersSaveState {
  const onBoard = new Set(boardOrderIds);
  const kept = state.onBoard.filter((m) => onBoard.has(m.orderId));
  return kept.length === state.onBoard.length ? state : { ...state, onBoard: kept };
}

// ---------------------------------------------------------------------------------------------
// 達成と報酬（§6・§7）
// ---------------------------------------------------------------------------------------------

function starIndex(stars: QualityStars | number): number {
  return Number.isFinite(stars) ? Math.min(5, Math.max(1, Math.round(stars))) - 1 : 0;
}

/** A-12: ★3 以上で提供 = 上級達成。 */
export function isAdvancedMet(stars: QualityStars | number): boolean {
  return Number.isFinite(stars) && stars >= ADVANCED_MET_MIN_STARS;
}

/** RESULT の上級の行・内訳が読む形（PR-2 で `GameState.lastAdvancedCredit` に入る予定）。 */
export interface AdvancedOrderCredit {
  kind: AdvancedOrderKind;
  /** ★3 以上で提供したか。未達は普通の注文として精算（罰なし、§6.3）。 */
  met: boolean;
  /** 注文レシピの段階（1〜5）と、その段階係数（基本 Pitz と同じ `ORDER_STAGE_PITZ_MULTIPLIERS`）。 */
  recipeStage: number;
  stageMultiplier: number;
  /** 上級ボーナスの Pitz（★の値 × 段階係数、四捨五入）。未達は 0。 */
  bonusPitz: number;
  /** 上級ボーナスの評判（`addReputation` へ加算で渡す）。未達は 0。 */
  reputation: number;
  /** 常連の満足度へ渡す「条件達成」（A-16: `SATISFACTION_CONDITION_BONUS` +1 を共用）。`met` と同じ。 */
  satisfactionConditionMet: boolean;
}

function clampStage(stage: number): number {
  return Number.isFinite(stage) ? Math.min(5, Math.max(1, Math.floor(stage))) : 1;
}

/** 上級ボーナスの計算（§6.2）。Scoring 3.0 の総合点・★は入力として読むだけで変えない。 */
export function evaluateAdvancedCredit(input: {
  kind: AdvancedOrderKind;
  stars: QualityStars | number;
  recipeStage: number;
}): AdvancedOrderCredit {
  const met = isAdvancedMet(input.stars);
  const i = starIndex(input.stars);
  const stageMultiplier = orderStagePitzMultiplier(input.recipeStage);
  return {
    kind: input.kind,
    met,
    recipeStage: clampStage(input.recipeStage),
    stageMultiplier,
    bonusPitz: met ? Math.round(ADVANCED_BONUS_PITZ_BY_STARS[i] * stageMultiplier) : 0,
    reputation: met ? ADVANCED_BONUS_REPUTATION_BY_STARS[i] : 0,
    satisfactionConditionMet: met,
  };
}

/**
 * 上級の注文を提供した（Completion Gate を通った）ときの更新（§6.2・§6.3）: 印を外し（注文はボードから出る）、`stats.served`・
 * 達成なら `stats.met` を数え、上級ボーナスを 1 回だけ返す。`active` がその注文の印と食い違う（印が無い・種類が違う）ときは
 * 上級として精算しない（`credit = null`。印の掃除だけする）。
 */
export function settleAdvancedServe(
  state: AdvancedOrdersSaveState,
  input: { active: ActiveAdvancedOrder; stars: QualityStars | number; recipeStage: number },
): { state: AdvancedOrdersSaveState; credit: AdvancedOrderCredit | null } {
  const { active } = input;
  const kind = advancedKindForOrder(state, active.orderId);
  const onBoard = state.onBoard.filter((m) => m.orderId !== active.orderId);
  const removed = onBoard.length === state.onBoard.length ? state : { ...state, onBoard };
  if (kind === null || kind !== active.kind) return { state: removed, credit: null };
  const credit = evaluateAdvancedCredit({ kind, stars: input.stars, recipeStage: input.recipeStage });
  const next = credit.met ? bumpStat(removed, kind, "served", "met") : bumpStat(removed, kind, "served");
  return { state: next, credit };
}
