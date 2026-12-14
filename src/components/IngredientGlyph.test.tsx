import "@testing-library/jest-dom/vitest";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, within } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { IngredientGlyph } from "./IngredientGlyph";
import { IngredientPieceVisual } from "./IngredientPieceVisual";
import { placedVisualIds } from "./placedVisuals/registry";
import { IngredientTray } from "./IngredientTray";
import { ResultPanel } from "./ResultPanel";
import { InventoryOverlay } from "./InventoryOverlay";
import { ShopOverlay } from "./ShopOverlay";
import { DexOverlay } from "./DexOverlay";
import { PizzaThumbnail } from "./PizzaThumbnail";
import {
  getIngredient,
  INGREDIENTS,
  type DedicatedIngredientVisual,
  type Ingredient,
  type IngredientCategory,
} from "../data/ingredients";
import { FREE_COOK_RECIPE } from "../data/freeCook";
import { LATE_INGREDIENTS, lateCatalogEnabled } from "../data/lateCatalog";
import { RECIPES, type Recipe } from "../data/recipes";
import { EMPTY_DEX } from "../state/dex";
import { createEmptyPizza } from "../state/pizzaState";
import { createDefaultSave, SAVE_STORAGE_KEY } from "../state/persistence";
import { shopAt } from "../logic/testSupport/shopReach";
import { buildRecipeChapters } from "../state/recipeChapters";

/**
 * Production Visual P1 (docs/reports/TETO_PROGRESS2_W1_VISUAL_PRODUCTION_PLAN.md): the
 * IngredientGlyph abstraction must leave every current production ingredient pixel- and
 * DOM-identical to the old `{ingredient.emoji}`, draw a dedicated visual only when an ingredient
 * declares one, and be the only thing in src/** that renders `ingredient.emoji`.
 */

afterEach(() => cleanup());

const DEDICATED: readonly DedicatedIngredientVisual[] = [
  "tomato-sauce-bowl",
  "mozzarella-ball",
  "basil-leaves",
  "bacon-rashers",
  "button-mushrooms",
  "olive-oil-bottle",
  "tomato-slice",
  "caper-cluster",
  "clam-valve",
  "ricotta-mound",
  "feta-cubes",
  "sausage-slices",
  "hot-dog-in-bun",
  "hot-dog-slices",
  "shiso-leaf",
  "whitebait-school",
  "green-onion-slices",
  "salmon-roe-grains",
  "arugula-leaves",
  "shrimp-curl",
  "sesame-seeds",
  "pomegranate-aril",
  "salmon-fillet",
  "cream-cheese-block",
  "ricotta-salata-shavings",
  "mayo-drop",
  "green-pepper-strips",
  "bell-pepper-quarter",
  "pineapple-wedges",
  "umeboshi-paste-dab",
  "sour-cream-dab",
  "rosemary-sprigs",
  "oregano-flakes",
  "spinach-leaves",
  "artichoke-quarter",
  "burrata-torn-ball",
  "walnut-kernel",
  "lettuce-leaf",
  "cabbage-shreds",
  "tortilla-chip-triangles",
];
/** The original 32x32 visuals; Ingredient Icons 2.0 visuals are 64x64 (Style Lock v2 §4.2). */
const LEGACY_32: readonly DedicatedIngredientVisual[] = ["tomato-slice", "caper-cluster", "clam-valve"];
const W1_NEW_IDS = ["capers", "clam", "corn", "eggplant", "fresh-tomato", "pineapple", "potato"];
/** Progression 2.0 I5a: the W1 Human Visual Gate authority for the 3 dedicated-visual materials. */
const W1_DEDICATED: Record<string, DedicatedIngredientVisual> = {
  capers: "caper-cluster",
  clam: "clam-valve",
  "fresh-tomato": "tomato-slice",
};
/** Ingredient Icons 2.0 Pilot A (#438, Style Lock v2 §5). */
const PILOT_A_DEDICATED: Record<string, DedicatedIngredientVisual> = {
  "hot-dog": "hot-dog-slices",
  sausage: "sausage-slices",
  feta: "feta-cubes",
  ricotta: "ricotta-mound",
};
const PILOT_A_SELECTION: Record<string, DedicatedIngredientVisual> = {
  ...PILOT_A_DEDICATED,
  "hot-dog": "hot-dog-in-bun",
};
const ISSUE417_ICON_ONLY: Record<string, DedicatedIngredientVisual> = {
  "tomato-sauce": "tomato-sauce-bowl",
  mozzarella: "mozzarella-ball",
  basil: "basil-leaves",
  bacon: "bacon-rashers",
  mushroom: "button-mushrooms",
  "olive-oil": "olive-oil-bottle",
};
/** Batch 8b (PR #580 Owner Decision): dedicated art for the two new materials instead of emoji. */
const BATCH8B_DEDICATED: Record<string, DedicatedIngredientVisual> = {
  shiso: "shiso-leaf",
  whitebait: "whitebait-school",
};
/** New Sauces Phase B-1 (OD-B9-3): dedicated art for green-onion (small ring slices). */
const PHASE_B1_DEDICATED: Record<string, DedicatedIngredientVisual> = {
  "green-onion": "green-onion-slices",
};
/** Pinsa follow-up: arugula's dedicated sprig of lobed leaves (Owner-approved on iPhone) instead of the 🥗 emoji. */
const ARUGULA_DEDICATED: Record<string, DedicatedIngredientVisual> = { arugula: "arugula-leaves" };
/** Peeled shrimp (Owner-approved 2026-10-25, Style Lock v2 §1d): dedicated art instead of the shelled 🦐. */
const SHRIMP_DEDICATED: Record<string, DedicatedIngredientVisual> = { shrimp: "shrimp-curl" };
/** Ingredient Visual V1 (provisional adoption, Owner 2026-10-27; the final adoption is the 390x844 / 360x800 HV): dedicated art for pickles / wurstel / paprika-powder instead of 🍈 / 🌯 / 🟧. */
const V1_DEDICATED: Record<string, DedicatedIngredientVisual> = { pickles: "pickle-slices", wurstel: "wurstel-links", "paprika-powder": "paprika-powder-pile", beef: "beef-slices" }; // (beef: PR-2 late4, an ordinary Batch 10 row drawn from PR-2 on)
// E5: with the late catalog on (Production) the late salmon-roe is a production row too (its art is pinned in the FIN-E4b-ikura block below).
const LATE_DEDICATED: Record<string, DedicatedIngredientVisual> = lateCatalogEnabled() ? { "salmon-roe": "salmon-roe-grains", "white-sesame": "sesame-seeds", pomegranate: "pomegranate-aril", cilantro: "cilantro-leaf", wasabi: "wasabi-dab", "cod-roe": "cod-roe-mass", nori: "nori-strips" } : {};
const B11_DEDICATED: Record<string, DedicatedIngredientVisual> = { porcini: "porcini-slice", mussel: "mussel-shell" }; // B11 S1 (provisional adoption; the final adoption is the 390x844 / 360x800 HV)
/** Ingredient Icons 2.0 Pilot D (#623, Style Lock v2 §10.3): salmon / cream-cheese dedicated art instead of 🍣 / the generic CSS cheese circle. */
const B13_DEDICATED: Record<string, DedicatedIngredientVisual> = { mayo: "mayo-drop" }; // Expansion Batch 13 (provisional adoption; the 20px check "it does not read as the letter M" is the 390x844 / 360x800 HV)
const B14_DEDICATED: Record<string, DedicatedIngredientVisual> = { cinnamon: "cinnamon-powder-pile" }; // Expansion Batch 14 (provisional adoption; the 20-24px check against paprika-powder is the 390x844 / 360x800 HV)
const B12_DEDICATED: Record<string, DedicatedIngredientVisual> = { "ricotta-salata": "ricotta-salata-shavings" }; // Expansion Batch 12 (provisional adoption; the final adoption is the 390x844 / 360x800 HV)
/** Ingredient Icons 2.0 Pilot E (#715, Style Lock v2 §11): green-pepper / bell-pepper / pineapple dedicated art instead of 🌶️ / 🫑 / 🍍. */
const PILOT_E_DEDICATED: Record<string, DedicatedIngredientVisual> = { "green-pepper": "green-pepper-strips", "bell-pepper": "bell-pepper-quarter", pineapple: "pineapple-wedges" };
const PILOT_D_DEDICATED: Record<string, DedicatedIngredientVisual> = { salmon: "salmon-fillet", "cream-cheese": "cream-cheese-block" };
const ISSUE739_DEDICATED: Record<string, DedicatedIngredientVisual> = { "umeboshi-paste": "umeboshi-paste-dab" }; // Issue #739 (Owner P1): the 梅肉 sauce, drawn by a paste dab instead of the 🍑
const B17_DEDICATED: Record<string, DedicatedIngredientVisual> = { "sour-cream": "sour-cream-dab" }; // Expansion Batch 17 (Owner plan A): the サワークリーム sauce, a swirl-and-peak dab; the 🍦 is only the text fallback
/** Ingredient Icons 2.0 herbs (#417, Owner R2 decision 2026-11-06: rosemary B / oregano B / spinach A2 / artichoke A2): dedicated art instead of the shared 🌱 / 🍃 emoji. */
const HERB_DEDICATED: Record<string, DedicatedIngredientVisual> = { rosemary: "rosemary-sprigs", oregano: "oregano-flakes", spinach: "spinach-leaves", artichoke: "artichoke-quarter" };
/** Expansion Batch 19 (#774): burrata's dedicated torn-ball art (candidate C) instead of a bare cheese emoji. */
const B19_DEDICATED: Record<string, DedicatedIngredientVisual> = { burrata: "burrata-torn-ball" };
/** Expansion Batch 20-A (#790): walnut's dedicated kernel art (the unwired #777 component, wired unchanged). */
const B20A_DEDICATED: Record<string, DedicatedIngredientVisual> = { walnut: "walnut-kernel" };
/** Expansion Batch 21 (#780, Owner 2026-11-09): lettuce / cabbage draw the dedicated #797 art (src/components/stagedGlyphs/, PROVISIONAL). */
const B21_DEDICATED: Record<string, DedicatedIngredientVisual> = { lettuce: "lettuce-leaf", cabbage: "cabbage-shreds", "tortilla-chips": "tortilla-chip-triangles" };
// Expansion Batch 22 (#780, Owner 2026-11-09): brie (ordinary) and seven late toppings draw the #797 art.
const B22_DEDICATED: Record<string, DedicatedIngredientVisual> = { brie: "brie-wedge", fennel: "fennel-slices", orange: "orange-slices", carrot: "carrot-rounds", "red-cabbage": "red-cabbage-shreds", "sunflower-seeds": "sunflower-kernels", radicchio: "radicchio-leaf", truffle: "truffle-shavings" };
const B23_DEDICATED: Record<string, DedicatedIngredientVisual> = { apple: "apple-dessert" }; // Expansion Batch 23 (#780, Owner 2026-11-10): the apple draws the B23 dessert glyph
// Expansion Batch 23-b (#780, Owner 2026-11-10): the five late dessert materials draw the same B23 dessert glyphs
const B23B_DEDICATED: Record<string, DedicatedIngredientVisual> = { banana: "banana-dessert", chocolate: "chocolate-dessert", "powdered-sugar": "powdered-sugar-dessert", "graham-cracker": "graham-cracker-dessert", marshmallow: "marshmallow-dessert" };
const B25_DEDICATED: Record<string, DedicatedIngredientVisual> = { cauliflower: "cauliflower-floret", "kebab-sauce": "kebab-sauce-swirl", daikon: "daikon-matchsticks", "liver-pate": "liver-pate-quenelle", lime: "lime-wedge", asparagus: "asparagus-spears" };
const ALL_DEDICATED: Record<string, DedicatedIngredientVisual> = { ...B23B_DEDICATED, ...B23_DEDICATED, ...B22_DEDICATED, ...B21_DEDICATED, ...B20A_DEDICATED, ...B19_DEDICATED, ...HERB_DEDICATED, ...B17_DEDICATED, ...ISSUE739_DEDICATED, ...PILOT_D_DEDICATED, ...PILOT_E_DEDICATED, ...PHASE_B1_DEDICATED, ...W1_DEDICATED, ...PILOT_A_DEDICATED, ...BATCH8B_DEDICATED, ...ARUGULA_DEDICATED, ...SHRIMP_DEDICATED, ...V1_DEDICATED, ...B11_DEDICATED, ...B12_DEDICATED, ...B13_DEDICATED, ...B14_DEDICATED, ...LATE_DEDICATED };
/** Every production row that draws its emoji (no dedicated visual). */
const EMOJI_ROWS = INGREDIENTS.filter((i) => i.iconVisual === undefined && i.pieceVisual === undefined);
Object.assign(ALL_DEDICATED, B25_DEDICATED);

