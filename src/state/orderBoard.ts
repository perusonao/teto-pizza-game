/**
 * 注文ボード（shop モードのみ。Owner 決定 2026-11-29）。設計: docs/design/TETO_ORDER-BOARD_1.0_DESIGN_2026-11-29.md
 *
 * 「注文を受ける」で 1 件を直接提示する代わりに、メニュー全体から互いに別レシピの注文を最大 3 件並べ、プレイヤーが選ぶ。
 * この module は純関数だけを持つ（乱数は `rng` で注入する。既定は `Math.random`）。reducer（./gameReducer.ts）が
 * `OPEN_ORDER_BOARD` / `TAKE_BOARD_ORDER` / `REGISTER_TO_DEX` からこれを呼び、画面（../screens/OrderBoardScreen.tsx）は
 * `orderBoardCardView` の結果だけを描く。
 *
 * - 候補はメニュー全体。在庫の有無は候補の条件にしない。3 件は互いに別レシピ。補充の抽選からは直前に提供したレシピを外す。
 * - 詰み防止: ボードには「実行可能」（いま作れる／不足分の合計購入額が Pitz 残高以下）な注文が最低 1 件ある。通常の抽選で
 *   1 件も無ければ、いちばん安く実行可能にできるメニューを 1 枠に強制で入れる（`ensureOrderBoard`）。
 * - 条件（最大 1 つ）はボーナス型。満たさなくても提供は成立し、基本報酬は入る。満たしたときだけ条件ボーナスが乗る。
 * - 数値（段階係数・条件ボーナス・付与確率・時間条件の余裕）は下の定数だけが持つ（すべて Owner 仮置き値）。
 */
import { getIngredient } from "../data/ingredients";
import { recipeMaterials } from "../data/recipeMaterials";
import { findOrderForRecipe } from "../data/orders";
import { getRecipe, type Recipe, type RecipeId } from "../data/recipes";
import { efficiencyThresholdsForRecipe } from "../logic/efficiency";
import { materialOffer, materialShopState, starterMaterialOffer } from "../logic/materialShop";
import type { QualityStars } from "../logic/scoring";
import { getDexEntry, type DexState } from "./dex";
import type { InventoryState } from "./inventory";
import { recipeStockShortage } from "./recipeDiscoveryState";
import type { StarterStockMap } from "./starterPantry";
import { t } from "../i18n";

// ---------------------------------------------------------------------------------------------
// 定数（仮置き。値を変えるときはここと設計書の表だけを直す）
// ---------------------------------------------------------------------------------------------

/** ボードに並ぶ注文の最大数。メニューがこれより少ない間は、あるだけ並べる。 */
export const ORDER_BOARD_SIZE = 3;

/** 基本 Pitz に掛ける段階係数（注文レシピの段階 1〜5）。範囲外は端の値。 */
export const ORDER_STAGE_PITZ_MULTIPLIERS: readonly number[] = Object.freeze([1.0, 1.1, 1.25, 1.45, 1.7]);

/** 条件ボーナス（Pitz）。 */
export const ORDER_CONDITION_BONUS_PITZ = Object.freeze({ QUALITY_3: 30, QUALITY_4: 60, TIME: 40 });

/** 条件を達成したときに、★連動の基本分へ上乗せする評判（条件の種類によらず一律）。 */
export const ORDER_CONDITION_REPUTATION_BONUS = 1;

/** 時間条件の余裕: 手際の `comfortableMs`（スムーズの上限）にこの分を足し、`ORDER_TIME_LIMIT_ROUND_MS` 単位で切り上げる。 */
export const ORDER_TIME_LIMIT_MARGIN_MS = 15_000;
export const ORDER_TIME_LIMIT_ROUND_MS = 5_000;

/**
 * 条件の付与確率（プレイヤーの到達段階 1〜5 ごと）。1 枚の注文に、上から順に累積で 1 回だけ抽選する（合計が付与率）。
 * 第 1 段階は ★3 が時々、第 2 段階から時間条件、第 3 段階から ★4。
 */
export const ORDER_CONDITION_CHANCES: readonly { quality3: number; quality4: number; time: number }[] = Object.freeze([
  { quality3: 0.25, quality4: 0, time: 0 },
  { quality3: 0.25, quality4: 0, time: 0.15 },
  { quality3: 0.2, quality4: 0.1, time: 0.2 },
  { quality3: 0.2, quality4: 0.15, time: 0.25 },
  { quality3: 0.2, quality4: 0.2, time: 0.3 },
]);

