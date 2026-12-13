import { describe, expect, it } from "vitest";
import { getIngredient, STARTER_INGREDIENT_IDS } from "../data/ingredients";
import { getRecipe } from "../data/recipes";
import { trayStockDisplay } from "../logic/trayStockDisplay";
import { getDinnerMission } from "../mission/dinner/dinnerMission";
import { dinnerStartBlock } from "../mission/dinner/dinnerRun";
import { EMPTY_DEX, registerScoreToDex } from "./dex";
import { canPlaceIngredient, EMPTY_INVENTORY, hasStock, remainingStock } from "./inventory";
import { isOrderExecutable, orderBoardCardView, orderFeasibility, type OrderBoardInputs } from "./orderBoard";
import { createEmptyPizza } from "./pizzaState";
import { recipeStockShortage } from "./recipeDiscoveryState";
import { recipeSetStockShortage } from "./recipeSetFeasibility";
import type { RoundKind } from "./roundKind";
import {
  DEFAULT_SHOP_GROWTH_SAVE,
  mergeShopGrowthSave,
  readShopGrowthSave,
  serializeShopGrowthSave,
  type ShopGrowthSaveState,
} from "./save/shopGrowthSave";
import { SHOP_SCALE_ENABLED } from "./shopScaleFlag";
import {
  activeStarterStockForRound,
  applyStarterAutoRefill,
  applyStarterInitialGrant,
  consumeStarterLedger,
  formatStarterRefillCountdownJa,
  jstRefillSlot,
  msUntilNextStarterRefill,
  nextStarterRefillAtMs,
  purchaseStarterPack,
  roundConsumesStarters,
  STARTER_INITIAL_GRANT_ID,
  STARTER_PACK_PRICE_PITZ,
  STARTER_REFILL_CLOCK_SKEW_SLOTS,
  STARTER_REFILL_INTERVAL_HOURS,
  STARTER_REFILL_INTERVAL_MS,
  starterPackUnits,
  starterRefillWaitView,
  starterStockMapOf,
  starterStockOf,
} from "./starterPantry";

/** Helper: epoch ms for a JST wall-clock time (Asia/Tokyo, fixed UTC+9). */
function jstMs(year: number, month: number, day: number, hour: number, minute = 0, second = 0): number {
  return Date.UTC(year, month - 1, day, hour - 9, minute, second);
}

const MARGHERITA = getRecipe("margherita")!;
const TOMATO_SAUCE = getIngredient("tomato-sauce")!;
const MOZZARELLA = getIngredient("mozzarella")!;
const BASIL = getIngredient("basil")!;

const SAMPLE_SCORE = {
  matchScore: 90,
  ingredientScore: 90,
  placementScore: 90,
  bakeScore: 90,
  total: 90,
  stars: 4 as const,
};

const MARGHERITA_DEX = registerScoreToDex(EMPTY_DEX, "margherita", SAMPLE_SCORE).dex;

describe("P1 feature flag & mode rules (Q-10b / F-7a / C-3)", () => {
  it("has SHOP_SCALE_ENABLED ON in production (Owner decision 2026-12-13, after P1-P4)", () => {
    expect(SHOP_SCALE_ENABLED).toBe(true);
  });

  it("consumes starters ONLY in GUIDED and DINNER when enabled; PRACTICE / FREE_COOK / LUNCH_RUSH stay unlimited", () => {
    const modes: RoundKind[] = ["GUIDED", "DINNER", "PRACTICE", "FREE_COOK", "LUNCH_RUSH"];
    for (const mode of modes) {
      expect(roundConsumesStarters(mode, false)).toBe(false);
      expect(activeStarterStockForRound(mode, DEFAULT_SHOP_GROWTH_SAVE, false)).toBeUndefined();
    }
    expect(roundConsumesStarters("GUIDED", true)).toBe(true);
    expect(roundConsumesStarters("DINNER", true)).toBe(true);
    expect(roundConsumesStarters("PRACTICE", true)).toBe(false);
    expect(roundConsumesStarters("FREE_COOK", true)).toBe(false);
    expect(roundConsumesStarters("LUNCH_RUSH", true)).toBe(false);

    expect(activeStarterStockForRound("GUIDED", DEFAULT_SHOP_GROWTH_SAVE, true)).toBeDefined();
    expect(activeStarterStockForRound("DINNER", DEFAULT_SHOP_GROWTH_SAVE, true)).toBeDefined();
    expect(activeStarterStockForRound("PRACTICE", DEFAULT_SHOP_GROWTH_SAVE, true)).toBeUndefined();
    expect(activeStarterStockForRound("FREE_COOK", DEFAULT_SHOP_GROWTH_SAVE, true)).toBeUndefined();
    expect(activeStarterStockForRound("LUNCH_RUSH", DEFAULT_SHOP_GROWTH_SAVE, true)).toBeUndefined();
  });
});