/** The pre-P1 rendering of a glyph: the emoji as a bare text node. */
const oldMarkup = (ingredient: Ingredient) => renderToStaticMarkup(<span>{ingredient.emoji}</span>);
const newMarkup = (ingredient: Ingredient) =>
  renderToStaticMarkup(
    <span>
      <IngredientGlyph ingredient={ingredient} />
    </span>,
  );

function fixture(overrides: Partial<Ingredient>): Ingredient {
  return {
    id: "p1-fixture",
    category: "topping",
    nameJa: "テスト具材",
    color: "#cc3333",
    emoji: "\u{1F9EA}",
    placement: "scatter",
    ...overrides,
  };
}

describe("IngredientGlyph: default emoji path (every production ingredient without a dedicated visual)", () => {
  it("only capers / clam / fresh-tomato (I5a), the Pilot A four, Batch 8b's shiso / whitebait, arugula, green-onion, the peeled shrimp (and the late salmon-roe) declare a dedicated visual", () => {
    expect(
      Object.fromEntries(INGREDIENTS.filter((i) => i.pieceVisual !== undefined).map((i) => [i.id, i.pieceVisual])),
    ).toEqual(ALL_DEDICATED);
  });

  it.each(EMOJI_ROWS.map((i) => [i.id, i] as const))("%s renders the identical emoji DOM", (_id, ingredient) => {
    expect(newMarkup(ingredient)).toBe(oldMarkup(ingredient));
  });

  it("the emoji path is a single text node, not an element", () => {
    const { container } = render(
      <span data-testid="host">
        <IngredientGlyph ingredient={getIngredient("garlic")!} />
      </span>,
    );
    const host = container.firstElementChild!;
    expect(host.childNodes).toHaveLength(1);
    expect(host.firstChild!.nodeType).toBe(Node.TEXT_NODE);
    expect(host.querySelector("svg")).toBeNull();
  });
});

describe("IngredientGlyph: dedicated visual path (fixtures only -- no production row uses it in P1)", () => {
  it.each(DEDICATED)("%s draws its inline SVG and no emoji text", (visual) => {
    const { container } = render(<IngredientGlyph ingredient={fixture({ pieceVisual: visual })} />);
    const svg = container.querySelector("svg")!;
    expect(svg).not.toBeNull();
    expect(svg.getAttribute("data-ingredient-visual")).toBe(visual);
    expect(svg).toHaveClass("ingredient-glyph", `ingredient-glyph--${visual}`);
    expect(svg.getAttribute("aria-hidden")).toBe("true");
    expect(svg.getAttribute("focusable")).toBe("false");
    expect(svg.getAttribute("viewBox")).toBe(LEGACY_32.includes(visual) ? "0 0 32 32" : "0 0 64 64");
    expect(svg.getAttribute("width")).toBe("1em");
    expect(svg.getAttribute("height")).toBe("1em");
    expect(container.textContent).toBe("");
    // No ids/gradients: many pieces can share one page without id collisions.
    expect(svg.querySelector("[id]")).toBeNull();
    expect(svg.innerHTML).not.toContain("url(#");
    expect(svg.querySelectorAll("path, ellipse, circle").length).toBeGreaterThan(0);
  });

  it("is chosen by the declared visual only, never by the ingredient id", () => {
    const a = renderToStaticMarkup(<IngredientGlyph ingredient={fixture({ id: "alpha", pieceVisual: "tomato-slice" })} />);
    const b = renderToStaticMarkup(<IngredientGlyph ingredient={fixture({ id: "cherry-tomato", pieceVisual: "tomato-slice" })} />);
    expect(a).toBe(b);
    // An id that will later carry a dedicated visual still renders its emoji without one.
    const plain = fixture({ id: "fresh-tomato", emoji: "\u{1F345}" });
    expect(newMarkup(plain)).toBe(oldMarkup(plain));
  });

  it("inside IngredientPieceVisual the bake filter still lands on the piece span around the SVG", () => {
    const { container } = render(
      <IngredientPieceVisual
        ingredient={fixture({ pieceVisual: "clam-valve" })}
        style={{ filter: "brightness(0.9) sepia(0.14)" }}
      />,
    );
    const piece = container.querySelector(".ingredient-piece-visual__emoji") as HTMLElement;
    expect(piece.style.filter).toBe("brightness(0.9) sepia(0.14)");
    expect(piece.querySelector('svg[data-ingredient-visual="clam-valve"]')).not.toBeNull();
  });
});

/**
 * Progression 2.0 I5a: the 3 W1 materials with a Human-approved dedicated visual draw that SVG
 * everywhere, and their required `emoji` text fallback is never drawn.
 */
describe("I5a: W1 dedicated-visual materials never draw their emoji fallback", () => {
  it.each(Object.entries(W1_DEDICATED))("%s -> %s", (id, visual) => {
    const ingredient = getIngredient(id)!;
    expect(ingredient.emoji.length).toBeGreaterThan(0); // the fallback still exists as data

    const glyph = render(<IngredientGlyph ingredient={ingredient} />);
    expect(glyph.container.querySelector(`svg[data-ingredient-visual="${visual}"]`)).not.toBeNull();
    expect(glyph.container.textContent).toBe("");
    expect(glyph.container.innerHTML).not.toContain(ingredient.emoji);
    glyph.unmount();

    const piece = render(<IngredientPieceVisual ingredient={ingredient} />);
    const pieceSpan = piece.container.querySelector(".ingredient-piece-visual__emoji")!;
    expect(pieceSpan.querySelector(`svg[data-ingredient-visual="${visual}"]`)).not.toBeNull();
    expect(pieceSpan.textContent).toBe("");
    piece.unmount();

    const tray = render(
      <IngredientTray
        activeCategory="topping"
        selectedIngredientId={null}
        onSelectIngredient={() => {}}
        ownedIngredientIds={[id]}
        recipe={FREE_COOK_RECIPE}
        freeCook
        inventory={{ [id]: 3 }}
        pizza={createEmptyPizza()}
      />,
    );
    const chip = tray.container.querySelector(".ingredient-chip__emoji")!;
    expect(chip.querySelector(`svg[data-ingredient-visual="${visual}"]`)).not.toBeNull();
    expect(chip.textContent).toBe("");
    expect(tray.getByRole("button", { name: new RegExp(ingredient.nameJa) })).toBeInTheDocument();
    tray.unmount();

    const inventory = render(<InventoryOverlay ownedIngredientIds={[id]} inventory={{ [id]: 1 }} onClose={() => {}} />);
    const card = inventory.container.querySelector(".inventory-card__emoji")!;
    expect(card.querySelector(`svg[data-ingredient-visual="${visual}"]`)).not.toBeNull();
    expect(card.textContent).toBe("");
    inventory.unmount();
  });

  it("corn / eggplant / potato draw their approved emoji (pineapple moved to Pilot E art)", () => {
    const expected: Record<string, string> = {
      corn: "\u{1F33D}",
      eggplant: "\u{1F346}",
      potato: "\u{1F954}",
    };
    for (const [id, emoji] of Object.entries(expected)) {
      const ingredient = getIngredient(id)!;
      expect(ingredient.emoji).toBe(emoji);
      expect(ingredient.pieceVisual).toBeUndefined();
      expect(renderToStaticMarkup(<IngredientGlyph ingredient={ingredient} />)).toBe(emoji);
    }
  });
});

/**
 * Ingredient Icons 2.0 Pilot A (#438): hot-dog / sausage / feta / ricotta draw their SVG in icon
 * contexts and on the pizza (inside the `.pizza-cheese` wrapper); un-migrated cheese keeps its CSS shape
 * everywhere (§4.4).
 */
