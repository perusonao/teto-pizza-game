import { useState, type CSSProperties } from "react";
import { t } from "../i18n";
import type { ShopProgressState } from "../logic/progression/shopProgress";
import type { Recipe, RecipeId } from "../data/recipes";
import { dexRecipes } from "../state/recipeChapters";
import type { DexState } from "../state/dex";
import type { InventoryState } from "../state/inventory";
import { buildPizzaSelectView, type DiscoveredRecipeCard, type PizzaSelectPrompt } from "../state/pizzaSelect";
import { PracticePizzaThumbnail } from "../components/PracticePizzaThumbnail";
import { UiIcon } from "../components/UiIcon";

/**
 * Pizza Select (Issue #39 PS1/PS2; sectioned browse grid + focused detail by Recipe Select 2.0A --
 * see docs/design/TETO_RECIPE-SELECT_2.0.md).
 *
 * Progression 2.0 W1 Discovery 2.0 (W1-a3 / W1-c; OD-DISC-1 = A′, OD-DISC-3, OD-DISC-5,
 * OD-DISC-9 -- docs/reports/TETO_PROGRESS2_DISCOVERY_RECIPE-DEX_2_FRESH-DESIGN.md §5.2): this is
 * the "cook a pizza you know" screen.
 * - Only DISCOVERED recipes are cards: name, finished preview, ★ / BEST and the guided CTA.
 * - Undiscovered recipes never appear -- no name, preview, ingredients, lock hint or card; each
 *   chapter heading only counts them ("発見 x/m", L1). New pizzas are found in Free Cooking.
 * - At most one anonymous prompt card on top points to Free Cooking (something is discoverable
 *   with what the player owns, or Dex 0) or to the Shop (a needed material is waiting there).
 * - Chapters are the canonical 6 / 9 / 10 partition (../state/recipeChapters.ts).
 * - The EP1 chain is not read: no "○○を1枚完成させると解禁" hints, no LOCKED cards.
 * - A discovered recipe whose finite material is out of stock stays visible, with its guided CTA
 *   disabled and a Shop link (F-15: ownership is not cookability; App/reducer enforce it too).
 * The grid stays mounted (only hidden) while a card's detail is open, so its scroll position
 * survives a round trip.
 */

interface PizzaSelectScreenProps {
  dex: DexState;
  ownedIngredientIds: readonly string[];
  /** Shop ledger and stock -- the discovery state and cookability are derived from them. */
  unlockedForShopIngredientIds?: readonly string[];
  /** B案 Phase 2a: the shop model's state (the menu reads it); the legacy model does not. */
  shop?: ShopProgressState;
  inventory?: InventoryState;
  onSelectRecipe: (recipeId: RecipeId) => void;
  onBack: () => void;
  /** The discovery path (App.tsx's `handleStartDiscovery`, #377): the same Research Entry 0 / 1 / 2+ routing as HOME. */
  onGoFreeCook?: () => void;
  /** Opens the Shop overlay (the SHOP prompt card, and an out-of-stock recipe's detail). */
  onOpenShop?: () => void;
  /** The recipe discovered this very round, badged NEW (transient). */
  newlyDiscoveredId?: string | null;
  /** Defaults to the full production catalog; overridable for tests. */
  recipes?: readonly Recipe[];
}

function cardAriaLabel(card: DiscoveredRecipeCard): string {
  const label = card.unrated
    ? t("pizzaSelect.card.ariaUnrated", { name: card.recipe.nameJa })
    : t("pizzaSelect.card.ariaRated", { name: card.recipe.nameJa, stars: card.bestStars, score: Math.round(card.bestScore) });
  return `${label}${card.cookable ? "" : t("pizzaSelect.card.ariaShortSuffix")}`;
}

const MAX_STARS = 5;

