import { beforeEach, describe, expect, it, vi } from "vitest";

const fakeApp = { name: "[DEFAULT]" };
const fakeFunctions = { app: fakeApp };

const getFirebaseApp = vi.fn((): typeof fakeApp | null => fakeApp);
vi.mock("./client", () => ({ getFirebaseApp: () => getFirebaseApp() }));

const ensureAnonymousUser = vi.fn((): Promise<{ uid: string } | null> => Promise.resolve({ uid: "u" }));
vi.mock("./auth", () => ({ ensureAnonymousUser: () => ensureAnonymousUser() }));

const getFunctions = vi.fn((_app: unknown, _region?: string) => fakeFunctions);
const callable = vi.fn();
const httpsCallable = vi.fn((_functions: unknown, _name: string) => callable);
vi.mock("firebase/functions", () => ({
  getFunctions: (app: unknown, region?: string) => getFunctions(app, region),
  httpsCallable: (functions: unknown, name: string) => httpsCallable(functions, name),
}));

const good = { periodId: "weekly_2027-W05", rank: 2, pitz: 300, score: 640 };

async function load() {
  return import("./claimWeeklyRankReward");
}

describe("claimWeeklyRankReward (client)", () => {
  beforeEach(() => {
    vi.resetModules();
    getFirebaseApp.mockClear().mockReturnValue(fakeApp);
    ensureAnonymousUser.mockClear().mockResolvedValue({ uid: "u" });
    getFunctions.mockClear();
    httpsCallable.mockClear();
    callable.mockReset();
  });

  it("handles getFunctions initialization failure without throwing", async () => {
    getFunctions.mockImplementationOnce(() => {
      throw new Error("init failed");
    });
    const { claimWeeklyRankReward } = await load();
    await expect(claimWeeklyRankReward()).resolves.toEqual({ status: "failed", message: "init failed" });
    expect(ensureAnonymousUser).not.toHaveBeenCalled();
  });

  it("Firebase unavailable -> 'unavailable', no sign-in and no call", async () => {
    getFirebaseApp.mockReturnValue(null);
    const { claimWeeklyRankReward } = await load();
    expect(await claimWeeklyRankReward()).toEqual({ status: "unavailable" });
    expect(ensureAnonymousUser).not.toHaveBeenCalled();
    expect(callable).not.toHaveBeenCalled();
  });

  it("no auth user -> 'unavailable', no call", async () => {
    ensureAnonymousUser.mockResolvedValue(null);
    const { claimWeeklyRankReward } = await load();
    expect(await claimWeeklyRankReward()).toEqual({ status: "unavailable" });
    expect(callable).not.toHaveBeenCalled();
  });

  it("calls claimWeeklyRankReward in the Tokyo region with no payload and returns the server's answer", async () => {
    callable.mockResolvedValue({ data: { finalizedThrough: "weekly_2027-W05", rewards: [good] } });
    const { claimWeeklyRankReward } = await load();
    expect(await claimWeeklyRankReward()).toEqual({ status: "success", finalizedThrough: "weekly_2027-W05", rewards: [good] });
    expect(getFunctions).toHaveBeenCalledWith(fakeApp, "asia-northeast1");
    expect(httpsCallable).toHaveBeenCalledWith(fakeFunctions, "claimWeeklyRankReward");
    expect(callable).toHaveBeenCalledWith({});
  });

  it("an empty reward list is a success (nothing to pay, but the week was checked)", async () => {
    callable.mockResolvedValue({ data: { finalizedThrough: "weekly_2027-W05", rewards: [] } });
    const { claimWeeklyRankReward } = await load();
    expect(await claimWeeklyRankReward()).toEqual({ status: "success", finalizedThrough: "weekly_2027-W05", rewards: [] });
  });

  it("a rejected call (network, an older server without the Function) -> 'failed', never throws", async () => {
    callable.mockRejectedValue(new Error("functions/not-found"));
    const { claimWeeklyRankReward } = await load();
    expect(await claimWeeklyRankReward()).toEqual({ status: "failed", message: "functions/not-found" });
  });

  it.each([
    ["no data", null],
    ["no finalizedThrough", { rewards: [] }],
    ["a malformed finalizedThrough", { finalizedThrough: "2027-W05", rewards: [] }],
    ["rewards that is not a list", { finalizedThrough: "weekly_2027-W05", rewards: {} }],
  ])("%s -> 'failed' instead of crediting anything", async (_name, data) => {
    callable.mockResolvedValue({ data });
    const { claimWeeklyRankReward } = await load();
    expect((await claimWeeklyRankReward()).status).toBe("failed");
  });

  it("drops an unusable reward entry but keeps the good ones, and keeps the first of a duplicated week", async () => {
    callable.mockResolvedValue({
      data: {
        finalizedThrough: "weekly_2027-W05",
        rewards: [
          good,
          { ...good, periodId: "weekly_2027-W05", pitz: 500 },
          { ...good, periodId: "weekly_2027-W04", rank: 11 },
          { ...good, periodId: "weekly_2027-W03", pitz: 501 },
          { ...good, periodId: "weekly_2027-W02", pitz: 0 },
          { ...good, periodId: "weekly_2027-W02", pitz: 1.5 },
          { ...good, periodId: "monthly_2027-02" },
          { ...good, periodId: "weekly_2027-W01", score: Number.NaN },
          "x",
          null,
        ],
      },
    });
    const { claimWeeklyRankReward } = await load();
    expect(await claimWeeklyRankReward()).toEqual({ status: "success", finalizedThrough: "weekly_2027-W05", rewards: [good] });
  });

  it("ignores scores below the one-pizza minimum without masking a valid reward for that week", async () => {
    const { claimWeeklyRankReward } = await load();
    const eligible = { ...good, score: 100 };
    callable.mockResolvedValue({
      data: { finalizedThrough: good.periodId, rewards: [{ ...good, score: 99 }, eligible] },
    });
    await expect(claimWeeklyRankReward()).resolves.toEqual({
      status: "success",
      finalizedThrough: good.periodId,
      rewards: [eligible],
    });
  });
});