// ---------------------------------------------------------------------------------------------
// 型
// ---------------------------------------------------------------------------------------------

export type OrderCondition = { kind: "QUALITY"; minStars: 3 | 4 } | { kind: "TIME"; limitMs: number };

export interface BoardOrder {
  /** ボード内で一意（`board-<seq>`）。 */
  id: string;
  recipeId: RecipeId;
  condition: OrderCondition | null;
}

export interface OrderBoard {
  orders: readonly BoardOrder[];
  /** 次に振る id の連番。 */
  nextSeq: number;
}

/** 進行中のラウンドがボードの注文なら、その id と条件（RESULT の判定が読む）。 */
export interface ActiveBoardOrder {
  orderId: string;
  condition: OrderCondition | null;
}

/** ボードが読む状態（`GameState` がそのまま満たす）。 */
export interface OrderBoardInputs {
  dex: DexState;
  ownedIngredientIds: readonly string[];
  unlockedForShopIngredientIds: readonly string[];
  inventory: InventoryState;
  pitzBalance: number;
  /** P1-b: when provided (`SHOP_SCALE_ENABLED`), starters are checked as finite (30 Pitz/pack). Omitted = unlimited. */
  starterStock?: StarterStockMap;
  /** 店の規模 P3: 仕入れ枠。指定されたとき、ここに無い非スターター食材は市場で買えない。省略 = 絞らない。 */
  supplyIngredientIds?: readonly string[];
}

/** 不足材料 1 つ。`price` は 1 パック（未所持なら初回、所持なら補充）の値段。お店で買えないなら `null`。 */
export interface OrderShortage {
  ingredientId: string;
  need: number;
  have: number;
  price: number | null;
  /** 店の規模 P3: 仕入れ枠の外なので買えない（`price` は `null`）。 */
  outsideSupply?: true;
}

export type OrderReadiness =
  /** いま在庫で作れる */
  | "READY"
  /** 不足はあるが、合計購入額が残高以下 */
  | "BUYABLE"
  /** 不足分を買えるが、残高が足りない */
  | "SHORT_OF_PITZ"
  /** 不足分の中に、いまお店で買えない材料がある */
  | "UNBUYABLE";

export interface OrderFeasibility {
  shortages: readonly OrderShortage[];
  /** 不足分の合計購入額。0 = 不足なし、`null` = 買えない材料がある。 */
  totalCost: number | null;
  readiness: OrderReadiness;
}

// ---------------------------------------------------------------------------------------------
// 実行可能性
// ---------------------------------------------------------------------------------------------

/**
 * 1 枚分の不足と購入額。不足は `recipeStockShortage`（ガイド付きラウンドの可否と同じ判定）。1 パックは `10 × k` 個
 * （k はその材料の最大 minCount）なので、1 枚分の不足は必ず 1 パックで埋まるが、念のため必要パック数を数える。
 */
export function orderFeasibility(recipe: Recipe, inputs: OrderBoardInputs): OrderFeasibility {
  const shortages: OrderShortage[] = recipeStockShortage(recipe, inputs).map(({ ingredientId, need, have }) => {
    const ingredient = getIngredient(ingredientId);
    if (!ingredient) return { ingredientId, need, have, price: null };
    // P1-b (Q-4a / C-6): when starterStock is provided, a short starter is buyable in the market at 30 Pitz per 10x k pack.
    if (!ingredient.unlockCondition) {
      if (inputs.starterStock === undefined) return { ingredientId, need, have, price: null };
      const starterOffer = starterMaterialOffer(ingredient);
      if (!starterOffer || starterOffer.packQuantity <= 0) return { ingredientId, need, have, price: null };
      const packs = Math.ceil((need - have) / starterOffer.packQuantity);
      return { ingredientId, need, have, price: packs * starterOffer.refillPrice };
    }
    const offer = materialOffer(ingredient);
    if (!offer || offer.packQuantity <= 0) return { ingredientId, need, have, price: null };
    if (inputs.supplyIngredientIds && !inputs.supplyIngredientIds.includes(ingredientId)) {
      return { ingredientId, need, have, price: null, outsideSupply: true as const };
    }
    const state = materialShopState(ingredient, inputs.ownedIngredientIds, inputs.unlockedForShopIngredientIds);
    if (state === "OWNED") {
      const packs = Math.ceil((need - have) / offer.packQuantity);
      return { ingredientId, need, have, price: packs * offer.refillPrice };
    }
    if (state === "NEW") {
      // 未所持の在庫は 0 として扱う（初回パックの後は補充パック）。
      const packs = Math.max(1, Math.ceil(need / offer.packQuantity));
      return { ingredientId, need, have, price: offer.packPrice + (packs - 1) * offer.refillPrice };
    }
    return { ingredientId, need, have, price: null };
  });
  if (shortages.length === 0) return { shortages, totalCost: 0, readiness: "READY" };
  if (shortages.some((s) => s.price === null)) return { shortages, totalCost: null, readiness: "UNBUYABLE" };
  const totalCost = shortages.reduce((sum, s) => sum + (s.price ?? 0), 0);
  const balance = Number.isFinite(inputs.pitzBalance) && inputs.pitzBalance > 0 ? inputs.pitzBalance : 0;
  return { shortages, totalCost, readiness: totalCost <= balance ? "BUYABLE" : "SHORT_OF_PITZ" };
}

