import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { PizzaSelectScreen } from "./PizzaSelectScreen";
import { RECIPES, type Recipe } from "../data/recipes";
import { MENU_CATALOG } from "../data/menuCatalog";
import { EMPTY_DEX, registerScoreToDex, type DexState } from "../state/dex";
import { getIngredient, STARTER_INGREDIENT_IDS } from "../data/ingredients";
import { DISCOVERY_LADDER } from "../data/discoveryLadder";
import { materialIdsOfSteps } from "../logic/discoveryLadder";
import type { InventoryState } from "../state/inventory";
import type { QualityStars } from "../logic/scoring";
import { shopAt } from "../logic/testSupport/shopReach";
import { stageMenuHeading } from "../logic/progression/shopStageView";

afterEach(() => {
  cleanup();
});

/** The adopted menu per stage (K14: a recipe outside it never appears on this screen). */
const STAGES = [1, 2, 3, 4, 5].map((chapter) => MENU_CATALOG.filter((e) => e.chapter === chapter).map((e) => e.recipeId as string));
const ADOPTED_IDS: ReadonlySet<string> = new Set(MENU_CATALOG.map((e) => e.recipeId));
/** `<stage heading>d/n` for every stage (Issue #1109: the shop stage's heading, as the Dex), `discovered` being the Dex ids that are
 *  on that stage's menu. */
const stageHeadings = (discovered: readonly string[]) =>
  STAGES.map((ids, i) => `${stageMenuHeading(i + 1)}${ids.filter((id) => discovered.includes(id)).length}/${ids.length}`);

/** Shop model: the menu reads the shop state. The top stage opens every stage of the adopted menu (the stage rule has its own tests). */
const TOP_STAGE_REPUTATION = 340;

/**
 * Progression 2.0 W1 Discovery 2.0 -- Pizza Select A′ (OD-DISC-1 = A′, OD-DISC-3, OD-DISC-5,
 * OD-DISC-9; docs/reports/TETO_PROGRESS2_DISCOVERY_RECIPE-DEX_2_FRESH-DESIGN.md §5.2):
 * DISCOVERED recipes only as cards, one anonymous prompt card, chapters 6 / 10 / 10, no EP1.
 */

function dexDiscovering(recipeIds: readonly string[], stars: QualityStars = 3): DexState {
  let dex: DexState = EMPTY_DEX;
  for (const recipeId of recipeIds) {
    dex = registerScoreToDex(dex, recipeId, {
      matchScore: 100,
      ingredientScore: 100,
      placementScore: 100,
      bakeScore: 100,
      total: stars * 20,
      stars,
    }).dex;
  }
  return dex;
}

const finite = (ids: readonly string[]) => ids.filter((id) => !!getIngredient(id)?.unlockCondition);
const ALL_FINITE = finite([...new Set(RECIPES.flatMap((r) => r.requiredIngredients.map((q) => q.ingredientId)))]);
const FULL_STOCK: InventoryState = Object.fromEntries(ALL_FINITE.map((id) => [id, 99]));

function renderSelect(
  overrides: Partial<{
    dex: DexState;
    ownedIngredientIds: readonly string[];
    unlockedForShopIngredientIds: readonly string[];
    inventory: InventoryState;
    newlyDiscoveredId: string | null;
    recipes: readonly Recipe[];
  }> = {},
) {
  const onSelectRecipe = vi.fn();
  const onBack = vi.fn();
  const onGoFreeCook = vi.fn();
  const onOpenShop = vi.fn();
  render(
    <PizzaSelectScreen
      dex={overrides.dex ?? EMPTY_DEX}
      shop={shopAt(TOP_STAGE_REPUTATION)}
      ownedIngredientIds={overrides.ownedIngredientIds ?? STARTER_INGREDIENT_IDS}
      unlockedForShopIngredientIds={overrides.unlockedForShopIngredientIds ?? []}
      inventory={overrides.inventory ?? {}}
      onSelectRecipe={onSelectRecipe}
      onBack={onBack}
      onGoFreeCook={onGoFreeCook}
      onOpenShop={onOpenShop}
      newlyDiscoveredId={overrides.newlyDiscoveredId ?? null}
      recipes={overrides.recipes}
    />,
  );
  return { onSelectRecipe, onBack, onGoFreeCook, onOpenShop };
}