describe("P1-b: initial grant (Q-2b / Q-2c) & market pack purchase (Q-4a)", () => {
  it("grants 1 pack (10 pizzas = 10x k) of each starter once, initializes lastSlot, and is idempotent", () => {
    const now = jstMs(2026, 12, 9, 13, 20);
    const first = applyStarterInitialGrant(DEFAULT_SHOP_GROWTH_SAVE, now);
    expect(first.granted).toBe(true);
    expect(first.appliedSlot).toBe(jstRefillSlot(now));
    expect(first.shopGrowth.grants).toEqual([STARTER_INITIAL_GRANT_ID]);
    expect(first.shopGrowth.starterRefill).toEqual({ lastSlot: jstRefillSlot(now) });
    expect(starterStockOf(first.shopGrowth, "tomato-sauce")).toBe(starterPackUnits("tomato-sauce"));
    expect(starterStockOf(first.shopGrowth, "mozzarella")).toBe(starterPackUnits("mozzarella"));
    expect(starterStockOf(first.shopGrowth, "basil")).toBe(starterPackUnits("basil"));
    // Concrete pack sizes for current catalog: tomato-sauce 10, mozzarella 30, basil 20.
    expect(starterStockMapOf(first.shopGrowth)).toEqual({
      "tomato-sauce": 10,
      mozzarella: 30,
      basil: 20,
    });

    // Second call is an exact no-op (same object reference).
    const second = applyStarterInitialGrant(first.shopGrowth, now + STARTER_REFILL_INTERVAL_MS);
    expect(second.granted).toBe(false);
    expect(second.shopGrowth).toBe(first.shopGrowth);
  });

  it("buys 1 starter pack for 30 Pitz into starterLedger.in and fails closed on insufficient Pitz or non-starter", () => {
    const base = applyStarterInitialGrant(DEFAULT_SHOP_GROWTH_SAVE, jstMs(2026, 12, 9, 12, 0)).shopGrowth;
    expect(STARTER_PACK_PRICE_PITZ).toBe(30);

    const bought = purchaseStarterPack({ ingredient: MOZZARELLA, shopGrowth: base, pitzBalance: 50 });
    expect(bought.success).toBe(true);
    if (bought.success) {
      expect(bought.price).toBe(30);
      expect(bought.quantity).toBe(30);
      expect(bought.nextPitzBalance).toBe(20);
      expect(starterStockOf(bought.nextShopGrowth, "mozzarella")).toBe(60);
    }

    expect(purchaseStarterPack({ ingredient: MOZZARELLA, shopGrowth: base, pitzBalance: 29 })).toEqual({
      success: false,
      reason: "INSUFFICIENT_FUNDS",
    });
    expect(purchaseStarterPack({ ingredient: getIngredient("onion")!, shopGrowth: base, pitzBalance: 100 })).toEqual({
      success: false,
      reason: "NOT_STARTER",
    });
    expect(purchaseStarterPack({ ingredient: MOZZARELLA, shopGrowth: undefined, pitzBalance: 100 })).toEqual({
      success: false,
      reason: "NO_SHOP_GROWTH",
    });
  });
});

