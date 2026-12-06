import { describe, expect, it } from "vitest";
import { RECIPE_DISCOVERY_CATALOG } from "../../data/discoveryCatalog";
import { RECIPES } from "../../data/recipes";
import type { DexEntry, DexState } from "../../state/dex";
import type { RecipeDiscoveryTarget } from "../discovery/matcher";
import { DEFAULT_IDENTITY_DIMENSIONS } from "../discovery/signature";
import { DOUGH_TECHNIQUE_ID, requiredTechniquesOf } from "./detection";
import { openReputationOfItems, shopAt } from "../testSupport/shopReach";
import { doughChipOtherLabel, isDoughAffordanceOpen, isDoughSwitchVisible } from "./doughSwitch";
import { isTrayAffordanceOpen } from "./panSwitch";
import { productionTechniqueContext, techniqueRoundEligibility, type TechniqueRuntimeContext } from "./runtime";
import { DOUGH_PINSA_ROMANA_RECIPE_IDS } from "../testSupport/techniqueAllowlists";

/** Dough Kind P2 (#577): when the DOUGH step may offer the dough-kind chips. Synthetic Pinsa target only -- Production has none (P3 on HOLD). */
const dexOf = (n: number): DexState =>
  RECIPES.filter((r) => !("ladderCredit" in r))
    .slice(0, n)
    .map((r): DexEntry => ({ recipeId: r.id, discovered: true, bestScore: 70, bestStars: 3, timesMade: 1 }));
const SYN_PINSA: RecipeDiscoveryTarget = {
  targetId: "syn:pinsa",
  recipeId: "syn-pinsa" as RecipeDiscoveryTarget["recipeId"],
  items: ["arugula", "mozzarella", "prosciutto-crudo", "tomato-sauce"],
  sauceBase: ["tomato-sauce"],
  capabilities: ["DOUGH_VARIANT"],
  identityDimensions: { ...DEFAULT_IDENTITY_DIMENSIONS, dough: "material-multigrain-long-ferment" },
  eligibility: { status: "ELIGIBLE" },
};
const CONTEXT: TechniqueRuntimeContext = { ...productionTechniqueContext(), catalog: [...RECIPE_DISCOVERY_CATALOG, SYN_PINSA] };

describe("isDoughAffordanceOpen", () => {
  // Phase 5 (Q11, Issue #901): under the shop model "reached" is the reputation the source gives each material (its stage's floor
  // or a later mid-stage arrival; ../testSupport/shopReach.ts), not the ladder step, and the Dex plays no part. The boundary is the
  // highest of a requiring target's items: closed one point below it, open from it.
  const openOf = (context: TechniqueRuntimeContext): number | null => {
    const opens = context.catalog
      .filter((t) => requiredTechniquesOf(t).includes(DOUGH_TECHNIQUE_ID))
      .map((t) => openReputationOfItems(t.items))
      .filter((r): r is number => r !== null);
    return opens.length === 0 ? null : Math.min(...opens);
  };
  const withoutDoughTargets = (catalog: TechniqueRuntimeContext["catalog"]) => catalog.filter((t) => !requiredTechniquesOf(t).includes(DOUGH_TECHNIQUE_ID));

  it("in Production it opens exactly at the reputation DERIVED from the requiring recipes' materials, never an authored number (INV-TQ-4)", () => {
    const production = productionTechniqueContext();
    const requiring = production.catalog.filter((t) => requiredTechniquesOf(t).includes(DOUGH_TECHNIQUE_ID));
    expect(requiring.length === 0).toBe(DOUGH_PINSA_ROMANA_RECIPE_IDS.length === 0);
    const open = openOf(production);
    if (open === null) {
      for (const r of [0, 1_000, 100_000]) expect(isDoughAffordanceOpen(dexOf(RECIPES.length), production, shopAt(r)), `reputation ${r}`).toBe(false);
      return;
    }
    expect(open).toBeGreaterThan(0);
    expect(isDoughAffordanceOpen(dexOf(RECIPES.length), production, shopAt(open - 1))).toBe(false); // a full Dex does not open it early
    expect(isDoughAffordanceOpen([], production, shopAt(open))).toBe(true);
    expect(isDoughAffordanceOpen([], production, shopAt(open + 100))).toBe(true);
  });

  it("with a Pinsa target it opens at the derived reputation and stays open", () => {
    const context: TechniqueRuntimeContext = { ...CONTEXT, catalog: [...withoutDoughTargets(RECIPE_DISCOVERY_CATALOG), SYN_PINSA] };
    const open = openReputationOfItems(SYN_PINSA.items)!;
    expect(open).toBeGreaterThan(0);
    expect(openOf(context)).toBe(open);
    expect(isDoughAffordanceOpen(dexOf(RECIPES.length), context, shopAt(open - 1))).toBe(false);
    expect(isDoughAffordanceOpen([], context, shopAt(open))).toBe(true);
    expect(isDoughAffordanceOpen([], context, shopAt(open + 100))).toBe(true);
  });

  it("is independent of the tray's affordance (neither opens the other)", () => {
    // (a catalog without the tray recipe grandma-pizza: with it the tray opens by its own materials, independently of the dough technique)
    const shop = shopAt(openReputationOfItems(SYN_PINSA.items)!);
    const noTray: TechniqueRuntimeContext = { ...CONTEXT, catalog: CONTEXT.catalog.filter((t) => !requiredTechniquesOf(t).includes("tray")) };
    expect(isTrayAffordanceOpen([], noTray, shop)).toBe(false);
    expect(isDoughAffordanceOpen([], noTray, shop)).toBe(true);
  });
});