function gridCard(name: string) {
  return screen.getByRole("button", { name: new RegExp(`^${name}、`) });
}
function gridCards() {
  return Array.from(document.querySelectorAll<HTMLElement>(".pizza-select-grid-card"));
}
function detailPanel() {
  return document.querySelector(".pizza-select-detail") as HTMLElement;
}
function sectionHeadings() {
  return Array.from(document.querySelectorAll(".pizza-select-section__title")).map((h) => h.textContent);
}

/** Everything a player (or assistive tech, or a CSS rule) could read, in one string. */
function everythingRendered(): string {
  const attrs = Array.from(document.querySelectorAll("*")).map((e) =>
    ["aria-label", "title", "alt", "style"].map((a) => e.getAttribute(a) ?? "").join("|"),
  );
  return `${document.body.textContent ?? ""}||${attrs.join("|")}`;
}

describe("Pizza Select A′: cards are DISCOVERED recipes only", () => {
  it("Dex 0: no recipe card, only the first-discovery prompt to Free Cooking; chapters 0/n per the ledger's sizes", async () => {
    const { onGoFreeCook, onSelectRecipe } = renderSelect();
    expect(gridCards()).toHaveLength(0);
    expect(sectionHeadings()).toEqual(stageHeadings([]));
    const prompt = document.querySelector(".pizza-select-prompt") as HTMLElement;
    expect(prompt).toHaveTextContent("まずはメニュー開発で1枚目のピザを見つけよう！");
    await userEvent.click(within(prompt).getByRole("button", { name: /メニュー開発/ }));
    expect(onGoFreeCook).toHaveBeenCalledTimes(1);
    expect(onSelectRecipe).not.toHaveBeenCalled();
    for (const r of RECIPES) expect(everythingRendered(), r.id).not.toContain(r.nameJa);
  });

  it("shows exactly the discovered recipes, each in its canonical chapter, in RECIPES order", () => {
    const ids = ["margherita", "marinara", "bismarck", "quattro-formaggi", "hawaiian"];
    renderSelect({ dex: dexDiscovering(ids), ownedIngredientIds: [...STARTER_INGREDIENT_IDS, ...ALL_FINITE], inventory: FULL_STOCK });
    const sections = Array.from(document.querySelectorAll<HTMLElement>(".pizza-select-section"));
    const namesIn = (s: HTMLElement) =>
      Array.from(s.querySelectorAll(".pizza-select-card__name")).map((e) => e.textContent);
    expect(sectionHeadings()).toEqual(stageHeadings(ids));
    // Each stage lists its own discovered, adopted recipes, in RECIPES order.
    STAGES.forEach((stageIds, i) => {
      const expected = RECIPES.filter((r) => stageIds.includes(r.id) && ids.includes(r.id)).map((r) => r.nameJa);
      expect(namesIn(sections[i]), `stage ${i + 1}`).toEqual(expected);
    });
  });

  it("a discovered, cookable card shows ★ / BEST and its detail CTA starts that exact recipe", async () => {
    const { onSelectRecipe } = renderSelect({
      dex: dexDiscovering(["margherita", "bismarck"], 4),
      ownedIngredientIds: [...STARTER_INGREDIENT_IDS, "egg"],
      inventory: { egg: 10 },
    });
    const card = gridCard("ビスマルク");
    expect(card).toHaveTextContent("BEST 80");
    await userEvent.click(card);
    expect(onSelectRecipe).not.toHaveBeenCalled(); // the grid tap only opens the detail
    await userEvent.click(within(detailPanel()).getByRole("button", { name: /このピザを作る/ }));
    expect(onSelectRecipe).toHaveBeenCalledWith("bismarck");
  });

  it("F-15: a discovered recipe out of stock stays visible, but its guided CTA is disabled and points to the Shop", async () => {
    const { onSelectRecipe, onOpenShop } = renderSelect({
      dex: dexDiscovering(["margherita", "bismarck"]),
      ownedIngredientIds: [...STARTER_INGREDIENT_IDS, "egg"],
      inventory: { egg: 0 },
    });
    const card = gridCard("ビスマルク");
    expect(card).toHaveAccessibleName(/材料が足りません/);
    await userEvent.click(card);
    const cta = within(detailPanel()).getByRole("button", { name: /このピザを作る/ });
    expect(cta).toBeDisabled();
    await userEvent.click(cta);
    expect(onSelectRecipe).not.toHaveBeenCalled();
    await userEvent.click(within(detailPanel()).getByRole("button", { name: /市場で補充する/ }));
    expect(onOpenShop).toHaveBeenCalledTimes(1);
  });

  it("NEW badge only on the recipe discovered this round", () => {
    renderSelect({ dex: dexDiscovering(["margherita", "bismarck"]), newlyDiscoveredId: "bismarck" });
    expect(within(gridCard("ビスマルク")).getByText("NEW")).toBeInTheDocument();
    expect(within(gridCard("マルゲリータ")).queryByText("NEW")).not.toBeInTheDocument();
  });

  it("back from a detail returns to the same (never unmounted) grid; HOME calls onBack; no Lunch Rush here", async () => {
    const { onBack } = renderSelect({ dex: dexDiscovering(["margherita"]) });
    const body = document.querySelector(".pizza-select-body") as HTMLElement;
    await userEvent.click(gridCard("マルゲリータ"));
    expect(body).toBeInTheDocument();
    expect(body.style.display).toBe("none");
    await userEvent.click(screen.getByRole("button", { name: "レシピ一覧に戻る" }));
    expect(body.style.display).toBe("");
    await userEvent.click(screen.getByRole("button", { name: /ホーム/ }));
    expect(onBack).toHaveBeenCalledTimes(1);
    expect(screen.queryByText(/ランチラッシュ/)).not.toBeInTheDocument();
  });

  it("every adopted recipe discovered: one card each, no prompt, every stage complete", () => {
    renderSelect({
      dex: dexDiscovering(RECIPES.map((r) => r.id)),
      ownedIngredientIds: [...STARTER_INGREDIENT_IDS, ...ALL_FINITE],
      inventory: FULL_STOCK,
    });
    expect(gridCards()).toHaveLength(MENU_CATALOG.length);
    expect(document.querySelector(".pizza-select-prompt")).toBeNull();
    expect(sectionHeadings()).toEqual(STAGES.map((ids, i) => `${stageMenuHeading(i + 1)}${ids.length}/${ids.length}`));
  });
});

