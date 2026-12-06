import { describe, expect, it } from "vitest";
import { discoverableHintCandidates, selectHintTarget } from "../logic/discovery/hintTarget";
import { activeShopCatalog, catalogRecipes } from "../logic/progression/shopProgression";
import { hintSheetView, isValidResearchTarget, needsResearchTargetChoice, resolveHintSession, unlockNextHint, type DiscoveryHintState } from "./discoveryHint";
import { discoveredDex } from "./testSupport/guidedRound";
import { shopCohortState, shopPoolState, shopResearchCohorts, shopResearchDiscovered, shopResearchState } from "./testSupport/shopResearch";

/**
 * Discovery 3.0 PR-4b-A (D-1): with 2+ DISCOVERABLE unknown recipes and no valid sticky / purchased
 * target, nothing is auto-targeted; a valid sticky or purchased target is kept untouched.
 * pool 0 / 1 / 2+ are explicit. The credited production 25 (`W1_RECIPES`) never reach pool > 1 on
 * their own; PR-4b-B's 26th recipe is what makes production pool 2 real (see
 * `discoveryHint.pool.production26.test.ts`).
 */

/**
 * Phase 5 (Q11 wave 2): the shop model's scenes. `legacy(over)` -- the role of the legacy 15-recipe save -- is a pool of 3 at the
 * first launch's stage (`shopPoolState(3)`). The pool-2 contracts use the adopted catalog's own pair (the zucchini cohort) and
 * the 3 -> 2 shrink the onion cohort, both derived; the walk of lone targets covers every adopted recipe. The synthetic branch B
 * is outside the catalog and never a shop candidate (K14; see gameReducer.branchingPool).
 */
function legacy(over: Partial<DiscoveryHintState> = {}): DiscoveryHintState {
  return { ...shopPoolState(3), ...over };
}

const PAIR = shopResearchCohorts().find((c) => c.unlockId === "zucchini")!;
const [A, B] = PAIR.members;
const ONION = shopResearchCohorts().find((c) => c.unlockId === "onion")!;
const ADOPTED = catalogRecipes(activeShopCatalog()).map((r) => r.id as string).filter((id) => id !== "margherita");
const ids = (s: DiscoveryHintState) => discoverableHintCandidates(s).map((r) => r.id as string);

describe("pool size 0 / 1 / 2+ at the target selector", () => {
  it("pool 0: no target (a sheet kind that names no recipe)", () => {
    const s = shopResearchState(ADOPTED[0]);
    const none = { ...s, dex: discoveredDex([...shopResearchDiscovered(ADOPTED[0]), ADOPTED[0]]) };
    expect(ids(none)).toHaveLength(0);
    expect(selectHintTarget(none).kind).not.toBe("TARGET");
    expect(selectHintTarget(none).kind).not.toBe("OPEN_POOL");
  });

  it("pool 1: the lone candidate is the automatic target (existing behaviour)", () => {
    for (const id of ADOPTED) {
      const s = shopResearchState(id);
      expect(ids(s), id).toEqual([id]);
      expect(selectHintTarget(s), id).toEqual({ kind: "TARGET", recipeId: id, source: "auto" });
    }
  });

  it("pool 2 (A beside B, both orders to reach it): OPEN_POOL, whatever the population or Dex order", () => {
    const s = shopCohortState(PAIR);
    expect(ids(s).sort()).toEqual([A, B].sort());
    expect(selectHintTarget(s)).toEqual({ kind: "OPEN_POOL" });
    expect(selectHintTarget(s, { recipes: [...catalogRecipes(activeShopCatalog())].reverse() })).toEqual({ kind: "OPEN_POOL" });
    expect(selectHintTarget({ ...s, dex: [...s.dex].reverse() })).toEqual({ kind: "OPEN_POOL" });
  });

  it("A -> B and B -> A: after the first find the pool is back to 1 and that recipe is the target again", () => {
    expect(selectHintTarget(shopCohortState(PAIR, [B]))).toEqual({ kind: "TARGET", recipeId: A, source: "auto" });
    expect(selectHintTarget(shopCohortState(PAIR, [A]))).toEqual({ kind: "TARGET", recipeId: B, source: "auto" });
    // A pool of three (the onion cohort): after the first find two remain, so nothing is chosen.
    const afterFirst = shopCohortState(ONION, [ONION.members[0]]);
    expect(ids(afterFirst)).toHaveLength(2);
    expect(selectHintTarget(afterFirst)).toEqual({ kind: "OPEN_POOL" });
  });

  it("a valid sticky target is kept at pool 2+; a stale one (no longer DISCOVERABLE) chooses nothing", () => {
    const s = shopCohortState(PAIR);
    for (const id of [A, B]) {
      expect(selectHintTarget(s, { stickyRecipeId: id })).toEqual({ kind: "TARGET", recipeId: id, source: "auto" });
    }
    expect(selectHintTarget(s, { stickyRecipeId: "margherita" })).toEqual({ kind: "OPEN_POOL" });
    expect(selectHintTarget(s, { stickyRecipeId: "no-such-recipe" })).toEqual({ kind: "OPEN_POOL" });
  });
});

