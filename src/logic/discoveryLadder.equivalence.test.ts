import { describe, expect, it } from "vitest";
import { DISCOVERY_LADDER, SHIPPED_15_DISCOVERY_LADDER, type DiscoveryLadder } from "../data/discoveryLadder";
import { LATE_ENTITLEMENT_FLOORS } from "../data/lateCatalog";
import { countsTowardLadder, RECIPES } from "../data/recipes";
import type { DexEntry, DexState } from "../state/dex";
import { ladderUnlockedMaterialIds, meetsStarGate, reachedLadderSteps, resolveMaterialUnlocks } from "./discoveryLadder";
import { resolveShopEntitlement } from "./testSupport/legacyLadderEntitlement";

/**
 * Issue #685: the resolver's list scans became Set lookups (and the recipe credit is cached). These pin the output -- content AND
 * order -- against the plain array-scan definition, so the faster code cannot drift from it.
 */

const LADDERS: readonly DiscoveryLadder[] = [DISCOVERY_LADDER, SHIPPED_15_DISCOVERY_LADDER];
const COUNTS = Array.from({ length: RECIPES.length + 3 }, (_, n) => n - 1);
const LADDER_IDS = DISCOVERY_LADDER.steps.flatMap((s) => s.ingredientIds);
/** Reversed, every third ladder id, with a duplicate, an unknown id and the entries the resolver drops. */
const PRIORS: readonly (readonly unknown[])[] = [
  [],
  [...LADDER_IDS].reverse().filter((_, i) => i % 3 === 0),
  ["unknown-material", LADDER_IDS[40], "", null, 7, LADDER_IDS[2], LADDER_IDS[40], "unknown-material"],
  [...LADDER_IDS, ...Object.keys(LATE_ENTITLEMENT_FLOORS)],
];

function referenceUnlocked(ladder: DiscoveryLadder, count: number, stars: number): string[] {
  const all = reachedLadderSteps(ladder, count).flatMap((s) => s.ingredientIds.filter((id) => meetsStarGate(stars, s.starGates?.[id])));
  return all.filter((id, i) => all.indexOf(id) === i);
}

describe("resolveMaterialUnlocks matches the array-scan definition (Issue #685)", () => {
  it("same ids in the same order, for every count, star total and prior ledger shape", () => {
    for (const ladder of LADDERS) {
      for (const count of COUNTS) {
        for (const stars of [0, 120, 1000]) {
          const reached = referenceUnlocked(ladder, count, stars);
          expect(ladderUnlockedMaterialIds(ladder, count, stars)).toEqual(reached);
          for (const prior of PRIORS) {
            const kept = prior.filter((id, i): id is string => typeof id === "string" && id !== "" && prior.indexOf(id) === i);
            const added = reached.filter((id) => !kept.includes(id));
            expect(resolveMaterialUnlocks({ ladder, discoveredCount: count, totalStars: stars, alreadyUnlockedMaterialIds: prior })).toEqual({
              unlockedMaterialIds: [...kept, ...added],
              newlyUnlockedMaterialIds: added,
            });
          }
        }
      }
    }
  });
});

describe("resolveShopEntitlement: the cached recipe credit and the floor checks (Issue #685)", () => {
  const dexOf = (n: number): DexState =>
    RECIPES.slice(0, n).map((r): DexEntry => ({ recipeId: r.id, discovered: true, bestScore: 60, bestStars: 3, timesMade: 1 }));

  it("the default predicate gives the same result as countsTowardLadder passed in (first and repeated calls)", () => {
    for (let n = 0; n <= RECIPES.length; n += 1) {
      const expected = resolveShopEntitlement(dexOf(n), [], [], DISCOVERY_LADDER, (id) => countsTowardLadder(id));
      expect(resolveShopEntitlement(dexOf(n), [], [])).toEqual(expected);
      expect(resolveShopEntitlement(dexOf(n), [], [])).toEqual(expected);
    }
  });

  it("appends exactly the due, sold, not-yet-unlocked floor materials, in floor-table order", () => {
    for (const ladder of LADDERS) {
      const sold = ladder.steps.flatMap((s) => s.ingredientIds);
      for (let n = 0; n <= RECIPES.length; n += 1) {
        const base = resolveMaterialUnlocks({ ladder, discoveredCount: n, totalStars: 3 * n, alreadyUnlockedMaterialIds: [] }).unlockedMaterialIds;
        const floored = Object.entries(LATE_ENTITLEMENT_FLOORS)
          .filter(([id, floor]) => n >= floor && sold.includes(id) && !base.includes(id))
          .map(([id]) => id);
        expect(resolveShopEntitlement(dexOf(n), [], [], ladder, () => true).unlockedForShopIngredientIds).toEqual([...base, ...floored]);
      }
    }
  });
});