describe("Pizza Select A′: the one anonymous prompt card", () => {
  it("DISCOVERABLE >= 1 (legacy save owns every old material): 'make something new' -> Free Cooking, no name", async () => {
    const old15 = RECIPES.slice(0, 15).map((r) => r.id);
    const mats = finite(RECIPES.slice(0, 15).flatMap((r) => r.requiredIngredients.map((q) => q.ingredientId)));
    const { onGoFreeCook } = renderSelect({
      dex: dexDiscovering(old15),
      ownedIngredientIds: [...STARTER_INGREDIENT_IDS, ...mats],
      inventory: Object.fromEntries(mats.map((m) => [m, 30])),
    });
    const prompt = document.querySelector(".pizza-select-prompt") as HTMLElement;
    expect(prompt).toHaveTextContent("まだ開発していないメニューが、今の材料で作れるかも！");
    await userEvent.click(within(prompt).getByRole("button"));
    expect(onGoFreeCook).toHaveBeenCalledTimes(1);
    for (const r of RECIPES.slice(15)) expect(everythingRendered(), r.id).not.toContain(r.nameJa);
  });

  it("only a Shop-gated recipe (egg arrived, not bought): 'new material in the Shop' -> Shop", async () => {
    const { onOpenShop, onGoFreeCook } = renderSelect({ dex: dexDiscovering(["margherita"]), unlockedForShopIngredientIds: ["egg"] });
    const prompt = document.querySelector(".pizza-select-prompt--shop") as HTMLElement;
    expect(prompt).toHaveTextContent("市場に新しい材料が入荷しているよ！");
    await userEvent.click(within(prompt).getByRole("button", { name: /市場を見る/ }));
    expect(onOpenShop).toHaveBeenCalledTimes(1);
    expect(onGoFreeCook).not.toHaveBeenCalled();
  });
});

