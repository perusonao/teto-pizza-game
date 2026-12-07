import { beforeEach, describe, expect, it } from "vitest";
import type { ClaimWeeklyRankRewardResult } from "../firebase/claimWeeklyRankReward";
import { gameReducer, type GameState } from "./gameReducer";
import { loadSave, SAVE_STORAGE_KEY, type StorageLike } from "./persistence";
import { getSaveAttempts, resetSaveDiagnosticsForTests } from "./saveDiagnostics";
import { resetSaveSessionsForTests } from "./saveSession";
import { buildStartup } from "./startup";
import { memoryStorage, type MemoryStorage } from "./testSupport/memoryStorage";
import { runWeeklyRewardClaim } from "./weeklyRewardCommit";

/**
 * Issue #1080 P2 (design §3.5, R-3 / R-6): the server's weekly rewards are paid into the save in ONE verified write -- Pitz, the
 * markers and `checkedThrough` together or none of them -- and a week pays once however often the answer arrives.
 */

type Root = Record<string, unknown>;

const answer = (over: Partial<Extract<ClaimWeeklyRankRewardResult, { status: "success" }>> = {}): ClaimWeeklyRankRewardResult => ({
  status: "success",
  finalizedThrough: "weekly_2027-W05",
  rewards: [
    { periodId: "weekly_2027-W05", rank: 1, pitz: 500, score: 900 },
    { periodId: "weekly_2027-W04", rank: 4, pitz: 100, score: 620 },
  ],
  ...over,
});

const BOTH_WEEKS = [
  { periodId: "weekly_2027-W05", rank: 1, pitz: 500, score: 900 },
  { periodId: "weekly_2027-W04", rank: 4, pitz: 100, score: 620 },
];

function savedAt(over: Root = {}): Root {
  return {
    schemaVersion: 2,
    dex: [{ recipeId: "margherita", discovered: true, bestScore: 90, bestStars: 4, timesMade: 3 }],
    pitzBalance: 1000,
    shopProgress: { reputation: 20, grantedMenuRecipeIds: ["margherita"] },
    ...over,
  };
}
const stored = (s: StorageLike) => JSON.parse(s.getItem(SAVE_STORAGE_KEY) ?? "null") as Root;

function counted(base: MemoryStorage) {
  const counter = { writes: 0, full: false };
  const storage: StorageLike = {
    getItem: (key) => base.getItem(key),
    removeItem: (key) => base.removeItem(key),
    setItem: (key, value) => {
      if (counter.full) throw Object.assign(new Error("full"), { name: "QuotaExceededError" });
      if (key === SAVE_STORAGE_KEY) counter.writes += 1;
      base.setItem(key, value);
    },
  };
  return { storage, counter };
}

function start(root: Root = savedAt()) {
  const base = memoryStorage({ [SAVE_STORAGE_KEY]: JSON.stringify(root) });
  const { storage, counter } = counted(base);
  const { state } = buildStartup(storage);
  return { base, storage, counter, state };
}

const dispatchAll = (state: GameState, actions: readonly Parameters<typeof gameReducer>[1][]) => actions.reduce(gameReducer, state);

beforeEach(() => {
  resetSaveSessionsForTests();
  resetSaveDiagnosticsForTests();
});

