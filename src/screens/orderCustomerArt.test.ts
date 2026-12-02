import { describe, expect, it } from "vitest";
import { ORDER_CUSTOMER_ARTS, orderCustomerArtFor } from "./orderCustomerArt";

describe("orderCustomerArtFor", () => {
  it("公式 10 人アセットをすべて持ち、board-1..10 で重複なく 1 周する", () => {
    expect(ORDER_CUSTOMER_ARTS).toHaveLength(10);
    const keys = Array.from({ length: 10 }, (_, i) => orderCustomerArtFor(`board-${i + 1}`).key);
    expect(new Set(keys).size).toBe(10);
    expect(orderCustomerArtFor("board-11").key).toBe(orderCustomerArtFor("board-1").key);
  });

  it("同じ orderId には常に同じお客さんを返し、任意文字列でも落ちない", () => {
    expect(orderCustomerArtFor("board-3")).toBe(orderCustomerArtFor("board-3"));
    const fallback = orderCustomerArtFor("custom-order-id");
    expect(ORDER_CUSTOMER_ARTS).toContain(fallback);
    expect(orderCustomerArtFor("custom-order-id")).toBe(fallback);
  });
});
