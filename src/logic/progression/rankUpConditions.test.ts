import { describe, expect, it } from "vitest";
import { MENU_CATALOG } from "../../data/menuCatalog";
import { ORDER_CUSTOMERS } from "../../data/orderCustomers";
import { DINNER_MISSIONS } from "../../mission/dinner/dinnerMission";
import { emptyDinnerMissionRecord } from "../../mission/dinner/dinnerSettlement";
import { EMPTY_DINNER_MISSION_RECORDS_STATE, type DinnerMissionRecordsState } from "../../state/dinnerMissionRecordsSave";
import { checkShopExpansion } from "../../state/save/shopExpansion";
import { DEFAULT_SHOP_GROWTH_SAVE, type ShopGrowthSaveState } from "../../state/save/shopGrowthSave";
import { completeReputationTable } from "./progressionModel";
import { clearedDinnerMissionIds, rankUpConditionsFor, rankUpStatus, regularMilestoneLevelsOf, servedKindsCount, type RankUpInputs } from "./rankUpConditions";
import { RANK_UP_REQUIREMENTS, type RankUpTargetRank } from "./rankUpTuning";
import { chapterForReputation } from "./shopProgression";
import { SHOP_RANKS } from "./shopRank";

/** #1002 PR-A: the rank-up check (design §4.2 / §4.4 / §10.3). */

const growth = (over: Partial<ShopGrowthSaveState> = {}): ShopGrowthSaveState => ({ ...DEFAULT_SHOP_GROWTH_SAVE, ...over });
const adoptedIds = (n: number, maxChapter = 5) =>
  MENU_CATALOG.filter((e) => e.chapter <= maxChapter)
    .slice(0, n)
    .map((e) => e.recipeId as string);

function inputs(over: Partial<RankUpInputs> = {}, onMenu: readonly string[] = []): RankUpInputs {
  return {
    growth: growth({ rank: 2 }),
    reputation: 0,
    pitzBalance: 0,
    isKeyPizzaOnMenu: (id) => onMenu.includes(id),
    dinnerClearedMissionIds: [],
    regularMilestoneLevels: null,
    ...over,
  };
}

describe("target rank", () => {
  it("is the saved rank + 1; none at 見習い (駆け出し comes by itself) or 匠", () => {
    expect(rankUpStatus(inputs({ growth: growth({ rank: 1 }), reputation: 400 }))).toEqual({
      targetRank: null,
      rows: [],
      conditionsMet: false,
      fee: null,
      feeMet: false,
    });
    expect(rankUpStatus(inputs({ growth: growth({ rank: 6 }), reputation: 999 })).targetRank).toBeNull();
    for (const rank of [2, 3, 4, 5]) expect(rankUpStatus(inputs({ growth: growth({ rank }) })).targetRank).toBe(rank + 1);
  });

  it("one rank at a time even when the reputation is further ahead (職人's reputation does not skip 一人前)", () => {
    const status = rankUpStatus(inputs({ growth: growth({ rank: 2 }), reputation: 400, pitzBalance: 9999 }, ["bismarck", "funghi", "pepperoni"]));
    expect(status.targetRank).toBe(3);
    expect(status.fee).toBe(300);
  });
});

