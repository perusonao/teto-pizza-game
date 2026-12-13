import { describe, expect, it, vi } from "vitest";
import { STARTER_INGREDIENT_IDS } from "../data/ingredients";
import { EMPTY_DEX, registerScoreToDex, type DexState } from "./dex";
import { createInitialGameState, gameReducer, type GameState } from "./gameReducer";
import { hintSheetView } from "./discoveryHint";
import { researchPointBalanceOf } from "../logic/progression/shopProgress";
import { shopHintBoardFor } from "./shopHintState";



// 2026-12-13: 常連／店の規模は本番 ON。このテストは旧（OFF）経路の回帰として、両フラグを OFF に固定する。
vi.mock("./shopScaleFlag", () => import("../test/legacyShopScaleOff"));
vi.mock("./regularsFlag", () => import("../test/legacyRegularsOff"));

// Hint 5.0 is ON in production (H5-6). This suite pins the pre-Hint-5.0 purchase behaviour, which is the
// rollback path, so it runs with the ladder flag OFF.
/**
 * Discovery Hint 2.0 (Issue #229, 229-B): the reducer side of the Free Cooking hint sheet --
 * SHOW_HINT / PURCHASE_DISCOVERY_HINT / CLOSE_HINT and the session-only `hintSession` lifecycle.
 * Discovery Hint Economy 1.0 (Issue #232, HE-2): from Dex 1 on a level is bought once with Pitz
 * (`gameReducer.hintPurchase.test.ts` covers the transaction); "NEXT" below unlocks whatever level
 * the sheet currently offers.
 * Discovery Hint 3.0 (Issue #238, H3-3): outside the Dex-0 Margherita onboarding the sheet is the
 * Selectable one, so "NEXT" there buys one fact (PURCHASE_SELECTABLE_HINT, sauce first).
 *
 * Phase 5 (Q11 wave 2): under the shop model "NEXT" on the Selectable sheet buys the target's next research-point hint
 * (PURCHASE_SHOP_HINT, the board's first kind for sale; K7 removes the Pitz purchase -- its cases are kept unchanged in
 * gameReducer.hintSheet.pitzHint). The first launch is a guided Margherita order, so the Dex-0 Free Cooking round is the one the
 * player starts (START_FREE_COOK). The Dex {margherita, bismarck} + egg / bacon save is valid as it is: breakfast-pizza's stage
 * is open at reputation 0 and both materials are reached there.
 */

function discover(ids: readonly string[]): DexState {
  let dex = EMPTY_DEX;
  for (const id of ids) {
    dex = registerScoreToDex(dex, id, { matchScore: 100, ingredientScore: 100, placementScore: 100, bakeScore: 100, total: 60, stars: 3 }).dex;
  }
  return dex;
}

/** Dex {margherita, bismarck}, bacon owned -> breakfast-pizza is the one DISCOVERABLE recipe. */
function freeCookDex2(pitz = 500): GameState {
  const owned = [...STARTER_INGREDIENT_IDS, "egg", "bacon"];
  const dex = discover(["margherita", "bismarck"]);
  const initial = createInitialGameState(dex, owned, pitz, { egg: 10, bacon: 10 }, [], ["egg", "bacon"]);
  return gameReducer({ ...initial, shop: { ...initial.shop, researchPointsEarned: 100 } }, { type: "START_FREE_COOK" });
}

/** Dex 0: the first launch is a guided Margherita order; the Free Cooking round the player starts lands at PREPARE. */
function freeCookDex0(): GameState {
  return gameReducer(createInitialGameState(), { type: "START_FREE_COOK" });
}

/** Buys the session target's next research-point hint (the board's first kind for sale) at the board's price. */
function buyShopHint(s: GameState): GameState {
  const targetId = s.hintSession?.targetId;
  const board = targetId ? shopHintBoardFor(s, targetId) : null;
  if (!targetId || !board || board.forSale.length === 0) return s;
  return gameReducer(s, { type: "PURCHASE_SHOP_HINT", recipeId: targetId, kind: board.forSale[0], expectedPrice: board.price });
}
const revealsOf = (s: GameState, recipeId: string) => s.shop.hintRevealsByRecipe?.[recipeId] ?? [];

/** "NEXT" = the hint CTA: under the shop model, the session target's next research-point hint (PURCHASE_SHOP_HINT). */
const apply = (state: GameState, ...types: ("SHOW_HINT" | "NEXT" | "CLOSE_HINT")[]) =>
  types.reduce((s, type) => (type === "NEXT" ? buyShopHint(s) : gameReducer(s, { type })), state);

