import { describe, expect, it } from "vitest";
import { ingredientsByCategory, MAX_INGREDIENT_PALETTE_SLOTS } from "../data/ingredients";
import { getRecipe, type Recipe } from "../data/recipes";
import { getCookingProfile, preBakeSteps } from "../data/cookingProfiles";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { FAMILY_ROW_PX, familyRowFits, finishTrayIngredients, maxDockReserve, prepareDockReserve, SHORT_HEIGHT_QUERY, trayIngredientsFor } from "./prepareDock";
import { FREE_COOK_RECIPE } from "../data/freeCook";
import { FINISH_FIXTURE_RECIPE } from "../state/testSupport/finishFixture";

/**
 * DM-3R-0 Cooking Stage Size Stability (Issue #245): the PREPARE dock's per-round reservation.
 * The dock must be at least as tall as every PREPARE step of the round, or the stage (and the
 * dough) would still change size between steps.
 */
const recipe = (id: string): Recipe => getRecipe(id as Parameters<typeof getRecipe>[0])!;
const steps = (r: Recipe) => preBakeSteps(getCookingProfile(r.id));
const ALL_OWNED = ["sauce", "cheese", "topping"].flatMap((c) =>
  ingredientsByCategory(c as "sauce" | "cheese" | "topping").map((i) => i.id),
);

describe("trayIngredientsFor", () => {
  it("guided: only the owned ingredients the recipe requires", () => {
    const portuguesa = recipe("pizza-portuguesa");
    const ids = trayIngredientsFor("topping", { ownedIngredientIds: ALL_OWNED, freeCook: false, recipe: portuguesa }).map((i) => i.id);
    expect(ids.sort()).toEqual(["black-olive", "egg", "ham", "onion"]);
    const withoutEgg = trayIngredientsFor("topping", {
      ownedIngredientIds: ALL_OWNED.filter((id) => id !== "egg"),
      freeCook: false,
      recipe: portuguesa,
    });
    expect(withoutEgg.map((i) => i.id)).not.toContain("egg");
  });

  it("free cook: every owned ingredient of the category", () => {
    const ids = trayIngredientsFor("topping", { ownedIngredientIds: ALL_OWNED, freeCook: true, recipe: recipe("margherita") });
    expect(ids).toEqual(ingredientsByCategory("topping"));
  });
});

describe("All-Owned Cooking Tray derivation (食材庫廃止)", () => {
  const margherita = recipe("margherita");
  const toppings = ingredientsByCategory("topping");
  const owned = (n: number) => [...ingredientsByCategory("sauce"), ...ingredientsByCategory("cheese"), ...toppings.slice(0, n)].map((i) => i.id);

  it("FREE / Research: the tray is exactly the owned ingredients -- no pre-selection step, in catalog order", () => {
    const ids = trayIngredientsFor("topping", { ownedIngredientIds: owned(toppings.length), freeCook: true, recipe: margherita }).map((i) => i.id);
    expect(ids).toEqual(toppings.map((i) => i.id));
  });

  it("an unowned (LOCKED / not purchased) ingredient is never on the tray, in any mode", () => {
    const some = owned(5);
    for (const freeCook of [true, false]) {
      const ids = trayIngredientsFor("topping", { ownedIngredientIds: some, freeCook, recipe: recipe("capricciosa") }).map((i) => i.id);
      for (const t of toppings.slice(5)) expect(ids, `${t.id} freeCook=${freeCook}`).not.toContain(t.id);
    }
  });

  it("derivation reads ownership only: stock (inventory) never adds or hides a tray entry (0 stock stays listed, shown disabled by the tray)", () => {
    // trayIngredientsFor takes no inventory at all; the zero-stock disabled chip is IngredientTray's EP3 Stock Gate display.
    const options = { ownedIngredientIds: owned(toppings.length), freeCook: true, recipe: margherita };
    expect(Object.keys(options)).not.toContain("inventory");
    expect(trayIngredientsFor("topping", options).length).toBe(toppings.length);
  });

  it("the newest material (almond, Expansion Slice 3) is on the FREE tray once owned and absent while unowned", () => {
    const base = owned(5);
    const without = trayIngredientsFor("topping", { ownedIngredientIds: base, freeCook: true, recipe: margherita }).map((i) => i.id);
    const withAlmond = trayIngredientsFor("topping", { ownedIngredientIds: [...base, "almond"], freeCook: true, recipe: margherita }).map((i) => i.id);
    expect(without).not.toContain("almond");
    expect(withAlmond).toContain("almond");
  });

  it("Guided / Lunch Rush keep their recipe-limited tray (the mode filter is unchanged)", () => {
    const r = recipe("pizza-portuguesa");
    const ids = trayIngredientsFor("topping", { ownedIngredientIds: ALL_OWNED, freeCook: false, recipe: r }).map((i) => i.id);
    expect(ids.sort()).toEqual(["black-olive", "egg", "ham", "onion"]);
  });
});