// Information-disclosure contract (W1): before discovery, no name, preview, ingredient answer,
// guided CTA, EP1 hint, aria-label or CSS name length -- walked along the real 25-recipe ladder
// both right after each step's material arrives (A) and after it is bought (B).
describe("Pizza Select A′: nothing about an undiscovered recipe reaches the DOM", () => {
  const keyOrder = ["margherita", ...DISCOVERY_LADDER.steps.map((s) => s.keyRecipeId)];

  // One `it` per Dex count and state (was one 10 s `it` per state that rendered the screen once per ladder step, so every recipe batch pushed it toward its timeout: the same class of fix as #682 / #689).
  // Every assertion, the walk order and the rendered states are unchanged; no timeout is raised.
  for (const [label, bought] of [
    ["A (material arrived, not bought)", false],
    ["B (material bought, stock 30)", true],
  ] as const) {
    it.each(Array.from({ length: keyOrder.length + 1 }, (_, n) => n))(`every ladder Dex, state ${label}: Dex %i`, (n) => {
      const dex = dexDiscovering(keyOrder.slice(0, n));
      const unlocked = materialIdsOfSteps(DISCOVERY_LADDER.steps.filter((s) => s.step <= n));
      const owned = bought ? unlocked : materialIdsOfSteps(DISCOVERY_LADDER.steps.filter((s) => s.step < n));
      renderSelect({
        dex,
        ownedIngredientIds: [...STARTER_INGREDIENT_IDS, ...owned],
        unlockedForShopIngredientIds: unlocked,
        inventory: Object.fromEntries(owned.map((m) => [m, 30])),
      });
      const discovered = new Set(keyOrder.slice(0, n));
      const everything = everythingRendered();
      for (const r of RECIPES.filter((x) => !discovered.has(x.id))) {
        expect(everything, `Dex ${n}: ${r.id}`).not.toContain(r.nameJa);
        expect(document.querySelector(`[data-recipe-id="${r.id}"]`)).toBeNull();
      }
      // One card per discovered recipe; --name-chars only ever from a displayed, discovered name.
      expect(gridCards()).toHaveLength(keyOrder.slice(0, n).filter((id) => ADOPTED_IDS.has(id)).length);
      for (const label of Array.from(document.querySelectorAll<HTMLElement>(".pizza-select-card__name"))) {
        expect(label.style.getPropertyValue("--name-chars")).toBe(String([...(label.textContent ?? "")].length));
      }
      // OD-DISC-5: no EP1 display.
      expect(everything).not.toMatch(/を1枚完成させると解禁|あと★|未解放/);
      cleanup();
    });
  }
});

