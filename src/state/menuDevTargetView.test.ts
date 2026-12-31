import { describe, expect, it } from "vitest";

import { STARTER_INGREDIENT_IDS } from "../data/ingredients";
import { RECIPES } from "../data/recipes";
import { EMPTY_SHOP_PROGRESS, type ShopProgressState } from "../logic/progression/shopProgress";
import { createInitialGameState, gameReducer, type GameAction, type GameState } from "./gameReducer";
import { menuDevConditionChips, menuDevTargetView } from "./menuDevTargetView";
import { discoveredDex } from "./testSupport/guidedRound";

const act = (s: GameState, ...actions: GameAction[]) => actions.reduce(gameReducer, s);

function shopState(options: {
  discovered?: readonly string[];
  extraOwned?: readonly string[];
  inventory?: Record<string, number>;
  shop?: Partial<ShopProgressState>;
}): GameState {
  const owned = [...STARTER_INGREDIENT_IDS, ...(options.extraOwned ?? [])];
  const base = createInitialGameState(
    discoveredDex(options.discovered ?? []),
    owned,
    300,
    options.inventory ?? Object.fromEntries((options.extraOwned ?? []).map((id) => [id, 10])),
    [],
    options.extraOwned ?? [],
    {},
    {},
    undefined,
    [],
    {},
    { ...EMPTY_SHOP_PROGRESS, ...options.shop },
  );
  return base;
}

