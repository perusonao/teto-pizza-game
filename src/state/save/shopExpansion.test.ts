import { describe, expect, it } from "vitest";
import {
  checkShopExpansion,
  expandShopGrowth,
  hasExpandedTo,
  KAKEDASHI_RANK,
  nextExpansionRank,
  recordKakedashi,
  reputationFloorOf,
  SHOP_EXPANSION_FEES,
  shopExpansionFee,
  unpaidExpansionRanks,
  type ShopExpansionInput,
} from "./shopExpansion";
import { raiseShopGrowthToReputation, seededShopGrowth, startupShopGrowth } from "./shopGrowthRecords";
import { DEFAULT_SHOP_GROWTH_SAVE, mergeShopGrowthSave, normalizeShopGrowthSave, type ShopGrowthSaveState } from "./shopGrowthSave";

/** M2-3 (M2 design §5 / §4.2 / M-12): the expansion and 駆け出し as pure functions, and the "never promoted unpaid" invariant. */

const growth = (over: Partial<ShopGrowthSaveState> = {}): ShopGrowthSaveState => ({ ...DEFAULT_SHOP_GROWTH_SAVE, rank: 2, ...over });
const input = (over: Partial<ShopExpansionInput> = {}): ShopExpansionInput => ({ growth: growth(), reputation: 40, pitzBalance: 300, ...over });

describe("the fee table and the target rank (§5.1-2 / §5.3)", () => {
  it("every rank above 駆け出し has #1002's provisional fee; 見習い and 駆け出し are never bought", () => {
    expect(SHOP_EXPANSION_FEES).toEqual({ 3: 300, 4: 800, 5: 1800, 6: 3500 });
    for (const rank of [0, 1, 2, 7, 2.5, Number.NaN]) expect(shopExpansionFee(rank)).toBeNull();
  });

  it("the target is the stored rank + 1; none from 見習い (駆け出し comes by itself) or from 匠", () => {
    expect([1, 2, 3, 4, 5, 6].map((rank) => nextExpansionRank(growth({ rank })))).toEqual([null, 3, 4, 5, 6, null]);
  });

  it("the reputation floors are the ladder's", () => {
    expect([3, 4, 5, 6].map(reputationFloorOf)).toEqual([40, 110, 210, 340]);
  });
});

describe("checkShopExpansion (§5.1-2)", () => {
  it("ok with the conditions met and the fee in hand (exactly the fee is enough)", () => {
    expect(checkShopExpansion(input())).toEqual({ ok: true, targetRank: 3, fee: 300 });
  });

  it("refuses with a reason: below the floor, short of Pitz, or no next rank", () => {
    expect(checkShopExpansion(input({ reputation: 39 }))).toMatchObject({ ok: false, reason: "conditions", targetRank: 3 });
    expect(checkShopExpansion(input({ pitzBalance: 299 }))).toMatchObject({ ok: false, reason: "pitz", fee: 300 });
    expect(checkShopExpansion(input({ growth: growth({ rank: 1 }) }))).toMatchObject({ ok: false, reason: "no-next-rank" });
    expect(checkShopExpansion(input({ growth: growth({ rank: 6 }), reputation: 999, pitzBalance: 99_999 }))).toMatchObject({ reason: "no-next-rank" });
  });

  it("a row already in the ledger for the next rank is never charged again (the idempotency key)", () => {
    expect(checkShopExpansion(input({ growth: growth({ expansionsPaid: { "3": 300 } }) }))).toMatchObject({ ok: false, reason: "no-next-rank" });
  });

  it("#1002's conditions are injected; the reputation floor is only the default", () => {
    expect(checkShopExpansion(input(), () => false)).toMatchObject({ ok: false, reason: "conditions" });
    expect(checkShopExpansion(input({ reputation: 0 }), (_, target) => target === 3)).toMatchObject({ ok: true });
  });
});

describe("expandShopGrowth (§5.1-3)", () => {
  it("promotes to the next rank and writes the fee paid to the ledger, keeping everything else", () => {
    const before = growth({ seededRank: 2, servedOrderRecipeIds: ["margherita"], lunchRushBestServed: 8 });
    expect(expandShopGrowth(before, 3)).toEqual({ fee: 300, growth: { ...before, rank: 3, expansionsPaid: { "3": 300 } } });
  });

  it("is a no-op (null) for a rank already reached or paid, a rank that is not the next, and a rank without a fee", () => {
    const at4 = growth({ rank: 4, expansionsPaid: { "3": 300, "4": 800 } });
    expect(expandShopGrowth(at4, 4)).toBeNull();
    expect(expandShopGrowth(at4, 3)).toBeNull();
    expect(expandShopGrowth(at4, 6)).toBeNull();
    expect(expandShopGrowth(growth({ rank: 1 }), 2)).toBeNull();
    expect(expandShopGrowth(growth({ expansionsPaid: { "3": 250 } }), 3)).toBeNull();
    expect(hasExpandedTo(growth({ expansionsPaid: { "3": 250 } }), 3)).toBe(true);
  });

  it("the amount paid stays in the ledger through the save's merge (the first payment is the true one)", () => {
    const paid = expandShopGrowth(growth(), 3)!.growth;
    const merged = mergeShopGrowthSave(paid, { ...paid, expansionsPaid: { "3": 999 } });
    expect(merged.expansionsPaid).toEqual({ "3": 300 });
    expect(normalizeShopGrowthSave(paid)).toEqual(paid);
  });
});

