import { useRef, useState, type ReactNode } from "react";
import type { ShopProgressState } from "../logic/progression/shopProgress";
import { dexDiscoveredCount, dexRecipes, menuCountableDex } from "../state/recipeChapters";
import type { DexState } from "../state/dex";
import { SaveNoticeBanner } from "../components/SaveNoticeBanner";
import type { SaveNotice } from "../state/saveHealth";
import type { ShopReputationStatus } from "../logic/progression/shopStatus";
import { RESEARCH_POINTS_COPY } from "../components/ResearchPointsNote";
import { rankLabel } from "../logic/progression/shopRank";
import { UiIcon } from "../components/UiIcon";
import { IconText } from "../components/IconText";
import { HomeTabBar } from "./HomeTabBar";
import { shopHeroArtFor } from "./shopHeroArt";
import { pickHomeTetoVariant } from "./homeTetoVariants";
import type { HomeRankUpView, RankUpKeyPizzaItem } from "../state/rankUpView";
import { t } from "../i18n";

/** HOME (#1248 / #1249). App supplies progression, inventory and navigation callbacks. */
interface HomeScreenProps {
  pitzBalance: number;
  dex: DexState;
  /** B案 Phase 3b so an identified recipe waiting for its stage is not counted as developed. */
  shop?: ShopProgressState;
  /** Progression 2.0 Phase 3-2 (Issue #194): starts a free-cook round directly -- no recipe
   *  selection, every OWNED ingredient offered. Optional so existing test call sites compile; the
   *  button only renders when it is wired. */
  onStartFreeCook?: () => void;
  onStartLunchRush: () => void;
  /** Dinner Mission DM-3 (Issue #242): opens Mission Select. Optional so existing test call sites
   *  compile; the button only renders when it is wired. */
  onOpenDinner?: () => void;
  /** Progression 2.0 Phase 3-3 (Issue #198): true before the player's first-ever discovery --
   *  Lunch Rush needs at least one discovered recipe to pick orders from that mean anything, so
   *  it stays closed (disabled, with an explanatory line) until then. Defaults to `false` so
   *  existing test call sites that predate this phase keep their exact pre-Phase-3-3 rendering. */
  lunchRushLocked?: boolean;
  /** Issue #212 (OD-2): discovered recipes exist but none is cookable with the stock on hand, so
   *  Lunch Rush cannot start until the Shop restocks something. */
  lunchRushNoCookable?: boolean;
  onOpenDex: () => void;
  /** Issue #1220: opens 常連帳 from HOME. Optional; the button renders only when wired (App wires it when `state.regulars` exists). */
  onOpenRegularsBook?: () => void;
  onOpenShop: () => void;
  onOpenSettings: () => void;
  /** 更新情報 (changelog): small secondary entry in the title bar. Optional so existing test call
   *  sites compile; the entry only renders when it is wired. */
  onOpenChangelog?: () => void;
  /** A recipe was discovered this round (transient `justDiscovered`) -> "NEW" on the Dex card. */
  dexHasNew?: boolean;
  discoverableCount?: number;
  /** Save Protection PR-2 (#560): a situation with the player's save worth telling them about. Optional; nothing renders
   *  when absent, so HOME is unchanged for every healthy save. */
  saveNotice?: SaveNotice | null;
  onAcknowledgeSaveNotice?: () => void;
  /** R8 (#617): the round journal's notices (a round completed for the player, a kept journal, a failed save). Optional. */
  roundNotices?: ReactNode;
  /** Takes a service order from the menu (the primary action). */
  onTakeOrder: () => void;
  /** The reputation / rank status shown in the status card. */
  shopStatus: ShopReputationStatus;
  /** The research point balance shown in the status card. */
  researchPointBalance: number;
  /** #1002 (design §6.1): App always passes it (PR-D). The badge and the hero follow the saved rank, and the countdown line
   *  becomes the reputation bar + unmet conditions + the promotion button. `"NEWER_VERSION"`: the save's `shopGrowth` is a newer
   *  build's (design §5.5) -- one line, no checklist. Absent (component tests only): the reputation title and countdown. */
  rankUp?: HomeRankUpView | "NEWER_VERSION";
  /** The promotion button (opens App's confirm dialog). */
  onRankUp?: () => void;
  /** 本編購入 1.0 PR-4（§7）: 次の昇格に本編が要る（未購入で職人より上）。昇格ボタンの代わりに「本編を見る（職人への昇格）」を出す。 */
  rankUpNeedsPurchase?: boolean;
  /** 購入画面を開く（`rankUpNeedsPurchase` のときの昇格ボタン）。 */
  onOpenPurchase?: () => void;
}

