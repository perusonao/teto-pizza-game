import { describe, expect, it } from "vitest";
import { RECIPES, type Recipe } from "../../data/recipes";
import { EMPTY_DEX, registerScoreToDex, type DexState } from "../../state/dex";
import { researchEntryViews } from "../../state/discoveryHint";
import type { GameState } from "../../state/gameReducer";
import { shopCohortState, shopResearchCohorts, shopResearchState, type ShopResearchCohort } from "../../state/testSupport/shopResearch";
import { activeShopCatalog, catalogRecipes } from "../progression/shopProgression";
import { reachedFiniteMaterialIds, shopAt } from "../testSupport/shopReach";
import type { ScoreBreakdown } from "../scoring";
import { deriveResearchEntries, researchCohortLetters, researchEntryLabel, researchLetter } from "./researchEntry";
import { researchRowsFeedback } from "./researchResultFeedback";

/**
 * Research 2.0 Phase 1 (OD-R2-1..5): the D+ Cohort Letter. Production data only, plus a synthetic catalog for the 26+ case.
 * Nothing here saves anything.
 *
 * Phase 5 (Q11 wave 2): the scenes are the shop model's (the legacy ladder steps 12 / 25 / 28 become the onion cohort, the lone
 * pesto-pollo and the zucchini cohort, each at the reputation that opens it with every other open-stage recipe developed). The
 * cohorts are derived from the adopted catalog (`shopResearchCohorts`), never written down.
 */

const SCORE: ScoreBreakdown = { matchScore: 100, ingredientScore: 100, placementScore: 100, bakeScore: 100, total: 60, stars: 3 };
const discover = (...ids: string[]): DexState => ids.reduce((dex, id) => registerScoreToDex(dex, id, SCORE).dex, EMPTY_DEX);
const cohortOf = (unlockId: string): ShopResearchCohort => shopResearchCohorts().find((c) => c.unlockId === unlockId)!;
const ONION = cohortOf("onion");
const ZUCCHINI = cohortOf("zucchini");
type Scene = Pick<GameState, "dex" | "shop" | "ownedIngredientIds"> & { discoveryHintFacts?: GameState["discoveryHintFacts"] };
const scene = (s: GameState): Scene => ({ dex: s.dex, shop: s.shop, ownedIngredientIds: s.ownedIngredientIds });
/** Legacy step 12: the three onion-last recipes are the only entries. */
const onion = (also: readonly string[] = []) => scene(shopCohortState(ONION, also));
/** Legacy step 28: the zucchini pair are the only entries. */
const zucchini = (also: readonly string[] = []) => scene(shopCohortState(ZUCCHINI, also));
/** Legacy step 25: the lone pesto-pollo, beside grandma-pizza (garlic, marinara's sibling) still undeveloped. */
const pollo = () => scene(shopResearchState("pesto-pollo", { alsoUndiscovered: ["grandma-pizza"] }));
/** recipeId -> label of every current entry. */
const labels = (i: Scene): Record<string, string> => Object.fromEntries(researchEntryViews(i).map((v) => [v.recipeId, v.label]));
/** The same inputs after a save round trip (a reload re-derives from the save only). */
const reload = (i: Scene): Scene => JSON.parse(JSON.stringify(i)) as Scene;

describe("researchLetter (spreadsheet style)", () => {
  it("A..Z, then AA, AB ...", () => {
    expect(researchLetter(0)).toBe("A");
    expect(researchLetter(1)).toBe("B");
    expect(researchLetter(25)).toBe("Z");
    expect(researchLetter(26)).toBe("AA");
    expect(researchLetter(27)).toBe("AB");
    expect(researchLetter(51)).toBe("AZ");
    expect(researchLetter(52)).toBe("BA");
    expect(researchLetter(701)).toBe("ZZ");
    expect(researchLetter(702)).toBe("AAA");
  });
  it("never repeats across the first 1000 slots", () => {
    const seen = new Set(Array.from({ length: 1000 }, (_, i) => researchLetter(i)));
    expect(seen.size).toBe(1000);
  });
});

