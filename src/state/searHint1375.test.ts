import { describe, expect, it } from "vitest";
import { gameReducer, type GameState } from "./gameReducer";
import { createGuidedInitialState } from "./testSupport/guidedRound";
import { DEFAULT_READY_HINT } from "../data/hints";
import { searBurntHint, searNeededHint, searShallowHint } from "./searNotice";

/** Issue #1375: the TOPPING line must not say "焼く！" while the sear gate would refuse the pizza. */
function atToppingWithSausage(): GameState {
  const confirm = (s: GameState) => gameReducer(s, { type: "CONFIRM_MAKING_STEP" });
  let s = createGuidedInitialState("salsiccia");
  // The fixture leaves `roundKind` at FREE_COOK; this is the recipe-first round the player orders.
  s = { ...gameReducer(s, { type: "BEGIN_PREPARE" }), roundKind: "GUIDED" };
  s = gameReducer(s, { type: "COMMIT_DOUGH_STRETCH", shape: { radii: Array(8).fill(48) } as never });
  s = confirm(confirm(confirm(s)));
  expect([s.roundKind, s.makingStep]).toEqual(["GUIDED", "TOPPING"]);
  for (const [x, y] of [[40, 50], [60, 50], [50, 30]]) s = gameReducer(s, { type: "PLACE_TOPPING", ingredientId: "sausage", x, y });
  return s;
}
const sear = (s: GameState, amount: number) => gameReducer(s, { type: "SEAR_INGREDIENT", ingredientId: "sausage", amount, replace: true });

describe("Issue #1375: sear hint on the order card", () => {
  it("unseared asks to sear; the line follows every sear and reset", () => {
    const s = atToppingWithSausage();
    expect(s.hint?.textJa).toBe(searNeededHint("ソーセージ"));
    expect(sear(s, 0.2).hint?.textJa).toBe(searShallowHint("ソーセージ"));
    expect(sear(s, 0.3).hint?.textJa).toBe(DEFAULT_READY_HINT);
    expect(sear(s, 0.89).hint?.textJa).toBe(DEFAULT_READY_HINT);
    expect(sear(s, 0.9).hint?.textJa).toBe(searBurntHint("ソーセージ"));
    expect(sear(sear(s, 0.5), 0).hint?.textJa).toBe(searNeededHint("ソーセージ"));
  });

  it("the explicit ヒント line says the same thing", () => {
    expect(gameReducer(atToppingWithSausage(), { type: "SHOW_HINT" }).hint?.textJa).toBe(searNeededHint("ソーセージ"));
  });

  it("a round without the sear gate (Lunch Rush) is never told to sear", () => {
    const s = { ...atToppingWithSausage(), roundKind: "LUNCH_RUSH" as const };
    expect(gameReducer(s, { type: "SHOW_HINT" }).hint?.textJa).toBe(DEFAULT_READY_HINT);
  });
});
