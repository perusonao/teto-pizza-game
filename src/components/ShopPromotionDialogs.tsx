import { useEffect, useRef } from "react";
import type { StageOpeningView } from "../logic/progression/shopStageView";
import { rankLabel } from "../logic/progression/shopRank";
import { rankUpConfirmJa, shopRankOfLevel } from "../state/rankUpView";
import type { ShopExpansionNotice } from "../state/gameReducer";
import { UiIcon } from "./UiIcon";
import { useModalEscape } from "./modalDismiss";
import { t } from "../i18n";

/** Siblings of the overlay (and of its ancestors) take no focus or taps while the confirm is open (as DeclineConfirmDialog). */
function makeOutsideInert(el: HTMLElement): () => void {
  const touched: Element[] = [];
  for (let node: HTMLElement | null = el; node && node !== document.body; node = node.parentElement) {
    const parent: HTMLElement | null = node.parentElement;
    if (!parent) break;
    for (const sibling of Array.from(parent.children) as Element[]) {
      if (sibling === node || sibling.hasAttribute("inert")) continue;
      sibling.setAttribute("inert", "");
      touched.push(sibling);
    }
  }
  return () => touched.forEach((element) => element.removeAttribute("inert"));
}

/**
 * #1002 PR-C (docs/design/TETO_RANK-UP-CONDITIONS_1.0_DESIGN_2026-12-09.md §6.3): the home's promotion dialogs while the promotion is
 * active -- the confirm (「拡張費 800 Pitz を払って、職人（人気店）に昇格しますか？」［昇格する］［やめる］) and, after the verified
 * commit, the promotion modal listing what the opened stage brought. The list is RESULT's stage-opening list (same markup and classes,
 * `result-stage-opening`), moved here from RESULT (§6.4). Display only: App owns the commit (`runShopExpansion`) and the state.
 */

export function StageOpeningList({
  stageOpening,
  bonusPitz,
  reputationGained,
}: {
  stageOpening: StageOpeningView;
  bonusPitz: number;
  reputationGained: number;
}) {
  return (
    <ul className="result-stage-opening" data-testid="shop-promotion-stage-opening">
      {(stageOpening.newRecipeCount > 0 || stageOpening.waitingRecipeCount > 0) && (
        <li className="result-stage-opening__item" data-stage-opening="recipes">
          <UiIcon name="pizza" size="text" /> {t("shopPromotion.newRecipesLead")}<strong>{t("shopPromotion.itemCount", { n: stageOpening.newRecipeCount })}</strong>
          {stageOpening.waitingRecipeCount > 0 && (
            <span className="result-stage-opening__waiting" data-stage-opening="waiting">
              {t("shopPromotion.waitingLead")}<strong>{t("shopPromotion.itemCount", { n: stageOpening.waitingRecipeCount })}</strong>{t("shopPromotion.waitingTail")}
              {stageOpening.waitingArrivalReputations.length > 0 &&
                t("shopPromotion.waitingArrival", { reputations: stageOpening.waitingArrivalReputations.join(t("shopPromotion.separator")) })}
            </span>
          )}
        </li>
      )}
      {stageOpening.materialNamesJa.length > 0 && (
        <li className="result-stage-opening__item" data-stage-opening="materials">
          <UiIcon name="basket" size="text" /> {t("shopPromotion.materialsArrived", { names: stageOpening.materialNamesJa.join(t("shopPromotion.separator")) })}
        </li>
      )}
      {stageOpening.enteredRecipeNamesJa.length > 0 && (
        <li className="result-stage-opening__item" data-stage-opening="entered">
          <UiIcon name="menu" size="text" /> {t("shopPromotion.entered", { names: stageOpening.enteredRecipeNamesJa.join(t("shopPromotion.separator")) })}
          {bonusPitz > 0 && (
            <span className="result-stage-opening__bonus">
              {t("shopPromotion.enteredBonus", { pitz: bonusPitz, reputation: reputationGained })}
            </span>
          )}
        </li>
      )}
    </ul>
  );
}

export function ShopPromotionConfirmDialog({
  targetRank,
  fee,
  busy,
  onConfirm,
  onCancel,
}: {
  targetRank: number;
  fee: number;
  busy: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const rootRef = useRef<HTMLDivElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const cancelLatestRef = useRef({ busy, onCancel });
  useEffect(() => {
    cancelLatestRef.current = { busy, onCancel };
  });

  // Focus starts on 「やめる」, the screen behind is inert, Escape is 「やめる」 (not while the payment runs), and closing
  // returns focus to the button that opened the confirm.
  useEffect(() => {
    const previouslyFocused = document.activeElement;
    const root = rootRef.current;
    const undoInert = root ? makeOutsideInert(root) : () => {};
    cancelRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      event.preventDefault();
      if (!cancelLatestRef.current.busy) cancelLatestRef.current.onCancel();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      undoInert();
      const active = document.activeElement;
      const lost = !active || active === document.body || (root !== null && root.contains(active));
      if (lost && previouslyFocused instanceof HTMLElement && previouslyFocused.isConnected) previouslyFocused.focus();
    };
  }, []);

  return (
    <div ref={rootRef} className="settings-reset-confirm shop-promotion" data-testid="shop-promotion-confirm" data-modal-kind="confirm">
      <div className="settings-reset-confirm__panel" role="dialog" aria-modal="true" aria-labelledby="shop-promotion-confirm-title">
        <h2 id="shop-promotion-confirm-title" className="settings-reset-confirm__title">
          <UiIcon name="home" size="text" /> {t("shopPromotion.expandTitle")}
        </h2>
        <p className="settings-reset-confirm__body">{rankUpConfirmJa(targetRank, fee)}</p>
        <div className="settings-reset-confirm__actions">
          <button ref={cancelRef} type="button" className="settings-reset-confirm__cancel" onClick={onCancel} disabled={busy}>
            {t("shopPromotion.cancel")}
          </button>
          <button
            type="button"
            className="settings-reset-confirm__confirm"
            data-testid="shop-promotion-confirm-ok"
            onClick={onConfirm}
            disabled={busy}
          >
            {busy ? t("shopPromotion.processing") : t("shopPromotion.promote")}
          </button>
        </div>
      </div>
    </div>
  );
}

