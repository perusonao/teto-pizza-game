import { useEffect, useState } from "react";
import { t } from "../i18n";
import { PizzaThumbnail } from "../components/PizzaThumbnail";
import { activeShopCatalog, catalogChapterOf } from "../logic/progression/shopProgression";
import { getCookingProfile, postBakeSteps } from "../data/cookingProfiles";
import { resolveRequestedSliceCount } from "../logic/cut/types";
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
import {
  boardCardRegularView,
  boardDeclineView,
  declineConfirmMessageJa,
  declineUnavailableMessageJa,
  requestCardLineJa,
  requestRewardLabelJa,
  type BoardCardRegularView,
  type BoardDeclineView,
} from "../state/regularsView";
import { RegularsDebugPanel } from "../components/RegularsDebugPanel";
import type { RegularsSaveState } from "../state/save/regularsSave";
import { AdvancedOrdersDebugPanel } from "../components/AdvancedOrdersDebugPanel";
import type { AdvancedOrdersSaveState } from "../state/save/advancedOrdersSave";
import { ADVANCED_DOWNGRADE_LABEL_JA, advancedCardView, type AdvancedCardView } from "../state/advancedOrdersView";
import type { StarterRefillWaitInfo } from "../state/starterPantry";
import { STARTER_WAIT_PRESENTATION_VARIANT, starterWaitNoticeView } from "../logic/starterWaitPresentation";
import type { RegularsBookView } from "../state/regularsBook";
import { orderCustomerArtFor } from "./orderCustomerArt";
import { RegularsBookScreen } from "./RegularsBookScreen";
import { DeclineConfirmDialog } from "./DeclineConfirmDialog";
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
  /** 常連 1.0 PR-3（設計書 §5.1・§5.2）: 常連が有効なとき（`state.regulars` がある）だけ渡す。ハートの段階・リクエストのカード・「断る」を
   *  出す。省略（フラグ OFF）なら従来どおり何も増えない。 */
  regulars?: RegularsSaveState | null;
  /** 上級注文 1.0 PR-3（設計書 §9.1）: 上級が有効なとき（`state.advancedOrders` がある）だけ渡す。印のある注文のカードにリボン・上級の行・
   *  「普通に作る」を出す。省略（フラグ OFF）なら従来どおり何も増えない。 */
  advancedOrders?: AdvancedOrdersSaveState | null;
  /** 「普通に作る」（印だけ外す。調理前・何回でも）。`advancedOrders` があるときだけ呼ばれる。 */
  onDowngradeAdvanced?: (orderId: string) => void;
  /** 常連 1.0 PR-4（設計書 §5.4・D-9）: 常連帳。渡されたとき（常連が有効）だけ、見出しに「常連帳」ボタンを出し、押すと常連帳（1 画面）に切り替える。
   *  省略（フラグ OFF）なら従来どおり何も増えない。 */
  regularsBook?: RegularsBookView | null;
  /** 常連帳を開いているか（省略時はこの画面が持つ）。 */
  bookOpen?: boolean;
  onBookOpenChange?: (open: boolean) => void;
  /** 「断る」を確定したとき（確認ダイアログの後）。`regulars` があるときだけ呼ばれる。 */
  onDeclineOrder?: (orderId: string) => void;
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

function Hearts({ view }: { view: BoardCardRegularView }) {
  if (view.firstTime) {
    return (
      <span className="board-order-card__hearts board-order-card__hearts--first" data-testid="order-card-hearts" data-hearts="0" aria-label={t("orderBoard.hearts.firstAria")}>
        {t("orderBoard.hearts.first")}
      </span>
    );
  }
  const total = 4;
  const filled = Math.max(0, Math.min(total, view.hearts));
  return (
    <span className="board-order-card__hearts" data-testid="order-card-hearts" data-hearts={view.hearts} aria-label={t("orderBoard.hearts.aria", { n: view.hearts })}>
      {Array.from({ length: total }, (_, i) => (
        <UiIcon key={i} name={i < filled ? "heart" : "heartEmpty"} size="text" />
      ))}
    </span>
  );
}