describe("rows (order, boundaries)", () => {
  it("一人前: reputation, then the three key pizzas with each one's state", () => {
    const status = rankUpStatus(inputs({ reputation: 39 }, ["funghi"]));
    expect(status.rows.map((r) => r.kind)).toEqual(["REPUTATION", "KEY_PIZZAS"]);
    expect(status.rows[0]).toEqual({ kind: "REPUTATION", current: 39, target: 40, met: false });
    expect(status.rows[1]).toMatchObject({ current: 1, target: 3, met: false });
    expect(status.rows[1].keyPizzas).toEqual([
      { recipeId: "bismarck", met: false },
      { recipeId: "funghi", met: true },
      { recipeId: "pepperoni", met: false },
    ]);
    expect(status.conditionsMet).toBe(false);
    const ready = rankUpStatus(inputs({ reputation: 40 }, ["bismarck", "funghi", "pepperoni"]));
    expect(ready.rows.every((r) => r.met)).toBe(true);
    expect(ready.conditionsMet).toBe(true);
  });

  it("職人: reputation, special orders (kinds), kinds served -- boundaries", () => {
    const base = { growth: growth({ rank: 3, servedOrderRecipeIds: adoptedIds(9) }), reputation: 110, dinnerClearedMissionIds: [] };
    const short = rankUpStatus(inputs(base));
    expect(short.rows.map((r) => [r.kind, r.current, r.target, r.met])).toEqual([
      ["REPUTATION", 110, 110, true],
      ["DINNER", 0, 1, false],
      ["SERVED_KINDS", 9, 10, false],
    ]);
    const ready = rankUpStatus(
      inputs({ ...base, growth: growth({ rank: 3, servedOrderRecipeIds: adoptedIds(10) }), dinnerClearedMissionIds: ["dm-b"] }),
    );
    expect(ready.conditionsMet).toBe(true);
    const belowFloor = inputs({ reputation: 109, growth: growth({ rank: 3, servedOrderRecipeIds: adoptedIds(10) }), dinnerClearedMissionIds: ["dm-a"] });
    expect(rankUpStatus(belowFloor).conditionsMet).toBe(false);
  });

  it("達人: special orders 2 kinds and the Lunch Rush best 5", () => {
    const status = rankUpStatus(inputs({ growth: growth({ rank: 4, lunchRushBestServed: 4 }), reputation: 210, dinnerClearedMissionIds: ["dm-a", "dm-a"] }));
    expect(status.rows.map((r) => [r.kind, r.current, r.target, r.met])).toEqual([
      ["REPUTATION", 210, 210, true],
      ["DINNER", 1, 2, false],
      ["LUNCH_RUSH", 4, 5, false],
    ]);
    expect(
      rankUpStatus(inputs({ growth: growth({ rank: 4, lunchRushBestServed: 5 }), reputation: 210, dinnerClearedMissionIds: ["dm-a", "dm-b"] })).conditionsMet,
    ).toBe(true);
  });

  it("匠: key pizzas (2), kinds served 40", () => {
    const status = rankUpStatus(inputs({ growth: growth({ rank: 5, servedOrderRecipeIds: adoptedIds(40) }), reputation: 340 }, ["flammkuchen", "shirasu-pizza"]));
    expect(status.rows.map((r) => r.kind)).toEqual(["REPUTATION", "KEY_PIZZAS", "SERVED_KINDS"]);
    expect(status.conditionsMet).toBe(true);
    expect(status.fee).toBe(3500);
  });

  it("kinds served count only adopted recipes (an unknown or unadopted id is not a kind)", () => {
    const unadopted = "not-a-catalog-recipe";
    expect(servedKindsCount(growth({ servedOrderRecipeIds: [...adoptedIds(3), unadopted] }))).toBe(3);
  });

  it("the fee is never a row: feeMet only (the button)", () => {
    const status = rankUpStatus(inputs({ reputation: 40, pitzBalance: 299 }, ["bismarck", "funghi", "pepperoni"]));
    expect(status.rows.some((r) => (r.kind as string) === "FEE")).toBe(false);
    expect(status).toMatchObject({ conditionsMet: true, fee: 300, feeMet: false });
    expect(rankUpStatus(inputs({ reputation: 40, pitzBalance: 300 }, ["bismarck", "funghi", "pepperoni"])).feeMet).toBe(true);
    expect(rankUpStatus(inputs({ reputation: 40, pitzBalance: Number.NaN }, [])).feeMet).toBe(false);
  });
});

describe("special orders cleared (R-5)", () => {
  const record = (clears: number) => ({ ...emptyDinnerMissionRecord(1), clears });
  const state = (over: Partial<DinnerMissionRecordsState>): DinnerMissionRecordsState => ({ ...EMPTY_DINNER_MISSION_RECORDS_STATE, ...over });

  it("counts known missions with clears > 0", () => {
    expect(clearedDinnerMissionIds(state({ records: { "dm-a": record(2), "dm-b": record(0) } }))).toEqual(["dm-a"]);
    expect(clearedDinnerMissionIds(state({ records: { "dm-a": record(1), "dm-future": record(3) } }))).toEqual(["dm-a"]);
  });

  it("fails closed: a blocked record or a corrupt container counts nothing", () => {
    expect(clearedDinnerMissionIds(state({ records: { "dm-a": record(1) }, blockedMissionIds: ["dm-a"] }))).toEqual([]);
    expect(clearedDinnerMissionIds(state({ records: { "dm-a": record(1) }, containerCorrupt: true }))).toEqual([]);
  });
});