describe("SHOW_HINT in Free Cooking PREPARE", () => {
  it("opens the sheet on today's target at H0 and leaves the order-card line alone", () => {
    const before = freeCookDex2();
    expect(before.freeCook).toBe(true);
    expect(before.phase).toBe("PREPARE");
    const after = apply(before, "SHOW_HINT");
    expect(after.hintSheetOpen).toBe(true);
    expect(after.hintSession).toEqual({ targetId: "breakfast-pizza", revealedIndex: 0 });
    expect(after.hint).toBe(before.hint);
  });

  it("does nothing outside PREPARE", () => {
    const baking = gameReducer(freeCookDex0(), { type: "START_BAKE", now: 20_000 }); // a Dex 0 free cook past PREPARE
    expect(baking.freeCook).toBe(true);
    expect(baking.phase).not.toBe("PREPARE");
    expect(apply(baking, "SHOW_HINT")).toBe(baking);
  });

  it("a guided (non-Free-Cooking) round keeps the explicit one-line hint, no sheet", () => {
    const guided = gameReducer(
      createInitialGameState(discover(["margherita"]), STARTER_INGREDIENT_IDS),
      { type: "BEGIN_PREPARE" },
    );
    expect(guided.freeCook).toBe(false);
    const after = apply(guided, "SHOW_HINT");
    expect(after.hintSheetOpen).toBe(false);
    expect(after.hintSession).toBeNull();
    expect(after.hint?.textJa).toBeTruthy();
  });
});

describe("PURCHASE_SHOP_HINT (next research-point hint) / CLOSE_HINT", () => {
  it("one hint per purchase, then nothing left for sale; a further purchase returns the same state", () => {
    let s = apply(freeCookDex2(), "SHOW_HINT");
    const T = "breakfast-pizza";
    expect(s.hintSession?.targetId).toBe(T);
    expect(shopHintBoardFor(s, T)!.forSale.length).toBeGreaterThan(0);
    for (let i = 1; shopHintBoardFor(s, T)!.forSale.length > 0; i += 1) {
      expect(i, "the board runs out").toBeLessThanOrEqual(20);
      const price = shopHintBoardFor(s, T)!.price;
      const before = researchPointBalanceOf(s.shop);
      s = apply(s, "NEXT");
      expect(revealsOf(s, T), `${i}`).toHaveLength(i);
      expect(researchPointBalanceOf(s.shop), `${i}`).toBe(before - price);
    }
    expect(shopHintBoardFor(s, T)!.forSale).toEqual([]);
    // The session and the Pitz-era ledgers are untouched: the progress is the shop's reveal record.
    expect(s.hintSession?.revealedIndex).toBe(0);
    expect(s.discoveryHintFacts).toEqual({});
    expect(s.discoveryHintPurchases).toEqual({});
    expect(s.pitzBalance).toBe(freeCookDex2().pitzBalance);
    expect(apply(s, "NEXT")).toBe(s);
    for (const kind of ["SHAPE", "METHOD", "SAUCE", "INGREDIENT", "COUNT"] as const) {
      expect(gameReducer(s, { type: "PURCHASE_SHOP_HINT", recipeId: T, kind, expectedPrice: 0 }), kind).toBe(s);
    }
  });

  it("CLOSE_HINT closes, keeps the progress, and re-opening shows the same step", () => {
    const opened = apply(freeCookDex2(), "SHOW_HINT", "NEXT", "NEXT");
    const closed = apply(opened, "CLOSE_HINT");
    expect(closed.hintSheetOpen).toBe(false);
    expect(closed.hintSession).toEqual(opened.hintSession);
    expect(apply(closed, "CLOSE_HINT")).toBe(closed);
    expect(apply(closed, "SHOW_HINT").hintSession).toEqual(opened.hintSession);
    expect(hintSheetView(apply(closed, "SHOW_HINT"))).toEqual(hintSheetView(opened));
    expect(revealsOf(opened, "breakfast-pizza")).toHaveLength(2);
    expect(revealsOf(apply(closed, "SHOW_HINT"), "breakfast-pizza")).toEqual(revealsOf(opened, "breakfast-pizza"));
    expect(shopHintBoardFor(apply(closed, "SHOW_HINT"), "breakfast-pizza")).toEqual(shopHintBoardFor(opened, "breakfast-pizza"));
  });
});

