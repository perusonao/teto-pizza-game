import { PizzaThumbnail } from "../components/PizzaThumbnail";
import { activeShopCatalog, catalogChapterOf } from "../logic/progression/shopProgression";
import { REPUTATION_TABLE } from "../logic/progression/reputationTable";
import { rankAtFloor } from "../logic/progression/shopRank";
import type { ShopReputationStatus } from "../logic/progression/shopStatus";
import type { OrderBoardRankUpView } from "../state/rankUpView";
import {
  ORDER_BOARD_SIZE,
  orderBoardCardView,
  type OrderBoard,
  type OrderBoardInputs,
  type OrderCardView,
} from "../state/orderBoard";
import type { StarterRefillWaitInfo } from "../state/starterPantry";
import { STARTER_WAIT_PRESENTATION_VARIANT, starterWaitNoticeView } from "../logic/starterWaitPresentation";
import { orderCustomerArtFor } from "./orderCustomerArt";
import { UiIcon } from "../components/UiIcon";
import { IconText } from "../components/IconText";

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
  /** shop モードの評判・ランク状態（下部ランク進捗バー表示用。未指定なら非表示）。 */
  shopStatus?: ShopReputationStatus | null;
  /** P1-b (§4.13 (e)): スターター自動補充の待ち表示（`SHOP_SCALE_ENABLED` が ON のときのみ非 null）。 */
  starterRefillWait?: StarterRefillWaitInfo | null;
  /** #1002 PR-C (design §6.2): only while the promotion is active -- the bar's wording follows the next expansion's conditions
   *  (same height). Absent: unchanged (N-5). */
  rankUp?: OrderBoardRankUpView | null;
  /** 店の規模 P3（Q-9d）: 見出しの下の「メニューを入れ替える」。省略（OFF）なら出さず、空き枠の案内も従来のまま。 */
  menuSlots?: { selected: number; slots: number; onEdit: () => void } | null;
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
  const customer = orderCustomerArtFor(recipe.id);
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

      <div className="board-order-card__customer" data-testid="order-card-customer">
        <div className="board-order-card__who">
          <img
            className="board-order-card__avatar"
            src={customer.src}
            alt=""
            aria-hidden="true"
            data-customer-key={customer.key}
          />
          <span className="board-order-card__customer-name" data-testid="order-card-customer-name">
            {customer.nameJa}
          </span>
        </div>
        <p className="board-order-card__line">「{card.lineJa}」</p>
      </div>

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
          <UiIcon name="target" size="text" /> 条件：{card.conditionLabelJa}
          <span className="board-order-card__condition-bonus">（達成で +{card.conditionBonusPitz} Pitz・評判 +1）</span>
        </p>
      )}

      <div className="board-order-card__footer" data-testid={ready ? undefined : "order-card-shortage"}>
        <div className="board-order-card__footer-info">
          {!ready && (
            <p className="board-order-card__shortage-text">
              {feasibility.totalCost === null ? (
                feasibility.shortages.some((s) => s.outsideSupply) ? (
                  "仕入れ枠にない材料があるよ。市場で入れ替えられるよ"
                ) : (
                  "まだお店に入荷していない材料があります"
                )
              ) : (
                <>
                  不足分の購入 合計 <strong>{feasibility.totalCost}</strong> Pitz
                  {feasibility.readiness === "SHORT_OF_PITZ" && (
                    <span className="board-order-card__shortage-text--warn">
                      あと {feasibility.totalCost - pitzBalance} Pitz たりません
                    </span>
                  )}
                </>
              )}
            </p>
          )}
          <p className="board-order-card__reward" data-testid="order-card-reward">
            <UiIcon name="coin" size="text" /> 報酬 約 <strong>{card.rewardEstimatePitz}</strong> Pitz
          </p>
        </div>
        {ready ? (
          <button type="button" className="cta-button cta-button--primary board-order-card__cta" onClick={onTakeOrder}>
            <UiIcon name="pizza" size="status" /> この注文を作る
          </button>
        ) : (feasibility.totalCost !== null || feasibility.shortages.some((s) => s.outsideSupply)) && (
          <button type="button" className="cta-button cta-button--secondary board-order-card__cta" onClick={onOpenShop}>
            <UiIcon name="cart" size="status" /> お店で買う
          </button>
        )}
      </div>
    </article>
  );
}

