import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render } from "@testing-library/react";
import { RECIPE_DISCOVERY_CATALOG } from "../data/discoveryCatalog";
import { getIngredient } from "../data/ingredients";
import { getRecipe, type RecipeId } from "../data/recipes";
import { DexOverlay } from "../components/DexOverlay";
import { evaluateDiscovery } from "../logic/discovery/matcher";
import { signatureOfPizza } from "../logic/discovery/signature";
import { discoverableHintCandidates, selectHintTarget } from "../logic/discovery/hintTarget";
import { activeShopCatalog, catalogRecipes } from "../logic/progression/shopProgression";
import { createEmptyPizza, type PizzaState } from "./pizzaState";
import { discoveredRecipeIds } from "./dex";
import { hintSheetView, resolveHintSession, type DiscoveryHintState } from "./discoveryHint";
import type { GameState } from "./gameReducer";
import { shopCohortState, shopResearchCohorts } from "./testSupport/shopResearch";

/**
 * Discovery 3.0 PR-4b-B: the FIRST production Discovery pool > 1. At the onion step (the W1 step
 * that makes pizza-portuguesa DISCOVERABLE) the 26th recipe, brazilian-calabresa, is makeable too, and since
 * TQ-1D so is the no-sauce `aussie` (also non-credit, made of bacon / egg / mozzarella / onion): a pool of 3
 * on real production data. D-1 / D-2 / D-3 hold; every order finishes with no softlock and a consistent
 * ledger; the non-credit recipes never move the W1 ladder.
 *
 * Phase 5 (Q11 wave 2): the scene is the shop model's onion cohort (`shopResearchCohorts`, derived: the same three recipes),
 * at the reputation that opens it with every other open-stage recipe developed. The W1 ladder count, the ladder-credit split
 * and the entitlement-by-discovery ledger have no shop counterpart (materials come from reputation, K9; the discovery ladder
 * is not the progression, K14), so the order section keeps the pool / target / no-softlock invariants over every order of
 * the cohort and drops the ladder / ledger assertions (recorded in the PR body).
 */

afterEach(() => cleanup());

const ONION = shopResearchCohorts().find((c) => c.unlockId === "onion")!;
const [A, B, C] = ["pizza-portuguesa", "brazilian-calabresa", "aussie"];

const isSauce = (id: string) => getIngredient(id)?.category === "sauce";
function pizzaOf(ids: readonly string[]): PizzaState {
  return {
    ...createEmptyPizza(),
    sauceIds: ids.filter(isSauce),
    toppings: ids.filter((id) => !isSauce(id)).map((ingredientId, i) => ({ id: `p${i}`, ingredientId, x: 30 + i * 3, y: 50 })),
    bakeResult: 68,
  };
}
const idsOf = (id: string) => [...new Set(getRecipe(id as RecipeId)!.requiredIngredients.map((r) => r.ingredientId))];

function hintState(w: GameState): DiscoveryHintState {
  return {
    dex: w.dex,
    shop: w.shop,
    ownedIngredientIds: w.ownedIngredientIds,
    unlockedForShopIngredientIds: w.unlockedForShopIngredientIds,
    inventory: w.inventory,
    preDiscoveryFreeCookAttempts: 0,
    hintSession: null,
    pitzBalance: 1000,
    discoveryHintPurchases: {},
    discoveryHintFacts: {},
  };
}
const poolOf = (w: GameState): string[] => discoverableHintCandidates(hintState(w)).map((r) => r.id as string);