export function HomeScreen({
  pitzBalance,
  dex,
  shop,
  onStartFreeCook,
  onStartLunchRush,
  onOpenDinner,
  lunchRushLocked = false,
  lunchRushNoCookable = false,
  onOpenDex,
  onOpenRegularsBook,
  onOpenShop,
  onOpenSettings,
  onOpenChangelog,
  dexHasNew = false,
  saveNotice = null,
  onAcknowledgeSaveNotice,
  roundNotices = null,
  onTakeOrder,
  shopStatus,
  researchPointBalance,
  rankUp,
  onRankUp,
  rankUpNeedsPurchase = false,
  onOpenPurchase,
}: HomeScreenProps) {
  // B案 Phase 3a: the Dex's recipes (legacy: every recipe, as before; shop: the curated 60).
  const totalRecipes = dexRecipes().length;
  const discoveredCount = dexDiscoveredCount(menuCountableDex(dex, shop));
  // Phase 4 UI P5 (Q5(a)) + Issue #959: under the shop model HOME uses the cream title bar, 1-row status + rank pill badge,
  // clean cream hero stage (no bricks, no bubble, no sidekicks), 1+3 actions, research hint, and bottom tab bar.
  const screenRef = useRef<HTMLDivElement>(null);
  // Phase 4 UI P4 + Issue #959: the hero's shop picture follows the stage of the title ladder (`shopStatus.rank`); legacy: none.
  // #1002: with the rank-up card the title is the SAVED rank (the badge and the shop picture change by the expansion).
  const rankUpView = rankUp && rankUp !== "NEWER_VERSION" ? rankUp : null;
  const shownRank = rankUpView ? rankUpView.rank : shopStatus.rank;
  const stageHeroArt = shopHeroArtFor(shownRank);
  const [tetoVariant] = useState(pickHomeTetoVariant);
  const tetoLayer = (
    <img
      className="home-hero__variant"
      data-testid="home-hero-teto"
      src={tetoVariant}
      alt={t("home.teto.alt")}
    />
  );

  return (
    <div className="home-screen home-screen--tabbed" ref={screenRef}>
      <header className="home-sign home-sign--cream" data-testid="home-sign">
        <h1 className="home-sign__name">
          <span className="home-sign__icon" aria-hidden="true">
            <UiIcon name="pizza" size="status" />
          </span>
          {t("home.title")}
        </h1>
        {onOpenChangelog && (
          <button type="button" className="home-sign__news" aria-label={t("home.tabBar.changelogAria")} onClick={onOpenChangelog}>
            <UiIcon name="bell" size="button" />
          </button>
        )}
      </header>

      {saveNotice && (
        <SaveNoticeBanner notice={saveNotice} onOpenSettings={onOpenSettings} onAcknowledge={onAcknowledgeSaveNotice} />
      )}

      {roundNotices}

      <section
        className="home-status home-reputation"
        data-testid="home-reputation"
        aria-label={
          // #1002 PR-D: with the rank-up card the title is the saved rank and there is no countdown (the button says what is left).
          !rankUp && shopStatus.nextRank !== null
            ? t("home.status.sectionAriaNext", {
                reputation: shopStatus.reputation,
                rank: rankLabel(shownRank),
                remaining: shopStatus.nextRank.floor - shopStatus.reputation,
              })
            : t("home.status.sectionAria", { reputation: shopStatus.reputation, rank: rankLabel(shownRank) })
        }
      >
        {/* Issue #959 + #966: unified status card — top 1-row KPIs (評判 ★+number, Pitz, メニュー -> Dex)
            and a consolidated rank & research band underneath so rank title and next-rank countdown stay together. */}
        <div className="home-status__card">
          <div className="home-status__row">
            <div className="home-status__rep">
              <span className="home-status__rep-main home-reputation__value">
                <span className="home-status__star" aria-hidden="true">
                  <UiIcon name="star" size="status" />
                </span>{" "}
                <span className="home-status__rep-label">{t("home.status.reputation")}</span>{" "}
                <strong>{shopStatus.reputation}</strong>
              </span>
            </div>
            <div className="home-status__pitz" data-testid="home-info-pitz" aria-label={t("home.status.pitzAria", { balance: pitzBalance })}>
              <span className="home-status__icon" aria-hidden="true">
                <UiIcon name="coin" size="status" />
              </span>{" "}
              <strong className="home-status__pitz-value">{pitzBalance.toLocaleString()}</strong>{" "}
              <span className="home-status__pitz-unit">Pitz</span>
            </div>
            {/* Phase 4 UI P5 (Q5(a)): the ピザ図鑑 opens from here; HOME has no separate Dex card any more. */}
            <div className="home-status__menu" data-testid="home-info-menu">
              <button
                type="button"
                className="home-status__dex-button"
                onClick={onOpenDex}
                aria-label={t(dexHasNew ? "home.status.dexOpenAriaNew" : "home.status.dexOpenAria", { found: discoveredCount, total: totalRecipes })}
              >
                <span className="home-status__menu-top">
                  <span className="home-status__icon" aria-hidden="true">
                    <UiIcon name="menu" size="status" />
                  </span>{" "}
                  <span className="home-status__menu-label">{t("home.status.menu")}</span>
                </span>{" "}
                <strong
                  className="home-status__menu-count"
                  aria-label={t("home.status.menuCountAria", { found: discoveredCount, total: totalRecipes })}
                >
                  {discoveredCount}/{totalRecipes}
                </strong>
                {dexHasNew && (
                  <span className="home-menu__badge" aria-hidden="true">
                    NEW
                  </span>
                )}
              </button>
            </div>
          </div>

          <div className="home-status__rank-panel" data-testid="home-rank-panel">
            <div className="home-status__badges">
              {/* B案 Phase 2b (Owner 2026-11-26) + Issue #959/#966: rank pill badge + labeled research point pill. */}
              <span
                className="home-status__rank-badge home-reputation__chapter"
                data-testid="home-rank-badge"
                data-shop-rank={shownRank.level}
              >
                <span className="home-status__rank-flag" aria-hidden="true">
                  <UiIcon name="flag" size="status" />
                </span>{" "}
                {rankLabel(shownRank)}
              </span>
              <span
                className="home-status__rp-pill"
                data-testid="home-research-points"
                aria-label={t("home.status.researchAria", { label: RESEARCH_POINTS_COPY.label, balance: researchPointBalance, usable: RESEARCH_POINTS_COPY.usable })}
                title={RESEARCH_POINTS_COPY.usable}
              >
                <span className="home-status__rp-icon" aria-hidden="true">
                  <UiIcon name="microscope" size="status" />
                </span>{" "}
                <span className="home-status__rp-label">{t("home.status.research")}</span>{" "}
                <strong className="home-status__rp-value">{researchPointBalance}</strong>
              </span>
            </div>
            {rankUp === "NEWER_VERSION" ? (
              <p className="home-status__next home-rank-up__newer" data-testid="home-rank-up-newer">
                {t("home.rank.newerVersion")}
              </p>
            ) : rankUpView ? (
              <HomeRankUpPanel
                view={rankUpView}
                reputation={shopStatus.reputation}
                onRankUp={onRankUp}
                needsPurchase={rankUpNeedsPurchase}
                onOpenPurchase={onOpenPurchase}
              />
            ) : (
              <p className="home-status__next home-reputation__next" data-testid="home-rank-next">
                {shopStatus.nextRank !== null ? (
                  <>
                    <span className="home-status__next-prefix">{t("home.rank.nextPrefix")}</span>{" "}
                    <strong className="home-status__next-remaining">
                      {t("home.rank.remaining", { n: shopStatus.nextRank.floor - shopStatus.reputation })}
                    </strong>
                    <span className="home-status__next-title">{t("home.rank.nextTitle", { title: shopStatus.nextRank.title })}</span>
                  </>
                ) : (
                  <strong className="home-status__next-max">{t("home.rank.max")}</strong>
                )}
              </p>
            )}
          </div>
        </div>
      </section>

      {/* Issue #959: pale cream hero stage with large stage illustration (no brick tiles, no bubble, no dog characters). */}
      <section className="home-hero home-hero--stage">
        <img
          key={stageHeroArt.key}
          className="home-hero__shop home-hero__shop--stage"
          data-testid="home-hero-shop"
          data-shop-hero={stageHeroArt.key}
          src={stageHeroArt.src}
          alt={t("home.hero.shopAlt", { stage: stageHeroArt.stage })}
        />
        {tetoLayer}
      </section>

      {/* #1221 / #1249: 市場 stays in the footer. The three secondary actions follow 注文を受ける in reading order. */}
      <div className="home-cta-row home-cta-row--grid" data-testid="home-actions">
        <button type="button" className="cta-button cta-button--primary cta-button--home home-action--order" onClick={onTakeOrder}>
          <span className="home-action__icon" aria-hidden="true"><UiIcon name="receipt" size="button" /></span>{" "}
          <span className="home-action__label">{t("home.action.order")}</span>
          <span className="home-action__chevron">
            <UiIcon name="disclosureRight" size="text" />
          </span>
        </button>
        {onStartFreeCook && (
          <button
            type="button"
            className={
              lunchRushLocked
                ? "cta-button cta-button--primary cta-button--home cta-button--free-cook cta-button--free-cook-lead home-action--research"
                : "cta-button cta-button--secondary cta-button--home-secondary cta-button--free-cook home-action--research"
            }
            onClick={onStartFreeCook}
          >
            <span className="home-action__icon" aria-hidden="true"><UiIcon name="palette" size="button" /></span>{" "}
            <span className="home-action__label">{t("home.action.menuDev")}</span>
          </button>
        )}
        <button
          type="button"
          className="cta-button cta-button--secondary cta-button--home-secondary home-action--lunch"
          onClick={onStartLunchRush}
          disabled={lunchRushLocked || lunchRushNoCookable}
          aria-disabled={lunchRushLocked || lunchRushNoCookable}
        >
          <span className="home-action__icon" aria-hidden="true"><UiIcon name="stopwatch" size="button" /></span>{" "}
          <span className="home-action__label">{t("home.action.lunchRush")}</span>
        </button>
        {onOpenDinner && (
          <button type="button" className="cta-button cta-button--secondary cta-button--home-secondary home-action--dinner" onClick={onOpenDinner}>
            <span className="home-action__icon" aria-hidden="true"><UiIcon name="moon" size="button" /></span>
            <span className="home-action__label">{t("home.dinner.label")}</span>
          </button>
        )}
        {lunchRushLocked && (
          <p className="home-lunch-rush-hint"><IconText text={t("home.lunchRush.locked")} /></p>
        )}
        {!lunchRushLocked && lunchRushNoCookable && (
          <p className="home-lunch-rush-hint home-lunch-rush-hint--no-stock"><IconText text={t("home.lunchRush.noStock")} /></p>
        )}
      </div>

      <button type="button" className="home-research-hint" onClick={onOpenDex}>
        <UiIcon name="bulb" size="button" />
        <span><strong>{t("home.researchHint.title")}</strong>{t("home.researchHint.body")}</span>
        <span className="home-research-hint__chevron" aria-hidden="true">
          <UiIcon name="disclosureRight" size="status" />
        </span>
      </button>

      <HomeTabBar
        activeTab="HOME"
        onHome={() => screenRef.current?.scrollTo?.({ top: 0, behavior: "smooth" })}
        onOpenDex={onOpenDex}
        onOpenRegularsBook={onOpenRegularsBook}
        lowStock={lunchRushNoCookable}
        onOpenShop={onOpenShop}
        onOpenSettings={onOpenSettings}
      />
    </div>
  );
}

