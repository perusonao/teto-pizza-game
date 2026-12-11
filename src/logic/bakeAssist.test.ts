import { describe, expect, it } from "vitest";
import { isFirstOrderBakeAssist, isInBakeWindow } from "./bakeAssist";
import { EMPTY_DEX, registerScoreToDex } from "../state/dex";
import type { RoundKind } from "../state/roundKind";

describe("first-pizza bake assist: which round gets it", () => {
  const margherita = { id: "margherita" };
  const served = registerScoreToDex(EMPTY_DEX, "margherita", {
    total: 70,
    stars: 3,
    matchScore: 80,
    ingredientScore: 80,
    placementScore: 80,
    bakeScore: 80,
  }).dex;

  it("the guided Margherita of a save that has not served one yet", () => {
    expect(isFirstOrderBakeAssist({ roundKind: "GUIDED", recipe: margherita, dex: EMPTY_DEX })).toBe(true);
  });

  it("never again once a Margherita has been served", () => {
    expect(isFirstOrderBakeAssist({ roundKind: "GUIDED", recipe: margherita, dex: served })).toBe(false);
  });

  it("never in any other kind of round, or for another recipe", () => {
    for (const roundKind of ["PRACTICE", "LUNCH_RUSH", "DINNER", "FREE_COOK"] as RoundKind[]) {
      expect(isFirstOrderBakeAssist({ roundKind, recipe: margherita, dex: EMPTY_DEX })).toBe(false);
    }
    expect(isFirstOrderBakeAssist({ roundKind: "GUIDED", recipe: { id: "marinara" }, dex: EMPTY_DEX })).toBe(false);
  });

  it("the window is inclusive at both edges", () => {
    expect(isInBakeWindow(40, 40, 60)).toBe(true);
    expect(isInBakeWindow(60, 40, 60)).toBe(true);
    expect(isInBakeWindow(39.9, 40, 60)).toBe(false);
    expect(isInBakeWindow(60.1, 40, 60)).toBe(false);
  });
});