describe("P1-b: 3-hour JST auto-refill & clock rules (Q-16a..Q-16d)", () => {
  it("aligns slots strictly to 00/03/06/09/12/15/18/21 JST boundaries and formats countdowns", () => {
    expect(STARTER_REFILL_INTERVAL_HOURS).toBe(3);
    const s00 = jstRefillSlot(jstMs(2026, 12, 9, 0, 0, 0))!;
    const s0259 = jstRefillSlot(jstMs(2026, 12, 9, 2, 59, 59))!;
    const s03 = jstRefillSlot(jstMs(2026, 12, 9, 3, 0, 0))!;
    const s2359 = jstRefillSlot(jstMs(2026, 12, 9, 23, 59, 59))!;
    const sNext00 = jstRefillSlot(jstMs(2026, 12, 10, 0, 0, 0))!;

    expect(s0259).toBe(s00);
    expect(s03).toBe(s00 + 1);
    expect(s2359).toBe(s00 + 7);
    expect(sNext00).toBe(s00 + 8);

    expect(nextStarterRefillAtMs(jstMs(2026, 12, 9, 2, 59, 59))).toBe(jstMs(2026, 12, 9, 3, 0, 0));
    expect(msUntilNextStarterRefill(jstMs(2026, 12, 9, 2, 59, 59))).toBe(1000);
    expect(msUntilNextStarterRefill(jstMs(2026, 12, 9, 3, 0, 0))).toBe(STARTER_REFILL_INTERVAL_MS);

    expect(formatStarterRefillCountdownJa(0)).toBe("まもなく");
    expect(formatStarterRefillCountdownJa(1000)).toBe("あと1分");
    expect(formatStarterRefillCountdownJa(45 * 60_000)).toBe("あと45分");
    expect(formatStarterRefillCountdownJa(2 * 60 * 60_000)).toBe("あと2時間");
    expect(formatStarterRefillCountdownJa((2 * 60 + 15) * 60_000)).toBe("あと2時間15分");
  });

  it("tops up below-cap starters to 1 pack at the next slot and preserves market-bought stock above cap", () => {
    const t0 = jstMs(2026, 12, 9, 12, 10);
    const initial = applyStarterInitialGrant(DEFAULT_SHOP_GROWTH_SAVE, t0).shopGrowth;
    // Buy 1 extra pack of basil (20 -> 40), and consume tomato-sauce (10 -> 4) & mozzarella (30 -> 0).
    const bought = purchaseStarterPack({ ingredient: BASIL, shopGrowth: initial, pitzBalance: 100 });
    expect(bought.success).toBe(true);
    const spent: ShopGrowthSaveState = {
      ...(bought.success ? bought.nextShopGrowth : initial),
      starterLedger: {
        ...(bought.success ? bought.nextShopGrowth.starterLedger : initial.starterLedger),
        "tomato-sauce": { in: 10, out: 6 },
        mozzarella: { in: 30, out: 30 },
      },
    };

    // Still in the same 12:00-15:00 slot -> no refill.
    const sameSlot = applyStarterAutoRefill(spent, jstMs(2026, 12, 9, 14, 59, 59));
    expect(sameSlot.refilled).toBe(false);
    expect(sameSlot.shopGrowth).toBe(spent);

    // Cross into 15:00 slot -> tomato-sauce & mozzarella top up to cap; basil stays at 40 (not lowered!).
    const nextSlot = applyStarterAutoRefill(spent, jstMs(2026, 12, 9, 15, 0, 0));
    expect(nextSlot.refilled).toBe(true);
    expect(nextSlot.refilledIds).toEqual(["tomato-sauce", "mozzarella"]);
    expect(starterStockMapOf(nextSlot.shopGrowth)).toEqual({
      "tomato-sauce": 10,
      mozzarella: 30,
      basil: 40,
    });
    expect(nextSlot.shopGrowth.starterRefill?.lastSlot).toBe(jstRefillSlot(jstMs(2026, 12, 9, 15, 0, 0)));

    // Calling again in the same 15:00 slot is a no-op even after consuming again.
    const afterUse = {
      ...nextSlot.shopGrowth,
      starterLedger: { ...nextSlot.shopGrowth.starterLedger, mozzarella: { in: 60, out: 33 } },
    };
    const repeat = applyStarterAutoRefill(afterUse, jstMs(2026, 12, 9, 15, 30, 0));
    expect(repeat.refilled).toBe(false);
    expect(repeat.shopGrowth).toBe(afterUse);
  });

  it("blocks clock rollback (< 1 day) and recovers when stored lastSlot is >= 1 day (8 slots) ahead", () => {
    const realTime = jstMs(2026, 12, 9, 12, 0);
    const initial = applyStarterInitialGrant(DEFAULT_SHOP_GROWTH_SAVE, realTime).shopGrowth;
    const depleted: ShopGrowthSaveState = {
      ...initial,
      starterLedger: { "tomato-sauce": { in: 10, out: 10 }, mozzarella: { in: 30, out: 30 }, basil: { in: 20, out: 20 } },
    };

    // Clock turned back by 7 slots (21h < 1 day) -> NO refill.
    const back7 = applyStarterAutoRefill(
      { ...depleted, starterRefill: { lastSlot: jstRefillSlot(realTime)! + STARTER_REFILL_CLOCK_SKEW_SLOTS - 1 } },
      realTime,
    );
    expect(back7.refilled).toBe(false);
    expect(back7.clockSkewBypassed).toBe(false);

    // Clock forwarded by 1 day (+8 slots) and then restored back to realTime -> ignored, refills once to cap!
    const exact1DayFuture = jstRefillSlot(realTime)! + STARTER_REFILL_CLOCK_SKEW_SLOTS;
    const recoveredExact = applyStarterAutoRefill({ ...depleted, starterRefill: { lastSlot: exact1DayFuture } }, realTime);
    expect(recoveredExact.refilled).toBe(true);
    expect(recoveredExact.clockSkewBypassed).toBe(true);

    // Clock forwarded by 2 days (+16 slots) and then restored back to realTime -> recovers at realTime,
    // blocked within same slot by sessionLastRefillSlot, and refills again at the next 3h boundary!
    const futureSlot = jstRefillSlot(realTime)! + STARTER_REFILL_CLOCK_SKEW_SLOTS * 2;
    const skewedState: ShopGrowthSaveState = { ...depleted, starterRefill: { lastSlot: futureSlot } };
    const recovered = applyStarterAutoRefill(skewedState, realTime);
    expect(recovered.refilled).toBe(true);
    expect(recovered.clockSkewBypassed).toBe(true);
    expect(recovered.appliedSlot).toBe(jstRefillSlot(realTime));
    expect(starterStockMapOf(recovered.shopGrowth)).toEqual({ "tomato-sauce": 10, mozzarella: 30, basil: 20 });
    // Stored lastSlot stays monotonic (never lowered below futureSlot so M2 max-merge stays consistent).
    expect(recovered.shopGrowth.starterRefill?.lastSlot).toBe(futureSlot);

    // Within the same session and same slot, spending again does NOT trigger a second refill.
    const spentAgain: ShopGrowthSaveState = {
      ...recovered.shopGrowth,
      starterLedger: { ...recovered.shopGrowth.starterLedger, mozzarella: { in: 60, out: 60 } },
    };
    const sameSlotGuard = applyStarterAutoRefill(spentAgain, realTime + 60_000, {
      sessionLastRefillSlot: recovered.appliedSlot,
    });
    expect(sameSlotGuard.refilled).toBe(false);

    // At the next 3h boundary in the same session, it refills again!
    const nextBoundary = applyStarterAutoRefill(spentAgain, realTime + STARTER_REFILL_INTERVAL_MS, {
      sessionLastRefillSlot: recovered.appliedSlot,
    });
    expect(nextBoundary.refilled).toBe(true);
    expect(starterStockOf(nextBoundary.shopGrowth, "mozzarella")).toBe(30);
  });
});

