import type { ReactNode } from "react";
import tetoImg from "../assets/characters/teto.webp";
import mitoImg from "../assets/characters/mito.webp";
import blueImg from "../assets/characters/blue.webp";
import type { ShopProgressState } from "../logic/progression/shopProgress";
import { dexDiscoveredCount, dexRecipes, menuCountableDex } from "../state/recipeChapters";
import type { DexState } from "../state/dex";
import { homeBubbleJa } from "../state/homeBubble";
import { SaveNoticeBanner } from "../components/SaveNoticeBanner";
import type { SaveNotice } from "../state/saveHealth";
import type { ShopReputationStatus } from "../logic/progression/shopStatus";
import { RESEARCH_POINTS_COPY } from "../components/ResearchPointsNote";
import { shopCopy } from "../logic/progression/shopCopy";
import { rankLabel } from "../logic/progression/shopRank";
import { HomeTabBar } from "./HomeTabBar";
import { shopHeroArtFor } from "./shopHeroArt";
import { useRef } from "react";

/**
 * HOME screen (Issue #24, visual pass Issue #39 PS3). The app's landing screen and
 * navigation hub -- "てっちゃんのピザ屋さん", a warm wood/brick pizzeria storefront -- with a primary
 * CTA into Pizza Select, a secondary CTA into Lunch Rush, and sub navigation into the game's
 * other existing features (Dex, Shop). Purely presentational -- every number shown here
 * (Pitz, Dex progress) comes from `GameState`/`persistence.ts` via props, never hard-coded,
 * and every action is a callback into App.tsx, which owns all real state/reducers. This keeps
 * HOME and GAME (./GameScreen.tsx) as two thin views over one shared App-level state, not two
 * copies of game logic. The hero shows all three official character portraits already used
 * elsewhere in the game (Teto/Mito/Blue, `../assets/characters/*.webp`) -- no generated or
 * substitute artwork.
 *
 * HOME Weekly Ranking route: the sub-navigation grid's 4th card was "実績" (Achievements,
 * disabled/"近日公開" -- no backing mission/stat system exists in this codebase yet, see Issue
 * #24). It's swapped here for "🏆 ランキング" (opens the same `WeeklyRankingOverlay` Lunch Rush
 * RESULT's "ランキングを見る" already opens, via `onOpenRanking`), keeping this grid's existing
 * 2x2 layout intact rather than growing it to a 5th, orphaned card. This is a UI-only swap --
 * Achievements' own feature/spec is untouched and simply not surfaced in this grid slot for
 * now; it returns once it has real content instead of a permanent placeholder. "設定"
 * (Settings) opens `SettingsOverlay` (Issue #89 Reset 1A) -- its first and, today, only content
 * is Full Game Reset.
 */

