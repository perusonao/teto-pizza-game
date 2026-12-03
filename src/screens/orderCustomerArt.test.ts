import { describe, expect, it } from "vitest";
import { ORDER_CUSTOMERS } from "../data/orderCustomers";
import { ORDER_CUSTOMER_PORTRAITS, orderCustomerArtFor } from "./orderCustomerArt";

describe("orderCustomerArtFor", () => {
  it("10 人全員に src/assets/characters/ の顔アセットがある", () => {
    for (const c of ORDER_CUSTOMERS) {
      expect(ORDER_CUSTOMER_PORTRAITS[c.key], c.key).toEqual(expect.stringContaining(`customer-${c.key}`));
    }
  });

  it("Issue #980: レシピ固定で顔と名前が決まる（同じレシピは常に同じ客）", () => {
    expect(orderCustomerArtFor("margherita")).toMatchObject({ key: "fumi", nameJa: "フミさん" });
    expect(orderCustomerArtFor("pescatore")).toMatchObject({ key: "marco", nameJa: "マルコ" });
    expect(orderCustomerArtFor("porcini-pizza")).toMatchObject({ key: "gen", nameJa: "ゲンさん" });
    expect(orderCustomerArtFor("ikura-salmon-pizza")).toMatchObject({ key: "akari", nameJa: "アカリ" });
    expect(orderCustomerArtFor("bambino")).toEqual(orderCustomerArtFor("bambino"));
  });
});
