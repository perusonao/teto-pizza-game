import { act, renderHook, waitFor } from "@testing-library/react";
import { useReducer } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ClaimWeeklyRankRewardResult } from "../firebase/claimWeeklyRankReward";
import { gameReducer } from "./gameReducer";
import { loadSave, SAVE_STORAGE_KEY } from "./persistence";
import { resetSaveSessionsForTests } from "./saveSession";
import { buildStartup } from "./startup";
import { MAX_FAILED_CLAIMS_PER_SESSION, useWeeklyRewardClaim } from "./useWeeklyRewardClaim";

/**
 * Issue #1080 P3 (Owner R-7 / R-8 / R-9 / R-10): the HOME side of the weekly reward claim, against the real reducer and the real save
 * (jsdom localStorage). `now` is fixed at 2027-02-09 (JST), so the claimable weeks are 2027-W05 .. W02.
 */

const NOW = Date.parse("2027-02-09T12:00:00+09:00");
const now = () => NOW;

const ok = (rewards: { periodId: string; rank: number; pitz: number }[], finalizedThrough = "weekly_2027-W05"): ClaimWeeklyRankRewardResult => ({
  status: "success",
  finalizedThrough,
  rewards: rewards.map((reward) => ({ ...reward, score: 700 })),
});
const TWO = [
  { periodId: "weekly_2027-W05", rank: 1, pitz: 500 },
  { periodId: "weekly_2027-W04", rank: 4, pitz: 100 },
];

function seed(extra: Record<string, unknown> = {}) {
  localStorage.setItem(
    SAVE_STORAGE_KEY,
    JSON.stringify({
      schemaVersion: 2,
      dex: [{ recipeId: "margherita", discovered: true, bestScore: 90, bestStars: 4, timesMade: 3 }],
      pitzBalance: 1000,
      shopProgress: { reputation: 20, grantedMenuRecipeIds: ["margherita"] },
      ...extra,
    }),
  );
}

function setup(claim: () => Promise<ClaimWeeklyRankRewardResult>, initialActive = true) {
  return renderHook(
    ({ active }) => {
      const [state, dispatch] = useReducer(gameReducer, undefined, () => buildStartup().state);
      const reward = useWeeklyRewardClaim({ active, state, dispatch, claim, now });
      return { state, ...reward };
    },
    { initialProps: { active: initialActive } },
  );
}

beforeEach(() => {
  localStorage.clear();
  resetSaveSessionsForTests();
  seed();
});