describe("PizzaSelectScreen scalability (the whole adopted menu)", () => {
  // Shop model: a recipe outside the adopted menu never appears here, so a mocked catalog of non-menu recipes cannot be rendered. The scale
  // case runs on the real adopted menu instead (Owner note in the PR).
  it("renders every discovered card of the adopted menu exactly once, in 2-column grids", () => {
    const recipes = RECIPES.filter((r) => ADOPTED_IDS.has(r.id));
    renderSelect({ recipes, dex: dexDiscovering(recipes.map((r) => r.id)) });
    const names = Array.from(document.querySelectorAll(".pizza-select-card__name")).map((e) => e.textContent);
    expect([...names].sort()).toEqual(recipes.map((r) => r.nameJa).sort());
    expect(new Set(names).size).toBe(names.length);
    expect(document.querySelectorAll(".pizza-select-grid").length).toBeGreaterThan(0);
  });
});

describe("PizzaSelectScreen: Issue #1134 star icons", () => {
  it("renders filled and empty stars as decorative UiIcon SVGs on both grid and detail cards", async () => {
    renderSelect({
      dex: dexDiscovering(["margherita", "bismarck"], 4),
      ownedIngredientIds: [...STARTER_INGREDIENT_IDS, "egg"],
      inventory: { egg: 10 },
    });
    const card = gridCard("ビスマルク");
    expect(card).toHaveAccessibleName("ビスマルク、最高評価4つ星、BEST 80");
    const gridStars = card.querySelector(".pizza-select-card__stars");
    expect(gridStars).not.toBeNull();
    expect(gridStars).toHaveAttribute("role", "img");
    expect(gridStars).toHaveAttribute("aria-label", "星4個 / 5個");
    expect(gridStars).toHaveAttribute("data-stars", "4");
    expect(gridStars!.textContent).toBe("");
    expect(gridStars!.querySelectorAll('[data-ui-icon="star"][aria-hidden="true"] svg')).toHaveLength(4);
    expect(gridStars!.querySelectorAll('[data-ui-icon="starEmpty"][aria-hidden="true"] svg')).toHaveLength(1);

    await userEvent.click(card);
    const detailStars = detailPanel().querySelector(".pizza-select-card__stars");
    expect(detailStars).not.toBeNull();
    expect(detailStars).toHaveAttribute("role", "img");
    expect(detailStars).toHaveAttribute("aria-label", "星4個 / 5個");
    expect(detailStars).toHaveAttribute("data-stars", "4");
    expect(detailStars!.textContent).toBe("");
    expect(detailStars!.querySelectorAll('[data-ui-icon="star"][aria-hidden="true"] svg')).toHaveLength(4);
    expect(detailStars!.querySelectorAll('[data-ui-icon="starEmpty"][aria-hidden="true"] svg')).toHaveLength(1);
  });

  it("renders 5 filled star SVGs and 0 empty star SVGs for a 5-star best record", () => {
    renderSelect({ dex: dexDiscovering(["margherita"], 5) });
    const starsEl = gridCard("マルゲリータ").querySelector(".pizza-select-card__stars")!;
    expect(starsEl).toHaveAttribute("aria-label", "星5個 / 5個");
    expect(starsEl).toHaveAttribute("data-stars", "5");
    expect(starsEl.textContent).toBe("");
    expect(starsEl.querySelectorAll('[data-ui-icon="star"][aria-hidden="true"] svg')).toHaveLength(5);
    expect(starsEl.querySelectorAll('[data-ui-icon="starEmpty"][aria-hidden="true"] svg')).toHaveLength(0);
  });

  it("renders detail back button with UiIcon arrowLeft SVG instead of raw ← while preserving aria-label (Issue #1134)", async () => {
    renderSelect({ dex: dexDiscovering(["margherita"]) });
    await userEvent.click(gridCard("マルゲリータ"));
    const back = screen.getByRole("button", { name: "レシピ一覧に戻る" });
    expect(back).toHaveAttribute("aria-label", "レシピ一覧に戻る");
    expect(back.textContent?.trim()).toBe("一覧へ戻る");
    expect(back.textContent).not.toContain("←");
    expect(back.querySelector('[data-ui-icon="arrowLeft"][aria-hidden="true"] svg')).not.toBeNull();
  });
});


