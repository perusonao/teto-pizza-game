import { PizzaThumbnail } from "../components/PizzaThumbnail";
import { activeShopCatalog, catalogChapterOf } from "../logic/progression/shopProgression";
import { REPUTATION_TABLE } from "../logic/progression/reputationTable";
import { rankAtFloor } from "../logic/progression/shopRank";
import {
  orderBoardCardView,
  type OrderBoard,
  type OrderBoardInputs,
  type OrderCardView,
} from "../state/orderBoard";

/**
 * 注文ボード（shop モードのみ。Owner 決定 2026-11-29、設計 docs/design/TETO_ORDER-BOARD_1.0_DESIGN_2026-11-29.md）。
 *
 * 「注文を受ける」で開く。注文カードを最大 3 件並べ、材料がそろっている注文を選ぶとそのまま調理を始める。不足がある注文は
 * 開始できず、不足材料と合計購入額を示して「お店で買う」からショップへ（該当材料を目立たせる）。手動リロールは無い。
 * 表示する数はすべて ../state/orderBoard.ts の `orderBoardCardView` が出す。ここでは計算しない。
 */
interface OrderBoardScreenProps {
  board: OrderBoard | null;
  inputs: OrderBoardInputs;
  onTakeOrder: (orderId: string) => void;
  /** 不足材料を目立たせてショップを開く。 */
  onOpenShop: (ingredientIds: readonly string[]) => void;
  onBack: () => void;
}

function recipeStageOf(recipeId: string): number {
  return catalogChapterOf(recipeId, activeShopCatalog()) ?? 1;
}

function OrderCard({
  card,
  pitzBalance,
  onTakeOrder,
  onOpenShop,
}: {
  card: OrderCardView;
  pitzBalance: number;
  onTakeOrder: () => void;
  onOpenShop: () => void;
}) {
  const { recipe, feasibility, order } = card;
  const stageTitle = rankAtFloor(REPUTATION_TABLE.chapterFloors[card.recipeStage - 1] ?? 0).title;
  const ready = feasibility.readiness === "READY";
  const shortNames = feasibility.shortages.map((s) => card.ingredients.find((i) => i.ingredientId === s.ingredientId)?.nameJa ?? s.ingredientId);
  return (
    <article
      className={`board-order-card${ready ? "" : " board-order-card--short"}`}
      data-testid="order-card"
      data-order-id={order.id}
      data-recipe-id={recipe.id}
      data-readiness={feasibility.readiness}
      aria-label={`${recipe.nameJa}の注文${ready ? "" : "、材料が足りません"}`}
    >
      <div className="board-order-card__head">
        <PizzaThumbnail recipe={recipe} />
        <div className="board-order-card__title">
          <p className="board-order-card__name">{recipe.nameJa}</p>
          <p className="board-order-card__stage">{stageTitle}のメニュー</p>
        </div>
      </div>

      <p className="board-order-card__line">「{card.lineJa}」</p>

      <ul className="board-order-card__ingredients" aria-label="必要な材料">
        {card.ingredients.map((ing) => (
          <li
            key={ing.ingredientId}
            className={`board-order-card__ingredient board-order-card__ingredient--${ing.ok ? "ok" : "short"}`}
            data-ingredient-id={ing.ingredientId}
          >
            <span aria-hidden="true">{ing.ok ? "✓" : "✗"}</span> {ing.nameJa}
            {ing.ok ? (
              ing.unlimited ? null : <span className="board-order-card__stock"> 在庫{ing.have}</span>
            ) : (
              <span className="board-order-card__stock"> 不足 ×{ing.need - (ing.have ?? 0)}</span>
            )}
          </li>
        ))}
      </ul>

      {card.conditionLabelJa && (
        <p className="board-order-card__condition" data-testid="order-card-condition">
          {"\u{1F3AF}"} 条件：{card.conditionLabelJa}
          <span className="board-order-card__condition-bonus">（達成で +{card.conditionBonusPitz} Pitz・評判 +1）</span>
        </p>
      )}

      <p className="board-order-card__reward" data-testid="order-card-reward">
        {"\u{1FA99}"} 報酬の見込み 約 <strong>{card.rewardEstimatePitz}</strong> Pitz
        <span className="board-order-card__reward-note">（出来栄えで増減）</span>
      </p>

      {ready ? (
        <button type="button" className="cta-button cta-button--primary board-order-card__cta" onClick={onTakeOrder}>
          {"\u{1F355}"} この注文を作る
        </button>
      ) : (
        <div className="board-order-card__shortage" data-testid="order-card-shortage">
          {feasibility.totalCost === null ? (
            <p className="board-order-card__shortage-text">まだお店に入荷していない材料があります（{shortNames.join("・")}）</p>
          ) : (
            <>
              <p className="board-order-card__shortage-text">
                不足：{shortNames.join("・")}　合計 <strong>{feasibility.totalCost}</strong> Pitz
              </p>
              {feasibility.readiness === "SHORT_OF_PITZ" && (
                <p className="board-order-card__shortage-text board-order-card__shortage-text--warn">
                  あと {feasibility.totalCost - pitzBalance} Pitz たりません
                </p>
              )}
              <button type="button" className="cta-button cta-button--secondary board-order-card__shop" onClick={onOpenShop}>
                {"\u{1F6D2}"} お店で買う
              </button>
            </>
          )}
        </div>
      )}
    </article>
  );
}

export function OrderBoardScreen({ board, inputs, onTakeOrder, onOpenShop, onBack }: OrderBoardScreenProps) {
  const cards = (board?.orders ?? [])
    .map((o) => orderBoardCardView(o, inputs, recipeStageOf(o.recipeId)))
    .filter((c): c is OrderCardView => c !== null);
  return (
    <div className="order-board-screen" data-testid="order-board">
      <header className="app-header">
        <button type="button" className="app-header__home-button" onClick={onBack}>
          {"\u{1F3E0}"} ホーム
        </button>
        <h1 className="app-header__title">{"\u{1F9FE}"} 注文ボード</h1>
        <span className="order-board__balance">
          {"\u{1FA99}"} {inputs.pitzBalance}
        </span>
      </header>
      <div className="order-board__body">
        <p className="order-board__lead">どの注文を受ける？ 材料がそろった注文から作れます</p>
        {cards.map((card) => (
          <OrderCard
            key={card.order.id}
            card={card}
            pitzBalance={inputs.pitzBalance}
            onTakeOrder={() => onTakeOrder(card.order.id)}
            onOpenShop={() => onOpenShop(card.feasibility.shortages.map((s) => s.ingredientId))}
          />
        ))}
      </div>
    </div>
  );
}