/** 実行可能 = いま作れる、または不足分の合計購入額が現在の Pitz 残高以下。 */
export function isOrderExecutable(recipeId: string, inputs: OrderBoardInputs): boolean {
  const recipe = getRecipe(recipeId as RecipeId);
  if (!recipe) return false;
  const { readiness } = orderFeasibility(recipe, inputs);
  return readiness === "READY" || readiness === "BUYABLE";
}

/** 実行可能にするための費用（作れるなら 0、実行可能でなければ `null`）。 */
function executableCost(recipeId: string, inputs: OrderBoardInputs): number | null {
  const recipe = getRecipe(recipeId as RecipeId);
  if (!recipe) return null;
  const f = orderFeasibility(recipe, inputs);
  return f.readiness === "READY" || f.readiness === "BUYABLE" ? (f.totalCost ?? 0) : null;
}

// ---------------------------------------------------------------------------------------------
// 条件
// ---------------------------------------------------------------------------------------------

/** 時間条件の制限時間（ms）: 手際の comfortableMs + 余裕、5 秒単位で切り上げ。 */
export function orderTimeLimitMs(recipe: Recipe): number {
  const { comfortableMs } = efficiencyThresholdsForRecipe(recipe);
  return Math.ceil((comfortableMs + ORDER_TIME_LIMIT_MARGIN_MS) / ORDER_TIME_LIMIT_ROUND_MS) * ORDER_TIME_LIMIT_ROUND_MS;
}

function clampStage(stage: number): number {
  return Number.isFinite(stage) ? Math.min(5, Math.max(1, Math.floor(stage))) : 1;
}

/** プレイヤーの到達段階で、1 枚の注文の条件を抽選する（`rng` は 1 回だけ読む）。 */
export function drawOrderCondition(recipe: Recipe, playerStage: number, rng: () => number = Math.random): OrderCondition | null {
  const chances = ORDER_CONDITION_CHANCES[clampStage(playerStage) - 1];
  const r = rng();
  let edge = chances.quality3;
  if (r < edge) return { kind: "QUALITY", minStars: 3 };
  edge += chances.quality4;
  if (r < edge) return { kind: "QUALITY", minStars: 4 };
  edge += chances.time;
  if (r < edge) return { kind: "TIME", limitMs: orderTimeLimitMs(recipe) };
  return null;
}

/** 条件を満たしたか。時間は手際と同じ `completedMs`（調理開始〜焼き開始。焼き・カット工程を含まない）。 */
export function isOrderConditionMet(
  condition: OrderCondition,
  outcome: { stars: QualityStars | number; completedMs: number | null },
): boolean {
  if (condition.kind === "QUALITY") return outcome.stars >= condition.minStars;
  return outcome.completedMs !== null && Number.isFinite(outcome.completedMs) && outcome.completedMs <= condition.limitMs;
}

export function orderConditionBonusPitz(condition: OrderCondition): number {
  if (condition.kind === "TIME") return ORDER_CONDITION_BONUS_PITZ.TIME;
  return condition.minStars >= 4 ? ORDER_CONDITION_BONUS_PITZ.QUALITY_4 : ORDER_CONDITION_BONUS_PITZ.QUALITY_3;
}