describe("regulars (PR-E: R-1 B / R-2 A, design §4.2 / §4.3)", () => {
  const levels = (...reached: number[]) => [...reached, ...Array<number>(ORDER_CUSTOMERS.length - reached.length).fill(0)];
  const shokuninReady = { growth: growth({ rank: 3, servedOrderRecipeIds: adoptedIds(10, 2) }), reputation: 110, dinnerClearedMissionIds: ["dm-a"] };

  it("the regulars off (no input): no regulars row at any rank, as before PR-E", () => {
    for (const rank of [2, 3, 4, 5]) {
      expect(rankUpStatus(inputs({ growth: growth({ rank }) })).rows.map((r) => r.kind)).not.toContain("REGULARS");
    }
    expect(rankUpStatus(inputs(shokuninReady)).conditionsMet).toBe(true);
  });

  it("一人前 has no regulars row even with the regulars on", () => {
    expect(rankUpStatus(inputs({ regularMilestoneLevels: levels() })).rows.map((r) => r.kind)).toEqual(["REPUTATION", "KEY_PIZZAS"]);
  });

  it("職人: 2 regulars at 顔なじみ or above; the row comes last", () => {
    const one = rankUpStatus(inputs({ ...shokuninReady, regularMilestoneLevels: levels(1) }));
    expect(one.rows.map((r) => r.kind)).toEqual(["REPUTATION", "DINNER", "SERVED_KINDS", "REGULARS"]);
    expect(one.rows[3]).toEqual({ kind: "REGULARS", current: 1, target: 2, met: false, regularsMilestone: 1 });
    expect(one.conditionsMet).toBe(false);
    const two = rankUpStatus(inputs({ ...shokuninReady, regularMilestoneLevels: levels(1, 3) }));
    expect(two.rows[3]).toMatchObject({ current: 2, met: true });
    expect(two.conditionsMet).toBe(true);
  });

  it("達人: 2 regulars at 常連 (milestone 2) or above -- 顔なじみ does not count", () => {
    const g = growth({ rank: 4, lunchRushBestServed: 5 });
    const base = { growth: g, reputation: 210, dinnerClearedMissionIds: ["dm-a", "dm-b"] };
    const familiar = rankUpStatus(inputs({ ...base, regularMilestoneLevels: levels(1, 1, 1, 2) }));
    expect(familiar.rows.map((r) => r.kind)).toEqual(["REPUTATION", "DINNER", "LUNCH_RUSH", "REGULARS"]);
    expect(familiar.rows[3]).toEqual({ kind: "REGULARS", current: 1, target: 2, met: false, regularsMilestone: 2 });
    expect(rankUpStatus(inputs({ ...base, regularMilestoneLevels: levels(2, 4) })).conditionsMet).toBe(true);
  });

  it("匠: 4 regulars at 常連 or above", () => {
    const g = growth({ rank: 5, servedOrderRecipeIds: adoptedIds(40) });
    const base = { growth: g, reputation: 340 };
    const onMenu = ["flammkuchen", "shirasu-pizza"];
    expect(rankUpStatus(inputs({ ...base, regularMilestoneLevels: levels(2, 2, 2) }, onMenu)).rows.at(-1)).toMatchObject({
      kind: "REGULARS",
      current: 3,
      target: 4,
      met: false,
    });
    expect(rankUpStatus(inputs({ ...base, regularMilestoneLevels: levels(2, 2, 3, 4) }, onMenu)).conditionsMet).toBe(true);
  });

  it("regularMilestoneLevelsOf: the largest reached milestone of each of the 10 known regulars; unknown keys ignored", () => {
    const rec = (ms: number[]) => ({ sat: 0, served: 0, ms, req: 0, reqAt: 0 });
    const got = regularMilestoneLevelsOf({ byCustomer: { fumi: rec([1, 2]), gen: rec([1]), ...({ stranger: rec([4]) } as object) } });
    expect(got).toHaveLength(ORDER_CUSTOMERS.length);
    expect(got[ORDER_CUSTOMERS.findIndex((c) => c.key === "fumi")]).toBe(2);
    expect(got[ORDER_CUSTOMERS.findIndex((c) => c.key === "gen")]).toBe(1);
    expect(got.reduce((a, b) => a + b, 0)).toBe(3);
    expect(regularMilestoneLevelsOf({ byCustomer: {} })).toEqual(ORDER_CUSTOMERS.map(() => 0));
  });
});