describe("Ingredient Icons 2.0 Pilot A", () => {
  const ids = Object.keys(PILOT_A_DEDICATED);

  it.each(Object.entries(PILOT_A_SELECTION))("%s draws %s and never its emoji", (id, visual) => {
    const ingredient = getIngredient(id)!;
    const { container } = render(<IngredientGlyph ingredient={ingredient} />);
    expect(container.querySelector(`svg[data-ingredient-visual="${visual}"]`)).not.toBeNull();
    expect(container.textContent).toBe("");
  });

  it("hot-dog selection is a long sausage in a bun, distinct from sausage slices", () => {
    const svg = (id: string) => renderToStaticMarkup(<IngredientGlyph ingredient={getIngredient(id)!} />);
    expect(svg("hot-dog")).not.toBe(svg("sausage"));
    expect(svg("hot-dog")).toContain('data-ingredient-visual="hot-dog-in-bun"');
    expect(svg("hot-dog")).toContain('rx="8.5"');
    expect(svg("hot-dog")).not.toContain('<circle');
  });

  it("keeps hot-dog placed rendering on the existing three-slice pieceVisual", () => {
    const ingredient = getIngredient("hot-dog")!;
    expect(ingredient.iconVisual).toBe("hot-dog-in-bun");
    expect(ingredient.pieceVisual).toBe("hot-dog-slices");
    const html = renderToStaticMarkup(<IngredientGlyph ingredient={ingredient} variant="placed" />);
    expect(html).toContain('data-ingredient-visual="hot-dog-slices"');
    expect(html.match(/<circle[^>]*r="11"/g)).toHaveLength(3);
    expect(html).not.toContain("hot-dog-in-bun");
  });

  it("tray chips and Inventory use the SVG for feta / ricotta / hot-dog / sausage", () => {
    for (const [category, id] of [["cheese", "feta"], ["cheese", "ricotta"], ["topping", "hot-dog"], ["topping", "sausage"]] as const) {
      const visual = PILOT_A_SELECTION[id];
      const tray = render(
        <IngredientTray
          activeCategory={category}
          selectedIngredientId={null}
          onSelectIngredient={() => {}}
          ownedIngredientIds={[id]}
          recipe={FREE_COOK_RECIPE}
          freeCook
          inventory={{ [id]: 3 }}
          pizza={createEmptyPizza()}
        />,
      );
      expect(tray.container.querySelector(`.ingredient-chip__emoji svg[data-ingredient-visual="${visual}"]`)).not.toBeNull();
      expect(tray.container.querySelector(".ingredient-chip__cheese-slot")).toBeNull();
      tray.unmount();

      const inventory = render(<InventoryOverlay ownedIngredientIds={[id]} inventory={{ [id]: 1 }} onClose={() => {}} />);
      expect(inventory.container.querySelector(`.inventory-card__emoji svg[data-ingredient-visual="${visual}"]`)).not.toBeNull();
      expect(inventory.container.querySelector(".inventory-card__cheese-slot")).toBeNull();
      inventory.unmount();
    }
  });

  it("un-migrated cheese keeps its CSS shape in the tray chip and Inventory (no emoji regression)", () => {
    const migrated = ids.filter((id) => getIngredient(id)!.category === "cheese");
    const legacyCheese = INGREDIENTS.filter((i) => i.category === "cheese" && !i.iconVisual && !i.pieceVisual).map((i) => i.id);
    expect(legacyCheese.length).toBeGreaterThan(0);
    expect(legacyCheese).not.toContain("feta");
    expect(migrated.sort()).toEqual(["feta", "ricotta"]);
    const firstPage = legacyCheese.slice(0, 6); // the tray shows 6 chips per page
    const tray = render(
      <IngredientTray
        activeCategory="cheese"
        selectedIngredientId={null}
        onSelectIngredient={() => {}}
        ownedIngredientIds={firstPage}
        recipe={FREE_COOK_RECIPE}
        freeCook
        inventory={Object.fromEntries(firstPage.map((id) => [id, 3]))}
        pizza={createEmptyPizza()}
      />,
    );
    for (const id of firstPage) {
      expect(tray.container.querySelector(`.ingredient-chip__cheese-slot .pizza-cheese--${id}`)).not.toBeNull();
    }
    expect(tray.container.querySelector(".ingredient-chip svg")).toBeNull();
    tray.unmount();

    const inventory = render(
      <InventoryOverlay ownedIngredientIds={legacyCheese} inventory={Object.fromEntries(legacyCheese.map((id) => [id, 1]))} onClose={() => {}} />,
    );
    for (const id of legacyCheese) {
      expect(inventory.container.querySelector(`.inventory-card__cheese-slot .pizza-cheese--${id}`)).not.toBeNull();
    }
    expect(inventory.container.querySelector(".inventory-card svg")).toBeNull();
    inventory.unmount();
  });

  it("on the pizza, feta / ricotta draw the same SVG as the tray inside the .pizza-cheese wrapper (no CSS cheese look)", () => {
    for (const id of ["feta", "ricotta"]) {
      const visual = PILOT_A_DEDICATED[id];
      const { container, unmount } = render(<IngredientPieceVisual ingredient={getIngredient(id)!} className="x-bake" style={{ filter: "sepia(0.3)" }} />);
      const wrapper = container.querySelector(`.pizza-cheese.pizza-cheese--${id}.pizza-cheese--glyph`) as HTMLElement;
      expect(wrapper).not.toBeNull();
      expect(wrapper).toHaveClass("x-bake"); // the bake class / inline style still land on the wrapper
      expect(wrapper.style.filter).toBe("sepia(0.3)");
      expect(wrapper.style.getPropertyValue("--cheese-color")).toBe(getIngredient(id)!.color);
      expect(wrapper.querySelector(`svg[data-ingredient-visual="${visual}"]`)).not.toBeNull();
      expect(wrapper.textContent).toBe("");
      unmount();
    }
  });

  // Topping Visuals 2.0 (#824 PR-1): a cheese with a placed-only drawing (placedVisuals/registry, e.g. parmigiano) is drawn as that SVG on the pizza (surface "placed",
  // the default) and keeps the CSS shape wherever it is a selection / Reference representation (surface "selection"). Every other legacy cheese is unchanged.
  const PLACED_ONLY_IDS = new Set(placedVisualIds());

  it("every cheese without a pieceVisual (mozzarella included) is still the CSS shape on the pizza, except those with a placed-only drawing", () => {
    const legacyCheese = INGREDIENTS.filter((i) => i.category === "cheese" && !i.pieceVisual && !PLACED_ONLY_IDS.has(i.id));
    expect(legacyCheese.map((i) => i.id)).toContain("mozzarella");
    for (const ingredient of legacyCheese) {
      const { container, unmount } = render(<IngredientPieceVisual ingredient={ingredient} />);
      expect(container.querySelector(`.pizza-cheese.pizza-cheese--${ingredient.id}`)).not.toBeNull();
      expect(container.querySelector(".pizza-cheese--glyph")).toBeNull();
      expect(container.querySelector("svg")).toBeNull();
      unmount();
    }
  });

  it("a cheese with a placed-only drawing keeps the legacy CSS shape on surface=\"selection\" and draws its placed SVG on the pizza", () => {
    const placedOnlyCheese = INGREDIENTS.filter((i) => i.category === "cheese" && !i.pieceVisual && PLACED_ONLY_IDS.has(i.id));
    expect(placedOnlyCheese.map((i) => i.id)).toContain("parmigiano");
    for (const ingredient of placedOnlyCheese) {
      // selection: exactly the legacy CSS shape (the same assertions as the generic legacy-cheese test above).
      const selection = render(<IngredientPieceVisual ingredient={ingredient} surface="selection" />);
      expect(selection.container.querySelector(`.pizza-cheese.pizza-cheese--${ingredient.id}`)).not.toBeNull();
      expect(selection.container.querySelector(".pizza-cheese--glyph")).toBeNull();
      expect(selection.container.querySelector("svg")).toBeNull();
      selection.unmount();
      // placed (the default): the .pizza-cheese wrapper stays (bake melt transform + filter) and the placed SVG is drawn inside it.
      const placed = render(<IngredientPieceVisual ingredient={ingredient} className="x-bake" style={{ filter: "sepia(0.3)" }} />);
      const wrapper = placed.container.querySelector(`.pizza-cheese.pizza-cheese--${ingredient.id}.pizza-cheese--glyph`) as HTMLElement;
      expect(wrapper).not.toBeNull();
      expect(wrapper).toHaveClass("x-bake");
      expect(wrapper.style.filter).toBe("sepia(0.3)");
      expect(wrapper.querySelector("svg[data-ingredient-visual]")).not.toBeNull();
      expect(wrapper.textContent).toBe("");
      placed.unmount();
    }
  });

  it("mozzarella uses its icon SVG in selection UI but keeps the CSS physical shape on the pizza", () => {
    const mozzarella = getIngredient("mozzarella")!;
    expect(mozzarella.iconVisual).toBe("mozzarella-ball");
    expect(mozzarella.pieceVisual).toBeUndefined();
    expect(renderToStaticMarkup(<IngredientGlyph ingredient={mozzarella} />)).toContain('data-ingredient-visual="mozzarella-ball"');
    const { container } = render(<IngredientPieceVisual ingredient={mozzarella} />);
    expect(container.querySelector(".pizza-cheese--mozzarella")).not.toBeNull();
    expect(container.querySelector("svg")).toBeNull();
  });

});

describe("Issue #417 Phase 1–2 icon-only pilot completion", () => {
  it.each(Object.entries(ISSUE417_ICON_ONLY))("%s selects %s without its OS emoji", (id, visual) => {
    const ingredient = getIngredient(id)!;
    expect(ingredient.iconVisual).toBe(visual);
    expect(ingredient.pieceVisual).toBeUndefined();
    const html = renderToStaticMarkup(<IngredientGlyph ingredient={ingredient} />);
    expect(html).toContain(`data-ingredient-visual="${visual}"`);
    expect(html).not.toContain(ingredient.emoji);
    expect(html).not.toContain("<text");
  });

  it("keeps unregistered icon-only topping pieces on their legacy fallback while registered placed-only toppings draw their placed SVG on the pizza", () => {
    const placedOnly = new Set(placedVisualIds());
    for (const id of ["basil", "bacon", "mushroom"]) {
      const ingredient = getIngredient(id)!;
      const selectionHtml = renderToStaticMarkup(<IngredientPieceVisual ingredient={ingredient} surface="selection" />);
      expect(selectionHtml).toContain(ingredient.emoji);
      expect(selectionHtml).not.toContain("data-ingredient-visual");

      const placedHtml = renderToStaticMarkup(<IngredientPieceVisual ingredient={ingredient} />);
      if (placedOnly.has(id)) {
        expect(placedHtml).toContain("data-ingredient-visual");
        expect(placedHtml).not.toContain(ingredient.emoji);
      } else {
        expect(placedHtml).toContain(ingredient.emoji);
        expect(placedHtml).not.toContain("data-ingredient-visual");
      }
    }
  });

  it("keeps migrated and unmigrated rows on the same fallback-capable renderer", () => {
    expect(renderToStaticMarkup(<IngredientGlyph ingredient={getIngredient("mushroom")!} />)).toContain("button-mushrooms");
    expect(renderToStaticMarkup(<IngredientGlyph ingredient={getIngredient("garlic")!} />)).toBe(getIngredient("garlic")!.emoji);
  });

  it("distinguishes mushroom, meat, cheese, and green silhouettes structurally", () => {
    const html = (id: string) => renderToStaticMarkup(<IngredientGlyph ingredient={getIngredient(id)!} />);
    expect(html("mushroom")).not.toContain("#d8261b");
    expect(html("hot-dog")).toContain("hot-dog-in-bun");
    expect(html("hot-dog")).not.toContain('<circle');
    expect(html("hot-dog")).not.toBe(html("sausage"));
    expect(html("mozzarella")).not.toBe(html("ricotta"));
    expect(html("basil")).not.toBe(html("oregano"));
    expect(html("basil")).not.toBe(html("capers"));
  });
});

describe("P1 / I5a scope guard: identity / save untouched", () => {
  it("registers all 7 W1 ingredients (I5a)", () => {
    for (const id of W1_NEW_IDS) expect(getIngredient(id)).toBeDefined();
  });

  it("fresh-tomato is its own id, not an alias of cherry-tomato or tomato-sauce", () => {
    const fresh = getIngredient("fresh-tomato")!;
    expect(fresh.id).toBe("fresh-tomato");
    expect(fresh.nameJa).not.toBe(getIngredient("cherry-tomato")!.nameJa);
    expect(fresh.nameJa).not.toBe(getIngredient("tomato-sauce")!.nameJa);
  });

  it("cherry-tomato keeps its own id and its 🍅 emoji path", () => {
    const cherry = getIngredient("cherry-tomato")!;
    expect(cherry.emoji).toBe("\u{1F345}");
    expect(cherry.pieceVisual).toBeUndefined();
  });

  it("the save never carries a visual descriptor and keeps its key", () => {
    expect(SAVE_STORAGE_KEY).toBe("teto-pizza-save-v1");
    expect(JSON.stringify(createDefaultSave())).not.toContain("pieceVisual");
    expect(JSON.stringify(createDefaultSave())).not.toContain("iconVisual");
  });
});

/**
 * Static checker: IngredientGlyph.tsx is the only production file allowed to read `.emoji` for
 * rendering, and each of the 8 audited render sites routes through it. Comments are stripped
 * first so doc comments that mention `ingredient.emoji` don't count.
 */
