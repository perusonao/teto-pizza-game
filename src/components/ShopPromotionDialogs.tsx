import { useEffect, useRef } from "react";
import type { StageOpeningView } from "../logic/progression/shopStageView";
import { rankLabel } from "../logic/progression/shopRank";
import { rankUpConfirmJa, shopRankOfLevel } from "../state/rankUpView";
import type { ShopExpansionNotice } from "../state/gameReducer";
import { UiIcon } from "./UiIcon";
import { t } from "../i18n";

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
  return (
    <div className="settings-reset-confirm shop-promotion" data-testid="shop-promotion-confirm" data-modal-kind="confirm">
      <div className="settings-reset-confirm__panel" role="dialog" aria-modal="true" aria-labelledby="shop-promotion-confirm-title">
        <h2 id="shop-promotion-confirm-title" className="settings-reset-confirm__title">
          <UiIcon name="home" size="text" /> {t("shopPromotion.expandTitle")}
        </h2>
        <p className="settings-reset-confirm__body">{rankUpConfirmJa(targetRank, fee)}</p>
        <div className="settings-reset-confirm__actions">
          <button type="button" className="settings-reset-confirm__cancel" autoFocus onClick={onCancel} disabled={busy}>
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