/** Shared between the compact grid card and the focused detail panel. */
function CardStatusContent({ card }: { card: DiscoveredRecipeCard }) {
  const filledStars = Math.max(0, Math.min(MAX_STARS, card.bestStars));
  return (
    <>
      <div className="pizza-select-card__mastery">
        {card.unrated ? (
          <span className="pizza-select-card__unrated">{t("pizzaSelect.card.unrated")}</span>
        ) : (
          <>
            <span
              className="pizza-select-card__stars"
              role="img"
              aria-label={t("resultSummary.starsAria", { stars: filledStars })}
              data-stars={filledStars}
            >
              {Array.from({ length: MAX_STARS }, (_, i) => (
                <UiIcon key={i} name={i < filledStars ? "star" : "starEmpty"} size="text" />
              ))}
            </span>
            <span className="pizza-select-card__best">BEST {Math.round(card.bestScore)}</span>
          </>
        )}
      </div>
      {!card.cookable && <p className="pizza-select-card__unlock-hint"><UiIcon name="shop" size="text" /> {t("pizzaSelect.card.short")}</p>}
    </>
  );
}

function RecipeGridCard({ card, onSelect }: { card: DiscoveredRecipeCard; onSelect: () => void }) {
  const displayName = card.recipe.nameJa;
  return (
    <button
      type="button"
      className={`pizza-select-grid-card${card.cookable ? "" : " pizza-select-grid-card--locked"}`}
      aria-label={cardAriaLabel(card)}
      onClick={onSelect}
    >
      {card.isNew && <span className="pizza-select-card__badge">NEW</span>}
      <PracticePizzaThumbnail recipe={card.recipe} />
      {/* W1 I5b-4: names run up to 12 full-width chars; `--name-chars` lets the compact card shrink
          the font just enough to keep one line (see `.pizza-select-grid-card` in App.css). Only a
          discovered recipe's own, displayed name ever reaches it (NF-7). */}
      <p className="pizza-select-card__name" style={{ "--name-chars": [...displayName].length } as CSSProperties}>
        {displayName}
      </p>
      <CardStatusContent card={card} />
    </button>
  );
}

/** The one anonymous prompt card (L1): never a recipe's name, preview or ingredients. */
function PromptCard({
  prompt,
  onGoFreeCook,
  onOpenShop,
}: {
  prompt: Exclude<PizzaSelectPrompt, null>;
  onGoFreeCook?: () => void;
  onOpenShop?: () => void;
}) {
  const toShop = prompt.kind === "SHOP";
  const message =
    prompt.kind === "FIRST_DISCOVERY"
      ? t("pizzaSelect.prompt.firstDiscovery")
      : prompt.kind === "DISCOVERABLE"
        ? t("pizzaSelect.prompt.discoverable")
        : t("pizzaSelect.prompt.shop");
  return (
    <div className={`pizza-select-prompt${toShop ? " pizza-select-prompt--shop" : ""}`}>
      <p className="pizza-select-prompt__message">
        <UiIcon name={toShop ? "shop" : "palette"} size="status" /> {message}
      </p>
      <button
        type="button"
        className="cta-button cta-button--primary pizza-select-prompt__cta"
        onClick={toShop ? onOpenShop : onGoFreeCook}
      >
        {toShop ? <><UiIcon name="cart" size="status" /> {t("pizzaSelect.prompt.toShop")}</> : <><UiIcon name="palette" size="status" /> {t("pizzaSelect.prompt.toFreeCook")}</>}
      </button>
    </div>
  );
}