describe("M-12: 駆け出し is saved as rank 2", () => {
  it("rank 1 -> 2 once the reputation reaches 15, with no seededRank", () => {
    expect(recordKakedashi(DEFAULT_SHOP_GROWTH_SAVE, 15)).toEqual({ ...DEFAULT_SHOP_GROWTH_SAVE, rank: KAKEDASHI_RANK });
  });

  it("the same object below 15, for a broken reputation, and at any rank above 見習い (never one step further)", () => {
    for (const reputation of [0, 14, Number.NaN]) expect(recordKakedashi(DEFAULT_SHOP_GROWTH_SAVE, reputation)).toBe(DEFAULT_SHOP_GROWTH_SAVE);
    const at2 = growth();
    expect(recordKakedashi(at2, 400)).toBe(at2);
    const at1 = growth({ rank: 1 });
    expect(recordKakedashi(at1, 400).rank).toBe(2);
  });

  it("with the promotion active, a marked save (#1002 §5.4) gets it at a stored rank 1 (and nothing more)", () => {
    expect(startupShopGrowth(growth({ rank: 1, promotionCutover: 1 }), "read", 120, true)).toMatchObject({ rank: 2 });
    expect(startupShopGrowth(growth({ rank: 1, promotionCutover: 1 }), "read", 120, true)).not.toHaveProperty("seededRank");
    const at3 = growth({ rank: 3, expansionsPaid: { "3": 300 }, promotionCutover: 1 });
    expect(startupShopGrowth(at3, "read", 400, true)).toBe(at3);
  });
});

describe("the invariant (§4.2): no rank above seededRank with a fee is reached unpaid", () => {
  it("detects an unpaid rank, and accepts the seeded, the paid and 駆け出し", () => {
    expect(unpaidExpansionRanks(growth({ rank: 4, expansionsPaid: { "4": 800 } }))).toEqual([3]);
    expect(unpaidExpansionRanks(growth({ rank: 4, seededRank: 3, expansionsPaid: { "4": 800 } }))).toEqual([]);
    expect(unpaidExpansionRanks(growth({ rank: 2 }))).toEqual([]);
    expect(unpaidExpansionRanks(seededShopGrowth(400))).toEqual([]);
  });

  it("holds through any sequence of the game's own steps (seed, raise, 駆け出し, expansion, merge)", () => {
    let seed = 12345;
    const random = (n: number) => {
      seed = (seed * 1103515245 + 12345) % 2 ** 31;
      return seed % n;
    };
    for (let run = 0; run < 200; run += 1) {
      let reputation = random(60);
      let pitz = random(4000);
      let promotionActive = random(2) === 0;
      let state = startupShopGrowth(undefined, "absent", reputation, promotionActive)!;
      for (let step = 0; step < 30; step += 1) {
        switch (random(5)) {
          case 0:
            reputation += random(40);
            state = recordKakedashi(state, reputation);
            break;
          case 1: {
            const check = checkShopExpansion({ growth: state, reputation, pitzBalance: pitz });
            if (promotionActive && check.ok) {
              const expanded = expandShopGrowth(state, check.targetRank)!;
              state = expanded.growth;
              pitz -= expanded.fee;
            }
            break;
          }
          case 2:
            state = startupShopGrowth(state, "read", reputation, promotionActive)!; // a reload
            break;
          case 3:
            state = mergeShopGrowthSave(state, state);
            break;
          default:
            pitz += random(1000);
            if (random(4) === 0) promotionActive = true; // the switch only ever turns on
        }
        expect(unpaidExpansionRanks(state)).toEqual([]);
        expect(pitz).toBeGreaterThanOrEqual(0);
      }
    }
  });

  it("the load raise (until #1002) moves seededRank with the rank, so it never leaves a rank unpaid", () => {
    expect(unpaidExpansionRanks(raiseShopGrowthToReputation(growth(), 400))).toEqual([]);
  });
});
