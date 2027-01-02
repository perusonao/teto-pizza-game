import { describe, expect, it } from "vitest";
import { ORDER_CUSTOMERS } from "../data/orderCustomers";
import { NOT_YET_MET_LEVEL_JA, STAGE_NAMES_JA, regularsBookView } from "./regularsBook";
import { EMPTY_REGULARS_SAVE, type RegularsSaveState } from "./save/regularsSave";
import { MILESTONES } from "./regularsTuning";

const withRecords = (byCustomer: RegularsSaveState["byCustomer"]): RegularsSaveState => ({ ...EMPTY_REGULARS_SAVE, byCustomer });
const view = (regulars: RegularsSaveState, playerStage = 1, menuRecipeIds: string[] = [], fullGame = true) =>
  regularsBookView(regulars, { playerStage, menuRecipeIds, fullGame });
const fumiOf = (v: ReturnType<typeof view>) => v.entries.find((e) => e.key === "fumi")!;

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

  describe("おはなし（常連の物語案、2027-01-02）", () => {
    it("nothing is open before the first serve; scene 0 asks for the first visit, scenes 1–4 name their milestone", () => {
      const story = fumiOf(view(EMPTY_REGULARS_SAVE)).story;
      expect(story.lines.map((l) => l.open)).toEqual([false, false, false, false, false]);
      expect(story.lines.every((l) => l.textJa === null)).toBe(true);
      expect(story.lines[0].labelJa).toBe(NOT_YET_MET_LEVEL_JA);
      expect(story.lines[0].hintJa).toBe("はじめて注文を届けると読めます");
      expect(story.lines[2].labelJa).toBe("常連");
      expect(story.lines[2].hintJa).toBe("「常連」になると読めます");
      expect(story.epilogue.state).toBe("needsFan");
      expect(story.epilogue.hintJa).toBeNull();
      expect(story.openCount).toBe(0);
    });

    it("scene 0 opens on the first serve, scenes 1–4 follow the milestone ledger (not the current satisfaction)", () => {
      const story = fumiOf(view(withRecords({ fumi: { sat: 10, served: 20, ms: [1, 2], req: 0, reqAt: 0 } }))).story;
      expect(story.lines.map((l) => l.open)).toEqual([true, true, true, false, false]);
      expect(story.lines[2].textJa).toContain("四角い天板");
      expect(story.lines[3].hintJa).toBe("「お得意さま」になると読めます");
      expect(story.openCount).toBe(3);
    });

    const fan = withRecords({ fumi: { sat: 130, served: 60, ms: [1, 2, 3, 4], req: 0, reqAt: 0 } });

    it("the epilogue opens at 大ファン once the 思い出のピザ is on the menu", () => {
      const waiting = fumiOf(view(fan, 2, ["margherita"])).story;
      expect(waiting.lines.every((l) => l.open)).toBe(true);
      expect(waiting.epilogue).toMatchObject({ state: "needsRecipe", recipeId: "grandma-pizza", textJa: null, hintJa: "思い出のピザがメニューに入ると読めます" });
      const open = fumiOf(view(fan, 2, ["grandma-pizza"])).story;
      expect(open.epilogue.state).toBe("open");
      expect(open.epilogue.textJa).toContain("ハナ");
      expect(open.openCount).toBe(6);
    });

    it("without the full game, a chapter 2+ 思い出のピザ waits for 本編 even if it is in the Dex", () => {
      const story = fumiOf(view(fan, 1, ["grandma-pizza"], false)).story;
      expect(story.epilogue).toMatchObject({ state: "needsFullGame", textJa: null, hintJa: "本編のメニューで読めます" });
      expect(story.openCount).toBe(5);
    });

    it("ソウタ's 思い出のピザ is chapter 1, so his story finishes in the free range", () => {
      const sota = view(withRecords({ sota: { sat: 130, served: 60, ms: [1, 2, 3, 4], req: 0, reqAt: 0 } }), 1, ["bambino"], false).entries.find(
        (e) => e.key === "sota",
      )!;
      expect(sota.story.epilogue.state).toBe("open");
    });
  });
});