describe("production pool 2 at the onion step", () => {
  const w = shopCohortState(ONION);

  it("pizza-portuguesa, brazilian-calabresa and aussie are all DISCOVERABLE: the pool is exactly 3", () => {
    expect([...ONION.members].sort()).toEqual([A, B, C].sort());
    expect(poolOf(w).sort()).toEqual([A, B, C].sort());
  });

  it("D-1: no auto-target, whatever the order of RECIPES or a pin", () => {
    const h = hintState(w);
    expect(selectHintTarget(h)).toEqual({ kind: "OPEN_POOL" });
    expect(selectHintTarget(h, { recipes: [...catalogRecipes(activeShopCatalog())].reverse() })).toEqual({ kind: "OPEN_POOL" });
    for (const pinnedRecipeId of [A, B, C, "margherita"]) {
      expect(selectHintTarget(h, { pinnedRecipeId }), pinnedRecipeId).toEqual({ kind: "OPEN_POOL" });
    }
  });

  it("D-1: the sheet names no recipe, opens no session, and offers no per-candidate hint", () => {
    const s = hintState(w);
    expect(resolveHintSession(s)).toBeNull();
    // #353: without a choice nothing is picked; a Dex pin of a registered entry is the player's own choice.
    expect(resolveHintSession(s, A)).toMatchObject({ targetId: A, fromDex: true });
    expect(resolveHintSession(s, B)).toMatchObject({ targetId: B, fromDex: true });
    expect(resolveHintSession(s, C)).toMatchObject({ targetId: C, fromDex: true });
    const view = hintSheetView(s);
    expect(view).toEqual({ kind: "CHOOSE_RESEARCH" }); // #353: both are registered Research Entries
    expect(Object.keys(view)).toEqual(["kind"]); // no candidate id / name / count can ride along
  });

  it("D-2 / S4: the Dex shows no aggregate card (both are Research Entries), with no count, name, identity, slot number or hint entrance", () => {
    const onShowHint = vi.fn();
    render(
      <DexOverlay
        dex={w.dex}
        shop={w.shop}
        newlyDiscoveredId={null}
        newBestRecipeId={null}
        onClose={() => {}}
        ownedIngredientIds={w.ownedIngredientIds}
        unlockedForShopIngredientIds={w.unlockedForShopIngredientIds}
        inventory={w.inventory}
        onGoFreeCook={() => {}}
        onOpenShop={() => {}}
        onShowHint={onShowHint}
      />,
    );
    expect(document.querySelectorAll("[data-dex-aggregated]")).toHaveLength(0);
    const research = document.querySelector(".dex-overlay__research") as HTMLElement;
    expect(research.textContent).not.toMatch(/[0-9０-９]/); // ①② are circled numerals, not digits
    expect(document.querySelectorAll('.dex-overlay__chapter [data-dex-state="DISCOVERABLE"]')).toHaveLength(0);
    expect(document.querySelectorAll(".dex-card__tag-cta--hint")).toHaveLength(0);
    const text = [...document.querySelectorAll(".dex-card--locked")].map((c) => c.textContent ?? "").join("|");
    const attrs = [...document.body.querySelectorAll("*")].flatMap((el) => [...el.attributes].map((a) => a.value));
    for (const id of [A, B, C]) {
      const r = getRecipe(id as RecipeId)!;
      expect(text).not.toContain(r.nameJa);
      expect(text).not.toContain(r.description);
      expect(attrs.filter((v) => v.split(/[\s:]/).includes(id))).toEqual([]);
    }
    expect(onShowHint).not.toHaveBeenCalled();
  });

  it("FREE Cooking can find any of them: the real matcher answers NEW_DISCOVERY for each pizza", () => {
    const found = discoveredRecipeIds(w.dex);
    for (const id of [A, B, C]) {
      const outcome = evaluateDiscovery(signatureOfPizza(pizzaOf(idsOf(id))), RECIPE_DISCOVERY_CATALOG, found);
      expect(outcome, id).toMatchObject({ kind: "NEW_DISCOVERY", recipeId: id });
    }
  });
});

describe("every order of the onion cohort: no softlock, the pool shrinks one by one, the last member is the lone target", () => {
  const permutations = (xs: readonly string[]): string[][] =>
    xs.length <= 1 ? [[...xs]] : xs.flatMap((x, i) => permutations([...xs.slice(0, i), ...xs.slice(i + 1)]).map((rest) => [x, ...rest]));

  it("the walk covers all 3! orders of the derived cohort", () => {
    expect(permutations(ONION.members)).toHaveLength(6);
  });

  for (const order of permutations([A, B, C])) {
    it(order.join(" -> "), () => {
      for (let n = 0; n <= order.length; n += 1) {
        const state = shopCohortState(ONION, order.slice(0, n));
        const h = hintState(state);
        const rest = order.slice(n);
        // No softlock: until all three are found, every remaining member is DISCOVERABLE.
        expect(poolOf(state).sort(), `${n}`).toEqual([...rest].sort());
        if (rest.length >= 2) expect(selectHintTarget(h), `${n}`).toEqual({ kind: "OPEN_POOL" });
        else if (rest.length === 1) expect(selectHintTarget(h), `${n}`).toEqual({ kind: "TARGET", recipeId: rest[0], source: "auto" });
        else expect(["TARGET", "OPEN_POOL"], `${n}`).not.toContain(selectHintTarget(h).kind);
        // The real matcher still answers NEW_DISCOVERY for each remaining member; the found ones are in the Dex.
        const found = discoveredRecipeIds(state.dex);
        for (const id of rest) {
          expect(evaluateDiscovery(signatureOfPizza(pizzaOf(idsOf(id))), RECIPE_DISCOVERY_CATALOG, found), `${n}: ${id}`).toMatchObject({ kind: "NEW_DISCOVERY", recipeId: id });
        }
        for (const id of order.slice(0, n)) expect(found, `${n}: ${id}`).toContain(id);
      }
    });
  }
});
