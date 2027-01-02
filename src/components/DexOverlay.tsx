import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { getRecipe, RECIPES, type Recipe, type RecipeId } from "../data/recipes";
import { getCookingProfile, postBakeSteps } from "../data/cookingProfiles";
import { resolveRequestedSliceCount } from "../logic/cut/types";
import { getIngredient } from "../data/ingredients";
import type { DexState } from "../state/dex";
import type { InventoryState } from "../state/inventory";
import { activeProgressionModel } from "../logic/progression/progressionModel";
import { acquiredDescriptionIdsOf, EMPTY_SHOP_PROGRESS, type ShopProgressState } from "../logic/progression/shopProgress";
import { identifiedAwaitingDexLine, stageMenuHeading, stageTitle, stageUnlockLabel } from "../logic/progression/shopStageView";
import {
  buildRecipeChapters,
  chapterProgress,
  dexDiscoveredCount,
  dexRecipes,
  isChapterCleared,
  menuCountableDex,
} from "../state/recipeChapters";
import { recipeDiscoveryState, type RecipeDiscoveryState } from "../state/recipeDiscoveryState";
import { totalStars } from "../logic/mastery";
import { researchEntryViews, type ResearchEntryView } from "../state/discoveryHint";
import { discoverableHintCandidates } from "../logic/discovery/hintTarget";
import { isResearchStockBlocked } from "../state/researchStockBlock";
import type { TechniqueDexView } from "../logic/techniques/dexView";
import { IngredientGlyph } from "./IngredientGlyph";
import { PizzaThumbnail } from "./PizzaThumbnail";
import { ShopHintBoard } from "./ShopHintBoard";
import type { ShopHintBoardView, ShopHintItemKind } from "../logic/progression/shopHints";
import { describeUndiscoveredRecipe, revealedIngredientIdsFromBoard } from "../logic/dexDescriptionMask";
import { AnonymousLockFrame } from "./AnonymousLockFrame";
import { ANONYMOUS_LOCK_HINTS } from "./anonymousLockHints";
import { isBackdropTap, useModalEscape } from "./modalDismiss";
import { ModalCloseButton } from "./ModalSheet";
import { UiIcon } from "./UiIcon";
import { t } from "../i18n";