function OrderBoardRankBar({ shopStatus, rankUp }: { shopStatus: ShopReputationStatus; rankUp?: OrderBoardRankUpView | null }) {
  if (rankUp) return <OrderBoardRankUpBar view={rankUp} />;
  const { reputation, rank, nextRank } = shopStatus;
  const remaining = nextRank ? Math.max(0, nextRank.floor - reputation) : 0;
  const span = nextRank ? Math.max(1, nextRank.floor - rank.floor) : 1;
  const progress = nextRank ? Math.max(0, Math.min(1, (reputation - rank.floor) / span)) : 1;
  const percent = Math.round(progress * 100);
  return (
    <footer
      className="order-board__rank-bar"
      data-testid="order-board-rank-bar"
      aria-label={
        nextRank
          ? `次のランクまであと${remaining}、${rank.title}から${nextRank.title}`
          : `最高ランク ${rank.title}`
      }
    >
      <div className="order-board__rank-left">
        <span className="order-board__rank-badge" aria-hidden="true">
          {nextRank ? "↑" : "★"}
        </span>
        <div className="order-board__rank-remaining">
          {nextRank ? (
            <>
              <span className="order-board__rank-remaining-label">次のランクまで</span>
              <strong className="order-board__rank-remaining-value">あと {remaining}</strong>
            </>
          ) : (
            <strong className="order-board__rank-remaining-value">最高ランク</strong>
          )}
        </div>
      </div>
      <div
        className="order-board__rank-track"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        aria-label="次のランクまでの進捗"
      >
        <div className="order-board__rank-fill" style={{ width: `${percent}%` }} />
      </div>
      <div className="order-board__rank-right">
        <UiIcon name="star" size="text" />{" "}
        {nextRank ? `${rank.title} → ${nextRank.title}` : rank.title}
      </div>
    </footer>
  );
}

/** #1002 PR-C (design §6.2): the same bar (same classes and height) with the promotion's wording. */
function OrderBoardRankUpBar({ view }: { view: OrderBoardRankUpView }) {
  return (
    <footer className="order-board__rank-bar" data-testid="order-board-rank-bar" data-rank-up="true" aria-label={view.textJa}>
      <div className="order-board__rank-left">
        <span className="order-board__rank-badge" aria-hidden="true">
          {view.top ? "★" : "↑"}
        </span>
        <div className="order-board__rank-remaining">
          <strong className="order-board__rank-remaining-value order-board__rank-up-text" data-testid="order-board-rank-up-text">
            <IconText text={view.textJa} />
          </strong>
        </div>
      </div>
      <div
        className="order-board__rank-track"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={view.percent}
        aria-label="次のランクまでの進捗"
      >
        <div className="order-board__rank-fill" style={{ width: `${view.percent}%` }} />
      </div>
      <div className="order-board__rank-right">
        <UiIcon name="star" size="text" /> {view.rightJa}
      </div>
    </footer>
  );
}

/**
 * Issue #982 画面3: 注文が 1〜2 件のとき（メニューが 3 品未満）、空いた枠を「メニューが増えると注文が入る」案内で埋める。
 * 表示のみ。枠数は ORDER_BOARD_SIZE から引くだけで、抽選・補充・保存には一切触れない。
 */
function OrderBoardEmptySlot({ index, total }: { index: number; total: number }) {
  const devHint = index === 1;
  return (
    <div className="board-empty-slot" data-testid="order-board-empty-slot" aria-label="空いている注文枠">
      <span className="board-empty-slot__icon" aria-hidden="true">
        <UiIcon name={devHint ? "bulb" : "menu"} size="button" />
      </span>
      {devHint ? (
        <>
          <p className="board-empty-slot__title">メニュー開発でメニューを増やそう</p>
          <p className="board-empty-slot__text">メニューが増えるほど、届く注文の種類も増えます</p>
        </>
      ) : (
        <>
          <p className="board-empty-slot__title">空いている注文枠</p>
          <p className="board-empty-slot__text">
            メニューが {ORDER_BOARD_SIZE} 品以上になると、注文が {ORDER_BOARD_SIZE} 件並びます
          </p>
          {total === 1 && (
            <p className="board-empty-slot__text board-empty-slot__text--sub">
              <UiIcon name="bulb" size="text" /> メニュー開発でメニューを増やそう
            </p>
          )}
        </>
      )}
    </div>
  );
}