describe("isDoughSwitchVisible: PREPARE x DOUGH x Free Cooking / Research x the affordance", () => {
  const ok = { phase: "PREPARE", makingStep: "DOUGH", eligibility: "FREE_COOK", affordanceOpen: true } as const;
  it("shows only when all four hold", () => {
    expect(isDoughSwitchVisible(ok)).toBe(true);
    expect(isDoughSwitchVisible({ ...ok, affordanceOpen: false })).toBe(false);
    expect(isDoughSwitchVisible({ ...ok, makingStep: "SAUCE" })).toBe(false);
    expect(isDoughSwitchVisible({ ...ok, phase: "BAKE" })).toBe(false);
    for (const eligibility of ["FREE_GUIDED", "NONE"] as const) expect(isDoughSwitchVisible({ ...ok, eligibility })).toBe(false);
  });

  it("Guided / Lunch Rush / Dinner rounds never get it (eligibility from the round kind)", () => {
    expect(techniqueRoundEligibility({ isMissionRound: false, isDinnerRound: false, freeCook: true })).toBe("FREE_COOK");
    expect(isDoughSwitchVisible({ ...ok, eligibility: techniqueRoundEligibility({ isMissionRound: false, isDinnerRound: false, freeCook: false }) })).toBe(false);
    expect(isDoughSwitchVisible({ ...ok, eligibility: techniqueRoundEligibility({ isMissionRound: true, isDinnerRound: false, freeCook: true }) })).toBe(false);
    expect(isDoughSwitchVisible({ ...ok, eligibility: techniqueRoundEligibility({ isMissionRound: false, isDinnerRound: true, freeCook: true }) })).toBe(false);
  });
});

describe("doughChipOtherLabel (Owner, 2026-10-20)", () => {
  it("is the neutral label until the technique is in the ledger, then the technique's name -- selection never matters", () => {
    expect(doughChipOtherLabel([], "ほかの生地")).toBe("ほかの生地");
    expect(doughChipOtherLabel(["no-sauce", "tray"], "ほかの生地")).toBe("ほかの生地");
    expect(doughChipOtherLabel([DOUGH_TECHNIQUE_ID], "ほかの生地")).toBe("ピンサ生地");
    expect(doughChipOtherLabel(["no-sauce", DOUGH_TECHNIQUE_ID], "ほかの生地")).toBe("ピンサ生地");
  });
});