interface DexOverlayProps {
  dex: DexState;
  /** B案 Phase 3b (shop model only): the shop state -- a recipe identified before its stage opened shows as 判明 with the shop form it
   *  joins the menu at, and is not counted as developed. Absent (legacy, older call sites): nothing changes. */
  shop?: ShopProgressState;
  /** Recipe discovered for the very first time this round (drives the NEW badge). */
  newlyDiscoveredId: string | null;
  /** Recipe whose Dex BEST just improved on a repeat play this round (drives the NEW BEST
   *  badge). Mutually exclusive with `newlyDiscoveredId` in practice: a first discovery
   *  shows NEW, not NEW BEST — the caller only sets one of the two per round. */
  newBestRecipeId: string | null;
  onClose: () => void;
  /** Issue #1282: footer tab bar, passed only when the Dex was opened from a tab (not from a result / game overlay). Makes the Dex a full-height tab screen. */
  tabBar?: ReactNode;
  /** Progression 2.0 W1 Discovery 2.0 (W1-f): inputs of the derived discovery state behind an
   *  undiscovered slot's tag. Optional (empty) so older call sites keep compiling. */
  ownedIngredientIds?: readonly string[];
  unlockedForShopIngredientIds?: readonly string[];
  inventory?: InventoryState;
  /** A 🎨-tagged slot's CTA (Free Cooking) and a 🏪-tagged slot's CTA (Shop). */
  onGoFreeCook?: () => void;
  onOpenShop?: () => void;
  /** Discovery Hint 2.0 (#229 229-D): a 🎨 (DISCOVERABLE) slot's 「💡 ヒントを見る」 -- Free Cooking
   *  with the hint sheet on that slot's recipe. When given it replaces the 「レシピ発見へ」
   *  CTA (it starts Free Cooking too). The id travels only through this callback: the slot's DOM
   *  never carries it. */
  onShowHint?: (recipeId: string) => void;
  /** Discovery 3.0 Research Recipe (#346 S2): the stored hint ledger, read only to tell whether
   *  STRUCTURE was bought (the research card then, and only then, shows the ingredient total). */
  discoveryHintFacts?: Readonly<Record<string, readonly string[]>>;
  /** #346 S3: a Research Entry card's 「このピザを研究する」 -- Free Cooking with that entry as the
   *  Research Target. Offered only for an entry that is cookable now (DISCOVERABLE). */
  onResearch?: (recipeId: string) => void;
  /** Cooking Techniques TQ-1D: the 「調理法」 section (../logic/techniques/dexView.ts). A discovered technique shows
   *  its name; an undiscovered one whose affordance is open shows only 「？？？」 and its riddle; the rest are absent. */
  techniqueViews?: readonly TechniqueDexView[];
  /** B案 Phase 3d (shop model only): the research point hints. Every recipe of an open stage (developed or not) gets a 「🔬 ヒント」
   *  fold with its board (what is known, the 「？」 slots, the items for sale). Absent (legacy): nothing renders. */
  shopHint?: {
    boardOf: (recipeId: string) => ShopHintBoardView | null;
    onBuy: (recipeId: string, kind: ShopHintItemKind, expectedPrice: number) => void;
  };
  /** Phase 4 UI P5 (shop model, Owner 2026-12-01 案 3a): 「メニューから選んで練習する」 moved here from HOME. The caller passes it
   *  only on HOME with at least one developed menu; absent: nothing renders. */
  onStartPractice?: () => void;
  /** #973: the stage tab to open on (null = decide from the newly discovered / new-best recipe). */
  initialChapter?: number | null;
  onChapterChange?: (chapter: number) => void;
}

/** B案 Phase 3d: one recipe's research point hint fold (closed by default; the summary says how much is known). */
function ShopHintFold({ board, onBuy }: { board: ShopHintBoardView; onBuy: (kind: ShopHintItemKind, expectedPrice: number) => void }) {
  const known =
    board.slots.filter((s) => s.ingredientId !== null).length +
    [board.shape, board.method, board.sauceIds].filter((v) => v !== null).length +
    (board.countRevealed ? 1 : 0);
  return (
    <details className="dex-card__shop-hint" data-testid="dex-shop-hint">
      <summary className="dex-card__shop-hint-summary">
        <UiIcon name="microscope" size="text" /> {t("dex.hint")}{known > 0 ? t("dex.hintKnown", { known }) : ""}
      </summary>
      <ShopHintBoard board={board} onBuy={onBuy} headingLevel="h4" />
    </details>
  );
}

/** #346 S2/S3: one anonymous Research Entry card. The label is a plain "this card" marker in the
 *  stable anonymous order -- never a name, No.xx or recipe id. S3 adds the research CTA, shown only
 *  for an entry the player can cook right now (the id travels through the callback, never the DOM). */
/** #378 Option 1: the fixed, recipe-agnostic notice of a stock-blocked entry. Never a name, count or missing count. */
export const RESEARCH_STOCK_NOTICE_JA = t("dex.researchNeedsIngredients");

