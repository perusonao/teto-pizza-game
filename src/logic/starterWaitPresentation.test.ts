import { describe, expect, it } from "vitest";
import type { StarterRefillWaitInfo } from "../state/starterPantry";
import {
  STARTER_WAIT_COPY,
  shouldShowStarterWaitNotice,
  starterWaitMarketIds,
  starterWaitNoticeView,
} from "./starterWaitPresentation";

const wait = (over: Partial<StarterRefillWaitInfo> = {}): StarterRefillWaitInfo => ({
  msRemaining: 90 * 60_000,
  countdownJa: "あと1時間30分",
  nextRefillAtMs: 0,
  allOrdersBlocked: true,
  depletedStarterIds: ["mozzarella"],
  belowCapStarterIds: ["mozzarella", "basil"],
  ...over,
});

describe("R-1 (案A 仮置き) starterWaitPresentation", () => {
  it("shows nothing without wait info", () => {
    expect(shouldShowStarterWaitNotice(null)).toBe(false);
    expect(starterWaitNoticeView(null)).toBeNull();
  });
  it("blocked: countdown title + one-line text + market link carrying the depleted starters", () => {
    const v = starterWaitNoticeView(wait())!;
    expect(v.blocked).toBe(true);
    expect(v.title).toBe(STARTER_WAIT_COPY.blockedTitle("あと1時間30分"));
    expect(v.text).toBe(STARTER_WAIT_COPY.blockedText);
    expect(v.marketIngredientIds).toEqual(starterWaitMarketIds(wait()));
    expect(v.marketIngredientIds).toEqual(["mozzarella"]);
  });
  it("partial: text only", () => {
    const v = starterWaitNoticeView(wait({ allOrdersBlocked: false }))!;
    expect(v.blocked).toBe(false);
    expect(v.title).toBeNull();
    expect(v.text).toContain("あと1時間30分");
  });
});