interface HomeScreenProps {
  pitzBalance: number;
  dex: DexState;
  /** B案 Phase 3b (shop model only): the shop state, so an identified recipe waiting for its stage is not counted as developed. */
  shop?: ShopProgressState;
  /** Inventory Screen: read-only "how many ingredients do I currently own" sub-label -- the
   *  same `ownedIngredientIds` SSOT already threaded through GAME (see GameState), never a
   *  separately-maintained count. */
  ownedIngredientCount: number;
  totalIngredientCount: number;
  onStartFreePlay: () => void;
  /** Progression 2.0 Phase 3-2 (Issue #194): starts a free-cook round directly -- no recipe
   *  selection, every OWNED ingredient offered. Optional so existing test call sites compile; the
   *  button only renders when it is wired. */
  onStartFreeCook?: () => void;
  onStartLunchRush: () => void;
  /** Dinner Mission DM-3 (Issue #242): opens Mission Select. Optional so existing test call sites
   *  compile; the card only renders when it is wired. */
  onOpenDinner?: () => void;
  /** How many Dinner missions are unlocked (derived from the Dex; locked ones are still listed). */
  dinnerUnlockedCount?: number;
  /** Progression 2.0 Phase 3-3 (Issue #198): true before the player's first-ever discovery --
   *  Lunch Rush needs at least one discovered recipe to pick orders from that mean anything, so
   *  it stays closed (disabled, with an explanatory line) until then. Defaults to `false` so
   *  existing test call sites that predate this phase keep their exact pre-Phase-3-3 rendering. */
  lunchRushLocked?: boolean;
  /** Issue #212 (OD-2): discovered recipes exist but none is cookable with the stock on hand, so
   *  Lunch Rush cannot start until the Shop restocks something. */
  lunchRushNoCookable?: boolean;
  onOpenDex: () => void;
  onOpenShop: () => void;
  onOpenInventory: () => void;
  onOpenSettings: () => void;
  /** 更新情報 (changelog): small secondary entry in the footer. Optional so existing test call
   *  sites compile; the entry only renders when it is wired. */
  onOpenChangelog?: () => void;
  /** HOME Weekly Ranking route (Issue #87 Firebase Ranking 1.0 Phase 2A follow-up): opens the
   *  same `WeeklyRankingOverlay` App.tsx already mounts for Lunch Rush RESULT's own "ランキング
   *  を見る" button (`isRankingOpen`/`setRankingOpen`) -- HOME just gets a second entry point
   *  into that one piece of state, never a second ranking UI or fetch path. */
  onOpenRanking: () => void;
  /** Progression 2.0 W1 Discovery 2.0 (W1-e): derived, never persisted. NEW materials waiting in
   *  the Shop (unlocked, not bought yet) -> a "NEW n" badge on the Shop card. */
  newShopMaterialCount?: number;
  /** A recipe was discovered this round (transient `justDiscovered`) -> "NEW" on the Dex card. */
  dexHasNew?: boolean;
  /** Undiscovered recipes cookable with what the player owns right now (DISCOVERABLE). */
  discoverableCount?: number;
  /** Save Protection PR-2 (#560): a situation with the player's save worth telling them about. Optional; nothing renders
   *  when absent, so HOME is unchanged for every healthy save. */
  saveNotice?: SaveNotice | null;
  onAcknowledgeSaveNotice?: () => void;
  /** R8 (#617): the round journal's notices (a round completed for the player, a kept journal, a failed save). Optional. */
  roundNotices?: ReactNode;
  /** B案 Phase 2a (shop model, Preview only): takes a service order (the Mito order from the menu). When wired, the primary
   *  CTA becomes 「注文を受ける」 and Pizza Select moves to a small link under the CTAs. Absent under the legacy model. */
  onTakeOrder?: () => void;
  /** B案 Phase 2a (shop model only): the reputation line under the header. `null` / absent: nothing renders. */
  shopStatus?: ShopReputationStatus | null;
  /** B案 Phase 3c (shop model only): the research point balance, as a pill beside Pitz. `null` / absent: nothing renders. */
  researchPointBalance?: number | null;
}

