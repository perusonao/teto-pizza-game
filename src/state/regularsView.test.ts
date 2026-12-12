import { describe, expect, it } from "vitest";
import { REGULAR_PROFILES } from "../data/regularProfiles";
import type { OrderBoard } from "./orderBoard";
import { regularForRecipe, type RegularServiceCredit } from "./regulars";
import {
  boardCardRegularView,
  boardDeclineView,
  boardHasRequest,
  declineConfirmMessageJa,
  declineUnavailableMessageJa,
  requestCardLineJa,
  requestRewardLabelJa,
  resultRegularView,
} from "./regularsView";
import { MILESTONES } from "./regularsTuning";
import { EMPTY_REGULARS_SAVE, type RegularsSaveState } from "./save/regularsSave";

const RECIPE = "margherita";
const KEY = regularForRecipe(RECIPE)!;
const st = (over: Partial<RegularsSaveState> = {}): RegularsSaveState => ({ ...EMPTY_REGULARS_SAVE, ...over });
const withRecord = (over: Partial<{ sat: number; served: number; ms: number[] }>, rest: Partial<RegularsSaveState> = {}) =>
  st({ byCustomer: { [KEY]: { sat: 0, served: 0, ms: [], req: 0, reqAt: 0, ...over } }, ...rest });
const credit = (over: Partial<RegularServiceCredit> = {}): RegularServiceCredit => ({
  customerKey: KEY,
  before: 10,
  after: 13,
  delta: 3,
  milestones: [],
  request: null,
  reputationTotal: 0,
  pitzTotal: 0,
  ...over,
});

describe("boardCardRegularView", () => {
  it("is null for a recipe with no regular", () => {
    expect(boardCardRegularView(st(), "o1", "no-such-recipe")).toBeNull();
  });
  it("shows 'first time' with 0 hearts until the regular is served once", () => {
    const v = boardCardRegularView(st(), "o1", RECIPE)!;
    expect(v).toMatchObject({ customerKey: KEY, hearts: 0, firstTime: true, requestLine: null });
    expect(boardCardRegularView(withRecord({ served: 1 }), "o1", RECIPE)!.firstTime).toBe(false);
  });
  it("hearts follow the highest milestone reached", () => {
    expect(boardCardRegularView(withRecord({ served: 5, ms: [1, 2] }), "o1", RECIPE)!.hearts).toBe(2);
  });
  it("marks only the matching order as a request", () => {
    const s = st({ requests: [{ kind: "KODAWARI", id: "r1", customer: KEY, orderId: "o1", line: 2 }] });
    expect(boardCardRegularView(s, "o1", RECIPE)!.requestLine).toBe(2);
    expect(boardCardRegularView(s, "o2", RECIPE)!.requestLine).toBeNull();
  });
});

describe("boardHasRequest", () => {
  const board = { orders: [{ id: "o1", recipeId: RECIPE }] } as unknown as OrderBoard;
  it("detects a request card on the board", () => {
    const s = st({ requests: [{ kind: "KODAWARI", id: "r1", customer: KEY, orderId: "o1", line: 0 }] });
    expect(boardHasRequest(s, board)).toBe(true);
    expect(boardHasRequest(st(), board)).toBe(false);
    expect(boardHasRequest(s, null)).toBe(false);
  });
});

describe("decline view and messages", () => {
  it("has a charge only when the right is available", () => {
    expect(boardDeclineView(st())).toEqual({ canDeclineOrder: true, ordersUntil: 0, charges: 1 });
    expect(boardDeclineView(st({ boardServed: 1, declineAt: 3 }))).toEqual({ canDeclineOrder: false, ordersUntil: 2, charges: 0 });
  });
  it("messages are gentle and never show 0 remaining", () => {
    expect(declineUnavailableMessageJa(2)).toContain("あと 2 件");
    expect(declineUnavailableMessageJa(0)).toContain("あと 1 件");
    expect(declineConfirmMessageJa({ isRequest: true, customerNameJa: "フミ" })).toContain("依頼");
    expect(declineConfirmMessageJa({ isRequest: false, customerNameJa: "フミ" })).toContain("注文");
  });
  it("request card line and reward label", () => {
    expect(requestCardLineJa(KEY, 0, "マルゲリータ")).toContain("マルゲリータ");
    expect(requestRewardLabelJa(1)).toMatch(/Pitz/);
  });
});

describe("resultRegularView", () => {
  it("builds the line, change and next milestone", () => {
    const v = resultRegularView(credit(), 4, 1, []);
    expect(v.customerKey).toBe(KEY);
    expect(v.nameJa).not.toBe("");
    expect(REGULAR_PROFILES[KEY].reactionLinesJa.high).toContain(v.lineJa);
    expect(v.change).toBe(3);
    expect(v.untilNext).toEqual({ nameJa: MILESTONES[0].nameJa, remaining: MILESTONES[0].at - 13 });
    expect(v.milestones).toEqual([]);
    expect(v.request).toBeNull();
  });
  it("reports a negative change and a request result", () => {
    const v = resultRegularView(credit({ before: 10, after: 8, delta: -2, request: { met: false, reputation: 0, pitz: 0 } }), 1, 0, []);
    expect(v.change).toBe(-2);
    expect(v.request).toEqual({ met: false });
  });
  it("lists milestones reached with their lines, and has no next after the last", () => {
    const v = resultRegularView(
      credit({ before: 125, after: 130, delta: 5, milestones: [{ level: 4, reputation: 10, pitz: 300 }] }),
      5,
      9,
      [1, 2, 3, 4],
    );
    expect(v.untilNext).toBeNull();
    expect(v.milestones).toHaveLength(1);
    expect(v.milestones[0]).toMatchObject({ level: 4, nameJa: "大ファン", reputation: 10, pitz: 300 });
    expect(v.milestones[0].lineJa).toBe(REGULAR_PROFILES[KEY].milestoneLinesJa[3]);
  });
  it("never shows a milestone already reached as the next one when satisfaction drops below it (#1152 Codex)", () => {
    // 節目 1（at 15）に届いたあと、低い★で 14 に下がった: 次は節目 2（常連）で、節目 1 を再び目標にしない。
    const v = resultRegularView(credit({ before: 16, after: 14, delta: -2 }), 1, 3, [1]);
    expect(v.untilNext).toEqual({ nameJa: MILESTONES[1].nameJa, remaining: MILESTONES[1].at - 14 });
    // 大ファンまで届いた常連が閾値を割っても、次の節目は無い。
    const fan = resultRegularView(credit({ before: 131, after: 128, delta: -3 }), 1, 20, [1, 2, 3, 4]);
    expect(fan.untilNext).toBeNull();
  });
});
