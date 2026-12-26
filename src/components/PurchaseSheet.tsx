import { useEffect, useRef, useState } from "react";
import {
  applyPurchaseOutcome,
  applyRestoreOutcome,
  priceLabelFor,
  type PurchaseStore,
  type StoreProduct,
} from "../state/purchase/store";
import type { PurchaseAutoPrompt } from "../state/purchase/purchaseView";
import { isBackdropTap, useModalEscape } from "./modalDismiss";
import { IconText } from "./IconText";
import { ModalCloseButton } from "./ModalSheet";
import { t } from "../i18n";
import "./PurchaseSheet.css";

/**
 * 本編購入 1.0 PR-4（docs/design/TETO_PURCHASE_1.0_DESIGN_2026-12-14.md §7、D-5・D-7・D-8）: 購入画面。
 *
 * - 価格はストアが返す文字列を出し、日本のストアのときだけ「（税込）」を付ける（`priceLabelFor`）。「1,000円」を固定で書かない。
 * - 主ボタンで購入、副ボタンで復元。結果は権利の控えに書き（`applyPurchaseOutcome`・`applyRestoreOutcome`）、権利が付いたら
 *   `onEntitlementGranted` で App に知らせる（App が判定を読み直し、HOME の精算で判明済みレシピをメニューへ入れる）。
 * - 買えない環境（Web）では、価格と購入ボタンの代わりに「本編はアプリで購入できます」を出す（D-6）。
 * - 手続き中は閉じられない（結果を取りこぼさないため）。それ以外は × ・背景・Esc・「またあとで」で閉じる。
 */

export interface PurchaseSheetProps {
  store: PurchaseStore;
  /** 買ったらすぐメニューに入る判明済みレシピの数（0 なら行を出さない）。 */
  waitingCount: number;
  /** すでに本編を持っている（入口が開いたまま権利が付いた・古い画面など）。購入ボタンは出さず、お礼だけを出す。 */
  owned?: boolean;
  /** 自動表示のときの一言（D-8）。手動の入口からは null。 */
  autoPrompt: PurchaseAutoPrompt | null;
  /** 権利が付いた（購入・復元）。 */
  onEntitlementGranted: () => void;
  onClose: () => void;
  /** 控えを書く時刻（テスト用）。 */
  now?: () => Date;
}

type ProductState = { kind: "loading" } | { kind: "ready"; product: StoreProduct } | { kind: "unavailable" };

type Status =
  | { kind: "idle" }
  | { kind: "busy"; message: string }
  | { kind: "message"; message: string; tone: "info" | "error" }
  | { kind: "done"; message: string };

function storeNameOf(store: PurchaseStore): string {
  return store.platform === "android" ? t("purchase.sheet.storeAndroid") : t("purchase.sheet.storeIos");
}