export function HomeScreen({
  pitzBalance,
  dex,
  shop,
  ownedIngredientCount,
  totalIngredientCount,
  onStartFreePlay,
  onStartFreeCook,
  onStartLunchRush,
  onOpenDinner,
  dinnerUnlockedCount = 0,
  lunchRushLocked = false,
  lunchRushNoCookable = false,
  onOpenDex,
  onOpenShop,
  onOpenInventory,
  onOpenSettings,
  onOpenChangelog,
  onOpenRanking,
  newShopMaterialCount = 0,
  dexHasNew = false,
  discoverableCount = 0,
  saveNotice = null,
  onAcknowledgeSaveNotice,
  roundNotices = null,
  onTakeOrder,
  shopStatus = null,
  researchPointBalance = null,
}: HomeScreenProps) {
  // B案 Phase 3a: the Dex's recipes (legacy: every recipe, as before; shop: the curated 60).
  const totalRecipes = dexRecipes().length;
  const discoveredCount = dexDiscoveredCount(menuCountableDex(dex, shop));
  // Phase 4 UI P5 (Q5(a)): under the shop model HOME is 看板・情報カード・ヒーロー・2x2 (+ the 特別注文 card) and the tab bar;
  // the other entries moved (図鑑 -> the info card, 材料 -> inside 仕入れ, ランキング -> Lunch Rush, 練習 -> the Dex, 更新情報 ->
  // 通知, ⚙️ -> 設定). Legacy HOME keeps its own skeleton (Q12).
  const shopHome = onTakeOrder !== undefined;
  const screenRef = useRef<HTMLDivElement>(null);
  // Phase 4 UI P4: the hero's shop picture follows the stage of the title ladder (`shopStatus.rank`); legacy: none.
  const heroArt = shopStatus ? shopHeroArtFor(shopStatus.rank) : null;

  return (
    <div className={shopHome ? "home-screen home-screen--tabbed" : "home-screen"} ref={screenRef}>
      <header className="app-header app-header--shop-sign">
        {/* Phase 4 UI P3 (shop model): the shop name moves out of the header bar onto the title sign below. */}
        {onTakeOrder ? (
          <span className="app-header__title app-header__title--compact" aria-hidden="true">
            {"\u{1F355}"}
          </span>
        ) : (
          <h1 className="app-header__title">{"\u{1F355}"} てっちゃんのピザ屋さん</h1>
        )}
        <div className="app-header__actions">
          <span className="app-header__pitz" aria-label={`Pitz残高 ${pitzBalance}`}>
            {"\u{1FA99}"} {pitzBalance}
          </span>
          {researchPointBalance !== null && (
            <span
              className="app-header__pitz app-header__research-points"
              data-testid="home-research-points"
              aria-label={`${RESEARCH_POINTS_COPY.label} ${researchPointBalance}（${RESEARCH_POINTS_COPY.usable}）`}
              title={RESEARCH_POINTS_COPY.usable}
            >
              {RESEARCH_POINTS_COPY.icon} {researchPointBalance}
            </span>
          )}
          <span
            className="app-header__dex-pill"
            aria-label={`ピザ図鑑 ${shopCopy("発見数", "メニュー")} ${discoveredCount} / ${totalRecipes}`}
          >
            {"\u{1F451}"} メニュー {discoveredCount}/{totalRecipes}
          </span>
          {!shopHome && (
            <button
              type="button"
              className="app-header__settings-button"
              onClick={onOpenSettings}
              aria-label="設定"
            >
              {"\u{2699}\u{FE0F}"}
            </button>
          )}
        </div>
      </header>

      {saveNotice && (
        <SaveNoticeBanner notice={saveNotice} onOpenSettings={onOpenSettings} onAcknowledge={onAcknowledgeSaveNotice} />
      )}

      {roundNotices}

      {onTakeOrder && (
        <div className="home-sign" data-testid="home-sign">
          <h1 className="home-sign__name">てっちゃんのピザ屋さん</h1>
        </div>
      )}

      {shopStatus && (
        <section
          className="home-info-card home-reputation"
          data-testid="home-reputation"
          aria-label={`評判 ${shopStatus.reputation}、${rankLabel(shopStatus.rank)}${
            shopStatus.nextRank !== null ? `、次のランクまであと${shopStatus.nextRank.floor - shopStatus.reputation}` : ""
          }`}
        >
          {/* Phase 4 UI P3 (Q3(c)): ★ plus a small number. The ★ is the reputation's mark, not a star count: how
              many ★ each title is worth is not fixed by the design doc, so no 1-5 star meter is drawn here. */}
          <div className="home-info-card__top">
            <span className="home-info-card__rep home-reputation__value">
              <span className="home-info-card__star" aria-hidden="true">
                {"\u{2B50}"}
              </span>
              <span className="home-info-card__rep-label">評判</span> <strong>{shopStatus.reputation}</strong>
            </span>
            {/* B案 Phase 2b (Owner 2026-11-26): the owner's title replaces 「第○章」 (./shopRank.ts). */}
            <span className="home-info-card__title-tag home-reputation__chapter" data-shop-rank={shopStatus.rank.level}>
              {rankLabel(shopStatus.rank)}
            </span>
          </div>
          <p className="home-info-card__next home-reputation__next">
            {shopStatus.nextRank !== null
              ? `次のランクまで あと ${shopStatus.nextRank.floor - shopStatus.reputation}（${shopStatus.nextRank.title}）`
              : "最高ランク"}
          </p>
          <dl className="home-info-card__stats">
            <div className="home-info-card__stat" data-testid="home-info-undeveloped">
              <dt>未開発</dt>
              <dd>あと {Math.max(0, totalRecipes - discoveredCount)}品</dd>
            </div>
            <div className="home-info-card__stat" data-testid="home-info-pitz">
              <dt>Pitz</dt>
              <dd>{"\u{1FA99}"} {pitzBalance}</dd>
            </div>
            {/* Phase 4 UI P5 (Q5(a)): the ピザ図鑑 opens from here; HOME has no separate Dex card any more. */}
            <div className="home-info-card__stat home-info-card__stat--dex" data-testid="home-info-menu">
              <dt>メニュー</dt>
              <dd>
                <button
                  type="button"
                  className="home-info-card__dex-button"
                  onClick={onOpenDex}
                  aria-label={`ピザ図鑑を開く（メニュー ${discoveredCount}/${totalRecipes}${dexHasNew ? "、NEW" : ""}）`}
                >
                  {discoveredCount}/{totalRecipes}
                  <span className="home-info-card__dex-hint" aria-hidden="true">
                    {"\u{1F4D6}"} 図鑑
                  </span>
                  {dexHasNew && (
                    <span className="home-menu__badge" aria-hidden="true">
                      NEW
                    </span>
                  )}
                </button>
              </dd>
            </div>
          </dl>
        </section>
      )}

      <section className="home-hero">
        <div className="home-hero__oven-glow" aria-hidden="true" />
        <div className="home-hero__bubble">
          {homeBubbleJa({ lunchRushLocked, newShopMaterialCount, discoverableCount })}
        </div>
        <div className="home-hero__cast">
          <img className="home-hero__sidekick home-hero__sidekick--mito" src={mitoImg} alt="ミト" />
          {/* Phase 4 UI P4 (shop model only): the centre is the shop picture of the current stage (it already shows
              てっちゃん full-body), picked from the title ladder's stage (./shopHeroArt.ts). Legacy keeps the portrait. */}
          {heroArt ? (
            <img
              key={heroArt.key}
              className="home-hero__shop"
              data-testid="home-hero-shop"
              data-shop-hero={heroArt.key}
              src={heroArt.src}
              alt={`てっちゃんの${heroArt.stage}`}
            />
          ) : (
            <img className="home-hero__teto" src={tetoImg} alt="てっちゃん" />
          )}
          <img className="home-hero__sidekick home-hero__sidekick--blue" src={blueImg} alt="ブルー" />
        </div>
      </section>

      {onTakeOrder ? (
        /* Phase 4 UI P3 (shop model): the mock's 2x2 actions, row-major in DOM so focus/reading order = visual order:
           注文を受ける（橙）/ メニュー開発（水色） then お店（緑）/ ランチラッシュ（黄）. Before the first menu is developed
           only the emphasis moves (メニュー開発 becomes primary); the four slots never move. Legacy keeps the block below (Q12). */
        <div className="home-cta-row home-cta-row--grid" data-testid="home-actions">
          <button type="button" className="cta-button cta-button--primary cta-button--home home-action--order" onClick={onTakeOrder}>
            {"\u{1F9FE}"} 注文を受ける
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
              {"\u{1F3A8}"} メニュー開発
            </button>
          )}
          <button
            type="button"
            className="cta-button cta-button--secondary cta-button--home-secondary home-action--shop"
            onClick={onOpenShop}
            data-testid="home-action-shop"
          >
            {"\u{1F6D2}"} 仕入れ
          </button>
          <button
            type="button"
            className="cta-button cta-button--secondary cta-button--home-secondary home-action--lunch"
            onClick={onStartLunchRush}
            disabled={lunchRushLocked || lunchRushNoCookable}
            aria-disabled={lunchRushLocked || lunchRushNoCookable}
          >
            {"\u{23F1}\u{FE0F}"} ランチラッシュ
          </button>
          {lunchRushLocked && (
            <p className="home-lunch-rush-hint">
              {"\u{1F512}"} まずメニューを1品開発しよう
            </p>
          )}
          {!lunchRushLocked && lunchRushNoCookable && (
            <p className="home-lunch-rush-hint home-lunch-rush-hint--no-stock">
              {"\u{1F6D2}"} 材料不足でランチラッシュできません
            </p>
          )}
        </div>
      ) : (
      <div className="home-cta-row">
        {/* Progression 2.0 Phase 3-3 (Issue #198, Recipe Select design option C) + W1 I5b-4: the
            HOME CTAs always keep the same 2+1 skeleton -- 「ピザを作る」 / 「ランチラッシュ」 on the top
            row, a full-width フリークッキング row below -- in the same DOM order (focus/reading
            order = visual order). Before the player's first-ever discovery only the *emphasis*
            moves: フリークッキング (the actual discovery path) takes the primary styling as
            「フリークッキングで探す」, 「ピザを作る」 demotes to secondary but never disappears (it
            still opens Pizza Select, whose margherita card routes back into Free Cooking, see
            PizzaSelectScreen), and ランチラッシュ stays disabled. The earlier fresh-save layout put
            all three in one row, where each label wrapped into a 5-7 line pill at 390/360px. */}
        {onTakeOrder ? (
          <button type="button" className="cta-button cta-button--primary cta-button--home home-action--order" onClick={onTakeOrder}>
            {"\u{1F9FE}"} 注文を受ける
          </button>
        ) : (
          <button
            type="button"
            className={
              lunchRushLocked && onStartFreeCook
                ? "cta-button cta-button--secondary cta-button--home-secondary"
                : "cta-button cta-button--primary cta-button--home"
            }
            onClick={onStartFreePlay}
          >
            {"\u{1F355}"} ピザを作る
          </button>
        )}
        <button
          type="button"
          className="cta-button cta-button--secondary cta-button--home-secondary home-action--lunch"
          onClick={onStartLunchRush}
          disabled={lunchRushLocked || lunchRushNoCookable}
          aria-disabled={lunchRushLocked || lunchRushNoCookable}
        >
          {"\u{23F1}\u{FE0F}"} ランチラッシュ
        </button>
        {onStartFreeCook &&
          (lunchRushLocked ? (
            <button
              type="button"
              className="cta-button cta-button--primary cta-button--home cta-button--free-cook cta-button--free-cook-lead home-action--research"
              onClick={onStartFreeCook}
            >
              {"\u{1F3A8}"} {shopCopy("レシピ発見", "メニュー開発")}
              <span className="cta-button__sub">
                {shopCopy("持っている食材で、新しいレシピを発見しよう", "持っている食材で、新しいメニューを開発しよう")}
              </span>
            </button>
          ) : (
            <button
              type="button"
              className="cta-button cta-button--secondary cta-button--home-secondary cta-button--free-cook home-action--research"
              onClick={onStartFreeCook}
            >
              {"\u{1F3A8}"} {shopCopy("レシピ発見", "メニュー開発")}
            </button>
          ))}
        {lunchRushLocked && (
          <p className="home-lunch-rush-hint">
            {"\u{1F512}"} {shopCopy("まず1枚ピザを発見しよう", "まずメニューを1品開発しよう")}
          </p>
        )}
        {!lunchRushLocked && lunchRushNoCookable && (
          <p className="home-lunch-rush-hint home-lunch-rush-hint--no-stock">
            {"\u{1F6D2}"} 材料不足でランチラッシュできません
          </p>
        )}
        {onTakeOrder && (
          <button type="button" className="home-select-link" onClick={onStartFreePlay}>
            {"\u{1F355}"} メニューから選んで練習する
          </button>
        )}
      </div>
      )}

      <section className="home-menu" aria-label="メニュー">
        {/* Dinner Mission DM-3 (Issue #242): a wide card at the head of the menu, below the
            unchanged 2+1 CTA skeleton. Shown even with nothing unlocked -- it says so. */}
        {onOpenDinner && (
          <button type="button" className="home-menu__card home-menu__card--wide home-menu__card--dinner" onClick={onOpenDinner}>
            <span className="home-menu__icon">{"\u{1F319}"}</span>
            <span className="home-menu__label">特別注文</span>
            <span className="home-menu__sub">
              {dinnerUnlockedCount > 0
                ? `時間内に指定のピザを全部作ろう！（解放 ${dinnerUnlockedCount}）`
                : shopCopy("時間内に指定のピザを全部作ろう！ 発見で解放", "時間内に指定のピザを全部作ろう！ メニュー開発で解放")}
            </span>
          </button>
        )}
        {!shopHome && (
        <button type="button" className="home-menu__card" onClick={onOpenDex}>
          <span className="home-menu__icon">{"\u{1F4D6}"}</span>
          <span className="home-menu__label">
            ピザ図鑑
            {dexHasNew && <span className="home-menu__badge">NEW</span>}
          </span>
          <span className="home-menu__sub">
            {shopCopy("発見", "メニュー")} {discoveredCount}/{totalRecipes}
          </span>
        </button>
        )}
        {!onTakeOrder && (
          <button type="button" className="home-menu__card home-menu__card--shop" onClick={onOpenShop}>
            <span className="home-menu__icon">{"\u{1F3EA}"}</span>
            <span className="home-menu__label">
              お店
              {newShopMaterialCount > 0 && <span className="home-menu__badge">NEW {newShopMaterialCount}</span>}
            </span>
            <span className="home-menu__sub">所持 Pitz {pitzBalance}</span>
          </button>
        )}
        {!shopHome && (
        <>
        <button type="button" className="home-menu__card" onClick={onOpenInventory}>
          <span className="home-menu__icon">{"\u{1F9FA}"}</span>
          <span className="home-menu__label">材料</span>
          <span className="home-menu__sub">
            所持 {ownedIngredientCount}/{totalIngredientCount}種
          </span>
        </button>
        <button type="button" className="home-menu__card" onClick={onOpenRanking}>
          <span className="home-menu__icon">{"\u{1F3C6}"}</span>
          <span className="home-menu__label">ランキング</span>
          <span className="home-menu__sub">週間ランキング</span>
        </button>
        </>
        )}
      </section>

      {shopHome ? (
        <HomeTabBar
          onHome={() => screenRef.current?.scrollTo?.({ top: 0, behavior: "smooth" })}
          onOpenChangelog={onOpenChangelog}
          onOpenShop={onOpenShop}
          onOpenSettings={onOpenSettings}
        />
      ) : (
      <footer className="home-footer">
        <div className="home-footer__row">
          <p className="home-footer__message">{"\u{1F43E}"} いいピザは、いい一日をつくる！</p>
          {onOpenChangelog && (
            <button type="button" className="home-footer__changelog" onClick={onOpenChangelog}>
              {"\u{1F4E3}"} 更新情報
            </button>
          )}
        </div>
      </footer>
      )}
    </div>
  );
}