/** 条件の表示文（カードと結果画面で共通）。 */
export function orderConditionLabelJa(condition: OrderCondition): string {
  if (condition.kind === "QUALITY") return t("stateCopy.orderCondition.quality", { stars: condition.minStars });
  return t("stateCopy.orderCondition.time", { seconds: Math.round(condition.limitMs / 1000) });
}

// ---------------------------------------------------------------------------------------------
// 報酬
// ---------------------------------------------------------------------------------------------

export function orderStagePitzMultiplier(recipeStage: number): number {
  return ORDER_STAGE_PITZ_MULTIPLIERS[clampStage(recipeStage) - 1];
}

/** 段階係数による上乗せ分: `round(基本報酬 × 係数) − 基本報酬`（基本報酬は出来栄え倍率と下限 20 を適用した後の額）。 */
export function orderStageBonusPitz(earnedPitz: number, recipeStage: number): number {
  const safe = Number.isFinite(earnedPitz) && earnedPitz > 0 ? earnedPitz : 0;
  return Math.max(0, Math.round(safe * orderStagePitzMultiplier(recipeStage)) - safe);
}

/** RESULT が表示する、shop の注文 1 件ぶんの上乗せ（`GameState.lastOrderCredit`）。 */
export interface OrderCredit {
  /** 注文レシピの段階（1〜5）。 */
  recipeStage: number;
  stageMultiplier: number;
  stageBonusPitz: number;
  condition: OrderCondition | null;
  /** 条件があれば達成したか。条件なしは `null`。 */
  conditionMet: boolean | null;
  conditionBonusPitz: number;
  conditionReputation: number;
}

export function evaluateOrderCredit(input: {
  recipeStage: number;
  earnedPitz: number;
  condition: OrderCondition | null;
  stars: QualityStars | number;
  completedMs: number | null;
}): OrderCredit {
  const met = input.condition ? isOrderConditionMet(input.condition, input) : null;
  return {
    recipeStage: clampStage(input.recipeStage),
    stageMultiplier: orderStagePitzMultiplier(input.recipeStage),
    stageBonusPitz: orderStageBonusPitz(input.earnedPitz, input.recipeStage),
    condition: input.condition,
    conditionMet: met,
    conditionBonusPitz: met && input.condition ? orderConditionBonusPitz(input.condition) : 0,
    conditionReputation: met ? ORDER_CONDITION_REPUTATION_BONUS : 0,
  };
}

/** カードの報酬見込み: 基本報酬（出来栄え ×1.0 の額）× 段階係数。 */
export function orderRewardEstimatePitz(recipe: Recipe, recipeStage: number): number {
  const base = Number.isFinite(recipe.baseRewardPitz) && recipe.baseRewardPitz > 0 ? recipe.baseRewardPitz : 0;
  return Math.round(base * orderStagePitzMultiplier(recipeStage));
}

// ---------------------------------------------------------------------------------------------
// ボードの生成・補充・詰み防止
// ---------------------------------------------------------------------------------------------

/** ボードを使い始めるか: セーブで最初の注文（マルゲリータの誘導）を提供し終えていれば。 */
export function isOrderBoardUnlocked(dex: DexState): boolean {
  return (getDexEntry(dex, "margherita")?.timesMade ?? 0) > 0;
}

export interface OrderBoardContext {
  /** メニュー（段階到達済みの全レシピ）。`RECIPES` 順。 */
  menuRecipeIds: readonly string[];
  inputs: OrderBoardInputs;
  /** プレイヤーの到達段階（条件の付与確率が読む）。 */
  playerStage: number;
  /** 直前に提供したレシピ（補充の抽選から外す）。 */
  lastServedRecipeId?: string | null;
  rng?: () => number;
  /** 店の規模 P3（F-5・§3.3）: 新しい注文は、いま作れる（`isOrderExecutable`）レシピからだけ引く。並んでいる注文は残す。 */
  executableDrawsOnly?: boolean;
}

export const EMPTY_ORDER_BOARD: OrderBoard = Object.freeze({ orders: Object.freeze([]) as readonly BoardOrder[], nextSeq: 1 });

/** 注文が引ける（注文文がある・レシピが存在する）メニューだけ。 */
function orderableMenu(menuRecipeIds: readonly string[]): RecipeId[] {
  return menuRecipeIds.filter((id) => getRecipe(id as RecipeId) && findOrderForRecipe(id as RecipeId)) as RecipeId[];
}