describe("cohort grouping", () => {
  it("step 12: the three onion-last recipes form one cohort (A / B / C), in the anonymous hash order", () => {
    expect([...ONION.members].sort()).toEqual(["aussie", "brazilian-calabresa", "pizza-portuguesa"]);
    const l = labels(onion());
    expect(l["aussie"]).toBe("？？？ピザ A（たまねぎ）");
    expect(l["brazilian-calabresa"]).toBe("？？？ピザ B（たまねぎ）");
    expect(l["pizza-portuguesa"]).toBe("？？？ピザ C（たまねぎ）");
    expect(Object.keys(l)).toHaveLength(3);
  });

  it("step 28: ratatouille-pizza = A, pesto-vegetariana = B (both unlock = ズッキーニ)", () => {
    const l = labels(zucchini());
    expect(l["ratatouille-pizza"]).toBe("？？？ピザ A（ズッキーニ）");
    expect(l["pesto-vegetariana"]).toBe("？？？ピザ B（ズッキーニ）");
    expect(Object.keys(l)).toHaveLength(2);
  });

  it("a single cohort has no letter: the label is the bare 「？？？ピザ（unlock）」", () => {
    const l = labels(pollo());
    expect(l).toEqual({ "pesto-pollo": "？？？ピザ（チキン）", "grandma-pizza": "？？？ピザ B（にんにく）" }); // Square Dough E-2: grandma-pizza joins marinara's garlic cohort (B; marinara is A)
    // Every adopted recipe outside the derived cohorts, as the lone entry at the reputation that opens it, stays bare.
    const inCohort = new Set(shopResearchCohorts().flatMap((c) => c.members));
    const lone = catalogRecipes(activeShopCatalog()).map((r) => r.id as string).filter((id) => id !== "margherita" && !inCohort.has(id));
    expect(lone.length).toBeGreaterThan(0);
    for (const id of lone) {
      const label = labels(scene(shopResearchState(id)))[id];
      expect(label, id).toMatch(/^？？？ピザ（[^（）]+）$/);
    }
  });

  it("the letter order is the anonymous hash order, never the catalog, ladder or Dex order", () => {
    const fnv = (id: string): number => {
      let h = 0x811c9dc5;
      for (let i = 0; i < id.length; i += 1) {
        h ^= id.charCodeAt(i);
        h = Math.imul(h, 0x01000193) >>> 0;
      }
      return h;
    };
    const ids = ["aussie", "brazilian-calabresa", "pizza-portuguesa"];
    const byHash = [...ids].sort((a, b) => fnv(a) - fnv(b));
    const l = labels(onion());
    expect(byHash.map((id) => l[id])).toEqual([
      "？？？ピザ A（たまねぎ）",
      "？？？ピザ B（たまねぎ）",
      "？？？ピザ C（たまねぎ）",
    ]);
    // the order of the input arrays cannot change a letter
    const shuffledRecipes = [...catalogRecipes(activeShopCatalog())].reverse();
    const letters = researchCohortLetters(onion().ownedIngredientIds, shuffledRecipes);
    expect([...letters.entries()].filter(([id]) => ids.includes(id)).sort((a, b) => (a[1] < b[1] ? -1 : 1)).map(([id]) => id)).toEqual(byHash);
  });

  it("an unregistrable recipe is not counted: a lone entry never shows a letter because of a sibling it cannot see", () => {
    // Reputation 0: onion is already sold, but the three onion recipes need materials not reached yet (black-olive...), so
    // they are not counted -- fugazza, the lone entry, carries no letter, and no onion recipe holds a letter.
    const fugazza = scene(shopResearchState("fugazza"));
    expect(fugazza.ownedIngredientIds).toContain("onion");
    expect(researchEntryViews(fugazza).map((v) => [v.recipeId, v.label])).toEqual([["fugazza", "？？？ピザ（オリーブオイル）"]]);
    const letters = researchCohortLetters(fugazza.ownedIngredientIds, catalogRecipes(activeShopCatalog()));
    for (const id of ONION.members) expect(letters.has(id), id).toBe(false);
  });
});