describe("useWeeklyRewardClaim", () => {
  it("R-7/R-8: asks on a clear HOME, pays every unpaid week in one write and shows ONE dialog with them all", async () => {
    const claim = vi.fn(() => Promise.resolve(ok(TWO)));
    const { result } = setup(claim);
    await waitFor(() => expect(result.current.dialog).not.toBeNull());
    expect(claim).toHaveBeenCalledTimes(1);
    expect(result.current.dialog).toMatchObject({ totalPitz: 600, credited: [{ periodId: "weekly_2027-W05", pitz: 500 }, { periodId: "weekly_2027-W04", pitz: 100 }] });
    expect(result.current.state.pitzBalance).toBe(1600);
    expect(loadSave().pitzBalance).toBe(1600);
    expect(loadSave().weeklyRewards).toMatchObject({ checkedThrough: "weekly_2027-W05" });
  });

  it("R-7: nothing is asked while something else is in the way, and it is asked when that clears", async () => {
    const claim = vi.fn(() => Promise.resolve(ok(TWO)));
    const { result, rerender } = setup(claim, false);
    await act(async () => {});
    expect(claim).not.toHaveBeenCalled();
    expect(result.current.dialog).toBeNull();
    rerender({ active: true });
    await waitFor(() => expect(result.current.dialog).not.toBeNull());
    expect(claim).toHaveBeenCalledTimes(1);
  });

  it("R-7: an answer that arrives after the player left HOME pays nothing; the next arrival does", async () => {
    let resolve!: (value: ClaimWeeklyRankRewardResult) => void;
    const claim = vi
      .fn<() => Promise<ClaimWeeklyRankRewardResult>>()
      .mockImplementationOnce(() => new Promise((r) => (resolve = r)))
      .mockImplementation(() => Promise.resolve(ok(TWO)));
    const { result, rerender } = setup(claim);
    rerender({ active: false });
    await act(async () => resolve(ok(TWO)));
    expect(result.current.state.pitzBalance).toBe(1000);
    expect(result.current.dialog).toBeNull();
    rerender({ active: true });
    await waitFor(() => expect(result.current.dialog).not.toBeNull());
    expect(result.current.state.pitzBalance).toBe(1600);
  });

  it("R-7: an answer that arrives after unmount pays nothing and leaves the save untouched", async () => {
    let resolve!: (value: ClaimWeeklyRankRewardResult) => void;
    const claim = vi.fn<() => Promise<ClaimWeeklyRankRewardResult>>(() => new Promise((r) => (resolve = r)));
    const { unmount } = setup(claim);
    unmount();
    await act(async () => resolve(ok(TWO)));
    expect(loadSave().pitzBalance).toBe(1000);
    expect(loadSave().weeklyRewards).toBeUndefined();
  });

  it("R-9: an answer with nothing to pay shows no dialog, pays nothing, and the same HOME is not asked again", async () => {
    const claim = vi.fn(() => Promise.resolve(ok([])));
    const { result, rerender } = setup(claim);
    await waitFor(() => expect(loadSave().weeklyRewards?.checkedThrough).toBe("weekly_2027-W05"));
    expect(result.current.dialog).toBeNull();
    expect(result.current.state.pitzBalance).toBe(1000);
    rerender({ active: false });
    rerender({ active: true });
    await act(async () => {});
    expect(claim).toHaveBeenCalledTimes(1);
  });

  it("a save that has already heard about the newest finished week is not asked", async () => {
    seed({ weeklyRewards: { v: 1, checkedThrough: "weekly_2027-W05", claimed: {} } });
    const claim = vi.fn(() => Promise.resolve(ok(TWO)));
    setup(claim);
    await act(async () => {});
    expect(claim).not.toHaveBeenCalled();
  });

  it("before the first paying week has finished nothing is asked", async () => {
    const claim = vi.fn(() => Promise.resolve(ok(TWO)));
    renderHook(() => {
      const [state, dispatch] = useReducer(gameReducer, undefined, () => buildStartup().state);
      return useWeeklyRewardClaim({ active: true, state, dispatch, claim, now: () => Date.parse("2027-01-05T12:00:00+09:00") });
    });
    await act(async () => {});
    expect(claim).not.toHaveBeenCalled();
  });

  it("the dialog closes on dismiss and does not come back for the same week", async () => {
    const claim = vi.fn(() => Promise.resolve(ok(TWO)));
    const { result, rerender } = setup(claim);
    await waitFor(() => expect(result.current.dialog).not.toBeNull());
    act(() => result.current.dismiss());
    expect(result.current.dialog).toBeNull();
    rerender({ active: false });
    rerender({ active: true });
    await act(async () => {});
    expect(result.current.dialog).toBeNull();
    expect(claim).toHaveBeenCalledTimes(1);
    expect(result.current.state.pitzBalance).toBe(1600);
  });

  it("R-10: unavailable (Firebase unset / no sign-in) is quiet and is not asked again this session", async () => {
    const claim = vi.fn(() => Promise.resolve<ClaimWeeklyRankRewardResult>({ status: "unavailable" }));
    const { result, rerender } = setup(claim);
    await act(async () => {});
    rerender({ active: false });
    rerender({ active: true });
    await act(async () => {});
    expect(claim).toHaveBeenCalledTimes(1);
    expect(result.current.dialog).toBeNull();
    expect(result.current.state.pitzBalance).toBe(1000);
  });

  it("R-10: a failed call is quiet, asked again at the next HOME arrival, and it pays once it works", async () => {
    const claim = vi
      .fn<() => Promise<ClaimWeeklyRankRewardResult>>()
      .mockResolvedValueOnce({ status: "failed", message: "network" })
      .mockResolvedValue(ok(TWO));
    const { result, rerender } = setup(claim);
    await act(async () => {});
    expect(result.current.dialog).toBeNull();
    expect(result.current.state.pitzBalance).toBe(1000);
    rerender({ active: false });
    rerender({ active: true });
    await waitFor(() => expect(result.current.dialog).not.toBeNull());
    expect(claim).toHaveBeenCalledTimes(2);
    expect(result.current.state.pitzBalance).toBe(1600);
  });

  it(`R-10: after ${MAX_FAILED_CLAIMS_PER_SESSION} failures the session stops asking`, async () => {
    const claim = vi.fn(() => Promise.resolve<ClaimWeeklyRankRewardResult>({ status: "failed", message: "network" }));
    const { rerender } = setup(claim);
    for (let i = 0; i < MAX_FAILED_CLAIMS_PER_SESSION + 2; i += 1) {
      await act(async () => {});
      rerender({ active: false });
      rerender({ active: true });
    }
    await act(async () => {});
    expect(claim).toHaveBeenCalledTimes(MAX_FAILED_CLAIMS_PER_SESSION);
  });

  it("R-10: a call that throws is a failure too (quiet, nothing paid)", async () => {
    const claim = vi.fn(() => Promise.reject<ClaimWeeklyRankRewardResult>(new Error("boom")));
    const { result } = setup(claim);
    await act(async () => {});
    expect(result.current.dialog).toBeNull();
    expect(result.current.state.pitzBalance).toBe(1000);
  });

  it("a save that cannot take the write (another tab wrote first): nothing paid, asked again next arrival", async () => {
    const claim = vi.fn(() => Promise.resolve(ok(TWO)));
    const { result, rerender } = setup(claim);
    // Another tab raised the saved Pitz before this answer was applied.
    localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify({ ...JSON.parse(localStorage.getItem(SAVE_STORAGE_KEY)!), pitzBalance: 1500 }));
    await act(async () => {});
    expect(result.current.state.pitzBalance).toBe(1000);
    expect(JSON.parse(localStorage.getItem(SAVE_STORAGE_KEY)!).pitzBalance).toBe(1500);
    rerender({ active: false });
    rerender({ active: true });
    await act(async () => {});
    expect(claim).toHaveBeenCalledTimes(2);
  });
});