describe("prepareDockReserve", () => {
  it("guided margherita: one row everywhere, the readout in SAUCE, no pager", () => {
    const r = recipe("margherita");
    expect(
      prepareDockReserve({ steps: steps(r), ownedIngredientIds: ALL_OWNED, freeCook: false, recipe: r, sauceReadout: true }),
    ).toEqual({ sauceRows: 1, otherRows: 1, pager: false, readout: true, familyRow: false });
  });

  it("the readout is reserved only when the SAUCE step shows it (Lunch Rush has none)", () => {
    const r = recipe("pizza-portuguesa");
    expect(
      prepareDockReserve({ steps: steps(r), ownedIngredientIds: ALL_OWNED, freeCook: false, recipe: r, sauceReadout: false }),
    ).toEqual({ sauceRows: 1, otherRows: 2, pager: false, readout: false, familyRow: false });
  });

  it("free cook with more than one page of toppings: two rows and the pager row in every step", () => {
    expect(ingredientsByCategory("topping").length).toBeGreaterThan(MAX_INGREDIENT_PALETTE_SLOTS);
    const r = recipe("margherita");
    const reserve = prepareDockReserve({ steps: steps(r), ownedIngredientIds: ALL_OWNED, freeCook: true, recipe: r, sauceReadout: false });
    expect(reserve.otherRows).toBe(2);
    expect(reserve.pager).toBe(true);
  });

  it("a step the round does not have reserves nothing (quattro-formaggi has no TOPPING step)", () => {
    const r = recipe("quattro-formaggi");
    expect(steps(r)).not.toContain("TOPPING");
    const reserve = prepareDockReserve({ steps: steps(r), ownedIngredientIds: ALL_OWNED, freeCook: false, recipe: r, sauceReadout: false });
    // mozzarella / gorgonzola / parmigiano / fontina: 4 cheeses, two rows.
    expect(reserve.otherRows).toBe(2);
  });

  it("DOUGH alone reserves nothing", () => {
    const r = recipe("margherita");
    expect(
      prepareDockReserve({ steps: ["DOUGH"], ownedIngredientIds: ALL_OWNED, freeCook: false, recipe: r, sauceReadout: true }),
    ).toEqual({ sauceRows: 0, otherRows: 0, pager: false, readout: false, familyRow: false });
  });

  it("covers every step of every shipped guided recipe with owned materials (never fewer rows than the tray shows)", () => {
    for (const id of ["margherita", "marinara", "quattro-formaggi", "capricciosa", "meat-lovers", "pizza-portuguesa", "new-haven-apizza"]) {
      const r = recipe(id);
      const reserve = prepareDockReserve({ steps: steps(r), ownedIngredientIds: ALL_OWNED, freeCook: false, recipe: r, sauceReadout: true });
      for (const step of steps(r)) {
        const category = step === "SAUCE" ? "sauce" : step === "CHEESE" ? "cheese" : step === "TOPPING" ? "topping" : null;
        if (!category) continue;
        const shown = Math.ceil(Math.min(trayIngredientsFor(category, { ownedIngredientIds: ALL_OWNED, freeCook: false, recipe: r }).length, 6) / 3);
        expect(step === "SAUCE" ? reserve.sauceRows : reserve.otherRows, `${id} ${step}`).toBeGreaterThanOrEqual(shown);
      }
    }
  });
});