/** 新しい注文の抽選に出せるか（F-5）。`executableDrawsOnly` でなければ全部。 */
function isDrawable(recipeId: string, ctx: OrderBoardContext): boolean {
  return !ctx.executableDrawsOnly || isOrderExecutable(recipeId, ctx.inputs);
}

function makeOrder(board: OrderBoard, recipeId: RecipeId, ctx: OrderBoardContext): { board: OrderBoard; order: BoardOrder } {
  const recipe = getRecipe(recipeId)!;
  const order: BoardOrder = { id: `board-${board.nextSeq}`, recipeId, condition: drawOrderCondition(recipe, ctx.playerStage, ctx.rng) };
  return { board: { orders: board.orders, nextSeq: board.nextSeq + 1 }, order };
}

function pick<T>(pool: readonly T[], rng: () => number): T {
  const i = Math.min(pool.length - 1, Math.max(0, Math.floor(rng() * pool.length)));
  return pool[i];
}

/** いちばん安く実行可能にできるメニュー（同額はメニュー順）。`exclude` は使えるものが残る限り外す。 */
function cheapestExecutable(candidates: readonly RecipeId[], inputs: OrderBoardInputs, exclude: ReadonlySet<string>): RecipeId | null {
  const priced = candidates
    .map((id) => ({ id, cost: executableCost(id, inputs) }))
    .filter((c): c is { id: RecipeId; cost: number } => c.cost !== null);
  const preferred = priced.filter((c) => !exclude.has(c.id));
  const pool = preferred.length > 0 ? preferred : priced;
  if (pool.length === 0) return null;
  return pool.reduce((best, c) => (c.cost < best.cost ? c : best)).id;
}

/** 空いている枠を、メニューから一様抽選で埋める（ボード上のレシピと直前の提供レシピは外す。後者は候補が尽きたら戻す）。 */
function fillEmptySlots(board: OrderBoard, ctx: OrderBoardContext): OrderBoard {
  const rng = ctx.rng ?? Math.random;
  const menu = orderableMenu(ctx.menuRecipeIds);
  const target = Math.min(ORDER_BOARD_SIZE, menu.length);
  let next = board;
  while (next.orders.length < target) {
    const onBoard = new Set(next.orders.map((o) => o.recipeId as string));
    const fresh = menu.filter((id) => !onBoard.has(id) && isDrawable(id, ctx));
    if (fresh.length === 0) break;
    const withoutLast = fresh.filter((id) => id !== ctx.lastServedRecipeId);
    const made = makeOrder(next, pick(withoutLast.length > 0 ? withoutLast : fresh, rng), { ...ctx, rng });
    next = { orders: [...made.board.orders, made.order], nextSeq: made.board.nextSeq };
  }
  return next;
}

/**
 * 詰み防止: 実行可能な注文が 1 件も無ければ、1 枠をいちばん安く実行可能にできるメニューに差し替える。差し替える枠は
 * `replaceOrderId`（補充したばかりの枠）があればそれ、無ければ実行から最も遠い枠（買えない > 費用が高い、同順なら後ろ）。
 * メニュー全体に実行可能なものが無ければ、そのまま返す（shop の初期メニューのマルゲリータは常備材料だけで作れるので、
 * 実際には起きない）。`forcedOutOrderId` は強制枠で差し替えられた（ボードから外れた）注文の id（無ければ `null`）。
 */
function guaranteeExecutable(
  board: OrderBoard,
  ctx: OrderBoardContext,
  replaceOrderId: string | null,
): { board: OrderBoard; forcedOutOrderId: string | null } {
  const { inputs } = ctx;
  if (board.orders.some((o) => isOrderExecutable(o.recipeId, inputs))) return { board, forcedOutOrderId: null };
  const menu = orderableMenu(ctx.menuRecipeIds);
  const slotIndex = (() => {
    const byId = replaceOrderId ? board.orders.findIndex((o) => o.id === replaceOrderId) : -1;
    if (byId >= 0) return byId;
    let worst = -1;
    let worstCost = -1;
    board.orders.forEach((o, i) => {
      const recipe = getRecipe(o.recipeId);
      const cost = recipe ? (orderFeasibility(recipe, inputs).totalCost ?? Number.POSITIVE_INFINITY) : Number.POSITIVE_INFINITY;
      if (cost >= worstCost) {
        worst = i;
        worstCost = cost;
      }
    });
    return worst;
  })();
  const others = new Set(board.orders.filter((_, i) => i !== slotIndex).map((o) => o.recipeId as string));
  const candidates = menu.filter((id) => !others.has(id));
  const exclude = new Set<string>(ctx.lastServedRecipeId ? [ctx.lastServedRecipeId] : []);
  const forced = cheapestExecutable(candidates, inputs, exclude);
  if (!forced) return { board, forcedOutOrderId: null };
  const made = makeOrder(board, forced, ctx);
  if (slotIndex < 0) return { board: { orders: [...board.orders, made.order], nextSeq: made.board.nextSeq }, forcedOutOrderId: null };
  const orders = board.orders.map((o, i) => (i === slotIndex ? made.order : o));
  return { board: { orders, nextSeq: made.board.nextSeq }, forcedOutOrderId: board.orders[slotIndex].id };
}