export function OrderBoardScreen({
  board,
  inputs,
  shopStatus = null,
  starterRefillWait = null,
  rankUp = null,
  menuSlots = null,
  onTakeOrder,
  onOpenShop,
  onBack,
}: OrderBoardScreenProps) {
  const waitNotice = starterWaitNoticeView(starterRefillWait);
  const cards = (board?.orders ?? [])
    .map((o) => orderBoardCardView(o, inputs, recipeStageOf(o.recipeId)))
    .filter((c): c is OrderCardView => c !== null);
  // 注文が 1 件以上あるときだけ空き枠を出す（0 件は従来どおり何も出さない）。
  // 店の規模 ON では「メニューが少ない」以外（作れない）でも枠が空くので、空き枠の案内は出さない。
  const emptySlots = !menuSlots && cards.length > 0 ? Math.max(0, ORDER_BOARD_SIZE - cards.length) : 0;
  return (
    <div className="order-board-screen" data-testid="order-board">
      <header className="app-header">
        <button type="button" className="app-header__home-button" onClick={onBack}>
          <UiIcon name="home" size="status" /> ホーム
        </button>
        <h1 className="app-header__title"><UiIcon name="receipt" size="status" /> 注文ボード</h1>
        <span className="order-board__balance">
          <UiIcon name="coin" size="text" /> {inputs.pitzBalance}
        </span>
      </header>
      <div className="order-board__body">
        <p className="order-board__lead">どの注文を受ける？ 材料がそろった注文から作れます</p>
        {menuSlots && (
          <button type="button" className="slot-edit-button" data-testid="order-board-edit-menu" onClick={menuSlots.onEdit}>
            {"\u{1F4D6}"} メニュー {menuSlots.selected}/{menuSlots.slots}　入れ替える
          </button>
        )}
        {menuSlots && cards.length === 0 && !waitNotice && (
          <p className="order-board__lead" data-testid="order-board-no-orders" role="status">
            いまは作れる注文がないみたい。市場で材料を買うか、メニューを見直してみてね
          </p>
        )}
        {waitNotice && (
          <section
            className={`order-board__refill-wait${waitNotice.blocked ? " order-board__refill-wait--blocked" : ""}`}
            data-testid="starter-refill-wait"
            data-wait-presentation={STARTER_WAIT_PRESENTATION_VARIANT}
            role="status"
          >
            {waitNotice.title && (
              <p className="order-board__refill-wait-title">
                <IconText text={waitNotice.title} />
              </p>
            )}
            <p className="order-board__refill-wait-text">
              <IconText text={waitNotice.text} />
            </p>
            <button
              type="button"
              className="order-board__refill-wait-market"
              data-testid="starter-refill-wait-market"
              onClick={() => onOpenShop(waitNotice.marketIngredientIds)}
            >
              <IconText text={waitNotice.marketLinkLabel} />
            </button>
          </section>
        )}
        <div
          className={`order-board__cards${emptySlots > 0 ? " order-board__cards--partial" : ""}`}
          data-card-count={cards.length}
        >
          {cards.map((card) => (
            <OrderCard
              key={card.order.id}
              card={card}
              pitzBalance={inputs.pitzBalance}
              onTakeOrder={() => onTakeOrder(card.order.id)}
              onOpenShop={() => onOpenShop(card.feasibility.shortages.map((s) => s.ingredientId))}
            />
          ))}
          {Array.from({ length: emptySlots }, (_, i) => (
            <OrderBoardEmptySlot key={`empty-${i}`} index={i} total={emptySlots} />
          ))}
        </div>
      </div>
      {shopStatus && <OrderBoardRankBar shopStatus={shopStatus} rankUp={rankUp} />}
    </div>
  );
}
