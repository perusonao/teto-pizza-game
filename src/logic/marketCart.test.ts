import { describe, expect, it } from "vitest";
import { INGREDIENTS, STARTER_INGREDIENT_IDS, getIngredient } from "../data/ingredients";
import { DEFAULT_SHOP_GROWTH_SAVE } from "../state/save/shopGrowthSave";
import { starterPackUnits, starterStockOf } from "../state/starterPantry";
import {
  MARKET_CART_MAX_PACKS_PER_LINE,
  applyMarketCart,
  cartForShortages,
  marketCartTotal,
  marketOfferView,
  normalizeMarketCart,
  type MarketContext,
} from "./marketCart";
import { materialOffer } from "./materialShop";

const finite = INGREDIENTS.filter((i) => materialOffer(i) !== null);
const newOne = finite[0];
const ownedOne = finite[1];
const newOffer = materialOffer(newOne)!;
const ownedOffer = materialOffer(ownedOne)!;

const ctx: MarketContext = {
  ownedIngredientIds: [...STARTER_INGREDIENT_IDS, ownedOne.id],
  unlockedForShopIngredientIds: [newOne.id, ownedOne.id],
  starterForSale: true,
};
const base = { ...ctx, inventory: { [ownedOne.id]: 3 }, shopGrowth: DEFAULT_SHOP_GROWTH_SAVE, pitzBalance: 1000 };

describe("marketOfferView", () => {
  it("classifies FIRST / REFILL / STARTER and hides starters unless for sale", () => {
    expect(marketOfferView(newOne, ctx)?.kind).toBe("FIRST");
    expect(marketOfferView(newOne, ctx)?.maxPacks).toBe(1);
    expect(marketOfferView(ownedOne, ctx)?.kind).toBe("REFILL");
    expect(marketOfferView(getIngredient("mozzarella")!, ctx)).toMatchObject({ kind: "STARTER", unitPrice: 30 });
    expect(marketOfferView(getIngredient("mozzarella")!, { ...ctx, starterForSale: false })).toBeNull();
    const locked = finite.find((i) => !ctx.unlockedForShopIngredientIds.includes(i.id) && i.id !== ownedOne.id)!;
    expect(marketOfferView(locked, ctx)).toBeNull();
  });
});

describe("normalizeMarketCart / marketCartTotal", () => {
  it("drops unknown / unbuyable / non-positive lines and clamps to maxPacks", () => {
    const lines = normalizeMarketCart(
      { [newOne.id]: 4, [ownedOne.id]: 99, nope: 2, mozzarella: 0, basil: Number.NaN },
      ctx,
    );
    expect(lines).toEqual([
      { ingredientId: newOne.id, packs: 1 },
      { ingredientId: ownedOne.id, packs: MARKET_CART_MAX_PACKS_PER_LINE },
    ]);
    expect(marketCartTotal({ [newOne.id]: 1, [ownedOne.id]: 2, mozzarella: 1 }, ctx)).toBe(
      newOffer.packPrice + 2 * ownedOffer.refillPrice + 30,
    );
  });
  it("cartForShortages puts one pack of each buyable shortage in the cart (Q-7b)", () => {
    expect(cartForShortages([newOne.id, "mozzarella", "unknown"], ctx)).toEqual({ [newOne.id]: 1, mozzarella: 1 });
  });
});

describe("applyMarketCart is one all-or-nothing transaction", () => {
  it("buys first pack + refills + starter packs together", () => {
    const r = applyMarketCart({
      ...base,
      lines: [
        { ingredientId: newOne.id, packs: 1 },
        { ingredientId: ownedOne.id, packs: 2 },
        { ingredientId: "mozzarella", packs: 1 },
      ],
    });
    expect(r.success).toBe(true);
    if (!r.success) return;
    const spent = newOffer.packPrice + 2 * ownedOffer.refillPrice + 30;
    expect(r.spent).toBe(spent);
    expect(r.nextPitzBalance).toBe(1000 - spent);
    expect(r.nextOwnedIngredientIds).toContain(newOne.id);
    expect(r.nextInventory[newOne.id]).toBe(newOffer.packQuantity);
    expect(r.nextInventory[ownedOne.id]).toBe(3 + 2 * ownedOffer.packQuantity);
    expect(starterStockOf(r.nextShopGrowth, "mozzarella")).toBe(starterPackUnits("mozzarella"));
    expect(r.nextInventory).not.toHaveProperty("mozzarella");
  });

  it("fails closed when the total is not affordable — nothing is partially applied", () => {
    const r = applyMarketCart({
      ...base,
      pitzBalance: newOffer.packPrice + 29,
      lines: [
        { ingredientId: newOne.id, packs: 1 },
        { ingredientId: "mozzarella", packs: 1 },
      ],
    });
    expect(r).toEqual({ success: false, reason: "INSUFFICIENT_FUNDS" });
  });

  it("rejects an empty / fully-invalid cart", () => {
    expect(applyMarketCart({ ...base, lines: [] })).toEqual({ success: false, reason: "EMPTY" });
    expect(applyMarketCart({ ...base, lines: [{ ingredientId: "nope", packs: 1 }] })).toEqual({ success: false, reason: "EMPTY" });
  });

  it("starters cannot be bought when not for sale (flag OFF)", () => {
    expect(
      applyMarketCart({ ...base, starterForSale: false, lines: [{ ingredientId: "mozzarella", packs: 1 }] }),
    ).toEqual({ success: false, reason: "EMPTY" });
  });

  it("ignores non-finite, negative, or sub-1 pack lines instead of poisoning valid lines for the same ingredient", () => {
    const r = applyMarketCart({
      ...base,
      lines: [
        { ingredientId: ownedOne.id, packs: 2 },
        { ingredientId: ownedOne.id, packs: Number.NaN },
        { ingredientId: ownedOne.id, packs: Number.POSITIVE_INFINITY },
        { ingredientId: ownedOne.id, packs: -2 },
        { ingredientId: ownedOne.id, packs: 0.5 },
      ],
    });
    expect(r.success).toBe(true);
    if (!r.success) return;
    expect(r.lines).toEqual([{ ingredientId: ownedOne.id, packs: 2 }]);
    expect(r.spent).toBe(2 * ownedOffer.refillPrice);
    expect(r.nextInventory[ownedOne.id]).toBe(3 + 2 * ownedOffer.packQuantity);
  });

  it("ignores Object.prototype keys like toString or __proto__ without corrupting cart accumulation", () => {
    const r = applyMarketCart({
      ...base,
      lines: [
        { ingredientId: "toString", packs: 1 },
        { ingredientId: "constructor", packs: 1 },
        { ingredientId: "__proto__", packs: 1 },
        { ingredientId: ownedOne.id, packs: 1 },
      ],
    });
    expect(r.success).toBe(true);
    if (!r.success) return;
    expect(r.lines).toEqual([{ ingredientId: ownedOne.id, packs: 1 }]);
  });
});