/**
 * 店の規模 P4（§3.1・§4.2 (a)・§4.9 (3)）: 昇格の知らせに足す「枠が増えた」と「開店祝い」。`shopScaleEnabled` が OFF のときは
 * 通知にどちらも無く、何も出さない。「見直す」から、メニュー（注文ボード）・仕入れ（市場）の選択画面を開ける。
 */
export function ShopScaleExpansionExtras({
  notice,
  onReview,
}: {
  notice: Pick<ShopExpansionNotice, "openingGrant" | "slotGain">;
  onReview?: (kind: "menu" | "supply") => void;
}) {
  const { openingGrant, slotGain } = notice;
  if (!openingGrant && !slotGain) return null;
  return (
    <div className="shop-promotion__scale" data-testid="shop-promotion-scale">
      {slotGain && (
        <ul className="result-stage-opening" data-testid="shop-promotion-slots">
          <li className="result-stage-opening__item" data-stage-opening="menu-slots">
            <UiIcon name="menu" size="text" /> {t("shopPromotion.menuLead")} <strong>{t("shopPromotion.menuFromTo", { from: slotGain.menu.from, to: slotGain.menu.to })}</strong> {t("shopPromotion.suffix")}
            {onReview && (
              <button type="button" className="shop-promotion__review" data-testid="shop-promotion-review-menu" onClick={() => onReview("menu")}>
                {t("shopPromotion.review")}
              </button>
            )}
          </li>
          <li className="result-stage-opening__item" data-stage-opening="supply-slots">
            <UiIcon name="basket" size="text" /> {t("shopPromotion.supplyLead")} <strong>{t("shopPromotion.supplyFromTo", { from: slotGain.supply.from, to: slotGain.supply.to })}</strong> {t("shopPromotion.suffix")}
            {onReview && (
              <button type="button" className="shop-promotion__review" data-testid="shop-promotion-review-supply" onClick={() => onReview("supply")}>
                {t("shopPromotion.review")}
              </button>
            )}
          </li>
        </ul>
      )}
      {openingGrant && openingGrant.items.length > 0 && (
        <p className="shop-promotion__grant" data-testid="shop-promotion-grant">
          <UiIcon name="sparkle" size="text" /> {t("shopPromotion.grant", { kinds: openingGrant.items.length, pizzas: openingGrant.pizzas })}
        </p>
      )}
    </div>
  );
}

export function ShopPromotionDialog({
  targetRank,
  stageOpening,
  bonusPitz,
  reputationGained,
  scale,
  onReview,
  onClose,
}: {
  targetRank: number;
  stageOpening: StageOpeningView | null;
  bonusPitz: number;
  reputationGained: number;
  scale?: Pick<ShopExpansionNotice, "openingGrant" | "slotGain">;
  onReview?: (kind: "menu" | "supply") => void;
  onClose: () => void;
}) {
  const buttonRef = useRef<HTMLButtonElement>(null);
  useEffect(() => buttonRef.current?.focus(), []);
  // An info dialog closes on Escape like the others (Refs #1002 / #1221). Promotion is already committed, so nothing is lost.
  useModalEscape(onClose);
  return (
    <div className="settings-reset-confirm shop-promotion" data-testid="shop-promotion-dialog" data-modal-kind="info">
      <div className="settings-reset-confirm__panel" role="dialog" aria-modal="true" aria-labelledby="shop-promotion-title">
        <h2 id="shop-promotion-title" className="settings-reset-confirm__title shop-promotion__title">
          <UiIcon name="sparkle" size="text" /> {t("result.rankUp.promotedDone", { rank: rankLabel(shopRankOfLevel(targetRank)) })}
        </h2>
        {stageOpening && <StageOpeningList stageOpening={stageOpening} bonusPitz={bonusPitz} reputationGained={reputationGained} />}
        {scale && <ShopScaleExpansionExtras notice={scale} onReview={onReview} />}
        <button ref={buttonRef} type="button" className="cta-button cta-button--primary shop-promotion__ok" onClick={onClose}>
          OK
        </button>
      </div>
    </div>
  );
}
