import { describe, expect, it } from "vitest";
import {
  ClaimWeeklyRankRewardError,
  handleClaimWeeklyRankReward,
  type ClaimFirestoreLike,
  type StoredWeeklyClaim,
  type WeeklyEntryRow,
} from "./claimWeeklyRankReward";

const jst = (iso: string) => Date.parse(`${iso}+09:00`);
// 2027-02-09 (Tue) is in ISO week 2027-W06: claimable weeks are W05, W04, W03, W02 (first paying week is 2027-W01).
const NOW = jst("2027-02-09T12:00:00");
const WEEKS = ["weekly_2027-W05", "weekly_2027-W04", "weekly_2027-W03", "weekly_2027-W02"];

interface FakeOptions {
  entries?: Record<string, WeeklyEntryRow[]>;
  claims?: Record<string, StoredWeeklyClaim>; // key `${uid}/${periodId}`
  /** Called inside createClaimIfAbsent before the write, to simulate a concurrent writer. */
  beforeCreate?: (uid: string, periodId: string) => void;
}

function fake(options: FakeOptions = {}) {
  const claims = new Map<string, StoredWeeklyClaim>(Object.entries(options.claims ?? {}));
  const calls = { getClaim: 0, readTopEntries: [] as string[], create: 0 };
  const firestore: ClaimFirestoreLike = {
    async getClaim(uid, periodId) {
      calls.getClaim += 1;
      return claims.get(`${uid}/${periodId}`) ?? null;
    },
    async readTopEntries(periodId, limit) {
      calls.readTopEntries.push(periodId);
      return (options.entries?.[periodId] ?? []).slice(0, limit);
    },
    async createClaimIfAbsent(uid, periodId, claim) {
      calls.create += 1;
      options.beforeCreate?.(uid, periodId);
      const existing = claims.get(`${uid}/${periodId}`);
      if (existing) return existing;
      claims.set(`${uid}/${periodId}`, claim);
      return claim;
    },
  };
  return { firestore, claims, calls };
}

const run = (f: ReturnType<typeof fake>, uid = "me", now = NOW) =>
  handleClaimWeeklyRankReward({ uid }, { firestore: f.firestore, now: () => now });

/** Ten entries, `me` at the given 1-based position, scores descending. */
function board(mePosition: number, meScore = 500): WeeklyEntryRow[] {
  return Array.from({ length: 10 }, (_, i) => ({ uid: i + 1 === mePosition ? "me" : `other${i + 1}`, score: meScore + (10 - i) * 10 }));
}

