/**
 * 常連システム 1.0 PR-2 — 注文ボードと常連の状態をつなぐ純関数（docs/design/TETO_REGULARS-SYSTEM_1.0_DESIGN_2026-12-06.md §4.5・§6.4・§7.1）。
 *
 * reducer（./gameReducer.ts）の `REGISTER_TO_DEX`（提供した枠の補充）・`DECLINE_BOARD_ORDER`（断った枠の補充）・`OPEN_ORDER_BOARD`
 * （詰み防止）から呼ぶ。数値と常連側の規則は ./regulars.ts・./regularsTuning.ts（PR-1）をそのまま使い、ここでは順番と枠の選び方だけを持つ。
 *
 * Owner 決定（2026-12-10）:
 * - H-1: リクエストのレシピは、選ばれた常連の「メニュー入り済みの担当レシピ」から一様ランダム。候補が無ければ発生しない。
 * - H-2: 補充した枠そのものを差し替えてリクエストのカードにする（ボードの枚数は増えない）。
 * - H-3: 詰み防止の強制枠で差し替えられたリクエストは「発生しなかった扱い」（その常連の待ち・全体の間隔を始めない）。
 * - H-4: それ以外の理由でカードがボードから消えて終わったリクエストは「終了扱い」（全体の間隔 3 件も始める。`pruneOrphanRequests`）。
 *
 * リクエストの記録はボードの注文には持たず、`regulars.requests[]`（M2 セーブ形式 §4.1。`orderId` でボードの注文に結び付く）に持つ。
 */
import { findOrderForRecipe } from "../data/orders";
import { REQUEST_LINE_COUNT } from "../data/regularProfiles";
import { getRecipe, type RecipeId } from "../data/recipes";
import { isOrderExecutable, replaceSlotWithOrder, type OrderBoard, type OrderBoardContext } from "./orderBoard";
import {
  activeKodawariRequests,
  canStartRequest,
  drawRequestCondition,
  pickRequestCandidate,
  pruneOrphanRequests,
  requestCandidates,
  rollRequestChance,
  startKodawariRequest,
} from "./regulars";
import type { RegularsSaveState } from "./save/regularsSave";

/**
 * リクエストの文面の番号（PR-3）。乱数を読まず、リクエストの連番で文面を巡回させる（`rq-1` = 0、`rq-2` = 1 …。`regularProfiles.ts` の
 * 文面の数で割った余り。保存は 0..99 に収める）。乱数を読まないので、PR-2 までの抽選の並びは変わらない。
 */
export function requestLineForSeq(nextRequestSeq: number): number {
  return Math.max(0, Math.trunc(nextRequestSeq) - 1) % REQUEST_LINE_COUNT;
}

export interface RefillRequestInput {
  regulars: RegularsSaveState;
  /** 補充する前のボード。 */
  boardBefore: OrderBoard;
  /** 補充した後のボード（`replaceServedOrder` の結果。詰み防止済み）。 */
  boardAfter: OrderBoard;
  /** 提供した（断った）注文の id。補充した枠はこの位置にある。 */
  replacedOrderId: string;
  /** 補充に使った文脈（`lastServedRecipeId` = 提供した／断ったレシピ。`rng` もここから読む）。 */
  ctx: OrderBoardContext;
}

/** 補充した枠（補充前のボードに無かった注文）。提供した枠の位置を優先し、無ければ最初の新しい注文。 */
function refilledSlotOf(boardBefore: OrderBoard, boardAfter: OrderBoard, replacedOrderId: string): string | null {
  const beforeIds = new Set(boardBefore.orders.map((o) => o.id));
  const index = boardBefore.orders.findIndex((o) => o.id === replacedOrderId);
  const atIndex = index >= 0 ? boardAfter.orders[index] : undefined;
  if (atIndex && !beforeIds.has(atIndex.id)) return atIndex.id;
  return boardAfter.orders.find((o) => !beforeIds.has(o.id))?.id ?? null;
}

/** リクエストの対象にできるメニューのレシピ: 注文が引けるもの（注文文がある）。店の規模 P3（F-5）: 作れないレシピは出さない。 */
function requestMenuRecipeIds(ctx: OrderBoardContext): string[] {
  return ctx.menuRecipeIds.filter(
    (id) =>
      getRecipe(id as RecipeId) &&
      findOrderForRecipe(id as RecipeId) &&
      (!ctx.executableDrawsOnly || isOrderExecutable(id, ctx.inputs)),
  );
}

/**
 * 検証用プリセット（常連 1.0 PR-5・Preview／DEV のみ。§6.6-5）: ボードの 1 枚を、いま出せる常連のリクエストにする。
 * 抽選（確率・全体の間隔）は見ない（HV で短時間に見るため）。常連ごとの待ち（`reqAt`）・節目 1 以上・メニューに担当レシピがある、は守る。
 * すでにリクエストがボードにある・候補がいなければ `null`（何も変えない）。調理中の注文（`exceptOrderId`）は差し替えない。
 * 後ろの枠から試し、最初に置けた枠で確定する（強制枠に差し替えられて置けない枠は飛ばす）。乱数は読まない（先頭の候補・先頭のレシピ）。
 */
