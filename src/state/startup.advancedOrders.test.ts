import { describe, expect, it } from "vitest";

// 上級注文 1.0 PR-2: 起動時に上級の状態を持つのはフラグ ON のときだけ（OFF = 現行挙動）。
import { startupAdvancedOrders } from "./startup";
import { EMPTY_ADVANCED_ORDERS_SAVE, type AdvancedOrdersSaveState } from "./save/advancedOrdersSave";

const stored: AdvancedOrdersSaveState = { ...EMPTY_ADVANCED_ORDERS_SAVE, onBoard: [{ orderId: "board-3", kind: "MEMORY" }] };

describe("startupAdvancedOrders", () => {
  it("フラグ OFF: 保存値があっても持たない", () => {
    expect(startupAdvancedOrders(stored, "ok" as never, false)).toBeUndefined();
    expect(startupAdvancedOrders(undefined, "absent" as never, false)).toBeUndefined();
  });
  it("フラグ ON: 保存値、無ければ空の状態", () => {
    expect(startupAdvancedOrders(stored, "ok" as never, true)).toBe(stored);
    expect(startupAdvancedOrders(undefined, "absent" as never, true)).toBe(EMPTY_ADVANCED_ORDERS_SAVE);
  });
  it("新しいビルドの値（newer-version）は上書きしない = 持たない", () => {
    expect(startupAdvancedOrders(undefined, "newer-version", true)).toBeUndefined();
  });
});
