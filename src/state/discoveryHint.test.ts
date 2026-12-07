import { describe, expect, it } from "vitest";
import { discoverableHintCandidates } from "../logic/discovery/hintTarget";
import { activeShopCatalog, catalogRecipes } from "../logic/progression/shopProgression";
import {
  hintSheetView,
  isHintSheetVisible,
  resolveHintSession,
  type DiscoveryHintState,
} from "./discoveryHint";
import { discoveredDex } from "./testSupport/guidedRound";
import { shopPoolState, shopResearchState } from "./testSupport/shopResearch";

/**
 * Phase 5 Q11 (V1, Issue #901): Pitz-era hint purchase / Hint 2.0 Dex-0 onboarding tests were removed
 * under Owner K7 (comment 7459203762). The still-active session resolution, empty-state view, visibility
 * predicate, and Dex-pinned target rules (`resolveHintSession`, `hintSheetView` empty states,
 * `isHintSheetVisible`) are kept here on the shop progression model.
 */

const ADOPTED_IDS = catalogRecipes(activeShopCatalog()).map((r) => r.id as string);

/** Every adopted recipe developed -> no DISCOVERABLE target remains (`COMPLETE`). */
function completeShopState(): DiscoveryHintState {
  const base = shopResearchState("funghi");
  return { ...base, dex: discoveredDex(ADOPTED_IDS) };
}

/** Stage 1 `funghi` is the only undeveloped recipe, but `mushroom` is not yet bought (`SHOP_NEW`). */
function unboughtShopState(): DiscoveryHintState {
  const base = shopResearchState("funghi");
  const { mushroom: _omit, ...restInventory } = base.inventory;
  void _omit;
  return {
    ...base,
    ownedIngredientIds: base.ownedIngredientIds.filter((id) => id !== "mushroom"),
    inventory: restInventory,
  };
}

describe("resolveHintSession", () => {
  it("opens at H0 on today's DISCOVERABLE target", () => {
    expect(resolveHintSession(shopResearchState("funghi"))).toEqual({ targetId: "funghi", revealedIndex: 0 });
  });

  it("keeps a revealed session on the same target", () => {
    const base = shopResearchState("funghi");
    const s: DiscoveryHintState = { ...base, hintSession: { targetId: "funghi", revealedIndex: 2 } };
    expect(resolveHintSession(s)).toBe(s.hintSession);
  });

  it("a stale target (now DISCOVERED) falls back to the new target at H0", () => {
    const s: DiscoveryHintState = {
      ...shopResearchState("breakfast-pizza"),
      hintSession: { targetId: "funghi", revealedIndex: 3 },
      discoveryHintPurchases: { funghi: 3 },
    };
    expect(resolveHintSession(s)).toEqual({ targetId: "breakfast-pizza", revealedIndex: 0 });
  });

  it("an unknown / non-recipe target id falls back too", () => {
    const s: DiscoveryHintState = {
      ...shopResearchState("breakfast-pizza"),
      hintSession: { targetId: "no-such-recipe", revealedIndex: 2 },
      discoveryHintPurchases: { "no-such-recipe": 2 },
    };
    expect(resolveHintSession(s)).toEqual({ targetId: "breakfast-pizza", revealedIndex: 0 });
  });

  it("no DISCOVERABLE target -> null (the sheet shows the empty state)", () => {
    expect(resolveHintSession(unboughtShopState())).toBeNull();
    expect(resolveHintSession(completeShopState())).toBeNull();
  });
});

describe("hintSheetView empty states", () => {
  it("empty states: SHOP_NEW / REFILL / COMPLETE", () => {
    expect(hintSheetView(unboughtShopState())).toEqual({ kind: "SHOP_NEW" });
    expect(hintSheetView(shopResearchState("funghi", { stock: (id) => (id === "mushroom" ? 0 : 10) }))).toEqual({ kind: "REFILL" });
    expect(hintSheetView(completeShopState())).toEqual({ kind: "COMPLETE" });
  });
});

describe("isHintSheetVisible", () => {
  it("only during a Free Cooking PREPARE", () => {
    expect(isHintSheetVisible({ hintSheetOpen: true, phase: "PREPARE", freeCook: true })).toBe(true);
    expect(isHintSheetVisible({ hintSheetOpen: true, phase: "BAKE", freeCook: true })).toBe(false);
    expect(isHintSheetVisible({ hintSheetOpen: true, phase: "PREPARE", freeCook: false })).toBe(false);
    expect(isHintSheetVisible({ hintSheetOpen: false, phase: "PREPARE", freeCook: true })).toBe(false);
  });
});

describe("229-D: Dex-pinned target (PR-4b-A: only a sticky target survives a pool > 1)", () => {
  const base = shopPoolState(3);
  const candidates = discoverableHintCandidates(base);
  const auto = candidates[0];
  // The second DISCOVERABLE recipe in hint order.
  const pinned = candidates[1];

  it("#353: with several registered Research Entries nothing is auto-targeted, but a fresh pin is the player's choice", () => {
    expect(pinned).toBeTruthy();
    expect(resolveHintSession(base)).toBeNull();
    expect(resolveHintSession(base, pinned.id)).toEqual({ targetId: pinned.id, revealedIndex: 0, fromDex: true });
  });

  it("a session the player already pinned (sticky) stays on re-open, at H0 too (D-3)", () => {
    const s = { targetId: pinned.id, revealedIndex: 0, fromDex: true } as const;
    expect(resolveHintSession({ ...base, hintSession: s })).toBe(s);
    expect(resolveHintSession({ ...base, hintSession: s }, pinned.id)).toBe(s);
  });

  it("stale (DISCOVERED) / non-DISCOVERABLE / unknown pins never pick a target at a pool > 1", () => {
    for (const bad of ["margherita", "quattro-formaggi", "no-such-recipe", ""]) {
      expect(resolveHintSession(base, bad), bad).toBeNull();
    }
  });

  it("#353: a revealed session is not a choice by itself; a pin is, and it moves the target (paid facts stay saved)", () => {
    const progressed = { ...base, hintSession: { targetId: pinned.id, revealedIndex: 3 } };
    expect(resolveHintSession(progressed)).toBeNull();
    expect(resolveHintSession(progressed, pinned.id)).toEqual({ targetId: pinned.id, revealedIndex: 3, fromDex: true });
    const other = { ...base, hintSession: { targetId: auto.id, revealedIndex: 3 } };
    expect(resolveHintSession(other, pinned.id)).toEqual({ targetId: pinned.id, revealedIndex: 0, fromDex: true });
  });

  it("a sticky target that is found later lets go on the next open", () => {
    const s = { targetId: pinned.id, revealedIndex: 0, fromDex: true } as const;
    const found: DiscoveryHintState = {
      ...base,
      dex: discoveredDex([...base.dex.filter((d) => d.discovered).map((d) => d.recipeId), pinned.id]),
      hintSession: s,
    };
    expect(resolveHintSession(found)?.targetId).not.toBe(pinned.id);
  });
});
