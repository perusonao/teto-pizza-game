import { describe, expect, it } from "vitest";
import { RECIPE_DISCOVERY_CATALOG } from "../../data/discoveryCatalog";
import { TECHNIQUES } from "../../data/techniques";
import type { DexEntry, DexState } from "../../state/dex";
import { W1_ORDER } from "../testSupport/branchingFixture";
import { EMPTY_SHOP_PROGRESS, type ShopProgressState } from "../progression/shopProgress";
import type { TechniqueId } from "../../data/techniques";
import { techniqueDexViews } from "./dexView";
import { isTechniqueAffordanceOpenFor, productionTechniqueContext } from "./runtime";
import { noSauceRecipeIds } from "../../data/recipeSauceProfiles";
import { DOUGH_PINSA_ROMANA_RECIPE_IDS, LATE_ADDITION_RECIPE_IDS, PAN_TRAY_RECIPE_IDS } from "../testSupport/techniqueAllowlists";

/**
 * Cooking Techniques 1.0 TQ-1D (SSOT P6, OD-TQ1D-2): what the Dex's 調理法 section may show. It reads the
 * ledger, the Dex and the shop reputation only -- never a recipe's own sauce and never a target identity.
 *
 * Phase 5 Q11 (V9): the affordance opens by the shop's reputation stage (a material is reached once its chapter is open), no longer by
 * the Dex's credited discovered count. The boundaries are taken from the technique's own required materials, not written as numbers.
 * Reported to the Owner (Q11 note 6): `no-sauce` and `tray` are open from reputation 0 on the shop, so their "closed before the
 * affordance" cases cannot be built; the closed side is kept with the two techniques that still have one (`dough-pinsa-romana`,
 * `late-addition`).
 */

const dexOf = (ids: readonly string[]): DexState =>
  ids.map((recipeId): DexEntry => ({ recipeId, discovered: true, bestScore: 70, bestStars: 3, timesMade: 1 }));
const NO_SAUCE = TECHNIQUES[0];
const shopAt = (reputation: number): ShopProgressState => ({ ...EMPTY_SHOP_PROGRESS, reputation });
const ids = (views: readonly { id: string }[]) => views.map((v) => v.id);

/** The lowest reputation at which technique `id`'s affordance is open (null: never below the last stage). */
function opensAt(id: TechniqueId): number | null {
  const context = productionTechniqueContext();
  for (let reputation = 0; reputation <= 1000; reputation += 1) {
    if (isTechniqueAffordanceOpenFor(id, [], context, shopAt(reputation))) return reputation;
  }
  return null;
}

describe("techniqueDexViews", () => {
  it("shows only the riddles of the techniques whose affordance is open at this reputation: never the name, never a closed one", () => {
    const pinsa = opensAt("dough-pinsa-romana")!;
    const late = opensAt("late-addition")!;
    expect(pinsa).toBeGreaterThan(0);
    expect(late).toBeGreaterThan(0);
    const before = techniqueDexViews([], [], undefined, shopAt(Math.min(pinsa, late) - 1));
    expect(ids(before)).not.toContain("dough-pinsa-romana");
    expect(ids(before)).not.toContain("late-addition");
    expect(ids(techniqueDexViews([], [], undefined, shopAt(late)))).toContain("late-addition");
    expect(ids(techniqueDexViews([], [], undefined, shopAt(pinsa - 1)))).not.toContain("dough-pinsa-romana");
    expect(ids(techniqueDexViews([], [], undefined, shopAt(pinsa)))).toContain("dough-pinsa-romana");
  });

  it("shows only 「？？？」 + the fixed riddle once the affordance is open -- never the name or id", () => {
    const views = techniqueDexViews([], [], undefined, shopAt(0));
    expect(views).toContainEqual({ id: "no-sauce", state: "RIDDLE", riddleJa: NO_SAUCE.riddleJa });
    const serialized = JSON.stringify(views);
    expect(serialized).not.toContain(NO_SAUCE.nameJa);
    expect(serialized).not.toContain("ソースなし");
  });

  it("the affordance does not read the Dex any more: which recipes were discovered (even a ladderCredit:false one) changes nothing", () => {
    for (const reputation of [0, opensAt("late-addition")! - 1, opensAt("late-addition")!]) {
      const empty = techniqueDexViews([], [], undefined, shopAt(reputation));
      expect(techniqueDexViews([], dexOf(W1_ORDER.slice(0, 11)), undefined, shopAt(reputation))).toEqual(empty);
      expect(techniqueDexViews([], dexOf([...W1_ORDER, "brazilian-calabresa"]), undefined, shopAt(reputation))).toEqual(empty);
    }
  });

  it("shows the name once it is in the ledger (whatever the Dex), and unknown ledger ids are ignored", () => {
    const shop = shopAt(0);
    const named = { id: "no-sauce", state: "DISCOVERED", nameJa: "ソースなし" };
    expect(techniqueDexViews(["no-sauce"], [], undefined, shop)).toContainEqual(named);
    expect(techniqueDexViews(["future-x", "no-sauce"], [], undefined, shop)).toEqual(techniqueDexViews(["no-sauce"], [], undefined, shop));
    expect(techniqueDexViews(["future-x"], [], undefined, shop)).toEqual(techniqueDexViews([], [], undefined, shop));
  });

  it("is a function of the ledger, the reputation and the ladder only: aussie's own presence in the Dex changes nothing by itself", () => {
    // Discovering aussie records the technique (ledger); the view is the same as for any ledger that holds it.
    const withAussie = dexOf([...W1_ORDER.slice(0, 3), "aussie"]);
    expect(techniqueDexViews([], withAussie, undefined, shopAt(0))).toEqual(techniqueDexViews([], [], undefined, shopAt(0)));
    expect(techniqueDexViews(["no-sauce"], withAussie, undefined, shopAt(0))).toEqual(techniqueDexViews(["no-sauce"], [], undefined, shopAt(0)));
  });

  it("injected context: a technique no catalog target requires never appears", () => {
    const noRequirement = { catalog: RECIPE_DISCOVERY_CATALOG.filter((t) => !(noSauceRecipeIds() as readonly string[]).includes(t.recipeId) && !PAN_TRAY_RECIPE_IDS.includes(t.recipeId) && !DOUGH_PINSA_ROMANA_RECIPE_IDS.includes(t.recipeId) && !LATE_ADDITION_RECIPE_IDS.includes(t.recipeId)), materialStep: () => 0 };
    expect(techniqueDexViews([], dexOf(W1_ORDER), noRequirement)).toEqual([]);
  });
});