function RecipeDetail({
  card,
  onBackToGrid,
  onSelectRecipe,
  onOpenShop,
}: {
  card: DiscoveredRecipeCard;
  onBackToGrid: () => void;
  onSelectRecipe: () => void;
  onOpenShop?: () => void;
}) {
  return (
    <div className="pizza-select-detail">
      <button
        type="button"
        className="pizza-select-back-button"
        onClick={onBackToGrid}
        aria-label={t("pizzaSelect.detail.backAria")}
      >
        <UiIcon name="arrowLeft" size="text" /> {t("pizzaSelect.detail.back")}
      </button>

      <div
        className={`pizza-select-card${card.cookable ? "" : " pizza-select-card--locked"}`}
        aria-label={cardAriaLabel(card)}
      >
        {card.isNew && <span className="pizza-select-card__badge">NEW</span>}
        <PracticePizzaThumbnail recipe={card.recipe} />
        <p className="pizza-select-card__name">{card.recipe.nameJa}</p>
        <CardStatusContent card={card} />
        {!card.cookable && onOpenShop && (
          <button type="button" className="cta-button cta-button--secondary pizza-select-detail__shop" onClick={onOpenShop}>
            <UiIcon name="cart" size="status" /> {t("pizzaSelect.detail.restock")}
          </button>
        )}
      </div>

      <button
        type="button"
        className="cta-button cta-button--primary pizza-select-cta"
        disabled={!card.cookable}
        aria-disabled={!card.cookable}
        onClick={() => {
          if (card.cookable) onSelectRecipe();
        }}
      >
        <UiIcon name="pizza" size="text" /> {t("pizzaSelect.detail.cook")}
      </button>
    </div>
  );
}

export function PizzaSelectScreen({
  dex,
  ownedIngredientIds,
  unlockedForShopIngredientIds = [],
  inventory = {},
  shop,
  onSelectRecipe,
  onBack,
  onGoFreeCook,
  onOpenShop,
  newlyDiscoveredId = null,
  recipes = dexRecipes(),
}: PizzaSelectScreenProps) {
  const [selectedRecipeId, setSelectedRecipeId] = useState<RecipeId | null>(null);
  const view = buildPizzaSelectView(
    { dex, ownedIngredientIds, unlockedForShopIngredientIds, inventory, shop },
    recipes,
    newlyDiscoveredId,
  );
  const cards = view.chapters.flatMap((c) => c.cards);
  const selected = cards.find((c) => c.recipe.id === selectedRecipeId) ?? null;

  return (
    <div className="pizza-select-screen">
      <header className="app-header">
        <button type="button" className="app-header__home-button" onClick={onBack}>
          <UiIcon name="home" size="status" /> {t("pizzaSelect.home")}
        </button>
        <h1 className="app-header__title">{t("pizzaSelect.title")}</h1>
      </header>

      {/* B案 Phase 2b (shop model only, design §6 Q7): a pizza picked here is practice -- no Pitz, no reputation. */}
      <p className="pizza-select-practice-note" data-testid="pizza-select-practice-note">
        <UiIcon name="chef" size="text" /> {t("pizzaSelect.practiceNote")}
      </p>

      <div className="pizza-select-body" style={selected ? { display: "none" } : undefined}>
        {view.prompt && <PromptCard prompt={view.prompt} onGoFreeCook={onGoFreeCook} onOpenShop={onOpenShop} />}
        {view.chapters.map((chapter) => (
          <section className="pizza-select-section" key={chapter.chapter}>
            <h2 className="pizza-select-section__title">
              {chapter.titleJa}
              <span className="pizza-select-section__count">
                {chapter.discovered}/{chapter.total}
              </span>
            </h2>
            {chapter.cards.length > 0 && (
              <div className="pizza-select-grid">
                {chapter.cards.map((card) => (
                  <RecipeGridCard
                    key={card.recipe.id}
                    card={card}
                    onSelect={() => setSelectedRecipeId(card.recipe.id)}
                  />
                ))}
              </div>
            )}
          </section>
        ))}
      </div>

      {selected && (
        <RecipeDetail
          card={selected}
          onBackToGrid={() => setSelectedRecipeId(null)}
          onSelectRecipe={() => onSelectRecipe(selected.recipe.id)}
          onOpenShop={onOpenShop}
        />
      )}
    </div>
  );
}