describe("sibling discovery never moves a letter (OD-R2-3)", () => {
  it("step 12: discovering B first leaves A and C as A and C", () => {
    const before = labels(onion());
    const after = labels(onion(["brazilian-calabresa"]));
    expect(after).toEqual({
      aussie: before["aussie"],
      "pizza-portuguesa": before["pizza-portuguesa"],
    });
    expect(after["aussie"]).toBe("？？？ピザ A（たまねぎ）");
    expect(after["pizza-portuguesa"]).toBe("？？？ピザ C（たまねぎ）");
  });

  it("step 12: any discovery order keeps every remaining letter; the last sibling keeps its letter too", () => {
    const base = labels(onion());
    for (const gone of [["aussie"], ["pizza-portuguesa"], ["aussie", "brazilian-calabresa"], ["brazilian-calabresa", "pizza-portuguesa"]]) {
      const after = labels(onion(gone));
      for (const [id, label] of Object.entries(after)) expect(label).toBe(base[id]);
      expect(Object.keys(after)).toHaveLength(3 - gone.length);
    }
    expect(labels(onion(["aussie", "brazilian-calabresa"]))["pizza-portuguesa"]).toBe("？？？ピザ C（たまねぎ）");
  });

  it("step 28: after A is discovered B stays B", () => {
    expect(labels(zucchini(["ratatouille-pizza"]))).toEqual({ "pesto-vegetariana": "？？？ピザ B（ズッキーニ）" });
    expect(labels(zucchini(["pesto-vegetariana"]))).toEqual({ "ratatouille-pizza": "？？？ピザ A（ズッキーニ）" });
  });

  it("a slot is never reused: no remaining entry ever takes a discovered sibling's letter", () => {
    const after = Object.values(labels(onion(["aussie"])));
    expect(after).not.toContain("？？？ピザ A（たまねぎ）");
    expect(new Set(after).size).toBe(after.length);
  });

  it("a stored Notebook line of a now-discovered B cannot alias any current entry", () => {
    const before = onion();
    const bLabel = labels(before)["brazilian-calabresa"];
    const stored = researchRowsFeedback({ labelJa: bLabel, rows: [{ ingredientId: "ham", category: "topping", verdict: "NEGATIVE" }] })!;
    const after = onion(["brazilian-calabresa"]);
    expect(stored.textJa.startsWith(bLabel)).toBe(true);
    expect(Object.values(labels(after))).not.toContain(bLabel);
  });

  it("a new cohort registered later never changes an existing label", () => {
    const at40 = onion();
    const at40Labels = labels(at40);
    // The same player at the zucchini pair's reputation, the onion siblings still undiscovered: new cohorts are registered.
    const later = { ...at40, shop: shopAt(ZUCCHINI.reputation), ownedIngredientIds: [...at40.ownedIngredientIds.filter((m) => !reachedFiniteMaterialIds(ONION.reputation).includes(m)), ...reachedFiniteMaterialIds(ZUCCHINI.reputation)] };
    const laterLabels = labels(later);
    expect(laterLabels["ratatouille-pizza"]).toBe("？？？ピザ A（ズッキーニ）");
    for (const [id, label] of Object.entries(at40Labels)) expect(laterLabels[id]).toBe(label);
  });
});

describe("reload re-derivation (nothing is saved, OD-R2-2)", () => {
  it("the same save yields byte-identical labels, in the same order", () => {
    for (const i of [onion(), pollo(), zucchini()]) {
      const first = researchEntryViews(i).map((v) => [v.recipeId, v.label]);
      const second = researchEntryViews(reload(i)).map((v) => [v.recipeId, v.label]);
      expect(second).toEqual(first);
    }
  });

  it("the label function reads ownership + catalog only: no Dex, no stored Hint fact, no session", () => {
    const i = onion();
    const bare = labels(i);
    const withFacts = Object.fromEntries(
      researchEntryViews({ ...i, discoveryHintFacts: { aussie: ["ing:onion", "h5:cheese"], "pizza-portuguesa": ["meta:ingredient-total"] } }).map((v) => [v.recipeId, v.label]),
    );
    expect(withFacts).toEqual(bare);
  });
});