describe("render-site checker", () => {
  // Every production source under src/ as raw text, keyed "components/Foo.tsx" (tests excluded).
  const SOURCES = Object.fromEntries(
    Object.entries(
      import.meta.glob(["../**/*.ts", "../**/*.tsx", "!../**/*.test.ts", "!../**/*.test.tsx"], {
        query: "?raw",
        import: "default",
        eager: true,
      }) as Record<string, string>,
    ).map(([path, code]) => [path.startsWith("./") ? `components/${path.slice(2)}` : path.replace(/^\.\.\//, ""), code]),
  );
  const AUDITED_SITES: Record<string, number> = {
    "components/IngredientPieceVisual.tsx": 1,
    "components/IngredientTray.tsx": 2,
    "components/ResultPanel.tsx": 1,
    "components/PizzaThumbnail.tsx": 1,
    "components/InventoryOverlay.tsx": 1,
    "components/ShopOverlay.tsx": 1,
    "components/DexOverlay.tsx": 1,
  };

  const stripComments = (code: string) => code.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");

  it("no production file other than IngredientGlyph.tsx reads `.emoji`", () => {
    expect(Object.keys(SOURCES).length).toBeGreaterThan(50);
    expect(SOURCES["components/IngredientGlyph.tsx"]).toBeDefined();
    const offenders = Object.entries(SOURCES)
      .filter(([rel]) => rel !== "components/IngredientGlyph.tsx")
      .filter(([, code]) => /\.emoji\b/.test(stripComments(code)))
      .map(([rel]) => rel);
    expect(offenders).toEqual([]);
  });

  it.each(Object.entries(AUDITED_SITES))("%s renders the glyph through IngredientGlyph (%i site(s))", (rel, count) => {
    const code = stripComments(SOURCES[rel]);
    expect(code).toContain('import { IngredientGlyph } from "./IngredientGlyph";');
    expect(code.match(/<IngredientGlyph\b/g) ?? []).toHaveLength(count);
  });

  it("the audited sites add up to the 8 render sites", () => {
    expect(Object.values(AUDITED_SITES).reduce((a, b) => a + b, 0)).toBe(8);
  });
});

/**
 * Site-level: every audited context shows exactly the old glyph text for every emoji-path ingredient, and
 * the dedicated SVG when an ingredient declares one (a fixture row is appended to INGREDIENTS for
 * this block only, then removed).
 */
describe("render sites with every current ingredient (emoji path)", () => {
  const nonCheese = EMOJI_ROWS.filter((i) => i.category !== "cheese");
  const allIds = INGREDIENTS.map((i) => i.id);
  const emojiIds = EMOJI_ROWS.map((i) => i.id);

  it("tray chips show each ingredient's emoji text", () => {
    for (const category of ["sauce", "topping"] as IngredientCategory[]) {
      const ids = EMOJI_ROWS.filter((i) => i.category === category).map((i) => i.id);
      for (let page = 0; page * 6 < ids.length; page += 1) {
        const owned = ids.slice(page * 6, page * 6 + 6);
        const { container, unmount } = render(
          <IngredientTray
            activeCategory={category}
            selectedIngredientId={null}
            onSelectIngredient={() => {}}
            ownedIngredientIds={owned}
            recipe={FREE_COOK_RECIPE}
            freeCook
            inventory={Object.fromEntries(owned.map((id) => [id, 3]))}
            pizza={createEmptyPizza()}
          />,
        );
        const glyphs = Array.from(container.querySelectorAll(".ingredient-chip__emoji"));
        expect(glyphs.map((g) => g.innerHTML)).toEqual(owned.map((id) => getIngredient(id)!.emoji));
        unmount();
      }
    }
  });

  it("pizza pieces without a placed drawing show each non-cheese emoji", () => {
    const placedOnly = new Set(placedVisualIds());
    for (const ingredient of nonCheese.filter((i) => !placedOnly.has(i.id))) {
      const { container, unmount } = render(<IngredientPieceVisual ingredient={ingredient} />);
      expect(container.querySelector(".ingredient-piece-visual__emoji")!.innerHTML).toBe(ingredient.emoji);
      unmount();
    }
  });

  // Topping Visuals 2.0 (#824 PR-P0-Egg): a non-cheese ingredient with a placed-only drawing (egg) keeps its emoji on surface="selection" and draws the placed SVG
  // on the pizza, inside the same `.ingredient-piece-visual__emoji` wrapper (its roast filter is unchanged).
  it("a non-cheese ingredient with a placed-only drawing keeps its emoji on surface=\"selection\" and draws its placed SVG on the pizza", () => {
    const placedOnly = new Set(placedVisualIds());
    const placedOnlyNonCheese = nonCheese.filter((i) => placedOnly.has(i.id));
    expect(placedOnlyNonCheese.map((i) => i.id)).toContain("egg");
    for (const ingredient of placedOnlyNonCheese) {
      const selection = render(<IngredientPieceVisual ingredient={ingredient} surface="selection" />);
      expect(selection.container.querySelector(".ingredient-piece-visual__emoji")!.innerHTML).toBe(ingredient.emoji);
      selection.unmount();
      const placed = render(<IngredientPieceVisual ingredient={ingredient} style={{ filter: "sepia(0.08)" }} />);
      const wrapper = placed.container.querySelector(".ingredient-piece-visual__emoji") as HTMLElement;
      expect(wrapper.style.filter).toBe("sepia(0.08)");
      expect(wrapper.querySelector("svg[data-ingredient-visual]")).not.toBeNull();
      expect(wrapper.textContent).toBe("");
      placed.unmount();
    }
  });

  it("RESULT ingredient list keeps the exact `${emoji} ${nameJa}` text (dedicated rows: SVG + name)", () => {
    const { getByRole } = render(
      <ResultPanel
        completion={{ status: "PASS" }}
        bakeState="perfect"
        sauceScore={null}
        headingJa=""
        recipeNameJa="フリー"
        justDiscovered={false}
        justGotNewBest={false}
        pitzCredit={null}
        freeCook
        onRetrySameRecipe={vi.fn()}
        onBackToPizzaSelect={vi.fn()}
        score={null}
        discovery={{ kind: "ORIGINAL", blockedTargetIds: [] }}
        usedIngredientIds={allIds}
      />,
    );
    const items = within(getByRole("list", { name: "使った材料" })).getAllByRole("listitem");
    expect(items.map((li) => li.textContent)).toEqual(
      INGREDIENTS.map((i) => (i.iconVisual || i.pieceVisual ? ` ${i.nameJa}` : `${i.emoji} ${i.nameJa}`)),
    );
    expect(getByRole("list", { name: "使った材料" }).querySelectorAll("svg")).toHaveLength(
      INGREDIENTS.filter((i) => i.iconVisual || i.pieceVisual).length,
    );
  });

  it("Inventory shows each owned non-cheese emoji text", () => {
    const { container } = render(
      <InventoryOverlay ownedIngredientIds={emojiIds} inventory={Object.fromEntries(emojiIds.map((id) => [id, 5]))} onClose={() => {}} />,
    );
    const texts = Array.from(container.querySelectorAll(".inventory-card__emoji")).map((e) => e.innerHTML);
    expect(texts.sort()).toEqual(nonCheese.map((i) => i.emoji).sort());
  });

  it("Shop shows each for-sale owned ingredient's emoji text", () => {
    const forSale = INGREDIENTS.filter((i) => i.unlockCondition);
    const { container } = render(
      <ShopOverlay
        dex={EMPTY_DEX}
        ownedIngredientIds={emojiIds}
        unlockedForShopIngredientIds={[]}
        pitzBalance={9999}
        inventory={Object.fromEntries(emojiIds.map((id) => [id, 1]))}
        onPurchase={() => {}}
        onRestock={() => {}}
        onClose={() => {}}
      />,
    );
    const texts = Array.from(container.querySelectorAll(".shop-item__emoji")).map((e) => e.innerHTML);
    expect(texts.length).toBeGreaterThan(0);
    expect(texts.every((t) => forSale.some((i) => i.emoji === t))).toBe(true);
    expect(container.querySelector(".shop-item__emoji svg")).toBeNull();
  });

  it("Pizza Select thumbnails use only the placed pieceVisual/emoji representation", () => {
    for (const recipe of RECIPES as readonly Recipe[]) {
      const { container, unmount } = render(<PizzaThumbnail recipe={recipe} />);
      const pieces = recipe.requiredIngredients
        .map((req) => getIngredient(req.ingredientId)!)
        .filter((i) => i.category !== "sauce" && i.category !== "cheese");
      const rendered = Array.from(container.querySelectorAll(".pizza-thumbnail__piece-emoji"));
      expect(rendered).toHaveLength(pieces.length);
      // Completed-pizza previews never use identification-only iconVisual art: a pieceVisual renders
      // its SVG, while an iconVisual-only ingredient deliberately keeps its legacy placed emoji.
      rendered.forEach((e, index) => {
        const ingredient = pieces[index];
        const visual = ingredient.pieceVisual;
        if (visual) {
          expect(e.querySelector(`svg[data-ingredient-visual="${visual}"]`)).not.toBeNull();
          expect(e.textContent).toBe("");
        } else {
          expect(e.innerHTML).toBe(ingredient.emoji);
        }
      });
      unmount();
    }
  });

  it("Dex ingredient chips keep the exact `${emoji} ${nameJa}` text", () => {
    const dex = RECIPES.map((r) => ({ recipeId: r.id, discovered: true, bestScore: 80, bestStars: 3, timesMade: 1 }));
    const { container } = render(
      <DexOverlay dex={dex as unknown as typeof EMPTY_DEX} newlyDiscoveredId={null} newBestRecipeId={null} onClose={() => {}} shop={shopAt(340)} />,
    );
    // The Dex lists the adopted menu by stage tab (the top stage opens them all), RECIPES order inside each; walk every tab.
    const chapters = buildRecipeChapters();
    const tabs = Array.from(container.querySelectorAll<HTMLElement>(".dex-overlay__tab"));
    expect(tabs).toHaveLength(chapters.length);
    for (const [index, chapter] of chapters.entries()) {
      fireEvent.click(tabs[index]);
      const chips = Array.from(container.querySelectorAll(".dex-card__ingredient"));
      expect(chips.length, `stage ${chapter.chapter}`).toBeGreaterThan(0);
      const expected = chapter.recipes.flatMap((r) => r.requiredIngredients.map((req) => {
        const i = getIngredient(req.ingredientId)!;
        return i.iconVisual || i.pieceVisual ? ` ${i.nameJa}` : `${i.emoji} ${i.nameJa}`;
      }));
      expect(chips.map((c) => c.textContent), `stage ${chapter.chapter}`).toEqual(expected);
      // Only the W1 dedicated-visual ingredients (capers / clam / fresh-tomato) draw an SVG chip.
      const dedicatedChips = chapter.recipes.flatMap((r) => r.requiredIngredients).filter((q) => {
        const ingredient = getIngredient(q.ingredientId)!;
        return ingredient.iconVisual || ingredient.pieceVisual;
      });
      expect(container.querySelectorAll(".dex-card__ingredient svg"), `stage ${chapter.chapter}`).toHaveLength(dedicatedChips.length);
    }
  });
});

describe("render sites with a dedicated-visual fixture row", () => {
  // Finite + for sale so it also appears in Shop; starterGrantOnly keeps it out of purchase rows.
  const row = fixture({
    id: "p1-dedicated-fixture",
    nameJa: "専用テスト",
    pieceVisual: "tomato-slice",
    unlockCondition: { minTotalStars: 0 },
    pricePitz: 10,
    restockQuantity: 3,
    starterGrantOnly: true,
  });

  beforeAll(() => {
    INGREDIENTS.push(row);
  });
  afterAll(() => {
    INGREDIENTS.splice(INGREDIENTS.indexOf(row), 1);
  });

  it("tray chip, RESULT list, Inventory, Shop and Pizza Select thumbnail draw the SVG instead of the emoji", () => {
    const tray = render(
      <IngredientTray
        activeCategory="topping"
        selectedIngredientId={null}
        onSelectIngredient={() => {}}
        ownedIngredientIds={[row.id]}
        recipe={FREE_COOK_RECIPE}
        freeCook
        inventory={{ [row.id]: 2 }}
        pizza={createEmptyPizza()}
      />,
    );
    const chip = tray.container.querySelector(".ingredient-chip__emoji")!;
    expect(chip.querySelector('svg[data-ingredient-visual="tomato-slice"]')).not.toBeNull();
    expect(chip.textContent).toBe("");
    // The chip's accessible name still comes from nameJa.
    expect(tray.getByRole("button", { name: /専用テスト/ })).toBeInTheDocument();
    tray.unmount();

    const result = render(
      <ResultPanel
        completion={{ status: "PASS" }}
        bakeState="perfect"
        sauceScore={null}
        headingJa=""
        recipeNameJa="フリー"
        justDiscovered={false}
        justGotNewBest={false}
        pitzCredit={null}
        freeCook
        onRetrySameRecipe={vi.fn()}
        onBackToPizzaSelect={vi.fn()}
        score={null}
        discovery={{ kind: "ORIGINAL", blockedTargetIds: [] }}
        usedIngredientIds={[row.id]}
      />,
    );
    const li = within(result.getByRole("list", { name: "使った材料" })).getByRole("listitem");
    expect(li.querySelector('svg[data-ingredient-visual="tomato-slice"]')).not.toBeNull();
    expect(li.textContent).toBe(" 専用テスト");
    result.unmount();

    const inventory = render(<InventoryOverlay ownedIngredientIds={[row.id]} inventory={{ [row.id]: 1 }} onClose={() => {}} />);
    expect(inventory.container.querySelector('.inventory-card__emoji svg[data-ingredient-visual="tomato-slice"]')).not.toBeNull();
    inventory.unmount();

    // Progression 2.0 I4b-4: the Shop lists only Discovery Ladder materials, so the fixture row
    // (not on the ladder) is never a Shop row. The Shop's glyph path is checked on a real ladder
    // material (egg) given the same dedicated visual for the duration of this render.
    const egg = getIngredient("egg")!;
    const eggVisual = egg.pieceVisual;
    egg.pieceVisual = "tomato-slice";
    try {
      const shop = render(
        <ShopOverlay
          dex={EMPTY_DEX}
          ownedIngredientIds={["egg"]}
          unlockedForShopIngredientIds={["egg"]}
          pitzBalance={999}
          inventory={{ egg: 0 }}
          onPurchase={() => {}}
          onRestock={() => {}}
          onClose={() => {}}
        />,
      );
      expect(shop.container.querySelector('.shop-item__emoji svg[data-ingredient-visual="tomato-slice"]')).not.toBeNull();
      expect(shop.container.textContent).not.toContain(egg.emoji);
      shop.unmount();
    } finally {
      egg.pieceVisual = eggVisual;
    }

    const recipe = { ...RECIPES[0], requiredIngredients: [{ ingredientId: row.id, minCount: 1 }] } as unknown as Recipe;
    const thumb = render(<PizzaThumbnail recipe={recipe} />);
    expect(thumb.container.querySelector('.pizza-thumbnail__piece-emoji svg[data-ingredient-visual="tomato-slice"]')).not.toBeNull();
    thumb.unmount();
  });
});

/**
 * Batch 8b (PR #580 Owner Decision): shiso and whitebait are drawn by their own dedicated art, never by the emoji the first draft used.
 * Their `emoji` stays only as the required text fallback (G18 keeps it unique), so it must never reach the DOM.
 */
describe("Batch 8b: shiso / whitebait dedicated art (production rows)", () => {
  it.each(Object.entries(BATCH8B_DEDICATED))("%s draws %s as an SVG, on the glyph and on the placed piece, and never prints its emoji", (id, visual) => {
    const ingredient = getIngredient(id)!;
    expect(ingredient.pieceVisual).toBe(visual);
    for (const node of [<IngredientGlyph key="g" ingredient={ingredient} />, <IngredientPieceVisual key="p" ingredient={ingredient} />]) {
      const { container, unmount } = render(<span>{node}</span>);
      const svg = container.querySelector(`svg[data-ingredient-visual="${visual}"]`);
      expect(svg).not.toBeNull();
      expect(svg!.getAttribute("viewBox")).toBe("0 0 64 64");
      expect(container.textContent).toBe("");
      expect(container.innerHTML).not.toContain("id=");
      expect(container.innerHTML).not.toContain("url(#");
      unmount();
    }
  });

  it("the rejected first-draft glyphs (🍁 / 🦑) are not used by any ingredient; the two text fallbacks are shared with no other ingredient (G18 keeps them off the class symbols)", () => {
    const emojis = INGREDIENTS.map((i) => i.emoji);
    expect(emojis).not.toContain("\u{1F341}");
    expect(emojis).not.toContain("\u{1F991}");
    for (const id of Object.keys(BATCH8B_DEDICATED)) {
      const own = getIngredient(id)!.emoji;
      expect(INGREDIENTS.filter((i) => i.emoji === own).map((i) => i.id)).toEqual([id]);
    }
  });
});

/**
 * Peeled shrimp (Style Lock v2 §1d): `shrimp` is drawn by `shrimp-curl`, never by 🦐. Its `emoji` stays the required text fallback and must never reach the DOM.
 * The glyph is the only thing that changes: id, family, recipes (pesto-gamberi, yuzu-shrimp-pizza), scoring and the save are untouched.
 */
describe("peeled shrimp: shrimp-curl dedicated art (production row)", () => {
  const shrimp = getIngredient("shrimp")!;

  it("declares the visual and keeps its identity", () => {
    expect(shrimp).toMatchObject({ id: "shrimp", nameJa: "エビ", category: "topping", placement: "scatter", pieceVisual: "shrimp-curl" });
  });

  it("draws an SVG on the glyph and on the placed piece, and never prints its emoji", () => {
    for (const node of [<IngredientGlyph key="g" ingredient={shrimp} />, <IngredientPieceVisual key="p" ingredient={shrimp} />]) {
      const { container, unmount } = render(<span>{node}</span>);
      const svg = container.querySelector('svg[data-ingredient-visual="shrimp-curl"]');
      expect(svg).not.toBeNull();
      expect(svg!.getAttribute("viewBox")).toBe("0 0 64 64");
      expect(container.textContent).toBe("");
      expect(container.innerHTML).not.toContain("id=");
      expect(container.innerHTML).not.toContain("url(#");
      unmount();
    }
  });

  it("is a peeled shrimp: no eye (circle), no feelers or legs (the adopted shelled art had both)", () => {
    const { container } = render(<span><IngredientGlyph ingredient={shrimp} /></span>);
    expect(container.querySelectorAll("circle")).toHaveLength(0);
    expect(container.innerHTML).not.toContain("#8a2f1c"); // the shelled art's dark-red outline colour
  });
});

/**
 * Ingredient Visual V1 (provisional adoption): `pickles` / `wurstel` / `paprika-powder` are drawn by their own dedicated art, never by 🍈 / 🌯 / 🟧.
 * Only `pieceVisual` is added: identity, colour, placement, family, size class and stock are unchanged. The emoji stays the required text fallback and must never reach the DOM.
 */
describe("Ingredient Visual V1: pickles / wurstel / paprika-powder dedicated art (production rows)", () => {
  const ROWS = [
    { id: "pickles", nameJa: "ピクルス", visual: "pickle-slices", emoji: "\u{1F348}", color: "#7a8f2a" },
    { id: "wurstel", nameJa: "ヴルステル", visual: "wurstel-links", emoji: "\u{1F32F}", color: "#b8553f" },
    { id: "paprika-powder", nameJa: "パプリカパウダー", visual: "paprika-powder-pile", emoji: "\u{1F7E7}", color: "#c2411f" },
  ] as const;

  it.each(ROWS)("$id declares $visual and keeps its identity", ({ id, nameJa, visual, emoji, color }) => {
    expect(getIngredient(id)).toMatchObject({ id, nameJa, category: "topping", placement: "scatter", emoji, color, pieceVisual: visual });
  });

  it.each(ROWS)("$id draws an SVG on the glyph and on the placed piece, and never prints its emoji", ({ id, visual, emoji }) => {
    const ingredient = getIngredient(id)!;
    for (const node of [<IngredientGlyph key="g" ingredient={ingredient} />, <IngredientPieceVisual key="p" ingredient={ingredient} />]) {
      const { container, unmount } = render(<span>{node}</span>);
      const svg = container.querySelector(`svg[data-ingredient-visual="${visual}"]`);
      expect(svg).not.toBeNull();
      expect(svg!.getAttribute("viewBox")).toBe("0 0 64 64");
      expect(svg!.getAttribute("aria-hidden")).toBe("true");
      expect(container.textContent).toBe("");
      expect(container.textContent).not.toContain(emoji);
      expect(container.innerHTML).not.toContain("id=");
      expect(container.innerHTML).not.toContain("url(#");
      unmount();
    }
  });

  it("the three visuals are distinct from each other and from the neighbouring sausage art", () => {
    const html = (id: string) => renderToStaticMarkup(<IngredientGlyph ingredient={getIngredient(id)!} />);
    const all = [html("pickles"), html("wurstel"), html("paprika-powder"), html("hot-dog"), html("sausage")];
    expect(new Set(all).size).toBe(all.length);
  });
});

/**
 * PR-2 late4 (provisional adoption): `beef` (an ordinary row) and the late-only `wasabi` / `cod-roe` / `nori` are drawn by their own dedicated art, never by their emoji.
 * The emoji stays the required text fallback and must never reach the DOM. The V1 art is not touched.
 */
describe("PR-2 late4: beef / wasabi / cod-roe / nori dedicated art", () => {
  const ROWS = [
    { id: "beef", visual: "beef-slices" },
    { id: "wasabi", visual: "wasabi-dab" },
    { id: "cod-roe", visual: "cod-roe-mass" },
    { id: "nori", visual: "nori-strips" },
  ] as const;
  const row = (id: string) => (id === "beef" ? getIngredient(id) : LATE_INGREDIENTS.find((i) => i.id === id))!;

  it.each(ROWS)("$id declares $visual", ({ id, visual }) => {
    expect(row(id).pieceVisual).toBe(visual);
  });

  it.each(ROWS)("$id draws an SVG on the glyph and on the placed piece, and never prints its emoji", ({ id, visual }) => {
    const ingredient = row(id);
    for (const node of [<IngredientGlyph key="g" ingredient={ingredient} />, <IngredientPieceVisual key="p" ingredient={ingredient} />]) {
      const { container, unmount } = render(<span>{node}</span>);
      const svg = container.querySelector(`svg[data-ingredient-visual="${visual}"]`);
      expect(svg).not.toBeNull();
      expect(svg!.getAttribute("viewBox")).toBe("0 0 64 64");
      expect(svg!.getAttribute("aria-hidden")).toBe("true");
      expect(container.textContent).toBe("");
      expect(container.textContent).not.toContain(ingredient.emoji);
      expect(container.innerHTML).not.toContain("id=");
      expect(container.innerHTML).not.toContain("url(#");
      unmount();
    }
  });

  it("the four visuals are distinct from each other and from the neighbouring meat and garnish art", () => {
    const html = (i: { id: string }) => renderToStaticMarkup(<IngredientGlyph ingredient={(getIngredient(i.id) ?? LATE_INGREDIENTS.find((x) => x.id === i.id))!} />);
    const ids = ["beef", "wasabi", "cod-roe", "nori", "sausage", "hot-dog", "wurstel", "salmon-roe", "cilantro"].filter((id) => getIngredient(id) ?? LATE_INGREDIENTS.find((x) => x.id === id));
    const all = ids.map((id) => html({ id }));
    expect(new Set(all).size).toBe(all.length);
  });

  it("their text fallbacks are shared with no other production ingredient (G18)", () => {
    for (const { id } of ROWS) {
      const mine = row(id);
      expect(INGREDIENTS.filter((i) => i.emoji === mine.emoji && i.id !== mine.id).map((i) => i.id)).toEqual([]);
    }
  });
});

/**
 * FIN-E4b-ikura (Issue #621): the late-catalog `salmon-roe` is drawn by its own dedicated art (copied from the held PR #584), never by
 * its emoji. It is not a production row while the late catalog is OFF, so it is exercised straight from `LATE_INGREDIENTS`.
 */
describe("FIN-E4b-ikura: salmon-roe dedicated art (late-catalog row)", () => {
  const roe = LATE_INGREDIENTS.find((i) => i.id === "salmon-roe")!;

  it("declares the dedicated visual and is a production row exactly when the late catalog is on (E5: on)", () => {
    expect(roe.pieceVisual).toBe("salmon-roe-grains");
    expect(INGREDIENTS.some((i) => i.id === "salmon-roe")).toBe(lateCatalogEnabled());
  });

  it("draws an SVG on the glyph and on the placed piece, and never prints its emoji", () => {
    for (const node of [<IngredientGlyph key="g" ingredient={roe} />, <IngredientPieceVisual key="p" ingredient={roe} />]) {
      const { container, unmount } = render(<span>{node}</span>);
      const svg = container.querySelector('svg[data-ingredient-visual="salmon-roe-grains"]');
      expect(svg).not.toBeNull();
      expect(svg!.getAttribute("viewBox")).toBe("0 0 64 64");
      expect(container.textContent).toBe("");
      expect(container.innerHTML).not.toContain("id=");
      expect(container.innerHTML).not.toContain("url(#");
      unmount();
    }
  });

  it("its text fallback is shared with no production ingredient (G18)", () => {
    expect(INGREDIENTS.filter((i) => i.emoji === roe.emoji && i.id !== roe.id).map((i) => i.id)).toEqual([]);
  });
});

/**
 * New Sauces Phase B-1 (OD-B9-3): green-onion is drawn by its own dedicated art (small ring slices), never by the emoji.
 * Its `emoji` stays only as the required text fallback (G18 keeps it unique), so it must never reach the DOM.
 */
describe("Phase B-1: green-onion dedicated art (production row)", () => {
  it("draws green-onion-slices as an SVG, on the glyph and on the placed piece, and never prints its emoji", () => {
    const ingredient = getIngredient("green-onion")!;
    expect(ingredient.pieceVisual).toBe("green-onion-slices");
    for (const node of [<IngredientGlyph key="g" ingredient={ingredient} />, <IngredientPieceVisual key="p" ingredient={ingredient} />]) {
      const { container, unmount } = render(<span>{node}</span>);
      const svg = container.querySelector('svg[data-ingredient-visual="green-onion-slices"]');
      expect(svg).not.toBeNull();
      expect(svg!.getAttribute("viewBox")).toBe("0 0 64 64");
      expect(container.textContent).toBe("");
      expect(container.innerHTML).not.toContain("id=");
      expect(container.innerHTML).not.toContain("url(#");
      unmount();
    }
  });

  it("the text fallback is shared with no other ingredient", () => {
    const own = getIngredient("green-onion")!.emoji;
    expect(INGREDIENTS.filter((i) => i.emoji === own).map((i) => i.id)).toEqual(["green-onion"]);
  });
});

/**
 * New Sauces Phase B U2 (Issue #578): the late-catalog `white-sesame` is drawn by its own grain art (a few small pale pointed ovals), never by its emoji and never by a leaf / ring visual.
 */
describe("Phase B U2: white-sesame dedicated art (late-catalog row)", () => {
  const sesame = LATE_INGREDIENTS.find((i) => i.id === "white-sesame")!;

  it("declares the dedicated visual and is a production row exactly when the late catalog is on", () => {
    expect(sesame.pieceVisual).toBe("sesame-seeds");
    expect(INGREDIENTS.some((i) => i.id === "white-sesame")).toBe(lateCatalogEnabled());
  });

  it("draws an SVG grain cluster on the glyph and on the placed piece, and never prints its emoji (no id / url(#) references)", () => {
    for (const node of [<IngredientGlyph key="g" ingredient={sesame} />, <IngredientPieceVisual key="p" ingredient={sesame} />]) {
      const { container, unmount } = render(<span>{node}</span>);
      const svg = container.querySelector('svg[data-ingredient-visual="sesame-seeds"]');
      expect(svg).not.toBeNull();
      expect(svg!.getAttribute("viewBox")).toBe("0 0 64 64");
      expect(svg!.querySelectorAll("path").length).toBeGreaterThanOrEqual(5); // the grains, not a leaf or a ring
      expect(container.querySelector("circle")).toBeNull();
      expect(container.textContent).toBe("");
      expect(container.innerHTML).not.toContain("id=");
      expect(container.innerHTML).not.toContain("url(#");
      unmount();
    }
  });

  it("its text fallback is shared with no other ingredient (G18), and the miso-sauce chip fallback is unique too", () => {
    for (const id of ["white-sesame", "miso-sauce"]) {
      const own = getIngredient(id)!.emoji;
      expect(INGREDIENTS.filter((i) => i.emoji === own).map((i) => i.id)).toEqual([id]);
    }
  });
});

/**
 * B11 S1 (PROVISIONAL SPEC / adoption, original NOT confirmed): `porcini` and `mussel` are ordinary rows drawn by their own dedicated art, never by their emoji (the emoji is only the required text fallback, kept unique by G18).
 * Neighbouring art (the plain `mushroom` emoji row, the sausage slices, the `clam-valve` and the shrimp curl) is not touched.
 */
describe("B11 S1: porcini / mussel dedicated art (production rows)", () => {
  const ROWS = [
    { id: "porcini", nameJa: "ポルチーニ", visual: "porcini-slice", family: "vegetable" },
    { id: "mussel", nameJa: "ムール貝", visual: "mussel-shell", family: "seafood" },
  ] as const;

  it("Cycle 44: only placed porcini change through the four oven stages", () => {
    const ingredient = getIngredient("porcini")!;
    const draw = (surface: "placed" | "selection", bakeHeat: number) =>
      renderToStaticMarkup(<IngredientPieceVisual ingredient={ingredient} surface={surface} bakeHeat={bakeHeat} />);
    expect(draw("selection", 0)).toBe(draw("selection", 1.3));
    expect(draw("selection", 0)).not.toContain("data-porcini-bake-state");
    const cuts = [0, 0.25, 0.65, 1.25].map((heat) => draw("placed", heat));
    ["raw", "warming", "roasted", "charred"].forEach((state, i) => {
      expect(cuts[i]).toContain(`data-porcini-bake-state="${state}"`);
    });
    expect(new Set(cuts.map((svg) => svg.slice(svg.indexOf("<g ")))).size).toBe(4);
  });

  it.each(ROWS)("$id declares $visual and keeps its identity", ({ id, nameJa, visual }) => {
    expect(getIngredient(id)).toMatchObject({ id, nameJa, category: "topping", placement: "scatter", pieceVisual: visual });
  });

  it.each(ROWS)("$id draws an SVG on the glyph and on the placed piece, and never prints its emoji", ({ id, visual }) => {
    const ingredient = getIngredient(id)!;
    for (const node of [<IngredientGlyph key="g" ingredient={ingredient} />, <IngredientPieceVisual key="p" ingredient={ingredient} />]) {
      const { container, unmount } = render(<span>{node}</span>);
      const svg = container.querySelector(`svg[data-ingredient-visual="${visual}"]`);
      expect(svg).not.toBeNull();
      expect(svg!.getAttribute("viewBox")).toBe("0 0 64 64");
      expect(svg!.getAttribute("aria-hidden")).toBe("true");
      expect(svg!.getAttribute("focusable")).toBe("false");
      expect(container.textContent).toBe("");
      expect(container.textContent).not.toContain(ingredient.emoji);
      expect(container.innerHTML).not.toContain("id=");
      expect(container.innerHTML).not.toContain("url(#");
      expect(container.innerHTML).not.toContain("<defs");
      unmount();
    }
  });

  it("their text fallbacks are shared with no other ingredient (G18)", () => {
    for (const { id } of ROWS) {
      const own = getIngredient(id)!.emoji;
      expect(INGREDIENTS.filter((i) => i.emoji === own).map((i) => i.id)).toEqual([id]);
    }
  });

  it("the two visuals are distinct from each other and from the neighbouring art (mushroom emoji, sausage, clam, shrimp)", () => {
    const html = (id: string) => renderToStaticMarkup(<IngredientGlyph ingredient={getIngredient(id)!} />);
    const all = ["porcini", "mussel", "mushroom", "sausage", "clam", "shrimp"].map(html);
    expect(new Set(all).size).toBe(all.length);
    expect(getIngredient("mushroom")!.pieceVisual).toBeUndefined(); // the plain mushroom stays on its emoji
  });
});

/**
 * Ingredient Icons 2.0 Pilot D (#623, Style Lock v2 §10.3): `salmon` and `cream-cheese` are drawn by their own dedicated art (Style Lock §1b A, unchanged).
 * Only `pieceVisual` is added: identity, colour, placement, size class and stock are unchanged; the emoji stays the text fallback and never reaches the DOM.
 */
describe("Pilot D: salmon / cream-cheese dedicated art (production rows)", () => {
  const ROWS = Object.entries(PILOT_D_DEDICATED) as [string, DedicatedIngredientVisual][];

  it("declares the visual and keeps its identity", () => {
    expect(getIngredient("salmon")).toMatchObject({ id: "salmon", nameJa: "サーモン", category: "topping", placement: "scatter", color: "#f08a6c", pieceVisual: "salmon-fillet" });
    expect(getIngredient("cream-cheese")).toMatchObject({ id: "cream-cheese", nameJa: "クリームチーズ", category: "cheese", placement: "scatter", color: "#fbf7ec", pieceVisual: "cream-cheese-block" });
  });

  // Topping Visuals 2.0 Cycle 25 (#824): cream-cheese now has a placed-only drawing on the pizza (CreamCheeseDollops), so the Pilot D art is checked on the
  // selection surface (tray chip / inventory / Dex), where it is drawn unchanged. The placed piece is pinned in placedVisuals/catalogueVisualKey.test.tsx.
  it.each(ROWS)("%s draws an SVG on the glyph and on the selection piece (64x64, no id / gradient / defs) and never prints its emoji", (id, visual) => {
    const ingredient = getIngredient(id)!;
    for (const node of [<IngredientGlyph key="g" ingredient={ingredient} />, <IngredientPieceVisual key="p" ingredient={ingredient} surface="selection" />]) {
      const { container, unmount } = render(<span>{node}</span>);
      const svg = container.querySelector(`svg[data-ingredient-visual="${visual}"]`);
      expect(svg).not.toBeNull();
      expect(svg!.getAttribute("viewBox")).toBe("0 0 64 64");
      expect(svg!.getAttribute("aria-hidden")).toBe("true");
      expect(svg!.getAttribute("focusable")).toBe("false");
      expect(svg!.getAttribute("class")).toBe(`ingredient-glyph ingredient-glyph--${visual}`);
      expect(container.textContent).toBe("");
      expect(container.innerHTML).not.toContain("id=");
      expect(container.innerHTML).not.toContain("url(#");
      expect(container.innerHTML).not.toContain("<defs");
      expect(container.innerHTML).not.toContain("gradient");
      unmount();
    }
  });

  it("the markup does not depend on the ingredient id (same visual under another id)", () => {
    const own = getIngredient("salmon")!;
    expect(renderToStaticMarkup(<IngredientGlyph ingredient={{ ...own, id: "other" }} />)).toBe(renderToStaticMarkup(<IngredientGlyph ingredient={own} />));
  });

  it("cream-cheese draws inside the .pizza-cheese wrapper (--glyph), not the generic CSS circle: the block on selection, the dollops on the pizza", () => {
    for (const [surface, placedClass] of [["selection", "ingredient-glyph--cream-cheese-block"], ["placed", "ingredient-glyph--cream-cheese-dollops"]] as const) {
      const { container, unmount } = render(<IngredientPieceVisual ingredient={getIngredient("cream-cheese")!} surface={surface} />);
      const wrapper = container.querySelector(".pizza-cheese.pizza-cheese--cream-cheese.pizza-cheese--glyph");
      expect(wrapper).not.toBeNull();
      const svg = wrapper!.querySelector('svg[data-ingredient-visual="cream-cheese-block"]');
      expect(svg).not.toBeNull();
      expect(svg).toHaveClass(placedClass);
      unmount();
    }
  });

  it("the art: salmon = Style Lock §1b A (body + silver skin + 4 fat stripes in one path); cream-cheese = Pilot D2 C1 (warm-white block, foil on the lower half only)", () => {
    const html = (id: string) => renderToStaticMarkup(<IngredientGlyph ingredient={getIngredient(id)!} />);
    expect(html("salmon")).toContain('fill="#f98a62"');
    expect(html("salmon")).toContain('stroke="#b6c4d0"');
    expect(html("salmon")).toContain('stroke="#ffe6d6"');
    const cream = html("cream-cheese");
    expect(cream).toContain('fill="#fff4e2"'); // warm-white body (tuned from the approved #fff1d2: the bake filter turned that lemon-yellow)
    expect(cream).toContain('fill="#fffcf4"'); // top face
    expect(cream).toContain('fill="#d3d9df"'); // the foil band (lower half only)
    expect(cream).not.toContain("#c9d3dd"); // the C0 metal-tin body is gone
    expect(cream).not.toContain('stroke-width="0"');
    expect(cream).not.toMatch(/id=|<defs|gradient|url\(#/);
  });

  it("they are distinct from each other, from salmon-roe / shrimp, and from every other cheese drawing", () => {
    const html = (id: string) => renderToStaticMarkup(<IngredientGlyph ingredient={getIngredient(id)!} />);
    const ids = ["salmon", "cream-cheese", "salmon-roe", "shrimp", "feta", "ricotta", "whitebait"];
    const all = ids.map(html);
    expect(new Set(all).size).toBe(all.length);
  });

  it("tray chips and Inventory use the SVG (salmon topping, cream-cheese cheese) and no CSS cheese slot", () => {
    for (const [category, id] of [["topping", "salmon"], ["cheese", "cream-cheese"]] as const) {
      const visual = PILOT_D_DEDICATED[id];
      const tray = render(
        <IngredientTray
          activeCategory={category}
          selectedIngredientId={null}
          onSelectIngredient={() => {}}
          ownedIngredientIds={[id]}
          recipe={FREE_COOK_RECIPE}
          freeCook
          inventory={{ [id]: 3 }}
          pizza={createEmptyPizza()}
        />,
      );
      expect(tray.container.querySelector(`.ingredient-chip__emoji svg[data-ingredient-visual="${visual}"]`)).not.toBeNull();
      expect(tray.container.querySelector(".ingredient-chip__cheese-slot")).toBeNull();
      tray.unmount();
      const inventory = render(<InventoryOverlay ownedIngredientIds={[id]} inventory={{ [id]: 1 }} onClose={() => {}} />);
      expect(inventory.container.querySelector(`.inventory-card__emoji svg[data-ingredient-visual="${visual}"]`)).not.toBeNull();
      expect(inventory.container.querySelector(".inventory-card__cheese-slot")).toBeNull();
      inventory.unmount();
    }
  });

  it("other un-migrated cheeses keep their CSS shape (no emoji regression), and salmon / cream-cheese change nothing else in the catalog", () => {
    const legacyCheese = INGREDIENTS.filter((i) => i.category === "cheese" && !i.pieceVisual).map((i) => i.id);
    expect(legacyCheese).not.toContain("cream-cheese");
    expect(legacyCheese).toContain("gorgonzola");
    expect(INGREDIENTS.filter((i) => i.pieceVisual).map((i) => i.id)).toEqual(expect.arrayContaining(["salmon", "cream-cheese"]));
  });
});

/**
 * Expansion Batch 12 (PROVISIONAL SPEC / adoption, original NOT confirmed): `ricotta-salata` is a cheese row drawn by its own dedicated art on the glyph and on the placed piece (inside the `.pizza-cheese` wrapper, like ricotta / feta),
 * never by its emoji (the shared 🧀 is only the text fallback). The neighbouring ricotta mound and feta cubes are not touched.
 */
describe("Batch 12: ricotta-salata dedicated art (production row)", () => {
  const visual = "ricotta-salata-shavings";

  it("declares the visual and keeps its identity", () => {
    expect(getIngredient("ricotta-salata")).toMatchObject({ id: "ricotta-salata", nameJa: "リコッタサラータ", category: "cheese", placement: "scatter", pieceVisual: visual });
  });

  it("draws an SVG on the glyph and on the placed piece (64x64, no id / gradient / defs) and never prints its emoji", () => {
    const ingredient = getIngredient("ricotta-salata")!;
    for (const node of [<IngredientGlyph key="g" ingredient={ingredient} />, <IngredientPieceVisual key="p" ingredient={ingredient} />]) {
      const { container, unmount } = render(<span>{node}</span>);
      const svg = container.querySelector(`svg[data-ingredient-visual="${visual}"]`);
      expect(svg).not.toBeNull();
      expect(svg!.getAttribute("viewBox")).toBe("0 0 64 64");
      expect(svg!.getAttribute("aria-hidden")).toBe("true");
      expect(svg!.getAttribute("focusable")).toBe("false");
      expect(container.textContent).toBe("");
      expect(container.innerHTML).not.toContain("id=");
      expect(container.innerHTML).not.toContain("url(#");
      expect(container.innerHTML).not.toContain("<defs");
      expect(container.innerHTML).not.toContain("gradient");
      unmount();
    }
  });

  it("on the pizza it draws inside the .pizza-cheese wrapper (--glyph), like ricotta / feta", () => {
    const { container } = render(<IngredientPieceVisual ingredient={getIngredient("ricotta-salata")!} />);
    expect(container.querySelector(".pizza-cheese.pizza-cheese--ricotta-salata.pizza-cheese--glyph")).not.toBeNull();
  });

  it("is distinct from the neighbouring cheese art (ricotta mound, feta cubes, cream-cheese block)", () => {
    const html = (id: string) => renderToStaticMarkup(<IngredientGlyph ingredient={getIngredient(id)!} />);
    const all = ["ricotta-salata", "ricotta", "feta", "cream-cheese"].map(html);
    expect(new Set(all).size).toBe(all.length);
  });
});

/**
 * Expansion Batch 13 (PROVISIONAL SPEC / adoption, original NOT confirmed): `mayo` is a topping (scatter, family `spice`) drawn by its own dedicated art (a cream teardrop; a stroke across the dough is drawn by the stage) on the glyph and on the placed piece,
 * never by its emoji (the 🧴 is only the text fallback). It is a topping, not a sauce: no sauce wrapper, no sauce interaction.
 */
describe("Batch 13: mayo dedicated art (production row; a teardrop since Owner decision 2026-10-31)", () => {
  const visual = "mayo-drop";

  it("declares the visual and keeps its identity (a topping, not a sauce)", () => {
    expect(getIngredient("mayo")).toMatchObject({ id: "mayo", nameJa: "マヨネーズ", category: "topping", placement: "scatter", pieceVisual: visual });
  });

  it("draws an SVG on the glyph and on the placed piece (64x64, no id / gradient / defs) and never prints its emoji", () => {
    const ingredient = getIngredient("mayo")!;
    for (const node of [<IngredientGlyph key="g" ingredient={ingredient} />, <IngredientPieceVisual key="p" ingredient={ingredient} />]) {
      const { container, unmount } = render(<span>{node}</span>);
      const svg = container.querySelector(`svg[data-ingredient-visual="${visual}"]`);
      expect(svg).not.toBeNull();
      expect(svg!.getAttribute("viewBox")).toBe("0 0 64 64");
      expect(svg!.getAttribute("aria-hidden")).toBe("true");
      expect(svg!.getAttribute("focusable")).toBe("false");
      expect(container.textContent).toBe("");
      expect(container.innerHTML).not.toContain("id=");
      expect(container.innerHTML).not.toContain("url(#");
      expect(container.innerHTML).not.toContain("<defs");
      expect(container.innerHTML).not.toContain("gradient");
      unmount();
    }
  });

  it("is distinct from the neighbouring cheese / white art (ricotta mound, ricotta-salata shavings, cream-cheese block, feta cubes)", () => {
    const html = (id: string) => renderToStaticMarkup(<IngredientGlyph ingredient={getIngredient(id)!} />);
    const all = ["mayo", "ricotta", "ricotta-salata", "cream-cheese", "feta"].map(html);
    expect(new Set(all).size).toBe(all.length);
  });
});

/**
 * Ingredient Icons 2.0 Pilot E (#715, Style Lock v2 §11; Owner decision 2026-10-31 / 2026-11-01): green-pepper / bell-pepper / pineapple are drawn by their own dedicated art on the glyph and on the placed piece,
 * never by their emoji (🌶️ / 🫑 / 🍍 are only the text fallbacks). `chicken` keeps its emoji (§1b A drumstick stays, no boneless art without the Owner's approval). Drawing only: ids, emoji, colour and size class are unchanged.
 */
describe("Pilot E: green-pepper / bell-pepper / pineapple dedicated art (production rows)", () => {
  const CASES = [
    { id: "green-pepper", nameJa: "ピーマン", visual: "green-pepper-strips", emoji: "\u{1F336}\u{FE0F}" },
    { id: "bell-pepper", nameJa: "パプリカ", visual: "bell-pepper-quarter", emoji: "\u{1FAD1}" },
    { id: "pineapple", nameJa: "パイナップル", visual: "pineapple-wedges", emoji: "\u{1F34D}" },
  ] as const;

  it.each(CASES)("$id declares $visual and keeps its identity (id / emoji / category / placement)", ({ id, nameJa, visual, emoji }) => {
    expect(getIngredient(id)).toMatchObject({ id, nameJa, emoji, category: "topping", placement: "scatter", pieceVisual: visual });
  });

  it.each(CASES)("$id draws an SVG on the glyph and on the placed piece (64x64, no id / gradient / defs) and never prints its emoji", ({ id, visual }) => {
    const ingredient = getIngredient(id)!;
    // Cycle 33 / Cycle 36 (#824): on the pizza the bell pepper and green pepper are drawn by their placed art (placedVisuals/BellPepperStrips.test.tsx, GreenPepperRings.test.tsx);
    // their selection icons, checked here, are unchanged.
    const piece = <IngredientPieceVisual key="p" ingredient={ingredient} surface={id === "pineapple" ? "placed" : "selection"} />;
    for (const node of [<IngredientGlyph key="g" ingredient={ingredient} />, piece]) {
      const { container, unmount } = render(<span>{node}</span>);
      const svg = container.querySelector(`svg[data-ingredient-visual="${visual}"]`);
      expect(svg).not.toBeNull();
      expect(svg!.getAttribute("class")).toBe(`ingredient-glyph ingredient-glyph--${visual}`);
      expect(svg!.getAttribute("viewBox")).toBe("0 0 64 64");
      expect(svg!.getAttribute("aria-hidden")).toBe("true");
      expect(svg!.getAttribute("focusable")).toBe("false");
      expect(container.textContent).toBe("");
      expect(container.innerHTML).not.toContain("id=");
      expect(container.innerHTML).not.toContain("url(#");
      expect(container.innerHTML).not.toContain("<defs");
      expect(container.innerHTML).not.toContain("gradient");
      unmount();
    }
  });

  it.each(CASES)("$visual depends on the declared visual, not the ingredient id", ({ id, visual }) => {
    const base = getIngredient(id)!;
    const a = renderToStaticMarkup(<IngredientGlyph ingredient={base} />);
    const b = renderToStaticMarkup(<IngredientGlyph ingredient={{ ...base, id: "other-id", nameJa: "別名" }} />);
    expect(b).toBe(a);
    expect(a).toContain(`data-ingredient-visual="${visual}"`);
  });

  it("the three drawings differ from each other and from the neighbouring look-alikes (green onion, pickles, pepperoni, tomato slice, feta cubes)", () => {
    const html = (id: string) => renderToStaticMarkup(<IngredientGlyph ingredient={getIngredient(id)!} />);
    const all = ["green-pepper", "bell-pepper", "pineapple", "green-onion", "pickles", "pepperoni", "fresh-tomato", "feta"].map(html);
    expect(new Set(all).size).toBe(all.length);
  });

  it("chicken keeps its emoji (no dedicated art)", () => {
    const chicken = getIngredient("chicken")!;
    expect(chicken.pieceVisual).toBeUndefined();
    expect(renderToStaticMarkup(<IngredientGlyph ingredient={chicken} />)).toBe(chicken.emoji);
  });
});

/**
 * Expansion Batch 14 (PROVISIONAL SPEC / adoption, original NOT confirmed): `cinnamon` is a topping (scatter, family `spice`) drawn by its own dedicated powder-pile art on the glyph and the placed piece, never by its emoji (the 🍪 is only the text fallback).
 * It is a topping, not a sauce: no sauce wrapper, no sauce interaction.
 */
describe("Batch 14: cinnamon dedicated art (production row; a powder pile)", () => {
  const visual = "cinnamon-powder-pile";

  it("declares the visual and keeps its identity (a topping, not a sauce)", () => {
    expect(getIngredient("cinnamon")).toMatchObject({ id: "cinnamon", nameJa: "シナモン", category: "topping", placement: "scatter", pieceVisual: visual });
  });

  it("draws an SVG on the glyph and on the placed piece (64x64, no id / gradient / defs) and never prints its emoji", () => {
    const ingredient = getIngredient("cinnamon")!;
    for (const node of [<IngredientGlyph key="g" ingredient={ingredient} />, <IngredientPieceVisual key="p" ingredient={ingredient} />]) {
      const { container, unmount } = render(<span>{node}</span>);
      const svg = container.querySelector(`svg[data-ingredient-visual="${visual}"]`);
      expect(svg).not.toBeNull();
      expect(svg!.getAttribute("viewBox")).toBe("0 0 64 64");
      expect(svg!.getAttribute("aria-hidden")).toBe("true");
      expect(svg!.getAttribute("focusable")).toBe("false");
      expect(container.textContent).toBe("");
      expect(container.innerHTML).not.toContain("id=");
      expect(container.innerHTML).not.toContain("url(#");
      expect(container.innerHTML).not.toContain("<defs");
      expect(container.innerHTML).not.toContain("gradient");
      unmount();
    }
  });

  it("is distinct from the neighbouring powders and white art (paprika powder, mayo, feta cubes, ricotta-salata shavings, the sauce chip)", () => {
    const html = (id: string) => renderToStaticMarkup(<IngredientGlyph ingredient={getIngredient(id)!} />);
    const all = ["cinnamon", "paprika-powder", "mayo", "feta", "ricotta-salata", "fromage-blanc-sauce"].map(html);
    expect(new Set(all).size).toBe(all.length);
  });
});

/**
 * Issue #739 (Owner P1): the 梅肉 sauce (`umeboshi-paste`) is drawn by a dedicated paste-dab SVG, and the whitebait school by larger fish with a darker outline.
 * Presentation only: identity, colour (#b8405a), recipes, scoring and the save are untouched. The 🍑 stays only as the required text fallback (G18) and must never reach the DOM.
 */
describe("Issue #739: umeboshi-paste dedicated art (a SAUCE drawn through IngredientGlyph)", () => {
  const visual = "umeboshi-paste-dab";
  const ume = getIngredient("umeboshi-paste")!;

  it("declares the visual and keeps its identity and colour (a spread sauce, #b8405a)", () => {
    expect(ume).toMatchObject({ id: "umeboshi-paste", nameJa: "梅肉", category: "sauce", placement: "spread", color: "#b8405a", pieceVisual: visual });
  });

  it("draws an SVG on the glyph and on the piece visual (64x64, no id / gradient / defs) and never prints the 🍑", () => {
    for (const node of [<IngredientGlyph key="g" ingredient={ume} />, <IngredientPieceVisual key="p" ingredient={ume} />]) {
      const { container, unmount } = render(<span>{node}</span>);
      const svg = container.querySelector(`svg[data-ingredient-visual="${visual}"]`);
      expect(svg).not.toBeNull();
      expect(svg!.getAttribute("viewBox")).toBe("0 0 64 64");
      expect(svg!.getAttribute("aria-hidden")).toBe("true");
      expect(container.textContent).toBe("");
      expect(container.innerHTML).not.toContain("id=");
      expect(container.innerHTML).not.toContain("url(#");
      expect(container.innerHTML).not.toContain("<defs");
      expect(container.innerHTML).not.toContain("gradient");
      unmount();
    }
  });

  it("draws the paste in the ingredient colour with a five-petal blossom, and differs from every other sauce / white art", () => {
    const html = renderToStaticMarkup(<IngredientGlyph ingredient={ume} />);
    expect(html).toContain('fill="#b8405a"');
    expect(html.match(/<ellipse/g)!.length).toBe(1 + 5); // the contact shadow + five petals
    const all = INGREDIENTS.filter((i) => i.category === "sauce" || i.id === "mayo").map((i) => renderToStaticMarkup(<IngredientGlyph ingredient={i} />));
    expect(new Set(all).size).toBe(all.length);
  });

  it("keeps the 🍑 text fallback unique (G18)", () => {
    expect(INGREDIENTS.filter((i) => i.emoji === ume.emoji).map((i) => i.id)).toEqual(["umeboshi-paste"]);
  });
});

/**
 * Expansion Batch 17 (Issue #741, Owner plan A): the サワークリーム sauce (`sour-cream`) is drawn by a dedicated swirl-and-peak dab. A white sauce cannot be told apart from fromage-blanc-sauce by colour (dE < 20), so the SHAPE does it.
 * Presentation only: identity, colour (#f1ecdc), recipes, scoring and the save are untouched. The 🍦 stays only as the required text fallback (G18) and must never reach the DOM.
 */
describe("Expansion Batch 17: sour-cream dedicated art (a SAUCE drawn through IngredientGlyph)", () => {
  const visual = "sour-cream-dab";
  const cream = getIngredient("sour-cream")!;

  it("declares the visual and keeps its identity and colour (a spread sauce, #f1ecdc)", () => {
    expect(cream).toMatchObject({ id: "sour-cream", nameJa: "サワークリーム", category: "sauce", placement: "spread", color: "#f1ecdc", pieceVisual: visual });
  });

  it("draws an SVG on the glyph and on the piece visual (64x64, no id / gradient / defs) and never prints the 🍦", () => {
    for (const node of [<IngredientGlyph key="g" ingredient={cream} />, <IngredientPieceVisual key="p" ingredient={cream} />]) {
      const { container, unmount } = render(<span>{node}</span>);
      const svg = container.querySelector(`svg[data-ingredient-visual="${visual}"]`);
      expect(svg).not.toBeNull();
      expect(svg!.getAttribute("viewBox")).toBe("0 0 64 64");
      expect(svg!.getAttribute("aria-hidden")).toBe("true");
      expect(container.textContent).toBe("");
      expect(container.innerHTML).not.toContain("id=");
      expect(container.innerHTML).not.toContain("url(#");
      expect(container.innerHTML).not.toContain("<defs");
      expect(container.innerHTML).not.toContain("gradient");
      unmount();
    }
  });

  it("draws the cream in the ingredient colour with a swirl and a peak, and differs from every other sauce / white art (the white fromage-blanc-sauce included)", () => {
    const html = renderToStaticMarkup(<IngredientGlyph ingredient={cream} />);
    expect(html).toContain('fill="#f1ecdc"');
    expect(html.match(/<ellipse/g)!.length).toBe(1); // the contact shadow only
    expect(html.match(/<path/g)!.length).toBe(3); // the dab + the swirl + the peak
    const all = INGREDIENTS.filter((i) => i.category === "sauce" || i.id === "mayo").map((i) => renderToStaticMarkup(<IngredientGlyph ingredient={i} />));
    expect(new Set(all).size).toBe(all.length);
    expect(renderToStaticMarkup(<IngredientGlyph ingredient={getIngredient("fromage-blanc-sauce")!} />)).not.toBe(html);
  });

  it("keeps the 🍦 text fallback unique (G18) and different from tahini's 🥣", () => {
    expect(INGREDIENTS.filter((i) => i.emoji === cream.emoji).map((i) => i.id)).toEqual(["sour-cream"]);
    expect(cream.emoji).not.toBe(getIngredient("tahini")?.emoji);
  });

  it("leaves the existing sauce art alone: umeboshi-paste keeps its plum dab and fromage-blanc-sauce still draws its emoji", () => {
    expect(getIngredient("umeboshi-paste")!.pieceVisual).toBe("umeboshi-paste-dab");
    expect(getIngredient("fromage-blanc-sauce")!.pieceVisual).toBeUndefined();
  });
});

describe("Issue #739: whitebait-school larger fish and darker outline", () => {
  const whitebait = getIngredient("whitebait")!;
  const html = renderToStaticMarkup(<IngredientGlyph ingredient={whitebait} />);

  it("keeps three fish, now at scale 1.5 with a #2e2a1d / 2.8 outline (was 1.3 and #4d4837 / 2.1)", () => {
    expect(html.match(/scale\(1\.5\)/g)!.length).toBe(3);
    expect(html).not.toContain("scale(1.3)");
    expect(html).toContain('stroke="#2e2a1d"');
    expect(html).toContain('stroke-width="2.8"');
    expect(html).not.toContain("#4d4837");
  });

  it("stays a plain inline SVG (no id / gradient / defs)", () => {
    expect(html).not.toContain("id=");
    expect(html).not.toContain("url(#");
    expect(html).not.toContain("<defs");
  });

  it("shiso (out of scope for #739) is unchanged", () => {
    const shiso = renderToStaticMarkup(<IngredientGlyph ingredient={getIngredient("shiso")!} />);
    expect(shiso).toContain('stroke="#245f2c"');
    expect(shiso).toContain('fill="#5aa84f"');
  });
});

/**
 * Issue #733 (Owner decision 2026-11-05: OD-1 beef = plan B, OD-2 green-pepper = plan R1, OD-3 keep the visual ids, OD-6 discrimination tests).
 * beef is drawn as seared chunks (a blocky silhouette, not the bacon-like ribbon with a fat streak); green-pepper as two hollow ring slices (not the bean / okra / zucchini-like arcs).
 * These pin the shape vocabulary that tells each apart from its neighbours, not the exact path data.
 */
describe("Issue #733: beef chunks / green-pepper rings (shape discrimination)", () => {
  const glyph = (id: string) => renderToStaticMarkup(<IngredientGlyph ingredient={getIngredient(id)!} />);
  // Cycle 36 (#824): on the pizza the green pepper is drawn by the placed rings (placedVisuals/GreenPepperRings.test.tsx);
  // Cycle 50 (#824): on the pizza beef is drawn by the placed chunks (placedVisuals/BeefChunks.test.tsx).
  // Both selection icons pinned here are unchanged, so their pieces are compared on the selection surface.
  const piece = (id: string) =>
    renderToStaticMarkup(<IngredientPieceVisual ingredient={getIngredient(id)!} surface="selection" />);
  const count = (html: string, needle: string) => html.split(needle).length - 1;

  it("keeps the existing visual ids (OD-3: no ingredients.ts / golden change)", () => {
    expect(getIngredient("beef")!.pieceVisual).toBe("beef-slices");
    expect(getIngredient("green-pepper")!.pieceVisual).toBe("green-pepper-strips");
  });

  it.each(["beef", "green-pepper"])("%s draws the same art on the glyph and on the placed piece, with no emoji / id / url(#", (id) => {
    for (const html of [glyph(id), piece(id)]) {
      expect(html).toContain('viewBox="0 0 64 64"');
      expect(html).not.toContain(getIngredient(id)!.emoji);
      expect(html).not.toContain("id=");
      expect(html).not.toContain("url(#");
      expect(html).not.toContain("<defs");
    }
    const inner = (html: string) => html.slice(html.indexOf("<svg"), html.indexOf("</svg>"));
    expect(inner(piece(id))).toBe(inner(glyph(id)));
  });

  it("beef: three seared chunks, each with an inner cut face; no ribbon and no pale fat streak (the bacon vocabulary)", () => {
    const html = glyph("beef");
    expect(count(html, "<rect")).toBe(9);
    expect(count(html, 'fill="#6a3220"')).toBe(3); // seared crust
    expect(count(html, 'fill="#c4473f"')).toBe(3); // red cut face
    expect(html).not.toContain("<path");
    expect(html).not.toContain("#f1d3c4");
    expect(html).not.toContain("#e6c3b4");
  });

  it("beef: no other meat is drawn with the chunk crust, and the round meat slices carry no chunk", () => {
    const meats = ["sausage", "hot-dog", "wurstel", "bacon", "ham", "salami", "pepperoni", "pork", "lamb", "prosciutto-crudo", "chicken"];
    const beef = glyph("beef");
    for (const id of meats) {
      const html = glyph(id);
      expect(html, id).not.toBe(beef);
      expect(html, id).not.toContain("#6a3220");
    }
    // bacon / ham / salami / pepperoni / pork / lamb / prosciutto / chicken still print their emoji, so the beef SVG never shares their glyph.
    expect(glyph("bacon")).toContain("bacon-rashers");
    for (const id of ["ham", "salami", "pepperoni"]) expect(glyph(id)).toContain(getIngredient(id)!.emoji);
  });

  it("green-pepper: two hollow ring slices (even-odd fill) with a pale inner wall; no strip / arc strokes left", () => {
    const html = glyph("green-pepper");
    expect(count(html, 'fill-rule="evenodd"')).toBe(2);
    expect(count(html, 'stroke="#d3ef9e"')).toBe(2);
    expect(html).not.toContain('stroke-linecap="round"');
    expect(html).not.toContain("#5fa83a");
    expect(html).not.toContain("<circle");
  });

  it("green-pepper: no other green ingredient is drawn as a hollow ring, and none shares its markup", () => {
    const greens = ["green-onion", "jalapeno", "zucchini", "pickles", "cilantro", "shiso", "arugula", "basil", "bell-pepper"];
    const pepper = glyph("green-pepper");
    for (const id of greens) {
      const html = glyph(id);
      expect(html, id).not.toBe(pepper);
      expect(html, id).not.toContain("evenodd");
    }
  });

  it("the ring geometry is deterministic and stays inside the 64-box", () => {
    expect(glyph("green-pepper")).toBe(glyph("green-pepper"));
    const coords = [...glyph("green-pepper").matchAll(/[ML](-?[\d.]+) (-?[\d.]+)/g)].map((m) => [Number(m[1]), Number(m[2])]);
    expect(coords.length).toBeGreaterThan(0);
    for (const [x, y] of coords) {
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThanOrEqual(64);
      expect(y).toBeGreaterThanOrEqual(0);
      expect(y).toBeLessThanOrEqual(64);
    }
  });
});
