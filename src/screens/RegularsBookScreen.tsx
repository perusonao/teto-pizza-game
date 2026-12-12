import { useState } from "react";
import { ModalCloseButton } from "../components/ModalSheet";
import { PizzaThumbnail } from "../components/PizzaThumbnail";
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
}

function HeartsRow({ hearts }: { hearts: number }) {
  return (
    <span className="regulars-book__hearts" data-testid="regulars-book-hearts" data-hearts={hearts} aria-label={`なじみ度 ${hearts} / ${MILESTONES.length}`}>
      <span aria-hidden="true">{"♥".repeat(hearts)}</span>
      <span aria-hidden="true" className="regulars-book__hearts-empty">
        {"♡".repeat(MILESTONES.length - hearts)}
      </span>
    </span>
  );
}

function ProgressBar({ entry }: { entry: RegularsBookEntry }) {
  return (
    <div className="regulars-book__bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={entry.progressPercent} aria-label="次の節目までの進捗">
      <div className="regulars-book__bar-fill" style={{ width: `${entry.progressPercent}%` }} />
    </div>
  );
}

function RegularCell({ entry, onOpen }: { entry: RegularsBookEntry; onOpen: () => void }) {
  if (!entry.met) {
    return (
      <div className="regulars-book__cell regulars-book__cell--locked" data-testid="regulars-book-cell" data-customer-key={entry.key} data-met="false" aria-label={`まだ会えていない常連、${entry.lockedHintJa}`}>
        <img className="regulars-book__avatar regulars-book__avatar--silhouette" src={ORDER_CUSTOMER_PORTRAITS[entry.key]} alt="" aria-hidden="true" />
        <p className="regulars-book__name">？？？</p>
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
        {entry.next ? `${entry.next.nameJa}まで あと ${entry.next.remaining}` : "最高の節目"}
      </p>
    </button>
  );
}

function DetailSheet({ entry, onClose }: { entry: RegularsBookEntry; onClose: () => void }) {
  return (
    <div className="regulars-book__backdrop" data-testid="regulars-book-detail-backdrop" onClick={onClose}>
      <section
        className="regulars-book__sheet"
        role="dialog"
        aria-modal="true"
        aria-label={`${entry.nameJa}の詳細`}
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
          好み：{entry.tasteJa}
        </p>
        <div className="regulars-book__sat">
          <p className="regulars-book__sat-line">
            満足度 <strong data-testid="regulars-book-satisfaction">{entry.satisfaction}</strong>
            <span className="regulars-book__sat-sub">　提供 {entry.served} 回・依頼成功 {entry.requestsCompleted} 回</span>
          </p>
          <ProgressBar entry={entry} />
          <p className="regulars-book__sat-next" data-testid="regulars-book-detail-next">
            {entry.next
              ? `次の節目「${entry.next.nameJa}」まであと ${entry.next.remaining}（評判 +${entry.next.reputation}${entry.next.pitz > 0 ? `・${entry.next.pitz} Pitz` : ""}）`
              : "すべての節目に届いています"}
          </p>
        </div>
        <ul className="regulars-book__recipes" aria-label="担当レシピ">
          {entry.recipes.map((r) => {
            const recipe = r.inMenu ? getRecipe(r.recipeId as RecipeId) : undefined;
            return (
              <li
                key={r.recipeId}
                className={`regulars-book__recipe${recipe ? "" : " regulars-book__recipe--unknown"}`}
                data-testid="regulars-book-recipe"
                data-in-menu={recipe ? "true" : "false"}
                title={recipe ? recipe.nameJa : "まだメニューにない"}
              >
                {recipe ? <PizzaThumbnail recipe={recipe} /> : <span aria-hidden="true">？</span>}
                <span className="sr-only">{recipe ? recipe.nameJa : "まだメニューにないレシピ"}</span>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}

export function RegularsBookScreen({ view, pitzBalance, onBack }: RegularsBookScreenProps) {
  const [openKey, setOpenKey] = useState<string | null>(null);
  const open = openKey !== null ? (view.entries.find((e) => e.key === openKey && e.met) ?? null) : null;
  return (
    <div className="regulars-book" data-testid="regulars-book">
      <header className="app-header">
        <button type="button" className="app-header__home-button" data-testid="regulars-book-back" onClick={onBack}>
          ← 戻る
        </button>
        <h1 className="app-header__title">{"\u{1F4D6}"} 常連帳</h1>
        <span className="order-board__balance">
          {"\u{1FA99}"} {pitzBalance}
        </span>
      </header>
      <div className="regulars-book__grid" data-testid="regulars-book-grid">
        {view.entries.map((entry) => (
          <RegularCell key={entry.key} entry={entry} onOpen={() => setOpenKey(entry.key)} />
        ))}
      </div>
      {open && <DetailSheet entry={open} onClose={() => setOpenKey(null)} />}
    </div>
  );
}