describe("the expansion adapter (M2-3's conditionsMet slot)", () => {
  it("accepts only when the status for that target rank has every row met", () => {
    const conditions = rankUpConditionsFor({ isKeyPizzaOnMenu: () => true, dinnerClearedMissionIds: [], regularMilestoneLevels: null });
    expect(checkShopExpansion({ growth: growth({ rank: 2 }), reputation: 40, pitzBalance: 300 }, conditions)).toEqual({ ok: true, targetRank: 3, fee: 300 });
    expect(checkShopExpansion({ growth: growth({ rank: 2 }), reputation: 39, pitzBalance: 300 }, conditions)).toMatchObject({ ok: false, reason: "conditions" });
    expect(checkShopExpansion({ growth: growth({ rank: 3 }), reputation: 400, pitzBalance: 9999 }, conditions)).toMatchObject({ ok: false, reason: "conditions" });
    expect(conditions({ growth: growth({ rank: 2 }), reputation: 40, pitzBalance: 0 }, 4)).toBe(false); // not the next rank
  });
});

describe("properties (§7.4-3: hold for any values)", () => {
  const floors = completeReputationTable().chapterFloors;
  /** The stage open while aiming at `target`, i.e. at the saved rank target - 1. */
  const openChapterBefore = (target: number) => chapterForReputation(SHOP_RANKS[target - 2].floor, floors);
  const targets = Object.keys(RANK_UP_REQUIREMENTS).map(Number) as RankUpTargetRank[];

  it("each rank has at most 3 conditions besides the reputation and the fee (§6.1: 3 rows)", () => {
    for (const t of targets) {
      const r = RANK_UP_REQUIREMENTS[t];
      const count = [r.keyPizzaRecipeIds, r.servedKinds, r.dinnerKindsCleared, r.lunchRushBestServed, r.regulars].filter((v) => v !== undefined).length;
      expect(count).toBeLessThanOrEqual(3);
    }
  });

  it("key pizzas are adopted recipes of a stage already open before the promotion", () => {
    for (const t of targets) {
      for (const id of RANK_UP_REQUIREMENTS[t].keyPizzaRecipeIds ?? []) {
        const entry = MENU_CATALOG.find((e) => e.recipeId === id);
        expect(entry, id).toBeDefined();
        expect(entry!.chapter).toBeLessThanOrEqual(openChapterBefore(t));
      }
    }
  });

  it("the kinds target never exceeds the adopted recipes open before the promotion", () => {
    for (const t of targets) {
      const kinds = RANK_UP_REQUIREMENTS[t].servedKinds;
      if (kinds !== undefined) expect(kinds).toBeLessThanOrEqual(MENU_CATALOG.filter((e) => e.chapter <= openChapterBefore(t)).length);
    }
  });

  it("the regulars asked for never exceed the regulars who have appeared before the promotion (design §4.3: 6 / 8 / 9)", () => {
    for (const t of targets) {
      const req = RANK_UP_REQUIREMENTS[t].regulars;
      if (req === undefined) continue;
      const appeared = ORDER_CUSTOMERS.filter((c) => c.debutStage <= openChapterBefore(t)).length;
      expect(req.count, `rank ${t}`).toBeLessThanOrEqual(appeared);
    }
  });

  it("the special-order kinds never exceed the special orders that exist", () => {
    for (const t of targets) expect(RANK_UP_REQUIREMENTS[t].dinnerKindsCleared ?? 0).toBeLessThanOrEqual(DINNER_MISSIONS.length);
  });

  it("N-4: as the records only grow, a met row never becomes unmet (the fee aside)", () => {
    let seed = 20261209;
    const random = (n: number) => {
      seed = (seed * 1103515245 + 12345) % 2 ** 31;
      return seed % n;
    };
    const catalog = MENU_CATALOG.map((e) => e.recipeId as string);
    for (let run = 0; run < 100; run += 1) {
      const rank = 2 + random(4);
      let g = growth({ rank });
      let reputation = random(400);
      const menu: string[] = [];
      const cleared: string[] = [];
      let pitz = random(5000);
      const levels = ORDER_CUSTOMERS.map(() => 0);
      let before = rankUpStatus(inputs({ growth: g, reputation, pitzBalance: pitz, dinnerClearedMissionIds: cleared, regularMilestoneLevels: [...levels] }, menu));
      for (let step = 0; step < 40; step += 1) {
        switch (random(7)) {
          case 0:
            reputation += random(30);
            break;
          case 1:
            g = { ...g, servedOrderRecipeIds: [...new Set([...g.servedOrderRecipeIds, catalog[random(catalog.length)]])] };
            break;
          case 2:
            g = { ...g, lunchRushBestServed: Math.max(g.lunchRushBestServed, random(12)) };
            break;
          case 3:
            menu.push(["bismarck", "funghi", "pepperoni", "flammkuchen", "shirasu-pizza"][random(5)]);
            break;
          case 4:
            cleared.push(DINNER_MISSIONS[random(DINNER_MISSIONS.length)].missionId);
            break;
          case 5: {
            // a regular reaches a further milestone (the ledger only grows)
            const i = random(levels.length);
            levels[i] = Math.min(4, levels[i] + 1);
            break;
          }
          default:
            pitz = random(5000); // the balance moves both ways: not a row
        }
        const after = rankUpStatus(
          inputs({ growth: g, reputation, pitzBalance: pitz, dinnerClearedMissionIds: [...cleared], regularMilestoneLevels: [...levels] }, [...menu]),
        );
        before.rows.forEach((row, i) => {
          if (row.met) expect(after.rows[i].met).toBe(true);
        });
        if (before.conditionsMet) expect(after.conditionsMet).toBe(true);
        before = after;
      }
    }
  });
});