describe("26+ siblings: Z -> AA -> AB", () => {
  const template = RECIPES.find((r) => r.id === "aussie")!;
  const clones = (n: number): Recipe[] => Array.from({ length: n }, (_, i) => ({ ...template, id: `synthetic-onion-${i}` }) as unknown as Recipe);

  it("28 onion-last siblings are lettered A..Z, AA, AB exactly once each", () => {
    const letters = researchCohortLetters(onion().ownedIngredientIds, clones(28));
    const values = [...letters.values()];
    expect(values).toHaveLength(28);
    expect(new Set(values).size).toBe(28);
    expect([...values].sort((a, b) => a.length - b.length || (a < b ? -1 : 1))).toEqual([
      ...Array.from({ length: 26 }, (_, i) => researchLetter(i)),
      "AA",
      "AB",
    ]);
    expect(values).toContain("Z");
  });

  it("the 27th and 28th by the anonymous order are AA and AB", () => {
    const recipes = clones(28);
    const letters = researchCohortLetters(onion().ownedIngredientIds, recipes);
    const ordered = [...letters.entries()].sort((a, b) => {
      const rank = (l: string) => (l.length === 1 ? l.charCodeAt(0) - 65 : 26 + (l.charCodeAt(1) - 65));
      return rank(a[1]) - rank(b[1]);
    });
    expect(ordered[25][1]).toBe("Z");
    expect(ordered[26][1]).toBe("AA");
    expect(ordered[27][1]).toBe("AB");
  });

  it("a discovered synthetic sibling keeps its slot and entries stay unique", () => {
    const recipes = clones(28);
    const dex = discover("margherita", "synthetic-onion-3");
    const entries = deriveResearchEntries({ dex, ownedIngredientIds: onion().ownedIngredientIds }, {}, recipes).entries;
    expect(entries).toHaveLength(27);
    expect(new Set(entries.map((e) => e.cohortLetter)).size).toBe(27);
  });
});

describe("the label authority (INV-B7)", () => {
  it("format: siblings 「？？？ピザ B（たまねぎ）」, single 「？？？ピザ（チキン）」, no circled digits or digits", () => {
    expect(researchEntryLabel({ unlockIngredientId: "onion", cohortLetter: "B" })).toBe("？？？ピザ B（たまねぎ）");
    expect(researchEntryLabel({ unlockIngredientId: "chicken", cohortLetter: null })).toBe("？？？ピザ（チキン）");
    expect(researchEntryLabel({ unlockIngredientId: "not-a-catalog-id", cohortLetter: "A" })).toBe("？？？ピザ A");
    for (const i of [onion(), pollo(), zucchini()]) {
      for (const label of Object.values(labels(i))) expect(label).not.toMatch(/[\d①-⑳㉑-㉟㊱-㊿]/);
    }
  });

  it("carries only the unlock ingredient and the letter: no recipe name / id, No.xx, count or hash", () => {
    for (const i of [onion(), zucchini()]) {
      for (const [recipeId, label] of Object.entries(labels(i))) {
        const recipe = RECIPES.find((r) => r.id === recipeId)!;
        expect(label).not.toContain(recipe.nameJa);
        expect(label).not.toContain(recipeId);
        expect(label).not.toMatch(/No\.|種類|\d/);
        expect(label).toMatch(/^？？？ピザ( [A-Z]+)?（[^（）]+）$/);
      }
    }
  });

  it("the projection exposes the letter but no cohort size, count or hash", () => {
    const entry = deriveResearchEntries(onion()).entries[0];
    expect(Object.keys(entry).sort()).toEqual(["cohortLetter", "knownExactIngredientIds", "recipeId", "state", "totalIngredientCount", "unlockIngredientId"]);
    expect(JSON.stringify(deriveResearchEntries(onion()))).not.toMatch(/cohortSize|hash|size|"count"|remaining/i);
  });
});