/**
 * `ensureOrderBoard` と同じ処理で、詰み防止の強制枠で差し替えられた注文の id も返す（常連 1.0 PR-2: 強制枠で差し替えられた
 * リクエストは「発生しなかった扱い」、それ以外の理由でボードから消えたリクエストは「終了扱い」と区別するため。Owner H-3・H-4）。
 */
export function ensureOrderBoardDetailed(
  board: OrderBoard | null,
  ctx: OrderBoardContext,
): { board: OrderBoard; forcedOutOrderId: string | null } {
  const base = board ?? EMPTY_ORDER_BOARD;
  const menu = new Set(orderableMenu(ctx.menuRecipeIds) as string[]);
  const kept = base.orders.filter((o) => menu.has(o.recipeId));
  const pruned = kept.length === base.orders.length ? base : { orders: kept, nextSeq: base.nextSeq };
  const filled = fillEmptySlots(pruned, ctx);
  const guaranteed = guaranteeExecutable(filled, ctx, null);
  return { board: guaranteed.board === base ? base : guaranteed.board, forcedOutOrderId: guaranteed.forcedOutOrderId };
}

/**
 * ボードを開くたびに通す: メニューに無くなった注文を外し（保険）、空き枠を埋め、詰み防止を確かめる。手動リロールは無い。
 * 何も変わらなければ入力の `board` をそのまま返す。
 */
export function ensureOrderBoard(board: OrderBoard | null, ctx: OrderBoardContext): OrderBoard {
  return ensureOrderBoardDetailed(board, ctx).board;
}

/**
 * 注文を 1 件提供した: その枠だけ新しい注文に差し替える（位置は保つ）。補充の抽選からは提供したレシピ（直前に提供した
 * レシピ）とボード上の他のレシピを外す。その後、補充した枠で詰み防止を確かめる。
 * 常連 1.0 PR-2: 「断る」（`DECLINE_BOARD_ORDER`）の補充も同じ関数（`lastServedRecipeId` = 断ったレシピ）。
 */
export function replaceServedOrder(board: OrderBoard, servedOrderId: string, ctx: OrderBoardContext): OrderBoard {
  const index = board.orders.findIndex((o) => o.id === servedOrderId);
  if (index < 0) return ensureOrderBoard(board, ctx);
  const rng = ctx.rng ?? Math.random;
  const menu = orderableMenu(ctx.menuRecipeIds);
  const others = new Set(board.orders.filter((_, i) => i !== index).map((o) => o.recipeId as string));
  const fresh = menu.filter((id) => !others.has(id) && isDrawable(id, ctx));
  const withoutLast = fresh.filter((id) => id !== ctx.lastServedRecipeId);
  const pool = withoutLast.length > 0 ? withoutLast : fresh;
  if (pool.length === 0) {
    const orders = board.orders.filter((_, i) => i !== index);
    return ensureOrderBoard({ orders, nextSeq: board.nextSeq }, ctx);
  }
  const made = makeOrder(board, pick(pool, rng), { ...ctx, rng });
  const replaced: OrderBoard = { orders: board.orders.map((o, i) => (i === index ? made.order : o)), nextSeq: made.board.nextSeq };
  return ensureOrderBoard(guaranteeExecutable(replaced, ctx, made.order.id).board, ctx);
}