function OrderCard({
  card,
  pitzBalance,
  regular,
  decline,
  advanced,
  onTakeOrder,
  onOpenShop,
  onDecline,
  onDowngrade,
}: {
  card: OrderCardView;
  pitzBalance: number;
  /** 常連が有効なときだけ渡る。 */
  regular?: BoardCardRegularView | null;
  decline?: BoardDeclineView | null;
  /** 上級が有効で、この注文に印があるときだけ渡る（リクエストのカードには渡さない: A-15 排他）。 */
  advanced?: AdvancedCardView | null;
  onTakeOrder: () => void;
  onOpenShop: () => void;
  onDecline?: () => void;
  onDowngrade?: () => void;
}) {
  const { recipe, feasibility, order } = card;
  const isRequest = !!regular && regular.requestLine !== null;
  // 上級（設計書 §9.1・A-14・A-15）: 条件行を上級の行に置き換える。常連リクエストとは排他（リクエストが先）。
  const adv = !isRequest ? (advanced ?? null) : null;
  const declineOff = !!decline && !isRequest && !decline.canDeclineOrder;
  const stageTitle = rankAtFloor(REPUTATION_TABLE.chapterFloors[card.recipeStage - 1] ?? 0).title;
  const ready = feasibility.readiness === "READY";
  const customer = orderCustomerArtFor(recipe.id);
  const cookingProfile = getCookingProfile(recipe.id);
  const cutSlices = postBakeSteps(cookingProfile).includes("CUT")
    ? resolveRequestedSliceCount(cookingProfile.cutConfig)
    : null;
  return (
    <article
      className={`board-order-card${ready ? "" : " board-order-card--short"}${isRequest ? " board-order-card--request" : ""}${adv ? " board-order-card--advanced" : ""}`}
      data-testid="order-card"
      data-request={isRequest ? "true" : undefined}
      data-advanced={adv ? adv.kind : undefined}
      data-order-id={order.id}
      data-recipe-id={recipe.id}
      data-readiness={feasibility.readiness}
      aria-label={`${isRequest ? t("orderBoard.card.ariaRequest", { name: recipe.nameJa }) : adv ? t("orderBoard.card.ariaAdvanced", { name: recipe.nameJa, ribbon: adv.ribbonJa }) : t("orderBoard.card.ariaNormal", { name: recipe.nameJa })}${ready ? "" : t("orderBoard.card.ariaShortSuffix")}`}
    >
      {isRequest && (
        <span className="board-order-card__ribbon" data-testid="order-card-request-ribbon">
          {t("orderBoard.card.requestRibbon")}
        </span>
      )}
      {adv && (
        <span className="board-order-card__ribbon board-order-card__ribbon--advanced" data-testid="order-card-advanced-ribbon">
          {adv.ribbonJa}
        </span>
      )}
      <div className="board-order-card__head">
        <PizzaThumbnail recipe={recipe} />
        <div className="board-order-card__title">
          <p className="board-order-card__name">{recipe.nameJa}</p>
          <div className="board-order-card__stage-row">
            <p className="board-order-card__stage">{t("orderBoard.card.stage", { title: stageTitle })}</p>
            {cutSlices !== null && (
              <span className="board-order-card__cut-badge" data-testid="order-card-cut-badge">
                {t("orderBoard.card.cutBadge", { slices: cutSlices })}
              </span>
            )}
          </div>
        </div>
        {adv && onDowngrade ? (
          // §9.1: 右上は「普通に作る」を優先する（1 枚に小さなボタンを 2 つ並べない）。「断る」は普通に戻した後のカードで使う。
          <div className="board-order-card__side">
            <button
              type="button"
              className="board-order-card__decline board-order-card__downgrade"
              data-testid="order-card-downgrade"
              onClick={onDowngrade}
            >
              {ADVANCED_DOWNGRADE_LABEL_JA}
            </button>
            {regular && <Hearts view={regular} />}
          </div>
        ) : (
          regular && decline && onDecline && (
          <div className="board-order-card__side">
            <button
              type="button"
              className={`board-order-card__decline${declineOff ? " board-order-card__decline--off" : ""}`}
              data-testid="order-card-decline"
              aria-disabled={declineOff ? "true" : undefined}
              onClick={onDecline}
            >
              {t("orderBoard.card.decline")}
            </button>
            <Hearts view={regular} />
          </div>
          )
        )}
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
        <p className="board-order-card__line" data-testid="order-card-line">
          {t("orderBoard.card.customerLine", {
            line: isRequest && regular ? requestCardLineJa(regular.customerKey, regular.requestLine ?? 0, recipe.nameJa) : adv ? adv.customerLineJa : card.lineJa,
          })}
        </p>
      </div>

      <ul className="board-order-card__ingredients" aria-label={t("orderBoard.card.ingredientsAria")}>
        {card.ingredients.map((ing) => (
          <li
            key={ing.ingredientId}
            className={`board-order-card__ingredient board-order-card__ingredient--${ing.ok ? "ok" : "short"}`}
            data-ingredient-id={ing.ingredientId}
          >
            <span className="board-order-card__ingredient-mark" aria-hidden="true">
              <UiIcon name={ing.ok ? "check" : "cross"} size="text" />
            </span>{" "}
            {ing.nameJa}
            {ing.ok ? (
              <span className="board-order-card__stock">
                {ing.unlimited ? t("orderBoard.card.needOnly", { need: ing.need }) : t("orderBoard.card.stock", { have: ing.have ?? "", need: ing.need })}
              </span>
            ) : (
              <span className="board-order-card__stock">{(ing.have ?? 0) > 0 ? t("orderBoard.card.shortPartial", { need: ing.need, n: ing.need - (ing.have ?? 0) }) : t("orderBoard.card.short", { n: ing.need })}</span>
            )}
          </li>
        ))}
      </ul>

      {card.conditionLabelJa && isRequest && (
        <p className="board-order-card__condition board-order-card__condition--request" data-testid="order-card-condition">
          <IconText text={t("orderBoard.card.request", { label: card.conditionLabelJa })} size="text" />
          <span className="board-order-card__condition-bonus">
            <IconText text={t("orderBoard.card.note", { text: requestRewardLabelJa(card.recipeStage) })} size="text" />
          </span>
        </p>
      )}
      {adv && (
        <p className="board-order-card__condition board-order-card__condition--advanced" data-testid="order-card-advanced-rule">
          <UiIcon name="gradCap" size="text" /> {adv.ruleJa}
          <span className="board-order-card__condition-bonus">{t("orderBoard.card.note", { text: adv.bonusHintJa })}</span>
        </p>
      )}
      {card.conditionLabelJa && !isRequest && !adv && (
        <p className="board-order-card__condition" data-testid="order-card-condition">
          <UiIcon name="target" size="text" /> {t("orderBoard.card.condition", { label: card.conditionLabelJa })}
          <span className="board-order-card__condition-bonus">{t("orderBoard.card.conditionBonus", { pitz: card.conditionBonusPitz })}</span>
        </p>
      )}

      <div className="board-order-card__footer" data-testid={ready ? undefined : "order-card-shortage"}>
        <div className="board-order-card__footer-info">
          {!ready && (
            <p className="board-order-card__shortage-text">
              {feasibility.totalCost === null ? (
                feasibility.shortages.some((s) => s.outsideSupply) ? (
                  t("orderBoard.card.shortageOutsideSupply")
                ) : (
                  t("orderBoard.card.shortageNotStocked")
                )
              ) : (
                <>
                  {t("orderBoard.card.purchasePrefix")}<strong>{feasibility.totalCost}</strong> Pitz
                  {feasibility.readiness === "SHORT_OF_PITZ" && (
                    <span className="board-order-card__shortage-text--warn">
                      {t("orderBoard.card.pitzShort", { n: feasibility.totalCost - pitzBalance })}
                    </span>
                  )}
                </>
              )}
            </p>
          )}
          <p className={`board-order-card__reward${adv ? " board-order-card__reward--advanced" : ""}`} data-testid="order-card-reward">
            <UiIcon name="coin" size="text" /> {t("orderBoard.card.reward")} <strong>{card.rewardEstimatePitz}</strong> Pitz
            {adv && (
              <span className="board-order-card__reward-bonus" data-testid="order-card-reward-bonus">
                {adv.rewardBonusJa}
              </span>
            )}
          </p>
        </div>
        {ready ? (
          <button type="button" className="cta-button cta-button--primary board-order-card__cta" onClick={onTakeOrder}>
            <UiIcon name="pizza" size="status" /> {isRequest ? t("orderBoard.card.takeRequest") : t("orderBoard.card.takeOrder")}
          </button>
        ) : (feasibility.totalCost !== null || feasibility.shortages.some((s) => s.outsideSupply)) && (
          <button type="button" className="cta-button cta-button--secondary board-order-card__cta" onClick={onOpenShop}>
            <UiIcon name="cart" size="status" /> {t("orderBoard.card.buy")}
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
          ? t("orderBoard.rank.ariaNext", { remaining, from: rank.title, to: nextRank.title })
          : t("orderBoard.rank.ariaMax", { title: rank.title })
      }
    >
      <div className="order-board__rank-left">
        <span className="order-board__rank-badge" aria-hidden="true">
          <UiIcon name={nextRank ? "arrowUp" : "star"} size="text" />
        </span>
        <div className="order-board__rank-remaining">
          {nextRank ? (
            <>
              <span className="order-board__rank-remaining-label">{t("orderBoard.rank.nextLabel")}</span>
              <strong className="order-board__rank-remaining-value">{t("orderBoard.rank.remaining", { n: remaining })}</strong>
            </>
          ) : (
            <strong className="order-board__rank-remaining-value">{t("orderBoard.rank.max")}</strong>
          )}
        </div>
      </div>
      <div
        className="order-board__rank-track"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        aria-label={t("orderBoard.rank.progressAria")}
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
          <UiIcon name={view.top ? "star" : "arrowUp"} size="text" />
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
        aria-label={t("orderBoard.rank.progressAria")}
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
    <div className="board-empty-slot" data-testid="order-board-empty-slot" aria-label={t("orderBoard.emptySlot.aria")}>
      <span className="board-empty-slot__icon" aria-hidden="true">
        <UiIcon name={devHint ? "bulb" : "menu"} size="button" />
      </span>
      {devHint ? (
        <>
          <p className="board-empty-slot__title">{t("orderBoard.emptySlot.devTitle")}</p>
          <p className="board-empty-slot__text">{t("orderBoard.emptySlot.devText")}</p>
        </>
      ) : (
        <>
          <p className="board-empty-slot__title">{t("orderBoard.emptySlot.title")}</p>
          <p className="board-empty-slot__text">
            {t("orderBoard.emptySlot.text", { n: ORDER_BOARD_SIZE })}
          </p>
          {total === 1 && (
            <p className="board-empty-slot__text board-empty-slot__text--sub">
              <UiIcon name="bulb" size="text" /> {t("orderBoard.emptySlot.sub")}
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
  regulars = null,
  advancedOrders = null,
  onDowngradeAdvanced,
  regularsBook = null,
  bookOpen: controlledBookOpen,
  onBookOpenChange,
  onDeclineOrder,
  menuSlots = null,
  onTakeOrder,
  onOpenShop,
  onBack,
}: OrderBoardScreenProps) {
  // 常連 1.0 PR-3: 「断る」の確認ダイアログ（D-20）と、権利が無いときの案内（トースト）。どちらも画面の高さを変えない（重ねて出す）。
  const [declineTargetId, setDeclineTargetId] = useState<string | null>(null);
  // 同じ文面でも押すたびに新しい object にして、表示時間を数え直す（#1221）。
  const [notice, setNotice] = useState<{ text: string } | null>(null);
  const [localBookOpen, setLocalBookOpen] = useState(false);
  // App holds it (#1221: browser Back closes the book); a screen rendered on its own keeps it here.
  const bookOpen = controlledBookOpen ?? localBookOpen;
  const setBookOpen = onBookOpenChange ?? setLocalBookOpen;
  useEffect(() => {
    if (notice === null) return undefined;
    const t = window.setTimeout(() => setNotice(null), 3200);
    return () => window.clearTimeout(t);
  }, [notice]);
  const declineView = regulars ? boardDeclineView(regulars) : null;
  const waitNotice = starterWaitNoticeView(starterRefillWait);
  const cards = (board?.orders ?? [])
    .map((o) => orderBoardCardView(o, inputs, recipeStageOf(o.recipeId)))
    .filter((c): c is OrderCardView => c !== null);
  // 注文が 1 件以上あるときだけ空き枠を出す（0 件は従来どおり何も出さない）。
  const regularViews = new Map<string, BoardCardRegularView | null>(
    regulars ? cards.map((c) => [c.order.id, boardCardRegularView(regulars, c.order.id, c.order.recipeId)] as const) : [],
  );
  const declineTarget = declineTargetId !== null ? (cards.find((c) => c.order.id === declineTargetId) ?? null) : null;
  const declineTargetRegular = declineTarget ? (regularViews.get(declineTarget.order.id) ?? null) : null;
  const requestDecline = (card: OrderCardView) => {
    const view = regularViews.get(card.order.id) ?? null;
    const isRequest = !!view && view.requestLine !== null;
    if (declineView && !isRequest && !declineView.canDeclineOrder) {
      setNotice({ text: declineUnavailableMessageJa(declineView.ordersUntil) });
      return;
    }
    setDeclineTargetId(card.order.id);
  };
  // 店の規模 ON では「メニューが少ない」以外（作れない）でも枠が空くので、空き枠の案内は出さない。
  const emptySlots = !menuSlots && cards.length > 0 ? Math.max(0, ORDER_BOARD_SIZE - cards.length) : 0;
  if (bookOpen && regularsBook) {
    return <RegularsBookScreen view={regularsBook} pitzBalance={inputs.pitzBalance} onBack={() => setBookOpen(false)} />;
  }
  return (
    <div className="order-board-screen" data-testid="order-board">
      <header className={`app-header${regularsBook ? " app-header--with-book" : ""}`}>
        <button type="button" className="app-header__home-button" onClick={onBack}>
          <UiIcon name="home" size="status" /> {t("orderBoard.header.home")}
        </button>
        <h1 className="app-header__title"><UiIcon name="receipt" size="status" /> {t("orderBoard.header.title")}</h1>
        <span className="order-board__header-end">
          {regularsBook && (
            <button type="button" className="order-board__book-button" data-testid="order-board-open-book" aria-label={t("orderBoard.header.book")} onClick={() => setBookOpen(true)}>
              <UiIcon name="regulars" size="text" />
              <span className="order-board__book-label" aria-hidden="true">
                {" "}
                {t("orderBoard.header.book")}
              </span>
            </button>
          )}
          <span className="order-board__balance">
            <UiIcon name="coin" size="text" /> {inputs.pitzBalance}
          </span>
        </span>
      </header>
      <div className="order-board__body">
        {declineView ? (
          // 常連が有効なとき: 行の高さは変えず（1 行のまま）、右端に「断れる：N」を置く。文は 1 行に収まる短さにしてある。
          <p className="order-board__lead order-board__lead--regulars">
            <span>{t("orderBoard.lead.regulars")}</span>
            <span className="order-board__decline-charges" data-testid="order-board-decline-charges">
              {t("orderBoard.lead.declineCharges", { n: declineView.charges })}
            </span>
          </p>
        ) : (
          <p className="order-board__lead">{t("orderBoard.lead.plain")}</p>
        )}
        {menuSlots && (
          <button type="button" className="slot-edit-button" data-testid="order-board-edit-menu" onClick={menuSlots.onEdit}>
            <UiIcon name="menu" size="text" /> {t("orderBoard.lead.menuSlots", { selected: menuSlots.selected, slots: menuSlots.slots })}
          </button>
        )}
        {menuSlots && cards.length === 0 && !waitNotice && (
          <p className="order-board__lead" data-testid="order-board-no-orders" role="status">
            {t("orderBoard.lead.noOrders")}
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
              regular={regularViews.get(card.order.id) ?? null}
              decline={declineView}
              advanced={advancedCardView(advancedOrders, card.order.id, card.recipeStage)}
              onDowngrade={onDowngradeAdvanced ? () => onDowngradeAdvanced(card.order.id) : undefined}
              onTakeOrder={() => onTakeOrder(card.order.id)}
              onOpenShop={() => onOpenShop(card.feasibility.shortages.map((s) => s.ingredientId))}
              onDecline={onDeclineOrder ? () => requestDecline(card) : undefined}
            />
          ))}
          {Array.from({ length: emptySlots }, (_, i) => (
            <OrderBoardEmptySlot key={`empty-${i}`} index={i} total={emptySlots} />
          ))}
        </div>
      </div>
      {shopStatus && <OrderBoardRankBar shopStatus={shopStatus} rankUp={rankUp} />}
      <RegularsDebugPanel regulars={regulars} />
      <AdvancedOrdersDebugPanel advancedOrders={advancedOrders} />
      {notice !== null && (
        <p className="order-board__toast" data-testid="order-board-toast" role="status">
          {notice.text}
        </p>
      )}
      {declineTarget && onDeclineOrder && (
        <DeclineConfirmDialog
          messageJa={declineConfirmMessageJa({
            isRequest: !!declineTargetRegular && declineTargetRegular.requestLine !== null,
            customerNameJa: orderCustomerArtFor(declineTarget.recipe.id).nameJa,
          })}
          onCancel={() => setDeclineTargetId(null)}
          onConfirm={() => {
            const id = declineTarget.order.id;
            setDeclineTargetId(null);
            onDeclineOrder(id);
          }}
        />
      )}
    </div>
  );
}
