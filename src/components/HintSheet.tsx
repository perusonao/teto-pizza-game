import { ResearchPointsHintBalance } from "./ResearchPointsNote";
import { Fragment, useEffect, useId, useRef, useState } from "react";
import { ShopHintBoard } from "./ShopHintBoard";
import type { ShopHintBoardView, ShopHintItemKind } from "../logic/progression/shopHints";
import type { HintEmptyKind } from "../logic/discovery/hintTarget";
import type { HintSheetView } from "../state/discoveryHint";
import type { TrialEntryView } from "../logic/discovery/trialNotebook";
import { CHOOSE_RESEARCH_COPY, OPEN_POOL_ACTIONS } from "./openPoolCopy";
import { TrialNotebookSheet } from "./TrialNotebookSheet";
import type { ResearchBoard } from "../logic/discovery/researchBoard";
import { maskRecipeDescriptionForBoard } from "../logic/dexDescriptionMask";
import { ModalCloseButton } from "./ModalSheet";
import { useModalEscape } from "./modalDismiss";
import { ResearchContextLine } from "./ResearchLabel";
import { UiIcon } from "./UiIcon";
import { IconText } from "./IconText";
import { t } from "../i18n";

/**
 * The hint bottom sheet (a research round's PREPARE).
 *
 * Phase 5 PR-3 (Owner K7): the Pitz hint purchases -- Hint 2.0 levels, Hint 3.0 / 4.0 selectable facts and the Hint 5.0 ladder --
 * are gone; the shop's research point board (`ShopHintBoard`) is the only hint a target offers. A sheet with a target shows that
 * board, or a fixed line when the target has none; every other view kind shows the fixed empty / choose-research copy.
 *
 * Anti-spoiler: nothing rendered here carries a recipe name or id outside the board's own already-public strings.
 *
 * Layout: `position: fixed` over the cooking screen (App.css `.hint-sheet*`), so opening it moves nothing underneath. Cooking
 * input is paused by the caller through the existing `isGlobalOverlayOpen` gate. Closes like the existing overlays (閉じる
 * button, backdrop tap) plus Escape from inside the dialog.
 */
// Issue #1109 (K12): shop wording -- materials are bought at the 市場 (HOME's 市場 action / tab, never 「ホームのお店」: the お店 is
// the player's own pizza shop), and the complete line matches MenuDevTargetCard's 「メニュー開発コンプリート！」.
const EMPTY_COPY: Record<HintEmptyKind, { title: string; body: string }> = {
  SHOP_NEW: {
    title: t("hintSheet.market.title"),
    body: t("hintSheet.market.body"),
  },
  REFILL: {
    title: t("hintSheet.refill.title"),
    body: t("hintSheet.refill.body"),
  },
  STAGE_LOCKED: {
    title: t("hintSheet.stageLocked.title"),
    body: t("hintSheet.stageLocked.body"),
  },
  OPEN_POOL: {
    title: t("hintSheet.develop.title"),
    body: t("hintSheet.develop.body"),
  },
  COMPLETE: {
    title: t("hintSheet.complete.title"),
    body: t("hintSheet.complete.body"),
  },
};

/** A target outside the research point hints (not an adopted recipe of an open stage): nothing is for sale. */
const SHOP_HINT_UNAVAILABLE = t("hintSheet.unavailable");

