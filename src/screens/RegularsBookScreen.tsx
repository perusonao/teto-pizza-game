import { useState, type ReactNode } from "react";
import { t } from "../i18n";
import { ModalCloseButton } from "../components/ModalSheet";
import { useModalEscape } from "../components/modalDismiss";
import { PizzaThumbnail } from "../components/PizzaThumbnail";
import { UiIcon } from "../components/UiIcon";
import { getRecipe, type RecipeId } from "../data/recipes";
import { MILESTONES } from "../state/regularsTuning";
import type { RegularsBookEntry, RegularsBookView } from "../state/regularsBook";
import { ORDER_CUSTOMER_PORTRAITS } from "./orderCustomerArt";

/**
 * 常連帳（常連 1.0 PR-4、設計書 §5.4）。注文ボードの見出しから開く 1 画面。
 *
 * 10 人を 2 列 × 5 行のグリッドで、スクロールなしに収める（P7）。まだ会えない常連（登場段階に届いていない）はシルエットと
 * 「有名店で会える」だけを出し、タップできない。会えている常連のマスをタップすると詳細シート（1 画面）を開く。
 * 表示する値はすべて ../state/regularsBook.ts の `regularsBookView` が出す。ここでは計算しない。
 */
interface RegularsBookScreenProps {
  view: RegularsBookView;
  pitzBalance: number;
  onBack: () => void;
  /** Issue #1282: the footer 5-tab bar (this screen is a tab). */
  tabBar?: ReactNode;
}

function HeartsRow({ hearts }: { hearts: number }) {
  const filled = Math.max(0, Math.min(MILESTONES.length, hearts));
  return (
    <span className="regulars-book__hearts" data-testid="regulars-book-hearts" data-hearts={hearts} aria-label={t("regularsBook.heartsAria", { n: hearts, max: MILESTONES.length })}>
      {Array.from({ length: MILESTONES.length }, (_, i) => (
        <UiIcon key={i} name={i < filled ? "heart" : "heartEmpty"} size="text" />
      ))}
    </span>
  );
}

function ProgressBar({ entry }: { entry: RegularsBookEntry }) {
  return (
    <div className="regulars-book__bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={entry.progressPercent} aria-label={t("regularsBook.progressAria")}>
      <div className="regulars-book__bar-fill" style={{ width: `${entry.progressPercent}%` }} />
    </div>
  );
}

function RegularCell({ entry, onOpen }: { entry: RegularsBookEntry; onOpen: () => void }) {
  if (!entry.met) {
    return (
      <div className="regulars-book__cell regulars-book__cell--locked" data-testid="regulars-book-cell" data-customer-key={entry.key} data-met="false" aria-label={t("regularsBook.lockedAria", { hint: entry.lockedHintJa ?? "" })}>
        <img className="regulars-book__avatar regulars-book__avatar--silhouette" src={ORDER_CUSTOMER_PORTRAITS[entry.key]} alt="" aria-hidden="true" />
        <p className="regulars-book__name">{t("regularsBook.lockedName")}</p>
        <p className="regulars-book__hint" data-testid="regulars-book-locked-hint">
          {entry.lockedHintJa}
        </p>
      </div>
    );
  }
  return (
    <button type="button" className="regulars-book__cell" data-testid="regulars-book-cell" data-customer-key={entry.key} data-met="true" onClick={onOpen}>
      <img className="regulars-book__avatar" src={ORDER_CUSTOMER_PORTRAITS[entry.key]} alt="" aria-hidden="true" />
      <div className="regulars-book__cell-main">
        <p className="regulars-book__name">{entry.nameJa}</p>
        <HeartsRow hearts={entry.hearts} />
        <p className="regulars-book__level" data-testid="regulars-book-level">
          {entry.levelNameJa}
        </p>
      </div>
      <ProgressBar entry={entry} />
      <p className="regulars-book__next" data-testid="regulars-book-next">
        {entry.next ? t("regularsBook.next", { name: entry.next.nameJa, remaining: entry.next.remaining }) : t("regularsBook.nextMax")}
      </p>
    </button>
  );
}