describe("prepareDockReserve pager row (All-Owned Cooking Tray)", () => {
  const ownedOf = (n: number) => [
    ...ingredientsByCategory("sauce").slice(0, 3).map((i) => i.id),
    ...ingredientsByCategory("cheese").slice(0, 3).map((i) => i.id),
    ...ingredientsByCategory("topping").slice(0, n).map((i) => i.id),
  ];
  const r = recipe("margherita");

  it("the reserved pager row follows the tray's own page count only: a FREE round pages once more than one page of owned toppings is listed", () => {
    for (let n = 0; n <= 22; n++) {
      const reserve = prepareDockReserve({ steps: steps(r), ownedIngredientIds: ownedOf(n), freeCook: true, recipe: r, sauceReadout: false });
      expect(reserve.pager, `n=${n}`).toBe(n > MAX_INGREDIENT_PALETTE_SLOTS);
    }
  });

  it("a guided (recipe-limited) tray with 12 owned toppings reserves no pager row: ownership alone never adds a row", () => {
    const guided = prepareDockReserve({ steps: steps(r), ownedIngredientIds: ownedOf(12), freeCook: false, recipe: r, sauceReadout: false });
    expect(guided.pager).toBe(false);
  });
});

describe("prepareDockReserve familyRow (Issue #399)", () => {
  const freeSteps = (ids: string[]) =>
    prepareDockReserve({ steps: ["DOUGH", "SAUCE", "CHEESE", "TOPPING"], ownedIngredientIds: ids, freeCook: true, recipe: recipe("margherita"), sauceReadout: false });
  const toppings = ingredientsByCategory("topping").map((i) => i.id);

  it("is reserved exactly when the 具材 tray lists more than one page and spans two families (the tray's own rule)", () => {
    expect(freeSteps(["tomato-sauce", "mozzarella", ...toppings]).familyRow).toBe(true);
    // seven vegetables only: pages, but one family -> no chips, no row
    expect(freeSteps(["tomato-sauce", "mozzarella", "mushroom", "cherry-tomato", "onion", "black-olive", "corn", "eggplant", "fresh-tomato"]).familyRow).toBe(false);
    // six toppings: one page -> no chips
    expect(freeSteps(["tomato-sauce", "mozzarella", ...toppings.slice(0, MAX_INGREDIENT_PALETTE_SLOTS)]).familyRow).toBe(false);
  });

  it("is never reserved for a round without a 具材 tray (guided small list, no TOPPING step)", () => {
    const r = recipe("margherita");
    const guided = prepareDockReserve({ steps: steps(r), ownedIngredientIds: ALL_OWNED, freeCook: false, recipe: r, sauceReadout: true });
    expect(guided.familyRow).toBe(false);
    expect(prepareDockReserve({ steps: ["DOUGH"], ownedIngredientIds: ALL_OWNED, freeCook: true, recipe: r, sauceReadout: false }).familyRow).toBe(false);
  });
});