describe("edge cases (duplicate served kinds and non-finite/negative inputs)", () => {
  it("servedKindsCount deduplicates repeated recipe ids so duplicates cannot falsely satisfy SERVED_KINDS", () => {
    const [first] = adoptedIds(1);
    const repeated = Array.from({ length: 10 }, () => first);
    expect(servedKindsCount(growth({ servedOrderRecipeIds: repeated }))).toBe(1);
    const status = rankUpStatus(
      inputs({ growth: growth({ rank: 3, servedOrderRecipeIds: repeated }), reputation: 110, dinnerClearedMissionIds: ["dm-a"] }),
    );
    const servedRow = status.rows.find((r) => r.kind === "SERVED_KINDS");
    expect(servedRow).toMatchObject({ current: 1, target: 10, met: false });
    expect(status.conditionsMet).toBe(false);
  });

  it("clamps non-finite or negative reputation, lunchRushBestServed, and regulars levels so +Infinity never satisfies conditions", () => {
    const infReputation = rankUpStatus(
      inputs({ reputation: Number.POSITIVE_INFINITY }, ["bismarck", "funghi", "pepperoni"]),
    );
    expect(infReputation.rows[0]).toEqual({ kind: "REPUTATION", current: 0, target: 40, met: false });
    expect(infReputation.conditionsMet).toBe(false);

    const nanReputation = rankUpStatus(inputs({ reputation: Number.NaN }));
    expect(nanReputation.rows[0]).toEqual({ kind: "REPUTATION", current: 0, target: 40, met: false });

    const negReputation = rankUpStatus(inputs({ reputation: -10 }));
    expect(negReputation.rows[0]).toEqual({ kind: "REPUTATION", current: 0, target: 40, met: false });

    const infLunchAndRegulars = rankUpStatus(
      inputs({
        growth: growth({ rank: 4, lunchRushBestServed: Number.POSITIVE_INFINITY }),
        reputation: 210,
        dinnerClearedMissionIds: ["dm-a", "dm-b"],
        regularMilestoneLevels: [Number.POSITIVE_INFINITY, Number.POSITIVE_INFINITY, Number.NaN],
      }),
    );
    expect(infLunchAndRegulars.rows.find((r) => r.kind === "LUNCH_RUSH")).toMatchObject({ current: 0, target: 5, met: false });
    expect(infLunchAndRegulars.rows.find((r) => r.kind === "REGULARS")).toMatchObject({ current: 0, met: false });
    expect(infLunchAndRegulars.conditionsMet).toBe(false);
  });

  it("clearedDinnerMissionIds ignores non-finite clears values", () => {
    const result = clearedDinnerMissionIds({
      records: {
        "dm-a": { clears: Number.POSITIVE_INFINITY },
        "dm-b": { clears: Number.NaN },
      },
      blockedMissionIds: [],
      containerCorrupt: false,
    });
    expect(result).toEqual([]);
  });
});

