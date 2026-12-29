import { describe, expect, it } from "vitest";
import { searOfferedIngredient, type SearOfferInput } from "./searOffer";

function baseInput(overrides: Partial<SearOfferInput> = {}): SearOfferInput {
  return {
    enabled: true,
    phase: "PREPARE",
    makingStep: "TOPPING",
    roundKind: "GUIDED",
    active: true,
    selectedIngredientId: null,
    ownedIngredientIds: ["tomato-sauce", "mozzarella", "sausage", "basil"],
    placedIngredientIds: [],
    ...overrides,
  };
}

describe("searOfferedIngredient", () => {
  it("offers the selected searable ingredient when owned", () => {
    expect(searOfferedIngredient(baseInput({ selectedIngredientId: "sausage" }))).toBe("sausage");
  });

  it("keeps offering the sear button when a searable owned ingredient is already placed on the pizza even if selection is cleared or moved", () => {
    expect(searOfferedIngredient(baseInput({ selectedIngredientId: null, placedIngredientIds: ["sausage"] }))).toBe("sausage");
    expect(searOfferedIngredient(baseInput({ selectedIngredientId: "basil", placedIngredientIds: ["basil", "sausage"] }))).toBe("sausage");
  });

  it("does not offer sear when nothing searable is selected or placed (preserves Free Cooking Anti-Oracle)", () => {
    expect(searOfferedIngredient(baseInput({ roundKind: "FREE_COOK", selectedIngredientId: null, placedIngredientIds: ["basil"] }))).toBeNull();
    expect(searOfferedIngredient(baseInput({ roundKind: "GUIDED", selectedIngredientId: "basil", placedIngredientIds: ["basil"] }))).toBeNull();
  });

  it("still respects roundKind, phase, makingStep, active, enabled, and ownership guards for placed ingredients", () => {
    expect(searOfferedIngredient(baseInput({ roundKind: "LUNCH_RUSH", placedIngredientIds: ["sausage"] }))).toBeNull();
    expect(searOfferedIngredient(baseInput({ roundKind: "DINNER", placedIngredientIds: ["sausage"] }))).toBeNull();
    expect(searOfferedIngredient(baseInput({ makingStep: "CHEESE", placedIngredientIds: ["sausage"] }))).toBeNull();
    expect(searOfferedIngredient(baseInput({ active: false, placedIngredientIds: ["sausage"] }))).toBeNull();
    expect(searOfferedIngredient(baseInput({ enabled: false, placedIngredientIds: ["sausage"] }))).toBeNull();
    expect(searOfferedIngredient(baseInput({ ownedIngredientIds: ["tomato-sauce"], placedIngredientIds: ["sausage"] }))).toBeNull();
  });
});