describe("P1-b: unified stock, Order Board feasibility, Dinner start check & refill wait view", () => {
  it("gates placement, tray stock display, Order Board feasibility (30 Pitz/pack), and Dinner start on starter stock", () => {
    const starterStock = { "tomato-sauce": 0, mozzarella: 2, basil: 20 };
    const emptyPizza = createEmptyPizza();

    // Unlimited when starterStock is omitted (flag OFF or unlimited modes).
    expect(remainingStock(TOMATO_SAUCE, EMPTY_INVENTORY)).toBe("UNLIMITED");
    expect(hasStock(TOMATO_SAUCE, EMPTY_INVENTORY, 0)).toBe(true);
    expect(canPlaceIngredient(TOMATO_SAUCE, EMPTY_INVENTORY, emptyPizza)).toBe(true);
    expect(trayStockDisplay(MOZZARELLA, EMPTY_INVENTORY, emptyPizza)).toBe("UNLIMITED");

    // Finite when starterStock is provided.
    expect(remainingStock(TOMATO_SAUCE, EMPTY_INVENTORY, starterStock)).toBe(0);
    expect(canPlaceIngredient(TOMATO_SAUCE, EMPTY_INVENTORY, emptyPizza, starterStock)).toBe(false);
    expect(remainingStock(MOZZARELLA, EMPTY_INVENTORY, starterStock)).toBe(2);
    expect(canPlaceIngredient(MOZZARELLA, EMPTY_INVENTORY, emptyPizza, starterStock)).toBe(true);
    const twoMozz = {
      ...emptyPizza,
      toppings: [
        { id: "1", ingredientId: "mozzarella", x: 0.4, y: 0.4 },
        { id: "2", ingredientId: "mozzarella", x: 0.6, y: 0.6 },
      ],
    };
    expect(canPlaceIngredient(MOZZARELLA, EMPTY_INVENTORY, twoMozz, starterStock)).toBe(false);
    expect(trayStockDisplay(MOZZARELLA, EMPTY_INVENTORY, twoMozz, starterStock)).toBe(0);

    // Order Board feasibility (C-6): margherita needs tomato-sauce(1), mozzarella(3), basil(2).
    // Short of tomato-sauce (1 pack = 30) and mozzarella (1 pack = 30) -> totalCost = 60 Pitz.
    const inputsShort: OrderBoardInputs = {
      dex: MARGHERITA_DEX,
      ownedIngredientIds: STARTER_INGREDIENT_IDS,
      unlockedForShopIngredientIds: [],
      inventory: EMPTY_INVENTORY,
      pitzBalance: 59,
      starterStock,
    };
    expect(recipeStockShortage(MARGHERITA, inputsShort)).toEqual([
      { ingredientId: "tomato-sauce", need: 1, have: 0 },
      { ingredientId: "mozzarella", need: 3, have: 2 },
    ]);
    const feasShort = orderFeasibility(MARGHERITA, inputsShort);
    expect(feasShort.readiness).toBe("SHORT_OF_PITZ");
    expect(feasShort.totalCost).toBe(60);
    expect(isOrderExecutable("margherita", inputsShort)).toBe(false);

    const inputsBuyable: OrderBoardInputs = { ...inputsShort, pitzBalance: 60 };
    expect(orderFeasibility(MARGHERITA, inputsBuyable).readiness).toBe("BUYABLE");
    expect(isOrderExecutable("margherita", inputsBuyable)).toBe(true);

    // orderBoardCardView shows finite starter stocks when starterStock is provided.
    const card = orderBoardCardView({ id: "board-1", recipeId: "margherita", condition: null }, inputsShort, 1)!;
    expect(card.ingredients.find((i) => i.ingredientId === "basil")).toMatchObject({ unlimited: false, have: 20, ok: true });
    expect(card.ingredients.find((i) => i.ingredientId === "tomato-sauce")).toMatchObject({ unlimited: false, have: 0, ok: false });

    // Dinner start check includes starter stock when starterStock is provided.
    const dinner1 = getDinnerMission("dm-a")!;
    const fullDex = dinner1.targetRecipeIds.reduce(
      (dex, id) => registerScoreToDex(dex, id, SAMPLE_SCORE).dex,
      EMPTY_DEX,
    );
    const bigInventory = Object.fromEntries(
      dinner1.targetRecipeIds.flatMap((id) => getRecipe(id)!.requiredIngredients.map((r) => [r.ingredientId, 99])),
    );
    const ownedAll = [...new Set([...STARTER_INGREDIENT_IDS, ...Object.keys(bigInventory)])];
    const blockWithShortStarter = dinnerStartBlock(dinner1, {
      dex: fullDex,
      ownedIngredientIds: ownedAll,
      inventory: bigInventory,
      starterStock: { "tomato-sauce": 0, mozzarella: 0, basil: 0 },
    });
    expect(blockWithShortStarter?.reason).toBe("INSUFFICIENT_STOCK");
    expect(
      recipeSetStockShortage(
        dinner1.targetRecipeIds.map((id) => getRecipe(id)!),
        { ownedIngredientIds: ownedAll, inventory: bigInventory, starterStock: { "tomato-sauce": 0, mozzarella: 0, basil: 0 } },
      ).some((s) => STARTER_INGREDIENT_IDS.includes(s.ingredientId)),
    ).toBe(true);
  });

  it("produces starterRefillWaitView only when shopScaleEnabled is ON and starter shortage affects the board", () => {
    const now = jstMs(2026, 12, 9, 13, 30); // 1h30m before 15:00 JST
    const emptyGrowth: ShopGrowthSaveState = {
      ...DEFAULT_SHOP_GROWTH_SAVE,
      starterLedger: { "tomato-sauce": { in: 10, out: 10 }, mozzarella: { in: 30, out: 30 }, basil: { in: 20, out: 20 } },
    };
    const blockedCards = [
      { feasibility: { readiness: "SHORT_OF_PITZ", shortages: [{ ingredientId: "tomato-sauce" }] } },
    ];
    // Flag OFF -> always null.
    expect(starterRefillWaitView({ shopGrowth: emptyGrowth, nowMs: now, cards: blockedCards, shopScaleEnabled: false })).toBeNull();
    // Flag ON & all orders blocked -> prominent wait notice.
    const wait = starterRefillWaitView({ shopGrowth: emptyGrowth, nowMs: now, cards: blockedCards, shopScaleEnabled: true });
    expect(wait).toMatchObject({
      allOrdersBlocked: true,
      countdownJa: "あと1時間30分",
      depletedStarterIds: ["tomato-sauce", "mozzarella", "basil"],
    });
  });
});