export function PurchaseSheet({ store, waitingCount, owned = false, autoPrompt, onEntitlementGranted, onClose, now = () => new Date() }: PurchaseSheetProps) {
  const [product, setProduct] = useState<ProductState>({ kind: "loading" });
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const busy = status.kind === "busy";
  const failureMessage = (reason: string, fallbackKey: "purchase.status.failed" | "purchase.status.restoreFailed") =>
    reason === "not-allowed" ? t("purchase.status.notAllowed") : t(fallbackKey);
  const okRef = useRef<HTMLButtonElement>(null);
  const inFlightRef = useRef(false);
  const mountedRef = useRef(true);
  const storeName = storeNameOf(store);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (!store.canPurchase) return;
    let live = true;
    store
      .getProduct()
      .then((p) => {
        if (live) setProduct(p ? { kind: "ready", product: p } : { kind: "unavailable" });
      })
      .catch(() => {
        if (live) setProduct({ kind: "unavailable" });
      });
    return () => {
      live = false;
    };
  }, [store]);

  useEffect(() => {
    if (status.kind === "done") okRef.current?.focus();
  }, [status.kind]);

  const close = () => {
    if (!busy && !inFlightRef.current) onClose();
  };
  useModalEscape(close);

  async function handleBuy() {
    if (busy || inFlightRef.current || product.kind !== "ready") return;
    inFlightRef.current = true;
    setStatus({ kind: "busy", message: t("purchase.status.processing") });
    try {
      let outcome;
      try {
        outcome = await store.purchase();
      } catch {
        outcome = { kind: "failed", reason: "unknown" } as const;
      }
      switch (outcome.kind) {
        case "purchased":
          applyPurchaseOutcome(outcome, now());
          if (outcome.entitlement.fullGame) onEntitlementGranted();
          if (mountedRef.current) setStatus({ kind: "done", message: t("purchase.status.purchased") });
          return;
        case "pending":
          if (mountedRef.current) setStatus({ kind: "message", message: t("purchase.status.pending"), tone: "info" });
          return;
        case "cancelled":
          if (mountedRef.current) setStatus({ kind: "message", message: t("purchase.status.cancelled"), tone: "info" });
          return;
        case "failed":
          if (mountedRef.current) {
            setStatus({ kind: "message", message: failureMessage(outcome.reason, "purchase.status.failed"), tone: "error" });
          }
          return;
      }
    } finally {
      inFlightRef.current = false;
    }
  }

  async function handleRestore() {
    if (busy || inFlightRef.current) return;
    inFlightRef.current = true;
    setStatus({ kind: "busy", message: t("purchase.status.restoring") });
    try {
      let outcome;
      try {
        outcome = await store.restore();
      } catch {
        outcome = { kind: "failed", reason: "unknown" } as const;
      }
      switch (outcome.kind) {
        case "restored":
          applyRestoreOutcome(outcome, now());
          if (outcome.entitlement.fullGame) {
            onEntitlementGranted();
            if (mountedRef.current) setStatus({ kind: "done", message: t("purchase.status.restored") });
          } else if (mountedRef.current) {
            setStatus({ kind: "message", message: t("purchase.status.notFound", { store: storeName }), tone: "info" });
          }
          return;
        case "not-found":
          if (mountedRef.current) {
            setStatus({ kind: "message", message: t("purchase.status.notFound", { store: storeName }), tone: "info" });
          }
          return;
        case "failed":
          if (mountedRef.current) {
            setStatus({ kind: "message", message: failureMessage(outcome.reason, "purchase.status.restoreFailed"), tone: "error" });
          }
          return;
      }
    } finally {
      inFlightRef.current = false;
    }
  }

  return (
    <div
      className="purchase-sheet"
      data-testid="purchase-sheet"
      data-modal-kind="info"
      data-auto-prompt={autoPrompt ?? undefined}
      onClick={(e) => {
        if (isBackdropTap(e)) close();
      }}
    >
      <div className="purchase-sheet__panel" role="dialog" aria-modal="true" aria-labelledby="purchase-sheet-title">
        {!busy && status.kind !== "done" && (
          <ModalCloseButton className="purchase-sheet__close" label={t("purchase.sheet.closeAria")} onClick={close} />
        )}
        {status.kind === "done" || owned ? (
          <div className="purchase-sheet__done" data-testid="purchase-sheet-done" role="status">
            <p className="purchase-sheet__done-text">{status.kind === "done" ? status.message : t("purchase.sheet.owned")}</p>
            <button ref={okRef} type="button" className="cta-button cta-button--primary purchase-sheet__ok" onClick={onClose}>
              {t("purchase.status.ok")}
            </button>
          </div>
        ) : (
          <>
            {autoPrompt && (
              <p className="purchase-sheet__auto" data-testid="purchase-sheet-auto">
                <IconText text={t(autoPrompt === "conditions" ? "purchase.auto.conditions" : "purchase.auto.reputation")} />
              </p>
            )}
            <h2 id="purchase-sheet-title" className="purchase-sheet__title">
              {t("purchase.sheet.title")}
            </h2>
            <p className="purchase-sheet__intro">{t("purchase.sheet.intro")}</p>
            {waitingCount > 0 && (
              <p className="purchase-sheet__waiting" data-testid="purchase-sheet-waiting">
                {t("purchase.sheet.waiting", { n: waitingCount })}
              </p>
            )}
            <h3 className="purchase-sheet__subtitle">{t("purchase.sheet.unlocksTitle")}</h3>
            <ul className="purchase-sheet__unlocks">
              <li>{t("purchase.sheet.unlockMenu")}</li>
              <li>{t("purchase.sheet.unlockRanks")}</li>
              <li>{t("purchase.sheet.unlockRegulars")}</li>
              <li>{t("purchase.sheet.unlockNoAds")}</li>
            </ul>

            {store.canPurchase ? (
              <>
                <ul className="purchase-sheet__terms" data-testid="purchase-sheet-terms">
                  <li>{t("purchase.sheet.oneTime")}</li>
                  <li>{t("purchase.sheet.paymentTiming", { store: storeName })}</li>
                  <li>{t("purchase.sheet.availability")}</li>
                  <li>{t("purchase.sheet.refund", { store: storeName })}</li>
                  {store.platform === "ios" && <li data-testid="purchase-sheet-family">{t("purchase.sheet.family")}</li>}
                </ul>
                <div className="purchase-sheet__footer" data-testid="purchase-sheet-footer">
                <p className="purchase-sheet__price" data-testid="purchase-sheet-price">
                  {product.kind === "ready"
                    ? t("purchase.sheet.price", { price: priceLabelFor(product.product) })
                    : product.kind === "loading"
                      ? t("purchase.sheet.priceLoading")
                      : t("purchase.sheet.priceUnavailable")}
                </p>
                {status.kind !== "idle" && (
                  <p
                    className={`purchase-sheet__status${status.kind === "message" && status.tone === "error" ? " purchase-sheet__status--error" : ""}`}
                    data-testid="purchase-sheet-status"
                    role="status"
                    aria-live="polite"
                  >
                    {status.message}
                  </p>
                )}
                <div className="purchase-sheet__actions">
                  <button
                    type="button"
                    className="cta-button cta-button--primary purchase-sheet__buy"
                    data-testid="purchase-sheet-buy"
                    disabled={busy || product.kind !== "ready"}
                    onClick={() => void handleBuy()}
                  >
                    {product.kind === "ready"
                      ? t("purchase.sheet.buy", { price: product.product.priceString })
                      : product.kind === "loading"
                        ? t("purchase.sheet.priceLoading")
                        : t("purchase.sheet.buyUnavailable")}
                  </button>
                  <button
                    type="button"
                    className="purchase-sheet__restore"
                    data-testid="purchase-sheet-restore"
                    disabled={busy}
                    onClick={() => void handleRestore()}
                  >
                    {t("purchase.sheet.restore")}
                  </button>
                </div>
                <button type="button" className="purchase-sheet__later" data-testid="purchase-sheet-later" disabled={busy} onClick={close}>
                  {t("purchase.sheet.later")}
                </button>
                </div>
              </>
            ) : (
              <p className="purchase-sheet__web" data-testid="purchase-sheet-web">
                {t("purchase.sheet.webOnlyApp")}
              </p>
            )}
            {!store.canPurchase && (
              <button type="button" className="purchase-sheet__later" data-testid="purchase-sheet-later" disabled={busy} onClick={close}>
                {t("purchase.sheet.later")}
              </button>
            )}
          </>
        )}
      </div>
    </div>
  );
}