describe("runWeeklyRewardClaim: Pitz, markers and checkedThrough in one verified write", () => {
  it("one setItem holds all three; the dispatched state is what the save holds; a reload has them and pays nothing more", () => {
    const { storage, counter, state } = start();
    const step = runWeeklyRewardClaim(state, answer(), storage);
    expect(step).toMatchObject({ status: "committed", totalPitz: 600, credited: [{ periodId: "weekly_2027-W05", pitz: 500 }, { periodId: "weekly_2027-W04", pitz: 100 }] });
    if (step.status !== "committed") throw new Error("unreachable");
    expect(counter.writes).toBe(1);
    expect(stored(storage)).toMatchObject({
      pitzBalance: 1600,
      weeklyRewards: {
        v: 1,
        checkedThrough: "weekly_2027-W05",
        claimed: { "weekly_2027-W04": { rank: 4, pitz: 100 }, "weekly_2027-W05": { rank: 1, pitz: 500 } },
      },
    });
    expect(dispatchAll(state, step.actions)).toEqual(step.next);
    expect(getSaveAttempts().at(-1)).toMatchObject({ step: "weekly-reward", outcome: "ok" });

    resetSaveSessionsForTests();
    const reloaded = buildStartup(storage).state;
    expect(reloaded.pitzBalance).toBe(1600);
    expect(reloaded.weeklyRewards?.claimed["weekly_2027-W05"]).toEqual({ rank: 1, pitz: 500 });
    expect(runWeeklyRewardClaim(reloaded, answer(), storage)).toEqual({ status: "ignored" });
    expect(stored(storage).pitzBalance).toBe(1600);
  });

  it("the very same (not yet re-rendered) state and answer again: the save is ahead, nothing is written or paid", () => {
    const { storage, counter, state } = start();
    expect(runWeeklyRewardClaim(state, answer(), storage).status).toBe("committed");
    expect(runWeeklyRewardClaim(state, answer(), storage)).toEqual({ status: "ignored" });
    expect(counter.writes).toBe(1);
    expect(stored(storage).pitzBalance).toBe(1600);
  });

  it("after the dispatch, the same answer again changes nothing (R-3: asked again after a failed save, the server says the same)", () => {
    const { storage, counter, state } = start();
    const step = runWeeklyRewardClaim(state, answer(), storage);
    if (step.status !== "committed") throw new Error("unreachable");
    const after = dispatchAll(state, step.actions);
    expect(runWeeklyRewardClaim(after, answer(), storage)).toEqual({ status: "ignored" });
    expect(counter.writes).toBe(1);
  });

  it("a newer week arriving later pays only the new week", () => {
    const { storage, state } = start();
    const first = runWeeklyRewardClaim(state, answer(), storage);
    if (first.status !== "committed") throw new Error("unreachable");
    const after = dispatchAll(state, first.actions);
    const second = runWeeklyRewardClaim(
      after,
      answer({ finalizedThrough: "weekly_2027-W06", rewards: [{ periodId: "weekly_2027-W06", rank: 3, pitz: 200, score: 700 }, ...BOTH_WEEKS] }),
      storage,
    );
    expect(second).toMatchObject({ status: "committed", totalPitz: 200, credited: [{ periodId: "weekly_2027-W06" }] });
    expect(stored(storage)).toMatchObject({ pitzBalance: 1800, weeklyRewards: { checkedThrough: "weekly_2027-W06" } });
  });

  it("no reward this time: only checkedThrough is written, nothing is credited, so no dialog (R-9)", () => {
    const { storage, state } = start();
    const step = runWeeklyRewardClaim(state, answer({ rewards: [] }), storage);
    expect(step).toMatchObject({ status: "committed", credited: [], totalPitz: 0 });
    expect(stored(storage)).toMatchObject({ pitzBalance: 1000, weeklyRewards: { v: 1, checkedThrough: "weekly_2027-W05", claimed: {} } });
  });

  it("nothing is written when nothing is new and checkedThrough is already there", () => {
    const { storage, counter, state } = start(savedAt({ weeklyRewards: { v: 1, checkedThrough: "weekly_2027-W05", claimed: {} } }));
    expect(runWeeklyRewardClaim(state, answer({ rewards: [] }), storage)).toEqual({ status: "ignored" });
    expect(counter.writes).toBe(0);
  });

  it("a failed write (storage full): refused, nothing to dispatch, the save unchanged -- the next HOME asks again", () => {
    const { storage, counter, state } = start();
    const before = storage.getItem(SAVE_STORAGE_KEY);
    counter.full = true;
    expect(runWeeklyRewardClaim(state, answer(), storage)).toEqual({ status: "refused", commit: { status: "failed", failure: "quota" } });
    expect(storage.getItem(SAVE_STORAGE_KEY)).toBe(before);
    expect(getSaveAttempts().at(-1)).toMatchObject({ step: "weekly-reward", outcome: "failed", reason: "quota" });
    counter.full = false;
    expect(runWeeklyRewardClaim(state, answer(), storage).status).toBe("committed");
    expect(stored(storage).pitzBalance).toBe(1600);
  });

  it("another tab wrote Pitz first: the Pitz differ, so nothing is written (no stale overwrite) and nothing is paid", () => {
    const { base, storage, state } = start();
    base.setItem(SAVE_STORAGE_KEY, JSON.stringify(savedAt({ pitzBalance: 1500 })));
    expect(runWeeklyRewardClaim(state, answer(), storage)).toEqual({ status: "ignored" });
    expect(stored(base)).toMatchObject({ pitzBalance: 1500 });
    expect(stored(base).weeklyRewards).toBeUndefined();
  });

  it("another tab already holds a marker for a week: that week pays nothing here", () => {
    const { storage, state } = start(savedAt({ weeklyRewards: { v: 1, claimed: { "weekly_2027-W05": { rank: 1, pitz: 500 } } } }));
    const step = runWeeklyRewardClaim({ ...state, weeklyRewards: undefined }, answer(), storage);
    expect(step).toMatchObject({ status: "committed", totalPitz: 100, credited: [{ periodId: "weekly_2027-W04" }] });
    expect(stored(storage).pitzBalance).toBe(1100);
    expect((stored(storage).weeklyRewards as Root).claimed).toMatchObject({ "weekly_2027-W05": { pitz: 500 }, "weekly_2027-W04": { pitz: 100 } });
  });

  it("an unusable answer (unavailable / failed) is ignored", () => {
    const { storage, counter, state } = start();
    expect(runWeeklyRewardClaim(state, { status: "unavailable" }, storage)).toEqual({ status: "ignored" });
    expect(runWeeklyRewardClaim(state, { status: "failed", message: "x" }, storage)).toEqual({ status: "ignored" });
    expect(counter.writes).toBe(0);
  });

  it("never inside a Lunch Rush round", () => {
    const { storage, counter, state } = start();
    expect(runWeeklyRewardClaim({ ...state, isMissionRound: true }, answer(), storage)).toEqual({ status: "ignored" });
    expect(counter.writes).toBe(0);
  });

  it("a weeklyRewards a newer build stored is never replaced, so nothing is paid", () => {
    const newer = { v: 2, future: true };
    const { storage, counter, state } = start(savedAt({ weeklyRewards: newer }));
    expect(runWeeklyRewardClaim(state, answer(), storage)).toEqual({ status: "ignored" });
    expect(counter.writes).toBe(0);
    expect(stored(storage).weeklyRewards).toEqual(newer);
  });

  it("the other save fields survive the write (everything the save effect would write rides along)", () => {
    const { storage, state } = start(savedAt({ shopGrowth: { v: 1, rank: 2, seededRank: 2, expansionsPaid: {}, servedOrderRecipeIds: ["margherita"], lunchRushBestServed: 4 } }));
    runWeeklyRewardClaim(state, answer(), storage);
    const save = loadSave(storage);
    expect(save.shopGrowth).toMatchObject({ lunchRushBestServed: 4 });
    expect(save.dex.find((entry) => entry.recipeId === "margherita")?.timesMade).toBe(3);
    expect(save.pitzBalance).toBe(1600);
  });
});