describe("familyRowFits: may the family filter take its own row without shrinking the pizza (Issue #399)", () => {
  const CAP = 290;
  const fits = (contentHeight: number, placedAbove = false, pizzaCap = CAP) => familyRowFits({ contentHeight, pizzaCap, placedAbove });

  it("inline -> above needs the row's height PLUS a 2px margin over the pizza's cap (boundary)", () => {
    expect(fits(CAP + FAMILY_ROW_PX + 1)).toBe(false);
    expect(fits(CAP + FAMILY_ROW_PX + 2)).toBe(true);
    expect(fits(CAP + FAMILY_ROW_PX + 60)).toBe(true);
    expect(fits(CAP)).toBe(false); // a stage with no spare at all keeps the one-row layout
    expect(fits(CAP - 40)).toBe(false); // a stage already smaller than the pizza's cap
  });

  it("above -> stays above while the stage still holds the pizza at its cap (the row's own height is already out of the stage)", () => {
    expect(fits(CAP, true)).toBe(true);
    expect(fits(CAP + 1, true)).toBe(true);
    expect(fits(CAP - 0.5, true)).toBe(false); // the pizza would be squeezed: back to inline
    expect(fits(CAP - 30, true)).toBe(false);
  });

  it("the two readings are the same rule (hysteresis is 2px, nothing else): switching the layout does not flip the answer back", () => {
    // `stage` = the content height the one-row layout would have. After switching above the measured height is stage - FAMILY_ROW_PX.
    for (const cap of [273.6, 290, 380]) {
      for (let stage = cap - 80; stage <= cap + 120; stage += 0.5) {
        const first = fits(stage, false, cap);
        const measuredNext = first ? stage - FAMILY_ROW_PX : stage;
        expect(fits(measuredNext, first, cap), `cap ${cap} stage ${stage}`).toBe(first); // a fixed point: no oscillation
        // and the pizza is never smaller above than inline: above only when stage - FAMILY_ROW_PX >= cap
        if (first) expect(stage - FAMILY_ROW_PX).toBeGreaterThanOrEqual(cap);
      }
    }
  });

  it("a 1px resize sweep switches once and never back (monotone in height), for the compact and the roomy cap", () => {
    for (const cap of [273.6, 290, 380]) {
      let above = false;
      let switches = 0;
      let measured = cap - 100;
      for (let stage = cap - 100; stage <= cap + 200; stage += 1) {
        measured = above ? stage - FAMILY_ROW_PX : stage;
        const next = fits(measured, above, cap);
        if (next !== above) switches += 1;
        above = next;
      }
      expect(switches, `cap ${cap}`).toBe(1);
      expect(above).toBe(true);
      expect(measured).toBeGreaterThanOrEqual(cap);
      // and back down: switches once to inline
      for (let stage = cap + 200; stage >= cap - 100; stage -= 1) {
        measured = above ? stage - FAMILY_ROW_PX : stage;
        const next = fits(measured, above, cap);
        if (next !== above) switches += 1;
        above = next;
      }
      expect(switches, `cap ${cap} down`).toBe(2);
      expect(above).toBe(false);
    }
  });

  it("a short viewport (DM-3R-0's query) never takes the row, however much the stage seems to spare", () => {
    expect(familyRowFits({ contentHeight: 900, pizzaCap: CAP, placedAbove: false, shortViewport: true })).toBe(false);
    expect(familyRowFits({ contentHeight: 900, pizzaCap: CAP, placedAbove: true, shortViewport: true })).toBe(false);
    expect(familyRowFits({ contentHeight: 900, pizzaCap: CAP, placedAbove: false, shortViewport: false })).toBe(true);
  });

  it("no layout (jsdom: NaN) or no probe: the one-row layout", () => {
    expect(fits(Number.NaN)).toBe(false);
    expect(familyRowFits({ contentHeight: 400, pizzaCap: Number.NaN, placedAbove: false })).toBe(false);
    expect(familyRowFits({ contentHeight: 400, pizzaCap: Number.NaN, placedAbove: true })).toBe(false);
  });
});

