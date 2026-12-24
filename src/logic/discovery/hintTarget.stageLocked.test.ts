import { describe, expect, it } from "vitest";
import { shopPoolState } from "../../state/testSupport/shopResearch";
import { menuDevTargetView } from "../../state/menuDevTargetView";
import { selectHintTarget } from "./hintTarget";

/**
 * メニュー開発の案内文を実際の詰まり理由に合わせる: 未発見のレシピがすべて称号（段階）ロックの先にあるとき、
 * 「材料を買おう / 補充しよう」ではなく「称号ロック」を出す。開いた段階に材料不足のレシピがあれば、そちらが律速。
 */
describe("empty guidance names the real blocker", () => {
  it("every open-stage recipe developed, the rest behind the title line -> STAGE_LOCKED (not 'buy materials')", () => {
    const state = shopPoolState(0, 0);
    expect(selectHintTarget(state)).toEqual({ kind: "STAGE_LOCKED" });
    const view = menuDevTargetView({ ...state, freeCook: true });
    expect(view?.status).toEqual({ kind: "EMPTY", emptyKind: "STAGE_LOCKED" });
  });

  it("an open-stage recipe short of stock stays REFILL even though higher stages are locked", () => {
    const state = shopPoolState(1, 0);
    const dry = { ...state, inventory: Object.fromEntries(Object.keys(state.inventory).map((id) => [id, 0])) };
    const result = selectHintTarget(dry);
    expect(result.kind).not.toBe("STAGE_LOCKED");
    expect(["REFILL", "SHOP_NEW"]).toContain(result.kind);
  });

  it("an open-stage recipe that can be developed now is a TARGET, never a lock message", () => {
    expect(selectHintTarget(shopPoolState(1, 0)).kind).toBe("TARGET");
  });
});