describe("P1 property tests: anti-softlock & ledger/refill invariants (§6.2 / §7)", () => {
  it("anti-softlock: from starter stock = 0 and Pitz = 0, advancing at most 3 hours ALWAYS restores an executable order", () => {
    // Deterministic PRNG across 200 arbitrary states (consumptions, purchases, clock jumps, M2 merges).
    let seed = 0x5eed1234;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 0x100000000;
    };

    let now = jstMs(2026, 12, 9, 0, 17);
    let growth = applyStarterInitialGrant(DEFAULT_SHOP_GROWTH_SAVE, now).shopGrowth;
    let sessionSlot: number | null = growth.starterRefill?.lastSlot ?? null;

    for (let step = 0; step < 200; step++) {
      const action = Math.floor(rand() * 5);
      if (action === 0) {
        // Consume a margherita-like pizza (1 tomato-sauce, 3 mozzarella, 2 basil).
        const pizza = {
          ...createEmptyPizza(),
          sauceIds: ["tomato-sauce"],
          toppings: [
            { id: "m1", ingredientId: "mozzarella", x: 0.4, y: 0.4 },
            { id: "m2", ingredientId: "mozzarella", x: 0.5, y: 0.5 },
            { id: "m3", ingredientId: "mozzarella", x: 0.6, y: 0.6 },
            { id: "b1", ingredientId: "basil", x: 0.4, y: 0.6 },
            { id: "b2", ingredientId: "basil", x: 0.6, y: 0.4 },
          ],
        };
        growth = consumeStarterLedger(pizza, growth);
      } else if (action === 1) {
        // Buy a starter pack (30 Pitz).
        const id = STARTER_INGREDIENT_IDS[Math.floor(rand() * STARTER_INGREDIENT_IDS.length)];
        const bought = purchaseStarterPack({ ingredient: getIngredient(id)!, shopGrowth: growth, pitzBalance: 100 });
        if (bought.success) growth = bought.nextShopGrowth;
      } else if (action === 2) {
        // Advance clock by 0..5 hours and try auto-refill.
        now += Math.floor(rand() * 5 * 60 * 60_000);
        const beforeStock = starterStockMapOf(growth);
        const res = applyStarterAutoRefill(growth, now, { sessionLastRefillSlot: sessionSlot });
        growth = res.shopGrowth;
        if (res.appliedSlot !== null) sessionSlot = res.appliedSlot;
        // Invariant: refill never lowers stock and never exceeds cap unless already above cap.
        for (const id of STARTER_INGREDIENT_IDS) {
          const after = starterStockOf(growth, id);
          const cap = starterPackUnits(id);
          expect(after).toBeGreaterThanOrEqual(beforeStock[id]);
          expect(after).toBeLessThanOrEqual(Math.max(beforeStock[id], cap));
        }
      } else if (action === 3) {
        // Re-apply initial grant: must NEVER grant a second time.
        const again = applyStarterInitialGrant(growth, now);
        expect(again.granted).toBe(false);
        expect(again.shopGrowth).toBe(growth);
      } else {
        // Round-trip serialize + merge with itself (M2 persistence invariant).
        const roundTripped = readShopGrowthSave(JSON.parse(JSON.stringify(serializeShopGrowthSave(growth)))).state!;
        growth = mergeShopGrowthSave(roundTripped, growth);
      }

      // Invariant: out <= in for every starter entry.
      for (const entry of Object.values(growth.starterLedger ?? {})) {
        expect(entry.out).toBeLessThanOrEqual(entry.in);
      }
    }

    // Anti-softlock guarantee: drain all starters to 0, set Pitz to 0, advance to next JST boundary (<= 3h).
    const drained: ShopGrowthSaveState = {
      ...growth,
      starterLedger: Object.fromEntries(
        STARTER_INGREDIENT_IDS.map((id) => {
          const entry = growth.starterLedger?.[id] ?? { in: 0, out: 0 };
          return [id, { in: entry.in, out: entry.in }];
        }),
      ),
    };
    const zeroInputs: OrderBoardInputs = {
      dex: MARGHERITA_DEX,
      ownedIngredientIds: STARTER_INGREDIENT_IDS,
      unlockedForShopIngredientIds: [],
      inventory: EMPTY_INVENTORY,
      pitzBalance: 0,
      starterStock: starterStockMapOf(drained),
    };
    expect(isOrderExecutable("margherita", zeroInputs)).toBe(false);

    const nextBoundaryMs = nextStarterRefillAtMs(now)!;
    expect(nextBoundaryMs - now).toBeLessThanOrEqual(STARTER_REFILL_INTERVAL_MS);
    const refilled = applyStarterAutoRefill(drained, nextBoundaryMs, { sessionLastRefillSlot: sessionSlot });
    expect(refilled.refilled).toBe(true);
    const restoredInputs: OrderBoardInputs = {
      ...zeroInputs,
      starterStock: starterStockMapOf(refilled.shopGrowth),
    };
    expect(isOrderExecutable("margherita", restoredInputs)).toBe(true);
  });
});