describe("App.css: the family row height and the pizza cap have one authority each (Issue #399)", () => {
  it("--family-h equals FAMILY_ROW_PX, the row is 28px + a 10px gap, and the pager row's 10px gap (+4) is what makes up the rest", () => {
    expect(cssSource().match(/--family-h:\s*(\d+)px/)?.[1]).toBe(String(FAMILY_ROW_PX));
    const row = /\.tray-family-row\s*\{[^}]*height:\s*28px;[^}]*margin-bottom:\s*10px;/s.test(cssSource());
    const pager = /\.prepare-dock--family-above \.ingredient-page-nav\s*\{[^}]*margin-top:\s*10px;/s.test(cssSource());
    const stableTray = /\.ingredient-panel:has\(> \.tray-family-row, > \.ingredient-page-nav--with-family\) \.ingredient-tray\s*\{[^}]*min-height:\s*calc\(2 \* var\(--chip-h\) \+ var\(--tray-gap\)\);/s.test(cssSource());
    expect(row && pager && stableTray).toBe(true);
    expect(28 + 10 + (10 - 6)).toBe(FAMILY_ROW_PX);
  });

  it("the short-height query the family row defers to is DM-3R-0's own media query in App.css", () => {
    expect(SHORT_HEIGHT_QUERY).toBe("(max-height: 700px)");
    expect(cssSource()).toContain("@media (max-height: 700px) {\n  .prepare-dock {\n    --chip-h: 58px;");
  });

  it("the pizza's size caps are written once, as --pizza-cap-compact / --pizza-cap-roomy: the dough and the probe both read them", () => {
    const css = cssSource();
    expect(css).toMatch(/--pizza-cap-compact:\s*min\(76vw, 290px\);/);
    expect(css).toMatch(/--pizza-cap-roomy:\s*min\(92vw, 380px\);/);
    // Play-test fix (2026-12-11): the dough and the probe are also bounded by the stage's own width (100cqw), so a window wider
    // than the 390px frame can no longer make the dough wider than the frame (which cut its sides off flat).
    expect(css).toMatch(/\.pizza-stage--compact \.pizza-dough \{\s*width: min\(var\(--pizza-cap-compact\), 100cqw, 100cqh\);/);
    expect(css).toMatch(/\.pizza-stage--roomy \.pizza-dough \{\s*width: min\(var\(--pizza-cap-roomy\), 100cqw, 100cqh\);/);
    expect(css).toMatch(/\.pizza-stage--compact::before \{\s*width: min\(var\(--pizza-cap-compact\), 100cqw\);/);
    expect(css).toMatch(/\.pizza-stage--roomy::before \{\s*width: min\(var\(--pizza-cap-roomy\), 100cqw\);/);
    // the numbers 76vw / 290px / 92vw / 380px appear in no `.game-screen--cooking` dough rule any more
    expect(css).not.toMatch(/min\(76vw, 290px, 100cqh\)|min\(92vw, 380px, 100cqh\)/);
  });
});

function cssSource(): string {
  return readFileSync(resolve(process.cwd(), "src/App.css"), "utf8");
}

describe("finishTrayIngredients (FIN-E3b)", () => {
  const everyOwned = ingredientsByCategory("sauce").concat(ingredientsByCategory("cheese"), ingredientsByCategory("topping")).map((i) => i.id);
  const scatterToppings = ingredientsByCategory("topping").filter((i) => i.placement === "scatter");

  it("Free Cooking / Research: every owned scatter topping, in catalog order -- no sauce, no cheese, no spread topping, no unowned one", () => {
    const tray = finishTrayIngredients(FREE_COOK_RECIPE, everyOwned);
    expect(tray.map((i) => i.id)).toEqual(scatterToppings.map((i) => i.id));
    expect(tray.every((i) => i.category === "topping" && i.placement === "scatter")).toBe(true);
    const some = scatterToppings.slice(0, 3).map((i) => i.id);
    expect(finishTrayIngredients(FREE_COOK_RECIPE, ["tomato-sauce", "mozzarella", ...some]).map((i) => i.id)).toEqual(some);
    expect(finishTrayIngredients(FREE_COOK_RECIPE, ["tomato-sauce", "mozzarella"])).toEqual([]);
  });

  it("Free Cooking: the tray does not depend on any recipe, so it cannot say which ingredient is a late one", () => {
    const owned = scatterToppings.map((i) => i.id);
    expect(finishTrayIngredients(FREE_COOK_RECIPE, owned)).toEqual(finishTrayIngredients({ ...FREE_COOK_RECIPE, requiredIngredients: FINISH_FIXTURE_RECIPE.requiredIngredients }, owned));
  });

  it("Guided: still only the recipe's late ingredients that are owned (unchanged by Free Cooking's tray)", () => {
    expect(finishTrayIngredients(FINISH_FIXTURE_RECIPE, [...everyOwned]).map((i) => i.id)).toEqual(["parsley"]);
    expect(finishTrayIngredients(FINISH_FIXTURE_RECIPE, ["basil", "mozzarella"])).toEqual([]);
  });
});

describe("maxDockReserve (#675)", () => {
  it("returns an empty zero reservation instead of throwing when given an empty array", () => {
    expect(maxDockReserve([])).toEqual({
      sauceRows: 0,
      otherRows: 0,
      pager: false,
      readout: false,
      familyRow: false,
    });
  });

  it("takes field-wise maxima and ignores non-finite or negative row counts", () => {
    expect(
      maxDockReserve([
        { sauceRows: Number.NaN, otherRows: -2, pager: false, readout: true, familyRow: false },
        { sauceRows: 1, otherRows: Number.POSITIVE_INFINITY, pager: true, readout: false, familyRow: true },
        { sauceRows: 2, otherRows: 1, pager: false, readout: false, familyRow: false },
      ]),
    ).toEqual({
      sauceRows: 2,
      otherRows: 1,
      pager: true,
      readout: true,
      familyRow: true,
    });
  });
});