describe("hintSession lifecycle (session-only, sticky within one search)", () => {
  it("survives a Free Cooking retry and RESET_PIZZA; a fresh round closes the sheet", () => {
    const revealed = apply(freeCookDex2(), "SHOW_HINT", "NEXT", "NEXT");
    const reset = gameReducer(revealed, { type: "RESET_PIZZA" });
    expect(reset.hintSession).toEqual(revealed.hintSession);
    const retry = gameReducer(revealed, { type: "START_FREE_COOK" });
    expect(retry.hintSheetOpen).toBe(false);
    expect(retry.hintSession).toEqual(revealed.hintSession);
    expect(apply(retry, "SHOW_HINT").hintSession).toEqual(revealed.hintSession);
  });

  it("once the target is discovered, the next SHOW_HINT moves to the new target at H0", () => {
    const revealed = apply(freeCookDex2(), "SHOW_HINT", "NEXT", "NEXT", "CLOSE_HINT");
    const found: GameState = {
      ...gameReducer(revealed, { type: "START_FREE_COOK" }),
      dex: discover(["margherita", "bismarck", "breakfast-pizza"]),
    };
    const next = apply(found, "SHOW_HINT");
    expect(next.hintSession?.targetId).not.toBe("breakfast-pizza");
    expect(next.hintSession?.revealedIndex ?? 0).toBe(0);
  });

  it("no DISCOVERABLE recipe: the sheet opens on an empty state with no session", () => {
    const owned = [...STARTER_INGREDIENT_IDS, "egg"];
    const dex = discover(["margherita"]);
    const start = gameReducer(createInitialGameState(dex, owned, 0, { egg: 0 }, [], ["egg"]), { type: "START_FREE_COOK" });
    const s = apply(start, "SHOW_HINT");
    expect(s.hintSheetOpen).toBe(true);
    expect(s.hintSession).toBeNull();
    expect(hintSheetView(s)).toEqual({ kind: "REFILL" });
  });

  it("the initial state has no session and a closed sheet", () => {
    const s = createInitialGameState();
    expect(s.hintSession).toBeNull();
    expect(s.hintSheetOpen).toBe(false);
  });
});

describe("Dex 0 onboarding through the reducer", () => {
  it("the first SHOW_HINT opens at H0 and three reveals are free research-point hints on Margherita", () => {
    const opened = apply(freeCookDex0(), "SHOW_HINT");
    expect(opened.hintSession).toEqual({ targetId: "margherita", revealedIndex: 0 });
    let s = opened;
    for (let i = 1; i <= 3; i += 1) {
      expect(shopHintBoardFor(s, "margherita")!.free, `${i}`).toBe(true);
      s = apply(s, "NEXT");
      expect(revealsOf(s, "margherita"), `${i}`).toHaveLength(i);
    }
    expect(researchPointBalanceOf(s.shop)).toBe(researchPointBalanceOf(opened.shop));
    expect(s.pitzBalance).toBe(opened.pitzBalance);
    expect(s.hintSession).toEqual(opened.hintSession);
  });

  it("failed tries still escalate the sheet (larger of automatic and manual)", () => {
    const s = apply({ ...freeCookDex0(), preDiscoveryFreeCookAttempts: 3 }, "SHOW_HINT");
    const view = hintSheetView(s);
    expect(view).toEqual({ kind: "TARGET" });
  });
});

describe("229-D: SHOW_HINT with a Dex pin (App: START_FREE_COOK then SHOW_HINT)", () => {
  it("pins a DISCOVERABLE recipe inside a Free Cooking round; the round itself stays Free Cooking (LK-8)", () => {
    const s = apply(freeCookDex2(), "CLOSE_HINT");
    const pinned = gameReducer(s, { type: "SHOW_HINT", pinnedRecipeId: "breakfast-pizza" });
    expect(pinned.hintSession).toEqual({ targetId: "breakfast-pizza", revealedIndex: 0, fromDex: true });
    expect(pinned.freeCook).toBe(true);
    expect(pinned.recipe.id).toBe(s.recipe.id); // still the free-cook sentinel, never the pinned recipe
    expect(pinned.order).toBe(s.order);
  });

  it("an undiscoverable pin (KBMM / UNKNOWN / stale) never becomes the target", () => {
    for (const bad of ["funghi", "hawaiian", "bismarck", "x"]) {
      expect(gameReducer(freeCookDex2(), { type: "SHOW_HINT", pinnedRecipeId: bad }).hintSession?.targetId).toBe("breakfast-pizza");
    }
  });

  it("outside a Free Cooking PREPARE the pin is ignored like any SHOW_HINT", () => {
    const guided = gameReducer(createInitialGameState(discover(["margherita"]), STARTER_INGREDIENT_IDS), { type: "BEGIN_PREPARE" });
    const after = gameReducer(guided, { type: "SHOW_HINT", pinnedRecipeId: "bismarck" });
    expect(after.hintSheetOpen).toBe(false);
    expect(after.hintSession).toBeNull();
  });
});