/**
 * 常連 1.0 PR-2（常連リクエスト。Owner H-2）: ボード上の枠 `slotOrderId`（補充したばかりの枠）を、指定のレシピと条件の
 * 新しい注文に差し替える（ボードの枚数は増えない。位置は保つ）。その後、差し替えた枠で詰み防止を確かめる。
 * `orderId` は差し替えた注文が詰み防止の後もボードに残っていればその id、強制枠で差し替えられたら（または枠が無ければ）`null`。
 * 他の枠に同じレシピがあれば何もしない（3 件は互いに別レシピ）。
 */
export function replaceSlotWithOrder(
  board: OrderBoard,
  slotOrderId: string,
  order: { recipeId: RecipeId; condition: OrderCondition | null },
  ctx: OrderBoardContext,
): { board: OrderBoard; orderId: string | null } {
  const index = board.orders.findIndex((o) => o.id === slotOrderId);
  if (index < 0 || !getRecipe(order.recipeId)) return { board, orderId: null };
  if (board.orders.some((o, i) => i !== index && o.recipeId === order.recipeId)) return { board, orderId: null };
  const placed: BoardOrder = { id: `board-${board.nextSeq}`, recipeId: order.recipeId, condition: order.condition };
  const replaced: OrderBoard = { orders: board.orders.map((o, i) => (i === index ? placed : o)), nextSeq: board.nextSeq + 1 };
  const guaranteed = guaranteeExecutable(replaced, ctx, placed.id);
  const settled = ensureOrderBoard(guaranteed.board, ctx);
  return { board: settled, orderId: settled.orders.some((o) => o.id === placed.id) ? placed.id : null };
}

// ---------------------------------------------------------------------------------------------
// 表示用ビュー
// ---------------------------------------------------------------------------------------------

export interface OrderCardIngredient {
  ingredientId: string;
  nameJa: string;
  /** 1 枚に必要な数（常備材料も minCount を表示）。 */
  need: number;
  /** 常備材料（無制限）。 */
  unlimited: boolean;
  /** 在庫（常備は `null`）。 */
  have: number | null;
  ok: boolean;
}

export interface OrderCardView {
  order: BoardOrder;
  recipe: Recipe;
  lineJa: string;
  recipeStage: number;
  ingredients: readonly OrderCardIngredient[];
  feasibility: OrderFeasibility;
  rewardEstimatePitz: number;
  conditionLabelJa: string | null;
  conditionBonusPitz: number;
}

export function orderBoardCardView(order: BoardOrder, inputs: OrderBoardInputs, recipeStage: number): OrderCardView | null {
  const recipe = getRecipe(order.recipeId);
  const line = findOrderForRecipe(order.recipeId);
  if (!recipe || !line) return null;
  const feasibility = orderFeasibility(recipe, inputs);
  const short = new Map(feasibility.shortages.map((s) => [s.ingredientId, s]));
  // The card lists the recipe's material list (`../data/recipeMaterials.ts`) -- the same one the tray, the 見本, the step hints and
  // the stock check read -- and prints its `need` in EVERY state (Issue #1311: a short card used to print only the shortfall).
  const ingredients: OrderCardIngredient[] = recipeMaterials(recipe).map(({ ingredientId, ingredient, nameJa, need }) => {
    const isStarter = !!ingredient && !ingredient.unlockCondition;
    const unlimited = isStarter && inputs.starterStock === undefined;
    const shortage = short.get(ingredientId);
    const have = unlimited
      ? null
      : shortage
        ? shortage.have
        : isStarter
          ? Math.max(0, Math.floor(inputs.starterStock?.[ingredientId] ?? 0))
          : inputs.ownedIngredientIds.includes(ingredientId)
            ? (inputs.inventory[ingredientId] ?? 0)
            : 0;
    return { ingredientId, nameJa, need, unlimited, have, ok: !shortage };
  });
  return {
    order,
    recipe,
    lineJa: line.lineJa,
    recipeStage: clampStage(recipeStage),
    ingredients,
    feasibility,
    rewardEstimatePitz: orderRewardEstimatePitz(recipe, recipeStage),
    conditionLabelJa: order.condition ? orderConditionLabelJa(order.condition) : null,
    conditionBonusPitz: order.condition ? orderConditionBonusPitz(order.condition) : 0,
  };
}

// ---------------------------------------------------------------------------------------------
// 保存（セーブの top-level キー `orderBoard`。Owner 2026-11-29: リロードで引き直せると「手動リロールなし」が崩れるため）
// ---------------------------------------------------------------------------------------------