describe("handleClaimWeeklyRankReward", () => {
  it("rejects a call without auth", async () => {
    const f = fake();
    await expect(handleClaimWeeklyRankReward(null, { firestore: f.firestore, now: () => NOW })).rejects.toMatchObject({
      code: "unauthenticated",
    });
    await expect(handleClaimWeeklyRankReward({ uid: "" }, { firestore: f.firestore, now: () => NOW })).rejects.toBeInstanceOf(
      ClaimWeeklyRankRewardError,
    );
    expect(f.calls.getClaim).toBe(0);
  });

  it.each([
    [1, 500],
    [2, 300],
    [3, 200],
    [4, 100],
    [10, 100],
  ])("rank %s pays %s and writes the claim record", async (position, pitz) => {
    const f = fake({ entries: { [WEEKS[0]]: board(position) } });
    const result = await run(f);
    expect(result.rewards).toEqual([{ periodId: WEEKS[0], rank: position, pitz, score: expect.any(Number) }]);
    expect(f.claims.get(`me/${WEEKS[0]}`)).toMatchObject({ rank: position, pitz, tableVersion: 1 });
  });

  it("reports the newest finished week as finalizedThrough, with or without rewards", async () => {
    expect((await run(fake())).finalizedThrough).toBe("weekly_2027-W05");
    expect((await run(fake({ entries: { [WEEKS[0]]: board(1) } }))).finalizedThrough).toBe("weekly_2027-W05");
  });

  it("outside the top 10, or absent from the board: no reward and no record", async () => {
    const f = fake({ entries: { [WEEKS[0]]: board(0), [WEEKS[1]]: [] } });
    const result = await run(f);
    expect(result.rewards).toEqual([]);
    expect(f.claims.size).toBe(0);
    expect(f.calls.create).toBe(0);
  });

  it("R-5: an entry below score 100 (no pizza served) pays nothing even at rank 1", async () => {
    const f = fake({ entries: { [WEEKS[0]]: [{ uid: "me", score: 0 }], [WEEKS[1]]: [{ uid: "me", score: 99 }] } });
    expect((await run(f)).rewards).toEqual([]);
  });

  it("R-5: score exactly 100 pays; a small board pays by position with no minimum head count", async () => {
    const f = fake({ entries: { [WEEKS[0]]: [{ uid: "me", score: 100 }] } });
    expect((await run(f)).rewards).toEqual([{ periodId: WEEKS[0], rank: 1, pitz: 500, score: 100 }]);
  });

  it("R-4: the rank is the position in the order the port returns (ties already ordered by the port)", async () => {
    const tied: WeeklyEntryRow[] = [
      { uid: "a", score: 800 },
      { uid: "me", score: 800 },
      { uid: "z", score: 800 },
    ];
    const result = await run(fake({ entries: { [WEEKS[0]]: tied } }));
    expect(result.rewards[0]).toMatchObject({ rank: 2, pitz: 300 });
  });

  it("R-3: a stored claim is returned as it is, without reading the board or writing again", async () => {
    const stored = { rank: 3, pitz: 200, score: 640, tableVersion: 1 };
    // The board now says rank 1 -- the stored record is immutable and wins.
    const f = fake({ claims: { [`me/${WEEKS[0]}`]: stored }, entries: { [WEEKS[0]]: board(1) } });
    const result = await run(f);
    expect(result.rewards).toEqual([{ periodId: WEEKS[0], rank: 3, pitz: 200, score: 640 }]);
    expect(f.calls.readTopEntries).not.toContain(WEEKS[0]);
    expect(f.calls.create).toBe(0);
  });

  it("R-3: asking twice returns the same result both times (a failed client save is never lost)", async () => {
    const f = fake({ entries: { [WEEKS[0]]: board(2) } });
    const first = await run(f);
    const second = await run(f);
    expect(second).toEqual(first);
    expect(f.calls.create).toBe(1);
  });

  it("R-3: a concurrent writer that wins the create is the record that is returned", async () => {
    const f = fake({
      entries: { [WEEKS[0]]: board(1) },
      beforeCreate: (uid, periodId) => {
        f.claims.set(`${uid}/${periodId}`, { rank: 1, pitz: 500, score: 999, tableVersion: 1 });
      },
    });
    const result = await run(f);
    expect(result.rewards).toEqual([{ periodId: WEEKS[0], rank: 1, pitz: 500, score: 999 }]);
  });

  it("R-8: pays several weeks in one call, newest first, only inside the window", async () => {
    const f = fake({
      entries: {
        [WEEKS[0]]: board(1),
        [WEEKS[1]]: board(5),
        [WEEKS[3]]: board(10),
        // A week outside the window is never read.
        "weekly_2027-W01": board(1),
      },
    });
    const result = await run(f);
    expect(result.rewards.map((r) => [r.periodId, r.pitz])).toEqual([
      [WEEKS[0], 500],
      [WEEKS[1], 100],
      [WEEKS[3], 100],
    ]);
    expect(f.calls.readTopEntries).not.toContain("weekly_2027-W01");
    expect(f.calls.readTopEntries.length).toBe(4);
  });

  it("only ever reads the caller's own claim record (another player's record is never returned)", async () => {
    const f = fake({ claims: { [`other/${WEEKS[0]}`]: { rank: 1, pitz: 500, score: 900, tableVersion: 1 } } });
    expect((await run(f, "me")).rewards).toEqual([]);
  });

  it("R-1: during the 10-minute grace after the Monday boundary the week that just ended is not paid", async () => {
    // 2027-02-08 (Mon) 00:05: W05 ended at 00:00 but is not final until 00:10.
    const early = jst("2027-02-08T00:05:00");
    const f = fake({ entries: { "weekly_2027-W05": board(1), "weekly_2027-W04": board(2) } });
    const result = await run(f, "me", early);
    expect(result.rewards.map((r) => r.periodId)).toEqual(["weekly_2027-W04"]);
    expect(result.finalizedThrough).toBe("weekly_2027-W04");

    const later = await run(fake({ entries: { "weekly_2027-W05": board(1) } }), "me", jst("2027-02-08T00:10:00"));
    expect(later.rewards.map((r) => r.periodId)).toEqual(["weekly_2027-W05"]);
    expect(later.finalizedThrough).toBe("weekly_2027-W05");
  });

  it("open question 1: before the first paying week has finished nothing is paid or read, but finalizedThrough still advances", async () => {
    const f = fake({ entries: { "weekly_2026-W53": board(1), "weekly_2026-W52": board(1) } });
    const result = await run(f, "me", jst("2027-01-05T12:00:00")); // W01 is current
    expect(result.rewards).toEqual([]);
    expect(result.finalizedThrough).toBe("weekly_2026-W53");
    expect(f.calls.readTopEntries).toEqual([]);
  });

  it("open question 1: weeks before the first paying week are skipped even inside the window", async () => {
    const f = fake({ entries: { "weekly_2026-W53": board(1), "weekly_2027-W01": board(2) } });
    const result = await run(f, "me", jst("2027-01-12T12:00:00")); // W02 current; window = W01, W53, W52, W51
    expect(result.rewards.map((r) => r.periodId)).toEqual(["weekly_2027-W01"]);
    expect(f.calls.readTopEntries).toEqual(["weekly_2027-W01"]);
  });
});