describe("menuDevTargetView (Issue #967 + #900, shop model)", () => {
  it("returns null outside freeCook rounds", () => {
    const s = shopState({ discovered: ["margherita"] });
    const guided = act(s, { type: "SELECT_RECIPE", recipeId: "margherita" });
    expect(menuDevTargetView(guided)).toBeNull();
  });

  it("fresh save (Dex 0, starter-only): resolves single starter candidate with ？？？ title and no selection blocker", () => {
    const s = act(shopState({}), { type: "START_FREE_COOK" });
    const view = menuDevTargetView(s);
    expect(view).not.toBeNull();
    expect(view!.requiresSelection).toBe(false);
    expect(view!.canChangeTarget).toBe(false);
    expect(view!.researchPointBalance).toBe(0);
    expect(view!.status).toMatchObject({
      kind: "TARGET",
      targetLabelJa: "？？？",
      chips: [],
      stockShortage: false,
    });
  });

  it("single cookable Research Entry with revealed hints: shows anonymous label, condition chips, and RP balance", () => {
    const base = shopState({
      discovered: ["margherita"],
      extraOwned: ["mushroom"],
      shop: {
        reputation: 15,
        researchPointsEarned: 5,
        researchPointsSpent: 2,
        hintRevealsByRecipe: { funghi: ["shape", "sauce"] },
      },
    });
    const s = act(base, { type: "START_FREE_COOK", researchTargetId: "funghi" });
    const view = menuDevTargetView(s)!;
    expect(view.requiresSelection).toBe(false);
    expect(view.canChangeTarget).toBe(false);
    expect(view.researchPointBalance).toBe(3);
    expect(view.status.kind).toBe("TARGET");
    if (view.status.kind === "TARGET") {
      expect(view.status.targetLabelJa).toBe("？？？ピザ（マッシュルーム）");
      expect(view.status.chips.map((c) => c.labelJa)).toEqual([
        "生地：まる型",
        "ソース：トマトソース",
        "マッシュルーム",
      ]);
      expect(view.status.stockShortage).toBe(false);
    }
  });

  it("Issue #900: 2+ cookable Research Entries without a target sets requiresSelection=true and lists anonymous options", () => {
    const base = shopState({
      discovered: ["margherita"],
      extraOwned: ["mushroom", "egg"],
      shop: {
        reputation: 15,
        researchPointsEarned: 4,
        hintRevealsByRecipe: { funghi: ["sauce"] },
      },
    });
    const s = act(base, { type: "START_FREE_COOK" });
    const view = menuDevTargetView(s)!;
    expect(view.requiresSelection).toBe(true);
    expect(view.status).toEqual({ kind: "NEEDS_SELECTION" });
    expect(view.pickerOptions).toHaveLength(2);
    expect(view.pickerOptions.map((o) => o.labelJa)).toEqual([
      "？？？ピザ（マッシュルーム）",
      "？？？ピザ（たまご）",
    ]);
    // Anti-spoiler: no undiscovered recipe names anywhere in display strings
    const serialized = JSON.stringify(
      view.pickerOptions.map(({ labelJa, chips, maskedDescription }) => ({ labelJa, chips, maskedDescription })),
    );
    for (const r of RECIPES.filter((x) => x.id !== "margherita")) {
      expect(serialized).not.toContain(r.nameJa);
    }
  });

  it("SELECT_RESEARCH_TARGET selects and switches targets during PREPARE without resetting pizza", () => {
    const base = shopState({
      discovered: ["margherita"],
      extraOwned: ["mushroom", "egg"],
      shop: { reputation: 15, researchPointsEarned: 4 },
    });
    const started = act(base, { type: "START_FREE_COOK" });
    const selected = act(started, { type: "SELECT_RESEARCH_TARGET", recipeId: "bismarck" });
    expect(selected.researchTargetId).toBe("bismarck");
    expect(selected.researchTargetValidAtStart).toBe(true);

    const view = menuDevTargetView(selected)!;
    expect(view.requiresSelection).toBe(false);
    expect(view.canChangeTarget).toBe(true);
    expect(view.status.kind === "TARGET" && view.status.targetLabelJa).toBe("？？？ピザ（たまご）");

    // Switch target to funghi mid-PREPARE
    const switched = act(selected, { type: "SELECT_RESEARCH_TARGET", recipeId: "funghi" });
    expect(switched.researchTargetId).toBe("funghi");
    expect(switched.researchTargetValidAtStart).toBe(true);
    expect(switched.makingStep).toBe(selected.makingStep);

    // Invalid recipeId is rejected (no-op)
    expect(act(switched, { type: "SELECT_RESEARCH_TARGET", recipeId: "margherita" })).toBe(switched);
    expect(act(switched, { type: "SELECT_RESEARCH_TARGET", recipeId: "no-such-recipe" })).toBe(switched);
  });

  it("last-stock retry (no other cookable entry): shows retained target with stockShortage=true and does not block", () => {
    const base = shopState({
      discovered: ["margherita"],
      extraOwned: ["mushroom"],
      inventory: { mushroom: 1 },
      shop: { reputation: 15 },
    });
    const started = act(base, { type: "START_FREE_COOK", researchTargetId: "funghi" });
    // Simulate stock reaching 0 and retrying
    const retried = act({ ...started, inventory: { mushroom: 0 } }, { type: "RETRY_SAME_RECIPE" });
    const view = menuDevTargetView(retried)!;
    expect(view.requiresSelection).toBe(false);
    expect(view.status.kind).toBe("TARGET");
    if (view.status.kind === "TARGET") {
      expect(view.status.targetLabelJa).toBe("？？？ピザ（マッシュルーム）");
      expect(view.status.stockShortage).toBe(true);
    }
  });

  it("no cookable targets (all owned recipes discovered, new shop materials needed): returns EMPTY SHOP_NEW", () => {
    const base = shopState({
      discovered: ["margherita"],
      extraOwned: [],
      shop: { reputation: 0, researchPointsEarned: 2 },
    });
    const s = act(base, { type: "START_FREE_COOK" });
    const view = menuDevTargetView(s)!;
    expect(view.requiresSelection).toBe(false);
    expect(view.status).toEqual({ kind: "EMPTY", emptyKind: "SHOP_NEW" });
    expect(view.researchPointBalance).toBe(2);
  });

  it("Issue #1134: emits UiIconName values (dough / ban / flame / count) for non-ingredient condition chips", () => {
    const chips = menuDevConditionChips({
      recipeId: "test-recipe",
      stage: 1,
      anyRevealed: true,
      complete: false,
      shape: "round",
      sauceIds: [],
      method: { dough: "standard", lateCount: 0, searCount: 0 },
      slots: [{ ingredientId: null, count: 2, late: false, sear: false, carriedOver: false }],
      countRevealed: true,
      totalKinds: 1,
      forSale: [],
      price: 1,
      free: false,
      balance: 0,
      affordable: false,
    });
    expect(chips.map((c) => ({ kind: c.kind, icon: c.icon }))).toEqual([
      { kind: "SHAPE", icon: "dough" },
      { kind: "SAUCE", icon: "ban" },
      { kind: "METHOD", icon: "flame" },
      { kind: "COUNT", icon: "count" },
    ]);
  });

  it("Issue #1433: keeps stock-0 research candidates in pickerOptions with stockShortage=true instead of hiding them", () => {
    const base = shopState({
      discovered: ["margherita"],
      extraOwned: ["mushroom", "egg"],
      inventory: { mushroom: 0, egg: 10 },
      shop: { reputation: 15, researchPointsEarned: 4 },
    });
    const s = act(base, { type: "START_FREE_COOK" });
    const view = menuDevTargetView(s)!;
    expect(view.pickerOptions).toHaveLength(2);
    expect(view.pickerOptions.map((o) => ({ labelJa: o.labelJa, stockShortage: o.stockShortage }))).toEqual([
      { labelJa: "？？？ピザ（マッシュルーム）", stockShortage: true },
      { labelJa: "？？？ピザ（たまご）", stockShortage: false },
    ]);
    // Because egg is still cookable, target selection or target switching remains available
    expect(view.canChangeTarget || view.requiresSelection).toBe(true);
  });

  it("Issue #1433: does not trap player in mandatory picker when all research candidates have 0 stock", () => {
    const base = shopState({
      discovered: ["margherita"],
      extraOwned: ["mushroom", "egg"],
      inventory: { mushroom: 0, egg: 0 },
      shop: { reputation: 15 },
    });
    const s = act(base, { type: "START_FREE_COOK" });
    const view = menuDevTargetView(s)!;
    expect(view.requiresSelection).toBe(false);
    expect(view.pickerOptions).toHaveLength(2);
    expect(view.pickerOptions.every((o) => o.stockShortage)).toBe(true);
  });
});