function DetailSheet({ entry, onClose }: { entry: RegularsBookEntry; onClose: () => void }) {
  useModalEscape(onClose);
  const [selectedRecipeId, setSelectedRecipeId] = useState<string | null>(null);
  const hasUnknown = entry.recipes.some((r) => !r.inMenu);
  const selectedEntry = selectedRecipeId ? (entry.recipes.find((r) => r.recipeId === selectedRecipeId) ?? null) : null;
  const selectedRecipe = selectedEntry?.inMenu ? getRecipe(selectedEntry.recipeId as RecipeId) : undefined;
  const captionText = selectedEntry
    ? selectedRecipe
      ? selectedRecipe.nameJa
      : t("regularsBook.recipeSelectedUnknown")
    : hasUnknown
      ? t("regularsBook.recipeUnknownNote")
      : null;

  return (
    <div className="regulars-book__backdrop" data-testid="regulars-book-detail-backdrop" onClick={onClose}>
      <section
        className="regulars-book__sheet"
        role="dialog"
        aria-modal="true"
        aria-label={t("regularsBook.detailAria", { name: entry.nameJa })}
        data-testid="regulars-book-detail"
        data-customer-key={entry.key}
        onClick={(e) => e.stopPropagation()}
      >
        <ModalCloseButton onClick={onClose} className="regulars-book__sheet-close" />
        <div className="regulars-book__sheet-head">
          <img className="regulars-book__sheet-avatar" src={ORDER_CUSTOMER_PORTRAITS[entry.key]} alt="" aria-hidden="true" />
          <div>
            <h2 className="regulars-book__sheet-name">{entry.nameJa}</h2>
            <HeartsRow hearts={entry.hearts} />
            <p className="regulars-book__level">{entry.levelNameJa}</p>
          </div>
        </div>
        <p className="regulars-book__taste" data-testid="regulars-book-taste">
          {t("regularsBook.taste", { taste: entry.tasteJa })}
        </p>
        <div className="regulars-book__sat">
          <p className="regulars-book__sat-line">
            {t("regularsBook.satisfaction")} <strong data-testid="regulars-book-satisfaction">{entry.satisfaction}</strong>
            <span className="regulars-book__sat-sub">{t("regularsBook.served", { served: entry.served, done: entry.requestsCompleted })}</span>
          </p>
          <ProgressBar entry={entry} />
          <p className="regulars-book__sat-next" data-testid="regulars-book-detail-next">
            {entry.next
              ? t("regularsBook.detailNext", {
                  name: entry.next.nameJa,
                  remaining: entry.next.remaining,
                  reputation: entry.next.reputation,
                  pitz: entry.next.pitz > 0 ? t("regularsBook.detailNextPitz", { pitz: entry.next.pitz }) : "",
                })
              : t("regularsBook.detailMax")}
          </p>
        </div>
        <ul className="regulars-book__recipes" aria-label={t("regularsBook.recipesAria")}>
          {entry.recipes.map((r) => {
            const recipe = r.inMenu ? getRecipe(r.recipeId as RecipeId) : undefined;
            const isSelected = selectedRecipeId === r.recipeId;
            return (
              <li
                key={r.recipeId}
                className={`regulars-book__recipe${recipe ? "" : " regulars-book__recipe--unknown"}${isSelected ? " regulars-book__recipe--selected" : ""}`}
                data-testid="regulars-book-recipe"
                data-in-menu={recipe ? "true" : "false"}
                title={recipe ? recipe.nameJa : t("regularsBook.recipeUnknownTitle")}
              >
                <button
                  type="button"
                  className="regulars-book__recipe-button"
                  aria-label={recipe ? recipe.nameJa : t("regularsBook.recipeUnknownSr")}
                  aria-pressed={isSelected}
                  onClick={() => setSelectedRecipeId((prev) => (prev === r.recipeId ? null : r.recipeId))}
                >
                  {recipe ? <PizzaThumbnail recipe={recipe} /> : <span aria-hidden="true">？</span>}
                </button>
              </li>
            );
          })}
        </ul>
        {captionText && (
          <p
            className={`regulars-book__recipes-note${selectedEntry ? " regulars-book__recipes-note--active" : ""}`}
            data-testid="regulars-book-recipes-note"
            aria-live="polite"
          >
            {captionText}
          </p>
        )}
      </section>
    </div>
  );
}

export function RegularsBookScreen({ view, pitzBalance, onBack, tabBar = null }: RegularsBookScreenProps) {
  const [openKey, setOpenKey] = useState<string | null>(null);
  const open = openKey !== null ? (view.entries.find((e) => e.key === openKey && e.met) ?? null) : null;
  return (
    <div className="regulars-book" data-testid="regulars-book">
      <header className="app-header">
        <button type="button" className="app-header__home-button" data-testid="regulars-book-back" onClick={onBack}>
          <UiIcon name="arrowLeft" size="status" /> {t("regularsBook.back")}
        </button>
        <h1 className="app-header__title"><UiIcon name="regulars" size="status" /> {t("regularsBook.title")}</h1>
        <span className="order-board__balance">
          <UiIcon name="coin" size="text" /> {pitzBalance}
        </span>
      </header>
      <div className="regulars-book__grid" data-testid="regulars-book-grid">
        {view.entries.map((entry) => (
          <RegularCell key={entry.key} entry={entry} onOpen={() => setOpenKey(entry.key)} />
        ))}
      </div>
      {tabBar}
      {open && <DetailSheet key={open.key} entry={open} onClose={() => setOpenKey(null)} />}
    </div>
  );
}