/** #1002 PR-C (design §6.1): the reputation bar toward the next rank's floor, then the unmet conditions (at most 3) or the button. */
function HomeRankUpPanel({
  view,
  reputation,
  onRankUp,
  needsPurchase = false,
  onOpenPurchase,
}: {
  view: HomeRankUpView;
  reputation: number;
  onRankUp?: () => void;
  needsPurchase?: boolean;
  onOpenPurchase?: () => void;
}) {
  if (view.kind === "TOP") {
    return (
      <p className="home-status__next home-reputation__next" data-testid="home-rank-next">
        <strong className="home-status__next-max">{view.lineJa}</strong>
      </p>
    );
  }
  if (view.kind === "AUTO") {
    return (
      <p className="home-status__next home-reputation__next" data-testid="home-rank-next">
        <span className="home-status__next-prefix">{t("home.rank.untilTitle", { title: view.next.title })}</span>{" "}
        <strong className="home-status__next-remaining">{t("home.rank.remaining", { n: view.remaining })}</strong>
      </p>
    );
  }
  const { bar, button } = view;
  const remainingReputation = Math.max(0, bar.to - reputation);
  return (
    <div className="home-rank-up" data-testid="home-rank-up" data-target-rank={view.target.level}>
      <div className="home-rank-up__bar-row">
        <span className="home-rank-up__target">{view.targetJa}</span>
        <span
          className={`home-rank-up__track${bar.met && view.rows.length === 0 ? " home-rank-up__track--met" : ""}`}
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={bar.percent}
          aria-label={
            bar.met
              ? t("home.rank.reputationBarMetAria", { reputation })
              : t("home.rank.reputationBarRemainingAria", { remaining: remainingReputation, reputation, to: bar.to })
          }
        >
          <span className="home-rank-up__fill" style={{ width: `${bar.percent}%` }} />
        </span>
        <span className="home-rank-up__rep" data-testid="home-rank-up-reputation">
          {bar.met ? (
            <>
              {t("home.rank.reputationMet")}
              <span className="home-rank-up__check" aria-label={t("home.rank.metAria")}>
                <UiIcon name="check" size="text" />
              </span>
            </>
          ) : (
            t("home.rank.remaining", { n: remainingReputation })
          )}
        </span>
      </div>
      {button && needsPurchase ? (
        <div className="home-rank-up__action">
          <button
            type="button"
            className="cta-button cta-button--primary home-rank-up__button"
            data-testid="home-rank-up-purchase"
            disabled={!onOpenPurchase}
            onClick={onOpenPurchase}
          >
            <UiIcon name="shop" size="status" /> {t("purchase.entry.rankUpLocked")}
          </button>
        </div>
      ) : button ? (
        <div className="home-rank-up__action">
          <button
            type="button"
            className="cta-button cta-button--primary home-rank-up__button"
            data-testid="home-rank-up-button"
            disabled={!button.affordable || !onRankUp}
            aria-disabled={!button.affordable || !onRankUp}
            onClick={onRankUp}
          >
            <UiIcon name="home" size="status" /> {button.labelJa}
          </button>
          {button.shortJa && (
            <p className="home-rank-up__short" data-testid="home-rank-up-short">
              {button.shortJa}
            </p>
          )}
        </div>
      ) : (
        <ul className="home-rank-up__rows" data-testid="home-rank-up-rows">
          {view.rows.map((row) => (
            <li key={row.kind} className="home-rank-up__row" data-rank-up-row={row.kind}>
              <span className="home-rank-up__box" aria-hidden="true">
                <UiIcon name="checkbox" size="text" />
              </span>
              <span className="home-rank-up__label">
                {row.keyPizzas && row.keyPizzaProgress ? (
                  <RankUpKeyPizzasLabel
                    items={row.keyPizzas}
                    current={row.keyPizzaProgress.current}
                    target={row.keyPizzaProgress.target}
                  />
                ) : (
                  row.labelJa
                )}
              </span>
              {row.countJa && <span className="home-rank-up__count">{row.countJa}</span>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function RankUpKeyPizzasLabel({
  items,
  current,
  target,
}: {
  items: readonly RankUpKeyPizzaItem[];
  current: number;
  target: number;
}) {
  const placeholder = "\u0000";
  const [prefix, suffix = ""] = t("rankUp.keyPizzas", { names: placeholder, current, target }).split(placeholder);
  const separator = t("rankUp.separator");
  return (
    <>
      {prefix}
      {items.map((item, i) => (
        <span key={item.recipeId} data-key-pizza-id={item.recipeId} data-key-pizza-met={item.met ? "true" : "false"}>
          {i > 0 ? separator : null}
          {item.nameJa}
          {item.met && (
            <>
              {" "}
              <span className="home-rank-up__check" aria-label={t("home.rank.metAria")}>
                <UiIcon name="check" size="text" />
              </span>
            </>
          )}
        </span>
      ))}
      {suffix}
    </>
  );
}
