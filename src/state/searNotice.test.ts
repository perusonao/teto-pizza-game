import { describe, expect, it } from "vitest";
import { createEmptyPizza, type PizzaState } from "./pizzaState";
import {
  SEAR_METHOD_NOTICE_JA,
  SEAR_OVERSEARED_NOTICE_JA,
  SEAR_UNDERSEARED_NOTICE_JA,
  SEAR_UNSEARED_NOTICE_JA,
  searNoticeJa,
} from "./searNotice";

function pizzaWithToppings(ids: readonly string[], searedLook?: Readonly<Record<string, number>>): PizzaState {
  return {
    ...createEmptyPizza(),
    sauceIds: ["tomato-sauce"],
    toppings: ids.map((ingredientId, i) => ({ id: `t-${i}`, ingredientId, x: 40 + i * 5, y: 50 })),
    ...(searedLook ? { searedLook } : {}),
  };
}

describe("searNoticeJa (Issue #941 cooking-method feedback)", () => {
  it("returns null when no searable ingredient (sausage) is on the pizza", () => {
    expect(searNoticeJa(null)).toBeNull();
    expect(searNoticeJa(undefined)).toBeNull();
    expect(searNoticeJa(pizzaWithToppings(["mozzarella", "basil"]))).toBeNull();
    expect(searNoticeJa(pizzaWithToppings(["mozzarella", "basil"]), { sausage: 0.5 })).toBeNull();
  });

  it("gives distinct, actionable clues for unseared, underseared, overseared, and in-window seared sausage", () => {
    const p = pizzaWithToppings(["mozzarella", "sausage"]);
    expect(searNoticeJa(p)).toBe(SEAR_UNSEARED_NOTICE_JA);
    expect(searNoticeJa(p, { sausage: 0 })).toBe(SEAR_UNSEARED_NOTICE_JA);
    expect(searNoticeJa(p, { sausage: 0.2 })).toBe(SEAR_UNDERSEARED_NOTICE_JA);
    expect(searNoticeJa(p, { sausage: 0.95 })).toBe(SEAR_OVERSEARED_NOTICE_JA);
    expect(searNoticeJa(p, { sausage: 0.5 })).toBe(SEAR_METHOD_NOTICE_JA);
  });

  it("names no recipe, count, distance, or near-miss wording (Anti-Oracle)", () => {
    for (const copy of [SEAR_UNSEARED_NOTICE_JA, SEAR_UNDERSEARED_NOTICE_JA, SEAR_OVERSEARED_NOTICE_JA, SEAR_METHOD_NOTICE_JA]) {
      expect(copy).not.toMatch(/サルシッチャ|ソーセージ|あと少し|\d|[０-９]|レシピ|正解/);
    }
  });
});