function ResearchEntryCard({
  view,
  onResearch,
  stockBlocked,
  onOpenShop,
  maskedDescription,
}: {
  view: ResearchEntryView;
  onResearch?: () => void;
  /** #378: the entry cannot start because of stock (`isResearchStockBlocked`); never set together with `onResearch`. */
  stockBlocked?: boolean;
  onOpenShop?: () => void;
  /** Phase 4 UI P7 (shop model only, primary proposal 2c): masked recipe description (`null` for `mysteryLock`). */
  maskedDescription?: string | null;
}) {
  return (
    <div className="dex-research-card">
      <h3 className="dex-card__research-title">{view.label}</h3>
      {maskedDescription && (
        <p className="dex-card__masked-desc dex-card__masked-desc--research" data-testid="dex-research-masked-description">
          {maskedDescription}
        </p>
      )}
      <p className="dex-card__research-sub">{t("dex.known")}</p>
      <ul className="dex-card__research-facts">
        {view.knownExactIngredientIds.map((id) => (
          <li key={id} className="dex-card__research-fact--known">
            <span className="dex-card__research-known-check" aria-hidden="true" data-research-known-check="">
              <UiIcon name="check" size="text" />
            </span>
            {t("dex.usesIngredient", { name: getIngredient(id)?.nameJa ?? "" })}
          </li>
        ))}
        {view.classLinesJa.map((line, i) => (
          <li key={`class-${i}`} className="dex-card__research-fact--class">
            <span className="dex-card__research-class-mark" aria-hidden="true" data-research-class-mark="">
              <UiIcon name="triangle" size="text" />
            </span>
            {line}
          </li>
        ))}
        {view.totalIngredientCount !== null && <li>{t("dex.totalKinds", { n: view.totalIngredientCount })}</li>}
      </ul>
      {onResearch && (
        <button
          type="button"
          className="dex-card__tag-cta dex-card__tag-cta--research"
          onClick={onResearch}
          aria-label={t("dex.researchLabel", { label: view.label })}
        >
          <UiIcon name="search" size="status" /> {t("dex.researchThis")}
        </button>
      )}
      {stockBlocked && (
        <>
          <p className="dex-card__research-stock-notice" data-research-stock-blocked="true">
            {RESEARCH_STOCK_NOTICE_JA}
          </p>
          {onOpenShop && (
            <button
              type="button"
              className="dex-card__tag-cta dex-card__tag-cta--shop"
              onClick={onOpenShop}
              aria-label={t("dex.buyLabel", { label: view.label })}
            >
              <UiIcon name="cart" size="text" /> {t("dex.buy")}
            </button>
          )}
        </>
      )}
    </div>
  );
}

/** W1-f: an undiscovered slot says only which kind of "next" it is (L1) -- never the recipe's
 *  name, preview, ingredients or name length. UNKNOWN slots are not talked about (P-4). */
function UndiscoveredSlot({
  slot,
  state,
  onGoFreeCook,
  onOpenShop,
  onShowHint,
  shopHintFold,
  maskedDescription,
}: {
  slot: number;
  state: Exclude<RecipeDiscoveryState, "DISCOVERED">;
  onGoFreeCook?: () => void;
  onOpenShop?: () => void;
  /** 229-D: already bound to this slot's recipe by the parent (a closure, not a prop value). */
  onShowHint?: () => void;
  /** B案 Phase 3d: the slot's research point hint fold (shop model, open stage), already bound by the parent. */
  shopHintFold?: ReactNode;
  /** Phase 4 UI P7 (shop model only): masked recipe description (`null` for `mysteryLock` or legacy). */
  maskedDescription?: string | null;
}) {
  const tag =
    state === "DISCOVERABLE"
      ? ANONYMOUS_LOCK_HINTS.DISCOVERABLE
      : state === "KNOWN_BUT_MISSING_MATERIAL"
        ? ANONYMOUS_LOCK_HINTS.SHOP
        : null;
  const cta = state === "DISCOVERABLE" ? onGoFreeCook : state === "KNOWN_BUT_MISSING_MATERIAL" ? onOpenShop : undefined;
  return (
    <AnonymousLockFrame
      lead={`No.${String(slot).padStart(2, "0")}`}
      hint={tag ?? ANONYMOUS_LOCK_HINTS.UNKNOWN}
      tagged={!!tag}
      dataAttributes={{ "data-dex-state": state }}
    >
      {maskedDescription && (
        <p className="dex-card__masked-desc" data-testid="dex-masked-description">
          {maskedDescription}
        </p>
      )}
      {state === "DISCOVERABLE" && onShowHint ? (
        <button type="button" className="dex-card__tag-cta dex-card__tag-cta--hint" onClick={onShowHint}>
          <UiIcon name="bulb" size="status" /> {t("dex.viewHint")}
        </button>
      ) : (
        tag &&
        cta && (
          <button
            type="button"
            className={state === "KNOWN_BUT_MISSING_MATERIAL" ? "dex-card__tag-cta dex-card__tag-cta--shop" : "dex-card__tag-cta"}
            onClick={cta}
          >
            {state === "DISCOVERABLE" ? t("dex.toMenuDev") : t("dex.buy")}
          </button>
        )
      )}
      {shopHintFold}
    </AnonymousLockFrame>
  );
}

