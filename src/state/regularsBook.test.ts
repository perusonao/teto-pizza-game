import { describe, expect, it } from "vitest";
import { ORDER_CUSTOMERS } from "../data/orderCustomers";
import { NOT_YET_MET_LEVEL_JA, STAGE_NAMES_JA, regularsBookView } from "./regularsBook";
import { EMPTY_REGULARS_SAVE, type RegularsSaveState } from "./save/regularsSave";
import { MILESTONES } from "./regularsTuning";

const withRecords = (byCustomer: RegularsSaveState["byCustomer"]): RegularsSaveState => ({ ...EMPTY_REGULARS_SAVE, byCustomer });
const view = (regulars: RegularsSaveState, playerStage = 1, menuRecipeIds: string[] = []) => regularsBookView(regulars, { playerStage, menuRecipeIds });

describe("regularsBookView (常連帳 §5.4)", () => {
  it("always lists the ten regulars in cast order", () => {
    const v = view(EMPTY_REGULARS_SAVE, 5);
    expect(v.entries.map((e) => e.key)).toEqual(ORDER_CUSTOMERS.map((c) => c.key));
    expect(v.entries).toHaveLength(10);
  });

  it("shows only the regulars whose debut stage is reached; the rest are silhouettes with 「<stage>で会える」", () => {
    const v = view(EMPTY_REGULARS_SAVE, 1);
    const byKey = Object.fromEntries(v.entries.map((e) => [e.key, e]));
    expect(byKey.fumi.met).toBe(true);
    expect(byKey.fumi.lockedHintJa).toBeNull();
    expect(byKey.marco.met).toBe(false);
    expect(byKey.marco.lockedHintJa).toBe("有名店で会える");
    expect(byKey.gen.lockedHintJa).toBe("伝説の店で会える");
    expect(v.metCount).toBe(ORDER_CUSTOMERS.filter((c) => c.debutStage <= 1).length);
    expect(view(EMPTY_REGULARS_SAVE, 5).metCount).toBe(10);
  });

  it("the hint wording follows the stage names of the shop ladder", () => {
    expect(STAGE_NAMES_JA).toEqual(["屋台", "小さな店", "人気店", "有名店", "伝説の店"]);
    for (const e of view(EMPTY_REGULARS_SAVE, 1).entries) {
      if (!e.met) expect(e.lockedHintJa).toBe(`${STAGE_NAMES_JA[e.debutStage - 1]}で会える`);
    }
  });

  it("a regular already served stays visible even if the stage reading is lower (never re-hidden)", () => {
    const v = view(withRecords({ gen: { sat: 3, served: 1, ms: [], req: 0, reqAt: 0 } }), 1);
    expect(v.entries.find((e) => e.key === "gen")!.met).toBe(true);
  });

  it("unmet records read as 0 hearts / はじめまして with the first milestone as the next goal", () => {
    const e = view(EMPTY_REGULARS_SAVE).entries[0];
    expect(e.hearts).toBe(0);
    expect(e.levelNameJa).toBe(NOT_YET_MET_LEVEL_JA);
    expect(e.satisfaction).toBe(0);
    expect(e.next).toEqual({ nameJa: "顔なじみ", remaining: 15, reputation: 2, pitz: 0 });
    expect(e.progressPercent).toBe(0);
  });

  it("hearts and the level name come from the milestone ledger, not the current satisfaction (satisfaction can fall)", () => {
    const e = view(withRecords({ fumi: { sat: 30, served: 20, ms: [1, 2], req: 3, reqAt: 0 } })).entries.find((x) => x.key === "fumi")!;
    expect(e.hearts).toBe(2);
    expect(e.levelNameJa).toBe("常連");
    expect(e.requestsCompleted).toBe(3);
    // sat 30 is below the 常連 threshold (40) but that milestone is already in the ledger; the next goal is お得意さま.
    expect(e.next).toEqual({ nameJa: "お得意さま", remaining: 50, reputation: 6, pitz: 200 });
  });

  it("the bar runs from the previous threshold to the next one", () => {
    const e = view(withRecords({ fumi: { sat: 28, served: 8, ms: [1], req: 0, reqAt: 0 } })).entries[0];
    // 15 -> 40: (28-15)/25 = 52%
    expect(e.next?.remaining).toBe(12);
    expect(e.progressPercent).toBe(52);
  });

  it("at the last milestone there is no next goal and the bar is full", () => {
    const e = view(withRecords({ fumi: { sat: 130, served: 60, ms: [1, 2, 3, 4], req: 5, reqAt: 0 } })).entries[0];
    expect(e.hearts).toBe(4);
    expect(e.levelNameJa).toBe(MILESTONES[3].nameJa);
    expect(e.next).toBeNull();
    expect(e.progressPercent).toBe(100);
  });

  it("splits a regular's recipes into in-menu and not-yet by the menu list", () => {
    const fumi = view(EMPTY_REGULARS_SAVE, 1, ["margherita"]).entries[0];
    expect(fumi.recipes.length).toBeGreaterThan(1);
    expect(fumi.recipes.find((r) => r.recipeId === "margherita")!.inMenu).toBe(true);
    expect(fumi.recipes.filter((r) => r.inMenu)).toHaveLength(1);
  });

  it("shows the taste line (first revealed here) and totals the milestones reached", () => {
    const v = view(withRecords({ fumi: { sat: 45, served: 6, ms: [1, 2], req: 0, reqAt: 0 }, sota: { sat: 16, served: 3, ms: [1], req: 0, reqAt: 0 } }));
    expect(v.entries[0].tasteJa).toContain("あっさり");
    expect(v.milestonesTotal).toBe(3);
  });

  it("does not mutate its input", () => {
    const input = withRecords({ fumi: { sat: 45, served: 6, ms: [1, 2], req: 0, reqAt: 0 } });
    const before = JSON.stringify(input);
    view(input, 5, ["margherita"]);
    expect(JSON.stringify(input)).toBe(before);
  });
});
