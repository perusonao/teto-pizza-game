/**
 * 上級注文 1.0 PR-2 — 注文ボードと上級の状態をつなぐ純関数（docs/design/TETO_ADVANCED-ORDERS_1.0_DESIGN_2026-12-11.md §4.1・§4.5・§7.3）。
 *
 * reducer（./gameReducer.ts）の `REGISTER_TO_DEX`（提供した枠の補充）・`DECLINE_BOARD_ORDER`（断った枠の補充）・`OPEN_ORDER_BOARD`
 * （空き枠の埋め）から呼ぶ。数値と上級側の規則は ./advancedOrders.ts・./advancedOrdersTuning.ts（PR-1）をそのまま使い、
 * ここでは「どの枠を抽選から外すか」と「ボードとの食い違いの掃除」だけを持つ。
 *
 * 抽選の順（§7.3）: レシピと条件 → 詰み防止 → 常連リクエストの抽選 → **上級の抽選**。
 * 上級にしない枠（§4.5）:
 * - 常連リクエストの枠（A-15: 排他）。
 * - 詰み防止の強制枠（強制枠は「いま作れる最安の注文」の救済。手がかりを隠すと救済にならない）。強制枠は、ボードに実行可能な注文が
 *   それ 1 件だけのときの新しい注文として現れる（`guaranteeExecutable` は実行可能な注文が 0 件のときだけ 1 枠を差し替える）ので、
 *   「他に実行可能な注文が無い新しい注文」を除く（強制枠をすべて含み、偶然 1 件だけ作れる注文も上級にしない安全側）。
 */
import { isOrderExecutable, type OrderBoard, type OrderBoardContext } from "./orderBoard";
import { drawAdvancedForNewOrders, newOrderIdsOf, pruneOrphanAdvancedMarks } from "./advancedOrders";
import { activeKodawariRequests } from "./regulars";
import type { AdvancedOrdersSaveState } from "./save/advancedOrdersSave";
import type { RegularsSaveState } from "./save/regularsSave";

/** 上級にしない注文の id（§4.5）: 常連リクエストの枠と、詰み防止の強制枠（に当たりうる新しい注文）。 */
export function advancedExcludedOrderIds(
  board: OrderBoard,
  newOrderIds: readonly string[],
  ctx: OrderBoardContext,
  regulars: RegularsSaveState | undefined,
): string[] {
  const excluded = new Set<string>();
  if (regulars) for (const r of activeKodawariRequests(regulars)) excluded.add(r.orderId);
  const executable = board.orders.filter((o) => isOrderExecutable(o.recipeId, ctx.inputs)).map((o) => o.id);
  for (const id of newOrderIds) {
    if (executable.length === 0 || (executable.length === 1 && executable[0] === id)) excluded.add(id);
  }
  return [...excluded];
}

export interface AdvancedBoardChange {
  advancedOrders: AdvancedOrdersSaveState;
  /** ボードの注文の食い違い（外れた注文の印・条件を外す）を直した後のボード。 */
  board: OrderBoard;
}

/**
 * ボードが変わった（補充・生成・断る・開き直しの空き埋め）後の上級の更新: ボードに無い注文の印を外し（§10.2）、
 * 新しく引かれた注文（`boardBefore` に無かった注文）に上級の抽選を行う。何も変わらなければ入力をそのまま返す。
 * `regulars` はリクエストの枠を除くために読むだけ（変えない）。
 */
export function applyAdvancedOnBoardChange(input: {
  advancedOrders: AdvancedOrdersSaveState;
  boardBefore: OrderBoard | null;
  boardAfter: OrderBoard;
  ctx: OrderBoardContext;
  regulars: RegularsSaveState | undefined;
}): AdvancedBoardChange {
  const { boardBefore, boardAfter, ctx, regulars } = input;
  const pruned = pruneOrphanAdvancedMarks(
    input.advancedOrders,
    boardAfter.orders.map((o) => o.id),
  );
  const newOrderIds = newOrderIdsOf(boardBefore, boardAfter);
  if (newOrderIds.length === 0) return { advancedOrders: pruned, board: boardAfter };
  const drawn = drawAdvancedForNewOrders({
    state: pruned,
    board: boardAfter,
    newOrderIds,
    excludedOrderIds: advancedExcludedOrderIds(boardAfter, newOrderIds, ctx, regulars),
    playerStage: ctx.playerStage,
    ...(ctx.rng ? { rng: ctx.rng } : {}),
  });
  return { advancedOrders: drawn.state, board: drawn.board };
}