export function HintSheet({
  view,
  notebook = [],
  onChooseResearch,
  researchLabelJa = null,
  researchBoard = null,
  researchDetails = null,
  freeCookNote = null,
  shopHint,
  onBuyShopHint = () => {},
  researchPointBalance = null,
  stageLockedDetailJa = null,
  onOpenShop,
  onClose,
}: {
  view: HintSheetView;
  /** Notebook N1: the player's own session-only attempts (the notebook display view), read-only. The 「試作ノートを見る」
   *  entry is the same for every view kind and every target; its open state is UI-only (nothing dispatched). */
  notebook?: readonly TrialEntryView[];
  /** #353: the way from CHOOSE_RESEARCH to the Dex's anonymous Research cards (UI navigation only). */
  onChooseResearch?: () => void;
  /** Research UX Phase 1: the Research Target's already-public label (「？？？ピザ B（たまねぎ）」 / 「？？？ピザ（チキン）」, `researchEntryLabel`), shown as one context line. Never a
   *  recipe name or id; `null` (no valid target) renders nothing. */
  researchLabelJa?: string | null;
  /** Research Board (S4): the read model of the current Research Target, forwarded to the notebook. */
  researchBoard?: ResearchBoard | null;
  /** The Research round's PREPARE details (they used to be a card above the pizza): what the player already knows and the one
   *  fixed guidance sentence, both already public strings. `null` renders nothing. */
  researchDetails?: {
    knownItems: readonly { kind: "exact" | "class" | "other"; textJa: string }[];
    guidanceJa: string;
  } | null;
  /** A targetless Free Cooking round's PREPARE note (it used to be a card above the pizza): the title and the one line under it. */
  freeCookNote?: { titleJa: string; bodyJa: string } | null;
  /** The research point hint board of the session target. A sheet with a target shows this board (Pitz never buys a hint).
   *  `board: null`: the target has no research point hints (not an adopted recipe of an open stage) -- nothing is for sale. */
  shopHint: { board: ShopHintBoardView | null };
  onBuyShopHint?: (recipeId: string, kind: ShopHintItemKind, expectedPrice: number) => void;
  /** The player's research point balance, shown on a sheet that has no target board (choosing a research target, empty kinds). */
  researchPointBalance?: number | null;
  /** Issue #1444: concrete next-step detail when STAGE_LOCKED. */
  stageLockedDetailJa?: string | null;
  /** Issue #1444: opens the Market when SHOP_NEW / REFILL. */
  onOpenShop?: () => void;
  onClose: () => void;
}) {
  const titleId = useId();
  const closeRef = useRef<HTMLButtonElement>(null);
  const [notebookOpen, setNotebookOpen] = useState(false);
  const notebookEntryRef = useRef<HTMLButtonElement>(null);
  const closeNotebook = () => {
    setNotebookOpen(false);
    // Hand focus back to the entry that opened the notebook (it unmounts with the sheet's own close).
    queueMicrotask(() => notebookEntryRef.current?.focus());
  };

  useModalEscape(onClose, !notebookOpen);

  // Opening lands on 閉じる.
  useEffect(() => {
    closeRef.current?.focus();
  }, []);

  return (
    <div className="hint-sheet__backdrop" role="presentation" data-modal-kind="info" onClick={onClose}>
      {!notebookOpen && (
        <section
          className={`hint-sheet${view.kind === "TARGET" ? " hint-sheet--u3" : ""}`}
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          data-hint-kind={view.kind}
          data-hint-ladder={view.kind === "TARGET" ? "shop" : undefined}
          onClick={(event) => event.stopPropagation()}
        >
        <div className="hint-sheet__header">
          <h2 id={titleId} className="hint-sheet__title">
            <UiIcon name="bulb" size="text" /> {t("hintSheet.title")}
          </h2>
          <div className="hint-sheet__header-actions">
            <button ref={notebookEntryRef} type="button" className="hint-sheet__notebook-entry" aria-haspopup="dialog" onClick={() => setNotebookOpen(true)}>
              <UiIcon name="notebook" size="status" /> {t("hintSheet.logOpen")}
            </button>
            <ModalCloseButton buttonRef={closeRef} className="hint-sheet__close" onClick={onClose} />
          </div>
        </div>

        {researchLabelJa && (
          <p className="hint-sheet__research" data-hint-research="">
            <ResearchContextLine labelJa={researchLabelJa} />
          </p>
        )}
        {researchLabelJa && researchDetails && (
          <div className="hint-sheet__research-details" data-hint-research-details="">
            <p className="hint-sheet__note-line">
              {t("hintSheet.known")}
              {researchDetails.knownItems.map((item, i) => (
                <Fragment key={`${item.kind}-${i}`}>
                  {i > 0 ? "　" : null}
                  {item.kind === "exact" ? (
                    <span className="hint-sheet__known-exact">
                      <span className="hint-sheet__known-check" aria-hidden="true" data-hint-known-check="">
                        <UiIcon name="check" size="text" />
                      </span>
                      {item.textJa}
                    </span>
                  ) : item.kind === "class" ? (
                    <span className="hint-sheet__known-class">
                      <span className="hint-sheet__known-triangle" aria-hidden="true" data-hint-known-triangle="">
                        <UiIcon name="triangle" size="text" />
                      </span>
                      {item.textJa}
                    </span>
                  ) : (
                    item.textJa
                  )}
                </Fragment>
              ))}
            </p>
            <p className="hint-sheet__note-line">{researchDetails.guidanceJa}</p>
          </div>
        )}
        {!researchLabelJa && freeCookNote && view.kind !== "CHOOSE_RESEARCH" && (
          <div className="hint-sheet__research-details" data-hint-free-note="">
            <p className="hint-sheet__research"><IconText text={freeCookNote.titleJa} /></p>
            <p className="hint-sheet__note-line">{freeCookNote.bodyJa}</p>
          </div>
        )}

        {researchPointBalance !== null && view.kind !== "TARGET" && <ResearchPointsHintBalance balance={researchPointBalance} />}

        {view.kind === "TARGET" ? (
          shopHint.board ? (
            <>
              {(() => {
                const maskedDesc = maskRecipeDescriptionForBoard(shopHint.board);
                return maskedDesc ? (
                  <p className="hint-sheet__masked-desc" data-testid="hint-sheet-masked-description">
                    {maskedDesc}
                  </p>
                ) : null;
              })()}
              <ShopHintBoard
                board={shopHint.board}
                headingLevel="h3"
                onBuy={(kind, expectedPrice) => onBuyShopHint(shopHint.board!.recipeId, kind, expectedPrice)}
              />
            </>
          ) : (
            <div className="hint-sheet__footer">
              <p className="hint-sheet__guidance">{SHOP_HINT_UNAVAILABLE}</p>
            </div>
          )
        ) : (
          <div className="hint-sheet__empty" {...(view.kind === "CHOOSE_RESEARCH" ? { "data-choose-research": true } : {})}>
            <p className="hint-sheet__empty-title"><IconText text={view.kind === "CHOOSE_RESEARCH" ? CHOOSE_RESEARCH_COPY.title : EMPTY_COPY[view.kind].title} /></p>
            <p className="hint-sheet__empty-body">{view.kind === "CHOOSE_RESEARCH" ? CHOOSE_RESEARCH_COPY.body : EMPTY_COPY[view.kind].body}</p>
            {view.kind === "STAGE_LOCKED" && stageLockedDetailJa && (
              <p className="hint-sheet__empty-detail" data-testid="hint-sheet-stage-locked-detail">
                <IconText text={stageLockedDetailJa} />
              </p>
            )}
            {(view.kind === "SHOP_NEW" || view.kind === "REFILL") && onOpenShop && (
              <div className="hint-sheet__open-pool-actions">
                <button
                  type="button"
                  className="cta-button cta-button--secondary hint-sheet__market-entry"
                  data-testid="hint-sheet-market-button"
                  onClick={() => {
                    onClose();
                    onOpenShop();
                  }}
                >
                  <UiIcon name="cart" size="status" /> {t("hintSheet.goMarket")}
                </button>
              </div>
            )}
            {view.kind === "CHOOSE_RESEARCH" && onChooseResearch && (
              <div className="hint-sheet__open-pool-actions">
                <button type="button" className="cta-button hint-sheet__pantry-entry" onClick={onChooseResearch}>
                  <IconText text={CHOOSE_RESEARCH_COPY.button} size="status" />
                </button>
              </div>
            )}
            {(view.kind === "OPEN_POOL" || view.kind === "CHOOSE_RESEARCH") && (
              <div className="hint-sheet__open-pool-actions" data-open-pool-actions>
                <p className="hint-sheet__empty-body"><IconText text={OPEN_POOL_ACTIONS.notebook} /></p>
              </div>
            )}
          </div>
        )}
        </section>
      )}
      {/* Issue #969: replace the Hint dialog while the notebook is open. Keeping two modal
          dialogs in the DOM made the notebook look stacked over the Hint and exposed two
          dialog landmarks to assistive technology. The Hint component stays mounted, so returning restores the same sheet. */}
      {notebookOpen && <TrialNotebookSheet entries={notebook} onBack={closeNotebook} researchLabelJa={researchLabelJa} researchBoard={researchBoard} />}
    </div>
  );
}