/** Discovery 3.0 PR-4b-A (D-2): with more than one DISCOVERABLE unknown, the Dex says only that
 *  "there is still a pizza to find" -- one card, no number, no slot, no per-recipe Hint entrance. */
function AggregatedUnknownCard({ onGoFreeCook }: { onGoFreeCook?: () => void }) {
  return (
    <AnonymousLockFrame
      hint={ANONYMOUS_LOCK_HINTS.AGGREGATED}
      tagged
      dataAttributes={{ "data-dex-state": "DISCOVERABLE", "data-dex-aggregated": "true" }}
    >
      {onGoFreeCook && (
        <button type="button" className="dex-card__tag-cta" onClick={onGoFreeCook}>
          {t("dex.toMenuDev")}
        </button>
      )}
    </AnonymousLockFrame>
  );
}

export function DexOverlay({
  dex,
  shop,
  newlyDiscoveredId,
  newBestRecipeId,
  onClose,
  tabBar = null,
  ownedIngredientIds = [],
  unlockedForShopIngredientIds = [],
  inventory = {},
  onGoFreeCook,
  onOpenShop,
  onShowHint,
  discoveryHintFacts,
  onResearch,
  techniqueViews = [],
  shopHint,
  onStartPractice,
  initialChapter = null,
  onChapterChange,
}: DexOverlayProps) {
  const model = activeProgressionModel();
  const chapters = buildRecipeChapters();
  // Phase 4 UI P7 (shop model only): tab per stage (見習い..匠). Landing on a newly discovered / new-best recipe opens its tab.
  const [activeChapter, setActiveChapter] = useState<number>(() => {
    // #973: coming back from the Shop re-opens the stage the player left, not the first one.
    if (initialChapter !== null && chapters.some((ch) => ch.chapter === initialChapter)) return initialChapter;
    const focusId = newlyDiscoveredId ?? newBestRecipeId;
    if (focusId) {
      const hit = chapters.find((ch) => ch.recipes.some((r) => r.id === focusId));
      if (hit) return hit.chapter;
    }
    return chapters[0]?.chapter ?? 1;
  });
  // The Dex and its Hint/Research candidate list read the active catalog and shop stages.
  const total = dexRecipes().length;
  // B案 Phase 3b: counts read the menu (legacy: the Dex itself, the same array).
  const countDex = menuCountableDex(dex, shop);
  const discoveredCount = dexDiscoveredCount(countDex);
  const isComplete = discoveredCount >= total;
  const mastery = totalStars(dex);
  const inputs = { dex, shop, ownedIngredientIds, unlockedForShopIngredientIds, inventory };
  // D-2 / D-3: a state-derived rule (any save). Two or more DISCOVERABLE unknowns collapse into
  // one aggregated card; their own slots then read as plain unknown slots, so neither the count
  // nor which slots they are reaches the DOM. Zero or one keeps the per-slot 🎨 card unchanged.
  const discoverable = new Set(discoverableHintCandidates(inputs).map((recipe) => recipe.id as string));
  const aggregateUnknown = discoverable.size > 1;
  // #346 S2/S3: S1's projection (+ the Hint ledger's own exact / class facts) is the only authority.
  // B案 Phase 3d (3b 論点): under the shop model only the entries of an open stage are listed (a recipe of a closed stage cannot be
  // researched, so its card would only be a dead end). Legacy: every stage reads as open, so the list is unchanged.
  const researchEntries = researchEntryViews({ dex, shop, ownedIngredientIds, discoveryHintFacts });
  // #346 S4 (OD-RX-1): a registered Research Entry is guided by its own card, so the aggregate card is shown
  // only while some aggregated DISCOVERABLE unknown is NOT a Research Entry. It only ever disappears (no
  // slot, count or existence is newly exposed): the aggregated slots above already read as plain unknowns.
  const researchIds = new Set(researchEntries.map((e) => e.recipeId));
  const showAggregateCard = aggregateUnknown && [...discoverable].some((id) => !researchIds.has(id));
  const cookableNow = (recipeId: string) => discoverable.has(recipeId);
  // #378 Option 1: stock is the explicit cause (registered, every finite material owned, one at stock 0).
  const stockBlockedNow = (recipeId: string) => {
    const recipe = RECIPES.find((r) => r.id === recipeId);
    return !!recipe && isResearchStockBlocked(recipe, { dex, ownedIngredientIds, inventory });
  };
  // W1-d / #973: opened right after a discovery or a new best (Result's 「📖 図鑑を見る」), the Dex lands on that slot.
  const bodyRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const card = bodyRef.current?.querySelector<HTMLElement>(".dex-card--new, [data-dex-new-best]");
    card?.scrollIntoView?.({ block: "center" });
  }, []);
  // #973: a tab tapped from deep in one stage's list (the tabs are sticky) starts the next stage at its top, so its heading and
  // unlock condition are not left above the screen. Higher up (the panel still below the tabs) the scroll position is kept.
  useLayoutEffect(() => {
    const body = bodyRef.current;
    const tabs = body?.querySelector<HTMLElement>(".dex-overlay__tabs");
    const panel = body?.querySelector<HTMLElement>('[role="tabpanel"]');
    if (!body || !tabs || !panel) return;
    const hidden = tabs.getBoundingClientRect().bottom - panel.getBoundingClientRect().top;
    if (hidden > 0) body.scrollTop -= hidden;
  }, [activeChapter]);

  function renderSlot(recipe: Recipe, slot: number) {
    const entry = dex.find((e) => e.recipeId === recipe.id && e.discovered);
    const hintBoard = shopHint?.boardOf(recipe.id) ?? null;
    const hintFold =
      shopHint && hintBoard ? (
        <ShopHintFold board={hintBoard} onBuy={(kind, expectedPrice) => shopHint.onBuy(recipe.id, kind, expectedPrice)} />
      ) : null;
    const isNew = !!entry && recipe.id === newlyDiscoveredId;
    const showNewBest = !!entry && recipe.id === newBestRecipeId;
    if (!entry) {
      const state = recipeDiscoveryState(recipe, inputs);
      const shownState = state === "DISCOVERED" || (aggregateUnknown && state === "DISCOVERABLE") ? "UNKNOWN" : state;
      const maskedDescription = describeUndiscoveredRecipe(recipe, revealedIngredientIdsFromBoard(hintBoard), acquiredDescriptionIdsOf(shop ?? EMPTY_SHOP_PROGRESS));
      return (
        <UndiscoveredSlot
          key={recipe.id}
          slot={slot}
          state={shownState}
          onGoFreeCook={onGoFreeCook}
          onOpenShop={onOpenShop}
          onShowHint={shownState === "DISCOVERABLE" && onShowHint ? () => onShowHint(recipe.id) : undefined}
          shopHintFold={hintFold}
          maskedDescription={maskedDescription}
        />
      );
    }
    // B案 Phase 3b (shop model only): identified before its stage opened -- 判明, joins the menu when the shop grows.
    const awaitingChapter = countDex === dex || countDex.some((e) => e.recipeId === recipe.id) ? null : model.chapterOf(recipe);
    const heading = (
      <h3>
        <span className="dex-card__no">No.{String(slot).padStart(2, "0")}</span> {recipe.nameJa}
        {awaitingChapter !== null && <span className="dex-card__badge dex-card__badge--identified">{t("dex.revealed")}</span>}
        {isNew && <span className="dex-card__badge">NEW</span>}
        {showNewBest && <span className="dex-card__badge dex-card__badge--best">NEW BEST!</span>}
      </h3>
    );
    const awaitingLine = awaitingChapter !== null && (
      <p className="dex-card__identified-line">
        <UiIcon name="shop" size="text" /> {identifiedAwaitingDexLine(awaitingChapter)}
      </p>
    );
    return (
      <div
        key={recipe.id}
        className={`dex-card dex-card--discovered${isNew ? " dex-card--new" : ""}${awaitingChapter !== null ? " dex-card--identified" : ""}`}
        data-dex-identified={awaitingChapter !== null ? "" : undefined}
        data-dex-new-best={showNewBest ? "" : undefined}
      >
        <div className="dex-card__head">
          <div className="dex-card__thumb">
            <PizzaThumbnail recipe={recipe} />
          </div>
          <div className="dex-card__head-text">
            {heading}
            {awaitingLine}
            <p className="dex-card__desc">{recipe.description}</p>
          </div>
        </div>
        <div className="dex-card__ingredients">
          {recipe.requiredIngredients.map((req) => {
            const ingredient = getIngredient(req.ingredientId);
            return (
              <span key={req.ingredientId} className="dex-card__ingredient">
                {ingredient ? <IngredientGlyph ingredient={ingredient} /> : null} {ingredient?.nameJa}
              </span>
            );
          })}
          {(() => {
            const profile = getCookingProfile(recipe.id);
            if (!postBakeSteps(profile).includes("CUT")) return null;
            const slices = resolveRequestedSliceCount(profile.cutConfig);
            return (
              <span className="dex-card__cut-badge" data-testid="dex-card-cut-badge">
                {t("dex.cutBadge", { slices })}
              </span>
            );
          })()}
        </div>
        <div className="dex-card__mastery">
          {entry.unrated ? (
            // Scoring 3.0 O-12: made in menu development (or discovered by another pizza) but never served -- ★ come from orders.
            <span className="dex-card__unrated">{t("dex.unrated")}</span>
          ) : (
            (() => {
              const filledStars = Math.max(0, Math.min(5, entry.bestStars));
              return (
                <>
                  <span
                    className="dex-card__best-stars"
                    role="img"
                    aria-label={t("resultSummary.starsAria", { stars: filledStars })}
                    data-stars={filledStars}
                  >
                    {Array.from({ length: 5 }, (_, i) => (
                      <UiIcon key={i} name={i < filledStars ? "star" : "starEmpty"} size="text" />
                    ))}
                  </span>
                  <span className="dex-card__best-score">BEST {Math.round(entry.bestScore)}</span>
                </>
              );
            })()
          )}
          <span className="dex-card__times-made">{t("dex.timesMade", { n: entry.timesMade })}</span>
        </div>
        {hintFold}
      </div>
    );
  }

  function renderChapterSection(chapter: (typeof chapters)[number], panelProps?: { id: string; labelledBy: string }) {
    const progress = chapterProgress(chapter, countDex);
    // PR #915 (shop model only): a stage not open yet says what opens it (legacy: every chapter is open, so nothing).
    const unlockLabel =
      !model.isChapterOpen(chapter.chapter, { ...inputs, shop: shop ?? EMPTY_SHOP_PROGRESS })
        ? stageUnlockLabel(chapter.chapter)
        : null;
    const headingText = stageMenuHeading(chapter.chapter);
    return (
      <section
        key={chapter.chapter}
        id={panelProps?.id}
        role={panelProps ? "tabpanel" : undefined}
        aria-labelledby={panelProps?.labelledBy}
        className="dex-overlay__chapter"
        data-stage-locked={unlockLabel ? "" : undefined}
      >
        <h3 className="dex-overlay__chapter-title">
          <span className="dex-overlay__chapter-name">
            {headingText}
            {unlockLabel && (
              <span className="dex-overlay__chapter-unlock" data-testid="dex-stage-unlock">
                <UiIcon name="lock" size="text" /> {unlockLabel}
              </span>
            )}
          </span>
          <span className="dex-overlay__chapter-count">
            {progress.discovered}/{progress.total}
            {isChapterCleared(chapter, countDex) ? (
              <span className="dex-overlay__chapter-cleared" aria-hidden="true" data-chapter-cleared="">
                <UiIcon name="check" size="text" />
              </span>
            ) : null}
          </span>
        </h3>
        <div className="dex-overlay__list">
          {chapter.recipes.map((recipe, index) => renderSlot(recipe, index + 1))}
        </div>
      </section>
    );
  }

  useModalEscape(onClose);

  const selectedChapter = chapters.find((ch) => ch.chapter === activeChapter) ?? chapters[0];

  return (
    <div
      className={`dex-overlay dex-overlay--shop${tabBar ? " dex-overlay--tab" : ""}`}
      data-modal-kind="info"
      onClick={(event) => {
        if (isBackdropTap(event)) onClose();
      }}
    >
      <div className="dex-overlay__panel" role="dialog" aria-modal="true" aria-label={t("dex.title")}>
        <div className="dex-overlay__header">
          <h2>{t("dex.title")}</h2>
          <ModalCloseButton className="dex-overlay__close dex-overlay__close--tap44" onClick={onClose} />
        </div>
        <div className="dex-overlay__body" ref={bodyRef}>
          <div className={`dex-overlay__progress ${isComplete ? "dex-overlay__progress--complete" : ""}`}>
            <div className="dex-overlay__progress-row">
              <p className="dex-overlay__progress-count">
                {isComplete ? <><UiIcon name="trophy" size="text" /> {total} / {total}</> : <><UiIcon name="pizza" size="text" /> {t("dex.menu")} {discoveredCount} / {total}</>}
              </p>
              <p className="dex-overlay__progress-sub">
                {isComplete ? t("dex.complete") : t("dex.remaining", { n: total - discoveredCount })}
              </p>
            </div>
            <p className="dex-overlay__mastery-total"><UiIcon name="star" size="text" /> {t("dex.masteryTotal")} {mastery}</p>
          </div>
          {onStartPractice && (
            <button type="button" className="dex-overlay__practice-link" onClick={onStartPractice}>
              <UiIcon name="pizza" size="status" /> {t("dex.practice")}
            </button>
          )}
          {techniqueViews.length > 0 && (
            <section className="dex-overlay__techniques" data-dex-techniques="">
              <h3 className="dex-overlay__chapter-title dex-overlay__chapter-title--section"><UiIcon name="pan" size="status" /> {t("dex.method")}</h3>
              <div className="dex-overlay__list">
                {techniqueViews.map((view) =>
                  view.state === "DISCOVERED" ? (
                    <div key={view.id} className="dex-card dex-card--technique" data-technique-state="DISCOVERED">
                      <h3>{view.nameJa}</h3>
                      {view.descriptionJa !== undefined && <p className="dex-card__technique-desc">{view.descriptionJa}</p>}
                    </div>
                  ) : (
                    <div key={view.id} className="dex-card dex-card--technique dex-card--locked" data-technique-state="RIDDLE">
                      <span className="dex-card__lock-icon"><UiIcon name="lock" size="button" /></span>
                      <div className="dex-card__lock-text">
                        <p className="dex-card__lock-label">？？？</p>
                        <p className="dex-card__lock-hint">{view.riddleJa}</p>
                      </div>
                    </div>
                  ),
                )}
              </div>
            </section>
          )}
          {researchEntries.length > 0 && (
            <section className="dex-overlay__research">
              <h3 className="dex-overlay__chapter-title dex-overlay__chapter-title--section"><UiIcon name="search" size="status" /> {t("dex.researching")}</h3>
              <p className="dex-overlay__section-note">{t("dex.researchingNote")}</p>
              <div className="dex-overlay__list">
                {researchEntries.map((view) => {
                  const researchRecipe = getRecipe(view.recipeId as RecipeId);
                  const researchBoard = shopHint?.boardOf(view.recipeId) ?? null;
                  const researchMaskedDescription = researchRecipe
                    ? describeUndiscoveredRecipe(
                        researchRecipe,
                        revealedIngredientIdsFromBoard(researchBoard, view.knownExactIngredientIds),
                        acquiredDescriptionIdsOf(shop ?? EMPTY_SHOP_PROGRESS),
                      )
                    : null;
                  return (
                    <ResearchEntryCard
                      key={view.recipeId}
                      view={view}
                      onResearch={onResearch && cookableNow(view.recipeId) ? () => onResearch(view.recipeId) : undefined}
                      stockBlocked={stockBlockedNow(view.recipeId)}
                      onOpenShop={onOpenShop}
                      maskedDescription={researchMaskedDescription}
                    />
                  );
                })}
              </div>
            </section>
          )}
          {showAggregateCard && (
            <div className="dex-overlay__list">
              <AggregatedUnknownCard onGoFreeCook={onGoFreeCook} />
            </div>
          )}
          {/* Phase 4 UI P7 (shop model only): group tabs by owner title (見習い..匠). */}
          <>
            <h3 className="dex-overlay__collection-title" data-testid="dex-collection-title">
              <UiIcon name="book" size="status" /> {t("dex.collection")}
            </h3>
            <p className="dex-overlay__section-note">{t("dex.collectionNote")}</p>
            <div className="dex-overlay__tabs" role="tablist" aria-label={t("dex.groupsAria")}>
              {chapters.map((chapter) => {
                const progress = chapterProgress(chapter, countDex);
                const cleared = isChapterCleared(chapter, countDex);
                const locked = !model.isChapterOpen(chapter.chapter, { ...inputs, shop: shop ?? EMPTY_SHOP_PROGRESS });
                const selected = selectedChapter?.chapter === chapter.chapter;
                return (
                  <button
                    key={chapter.chapter}
                    id={`dex-tab-${chapter.chapter}`}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    aria-controls={`dex-tabpanel-${chapter.chapter}`}
                    data-dex-tab={chapter.chapter}
                    data-dex-tab-locked={locked ? "" : undefined}
                    className={`dex-overlay__tab${selected ? " dex-overlay__tab--active" : ""}${locked ? " dex-overlay__tab--locked" : ""}`}
                    onClick={() => {
                      setActiveChapter(chapter.chapter);
                      onChapterChange?.(chapter.chapter);
                    }}
                  >
                    <span className="dex-overlay__tab-title">{stageTitle(chapter.chapter)}</span>
                    <span className="dex-overlay__tab-meta">
                      {locked ? <UiIcon name="lock" size="text" /> : null}
                      {progress.discovered}/{progress.total}
                      {cleared ? (
                        <span className="dex-overlay__chapter-cleared" aria-hidden="true" data-chapter-cleared="">
                          <UiIcon name="check" size="text" />
                        </span>
                      ) : null}
                    </span>
                  </button>
                );
              })}
            </div>
            {selectedChapter &&
              renderChapterSection(selectedChapter, {
                id: `dex-tabpanel-${selectedChapter.chapter}`,
                labelledBy: `dex-tab-${selectedChapter.chapter}`,
              })}
          </>
          <div className="dex-overlay__footer">
            <button type="button" className="cta-button cta-button--primary" aria-label={t("dex.closeAria")} onClick={onClose}>
              {t("dex.close")}
            </button>
          </div>
        </div>
        {tabBar}
      </div>
    </div>
  );
}