describe("resolveHintSession / hintSheetView on a pool of 2+ (3 entries at the first stage; #353: 2+ registered Research Entries)", () => {
  const base = legacy();
  const pool = discoverableHintCandidates(base).map((r) => r.id);

  it("the legacy save really is a pool of 2+, and every member is a registered Research Entry", () => {
    expect(pool.length).toBeGreaterThanOrEqual(2);
    expect(needsResearchTargetChoice(base)).toBe(true);
    for (const id of pool) expect(isValidResearchTarget(base, id), id).toBe(true);
  });

  it("no target: no session, and the sheet only offers to choose what to research", () => {
    expect(resolveHintSession(base)).toBeNull();
    const view = hintSheetView(base);
    expect(view).toEqual({ kind: "CHOOSE_RESEARCH" });
    expect(Object.keys(view)).toEqual(["kind"]);
  });

  it("#353: a purchased fact never makes its recipe the target without the player's choice; choosing it shows it", () => {
    for (const id of pool) {
      const s = legacy({ discoveryHintFacts: { [id]: ["ing:tomato-sauce"] } });
      expect(resolveHintSession(s), id).toBeNull();
      expect(resolveHintSession({ ...s, researchTargetId: id })?.targetId, id).toBe(id);
    }
  });

  it("#353: a purchased legacy level never makes its recipe the target on its own", () => {
    const id = pool[pool.length - 1];
    const s = legacy({ discoveryHintPurchases: { [id]: 1 } });
    expect(resolveHintSession(s)).toBeNull();
    expect(resolveHintSession({ ...s, researchTargetId: id })?.targetId).toBe(id);
  });

  it("#353: with several purchased recipes nothing is chosen for the player; the chosen one wins", () => {
    const s = legacy({ discoveryHintFacts: { [pool[1]]: ["ing:tomato-sauce"], [pool[2]]: ["ing:tomato-sauce"] } });
    expect(resolveHintSession(s)).toBeNull();
    expect(resolveHintSession({ ...s, researchTargetId: pool[2] })?.targetId).toBe(pool[2]);
  });

  it("#353: a revealed (H1+) or H0 session left in the state is not a choice either", () => {
    expect(resolveHintSession(legacy({ hintSession: { targetId: pool[1], revealedIndex: 1 } }))).toBeNull();
    expect(resolveHintSession(legacy({ hintSession: { targetId: pool[1], revealedIndex: 0 } }))).toBeNull();
  });

  it("#353: bought facts stay saved; the sheet names no recipe until one is chosen, and an unlock is refused", () => {
    const bought = legacy({ discoveryHintFacts: { [pool[0]]: ["ing:tomato-sauce"] } });
    expect(hintSheetView(bought)).toEqual({ kind: "CHOOSE_RESEARCH" });
    expect(hintSheetView({ ...bought, hintSession: { targetId: pool[0], revealedIndex: 0 } })).toEqual({ kind: "CHOOSE_RESEARCH" });
    const chosen = { ...bought, researchTargetId: pool[0] };
    expect(hintSheetView({ ...chosen, hintSession: resolveHintSession(chosen) }).kind).toBe("SELECTABLE");
    const stray = legacy({ hintSession: { targetId: pool[1], revealedIndex: 0 } });
    expect(unlockNextHint(stray, 1)).toBeNull();
  });
});