/** セーブの top-level キー（セーブキー `teto-pizza-save-v1` の中の 1 項目。スキーマ番号は上げない）。 */
export const ORDER_BOARD_SAVE_KEY = "orderBoard";
export const ORDER_BOARD_SAVE_VERSION = 1;
/** 時間条件として受け付ける上限（壊れた値で極端な条件が復元されないように）。 */
const MAX_STORED_TIME_LIMIT_MS = 10 * 60 * 1000;
const MAX_STORED_ORDER_ENTRIES = 32;
const BOARD_ORDER_ID_PATTERN = /^board-(\d{1,9})$/;

/** 保存する形: 3 枠の注文（id・レシピ・条件）と、抽選の状態（次の id の連番）。 */
export interface StoredOrderBoard {
  v: typeof ORDER_BOARD_SAVE_VERSION;
  orders: { id: string; recipeId: string; condition: OrderCondition | null }[];
  nextSeq: number;
}

export function serializeOrderBoard(board: OrderBoard): StoredOrderBoard {
  return {
    v: ORDER_BOARD_SAVE_VERSION,
    orders: board.orders.map((o) => ({ id: o.id, recipeId: o.recipeId, condition: o.condition ? { ...o.condition } : null })),
    nextSeq: board.nextSeq,
  };
}

function sanitizeStoredCondition(raw: unknown): OrderCondition | null | undefined {
  if (raw === null) return null;
  if (!raw || typeof raw !== "object") return undefined;
  const c = raw as Record<string, unknown>;
  if (c.kind === "QUALITY" && (c.minStars === 3 || c.minStars === 4)) return { kind: "QUALITY", minStars: c.minStars };
  if (
    c.kind === "TIME" &&
    typeof c.limitMs === "number" &&
    Number.isInteger(c.limitMs) &&
    c.limitMs > 0 &&
    c.limitMs <= MAX_STORED_TIME_LIMIT_MS
  ) {
    return { kind: "TIME", limitMs: c.limitMs };
  }
  return undefined;
}

/**
 * fail-soft な読み込み（既存フィールドと同じ考え方）: 読めない値・版の違う値・型の合わない値は `null`（＝次に開いたときに新規抽選）。
 * 個々の注文が壊れていれば（未知のレシピ・注文文の無いレシピ・壊れた条件・id の重複・レシピの重複）その注文だけを捨てる。捨てた枠は
 * 次に開いたときの `ensureOrderBoard` が埋める（詰み防止も同じ所で確かめる）。例外は投げない。
 */
export function sanitizeStoredOrderBoard(raw: unknown): OrderBoard | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const r = raw as Record<string, unknown>;
  if (r.v !== ORDER_BOARD_SAVE_VERSION || !Array.isArray(r.orders)) return null;
  const orders: BoardOrder[] = [];
  let maxSeq = 0;
  // Bounded scan (a huge stored array is not walked), but enough that broken entries never hide valid ones behind them.
  for (const entry of r.orders.slice(0, MAX_STORED_ORDER_ENTRIES)) {
    if (orders.length >= ORDER_BOARD_SIZE) break;
    if (!entry || typeof entry !== "object") continue;
    const e = entry as Record<string, unknown>;
    if (typeof e.id !== "string" || typeof e.recipeId !== "string") continue;
    const seq = BOARD_ORDER_ID_PATTERN.exec(e.id);
    if (!seq) continue;
    const recipeId = e.recipeId as RecipeId;
    if (!getRecipe(recipeId) || !findOrderForRecipe(recipeId)) continue;
    const condition = sanitizeStoredCondition(e.condition ?? null);
    if (condition === undefined) continue;
    if (orders.some((o) => o.id === e.id || o.recipeId === recipeId)) continue;
    orders.push({ id: e.id, recipeId, condition });
    maxSeq = Math.max(maxSeq, Number(seq[1]));
  }
  const storedSeq = typeof r.nextSeq === "number" && Number.isInteger(r.nextSeq) && r.nextSeq > 0 ? r.nextSeq : 1;
  return { orders, nextSeq: Math.max(storedSeq, maxSeq + 1) };
}

/** 2 つのボードが保存上同じか（不要な書き込みを避ける）。 */
export function sameStoredOrderBoard(a: OrderBoard | null | undefined, b: OrderBoard | null | undefined): boolean {
  if (!a || !b) return !a && !b;
  return JSON.stringify(serializeOrderBoard(a)) === JSON.stringify(serializeOrderBoard(b));
}