export function presetRegularRequest(input: {
  regulars: RegularsSaveState;
  board: OrderBoard;
  ctx: OrderBoardContext;
  exceptOrderId?: string | null;
}): { regulars: RegularsSaveState; board: OrderBoard } | null {
  const { regulars, board, ctx } = input;
  if (activeKodawariRequests(regulars).length > 0) return null;
  const menuRecipeIds = requestMenuRecipeIds(ctx);
  const first = () => 0;
  for (const slot of [...board.orders].reverse()) {
    if (slot.id === input.exceptOrderId) continue;
    const boardRecipeIds = board.orders.filter((o) => o.id !== slot.id).map((o) => o.recipeId as string);
    const candidate = pickRequestCandidate(requestCandidates(regulars, { menuRecipeIds, boardRecipeIds }), first);
    if (!candidate) continue;
    const recipeId = candidate.recipeIds[0];
    const recipe = getRecipe(recipeId);
    if (!recipe) continue;
    const condition = drawRequestCondition(recipe, ctx.playerStage, first);
    const placed = replaceSlotWithOrder(board, slot.id, { recipeId, condition }, { ...ctx, rng: first });
    if (placed.orderId === null) continue;
    const started = startKodawariRequest(regulars, { customerKey: candidate.customerKey, orderId: placed.orderId, line: requestLineForSeq(regulars.nextRequestSeq) });
    if (!started) continue;
    return { regulars: started.state, board: placed.board };
  }
  return null;
}

/**
 * 補充 1 回ぶんのリクエストの抽選（§6.4。補充のたびに 1 回だけ）。出せる状態（同時に最大 1 件・全体の間隔）で、確率に当たり、
 * 候補の常連がいれば、補充した枠をその常連の担当レシピのリクエストに差し替える（H-1・H-2）。差し替えた枠が詰み防止の強制枠で
 * 差し替えられたら、発生しなかった扱いで補充後のボードに戻す（H-3。常連の状態は変えない）。
 *
 * 候補から外すレシピ: 補充した枠以外のボード上のレシピと、直前に提供した（断った）レシピ（補充の抽選と同じ扱い）。
 */
export function drawRequestOnRefill(input: RefillRequestInput): { regulars: RegularsSaveState; board: OrderBoard } {
  const { regulars, boardBefore, boardAfter, replacedOrderId, ctx } = input;
  const unchanged = { regulars, board: boardAfter };
  if (!canStartRequest(regulars)) return unchanged;
  const slotId = refilledSlotOf(boardBefore, boardAfter, replacedOrderId);
  if (slotId === null) return unchanged;
  const rng = ctx.rng ?? Math.random;
  if (!rollRequestChance(rng)) return unchanged;

  const boardRecipeIds = boardAfter.orders.filter((o) => o.id !== slotId).map((o) => o.recipeId as string);
  if (ctx.lastServedRecipeId) boardRecipeIds.push(ctx.lastServedRecipeId);
  // 注文が引けるレシピ（注文文がある）だけ。ボードの抽選と同じ範囲。
  // 店の規模 P3（F-5）: 作れないレシピのリクエストは出さない。
  const menuRecipeIds = requestMenuRecipeIds(ctx);
  const candidate = pickRequestCandidate(requestCandidates(regulars, { menuRecipeIds, boardRecipeIds }), rng);
  if (!candidate) return unchanged;
  // H-1: その常連の候補レシピから一様に 1 つ。
  const recipeId = candidate.recipeIds[Math.min(candidate.recipeIds.length - 1, Math.floor(rng() * candidate.recipeIds.length))];
  const recipe = getRecipe(recipeId);
  if (!recipe) return unchanged;
  const condition = drawRequestCondition(recipe, ctx.playerStage, rng);

  const placed = replaceSlotWithOrder(boardAfter, slotId, { recipeId, condition }, { ...ctx, rng });
  // H-3: 強制枠で差し替えられた（または置けなかった）ら、発生しなかった扱い。
  if (placed.orderId === null) return unchanged;
  const started = startKodawariRequest(regulars, { customerKey: candidate.customerKey, orderId: placed.orderId, line: requestLineForSeq(regulars.nextRequestSeq) });
  if (!started) return unchanged;
  return { regulars: started.state, board: placed.board };
}

/**
 * リクエストを発生しなかった扱いで一覧から外す（H-3）。`endRequest`（PR-1）と違い、その常連の待ち（`reqAt`）も全体の間隔
 * （`reqGapAt`）も始めない。id の連番（`nextRequestSeq`）は戻さない（id は使い回さない）。
 */
export function withdrawRequest(regulars: RegularsSaveState, orderId: string): RegularsSaveState {
  const requests = regulars.requests.filter((r) => !(r.kind === "KODAWARI" && r.orderId === orderId));
  return requests.length === regulars.requests.length ? regulars : { ...regulars, requests };
}

/**
 * ボードとリクエストの食い違いを直す: 詰み防止の強制枠で差し替えられたリクエスト（`forcedOutOrderId`）は発生しなかった扱い（H-3）、
 * それ以外でボードに無いリクエストは終了扱い（H-4。PR-1 の `pruneOrphanRequests`）。何も変わらなければ同じ `regulars` を返す。
 */
export function reconcileRequestsWithBoard(
  regulars: RegularsSaveState,
  board: OrderBoard,
  forcedOutOrderId: string | null,
): RegularsSaveState {
  let next = regulars;
  if (forcedOutOrderId !== null && activeKodawariRequests(next).some((r) => r.orderId === forcedOutOrderId)) {
    next = withdrawRequest(next, forcedOutOrderId);
  }
  return pruneOrphanRequests(
    next,
    board.orders.map((o) => o.id),
  );
}
