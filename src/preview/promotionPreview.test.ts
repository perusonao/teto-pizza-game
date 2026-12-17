import { afterEach, describe, expect, it } from "vitest";
import { loadSave } from "../state/persistence";
import { buildStartup } from "../state/startup";
import { rankUpStatusOf } from "../state/rankUpState";
import { hasPromotionCutover, isShopPromotionActive, setShopPromotionOverride } from "../state/save/shopGrowthRecords";
import { memoryStorage } from "../state/testSupport/memoryStorage";
import {
  PROMOTION_PRESETS,
  activatePromotionPreview,
  applyPromotionPreset,
  parsePromotionPreset,
  resolvePromotionSwitch,
} from "./promotionPreview";

/** #1002 PR-C (design §6.5): the Preview / DEV promotion switch and its presets. */

afterEach(() => setShopPromotionOverride(null));

describe("the switch", () => {
  it("?promotion=on or a known preset turns it on; anything else does not", () => {
    expect(resolvePromotionSwitch("?promotion=on")).toBe(true);
    expect(resolvePromotionSwitch("?promotionPreset=shokunin-near")).toBe(true);
    expect(resolvePromotionSwitch("?promotion=1")).toBe(false);
    expect(resolvePromotionSwitch("?promotionPreset=nope")).toBe(false);
    expect(resolvePromotionSwitch("")).toBe(false);
    expect(resolvePromotionSwitch(undefined)).toBe(false);
    expect(parsePromotionPreset("?promotionPreset=pre-cutover")).toBe("pre-cutover");
  });

  it("activates the promotion for the page load; no seed without a Preview build or on a reload", () => {
    const storage = memoryStorage();
    // #1002 PR-D: the promotion is on in production; pinned off here (a rollback build) to show the switch still turns it on.
    setShopPromotionOverride(false);
    expect(isShopPromotionActive()).toBe(false);
    expect(activatePromotionPreview("?promotionPreset=shokunin-near", storage, false, "navigate")).toEqual({ active: true, preset: null });
    expect(isShopPromotionActive()).toBe(true);
    expect(storage.keys()).toEqual([]);
    expect(activatePromotionPreview("?promotionPreset=shokunin-near", storage, true, "reload").preset).toBeNull();
    expect(activatePromotionPreview("?promotionPreset=shokunin-near", storage, true, "navigate").preset).toBe("shokunin-near");
  });

  it("off: nothing happens (the build's own value stays: on since #1002 PR-D)", () => {
    expect(activatePromotionPreview("?x=1", memoryStorage(), true, "navigate")).toEqual({ active: false, preset: null });
    expect(isShopPromotionActive()).toBe(true);
    setShopPromotionOverride(false);
    expect(activatePromotionPreview("?x=1", memoryStorage(), true, "navigate")).toEqual({ active: false, preset: null });
    expect(isShopPromotionActive()).toBe(false);
  });
});

describe("presets (what the HV shows)", () => {
  function stateOf(id: (typeof PROMOTION_PRESETS)[number]["id"]) {
    const storage = memoryStorage();
    expect(applyPromotionPreset(id, storage)).toBe(true);
    setShopPromotionOverride(true);
    return { storage, state: buildStartup(storage).state };
  }

  it("every preset stores", () => {
    for (const preset of PROMOTION_PRESETS) expect(applyPromotionPreset(preset.id, memoryStorage())).toBe(true);
  });

  it("shokunin-near: 一人前, reputation 105, 0 special orders, 9 kinds, 1 regular at 顔なじみ -- not ready (3 rows, PR-E)", () => {
    const { state } = stateOf("shokunin-near");
    const status = rankUpStatusOf(state)!;
    expect(status.targetRank).toBe(4);
    expect(status.rows.map((r) => [r.kind, r.current, r.met])).toEqual([
      ["REPUTATION", 105, false],
      ["DINNER", 0, false],
      ["SERVED_KINDS", 9, false],
      ["REGULARS", 1, false],
    ]);
  });

  it("shokunin-ready-short: every condition met (2 regulars at 顔なじみ), Pitz short of the fee", () => {
    const { state } = stateOf("shokunin-ready-short");
    const status = rankUpStatusOf(state)!;
    expect(status).toMatchObject({ targetRank: 4, conditionsMet: true, fee: 800, feeMet: false });
    expect(status.rows.find((r) => r.kind === "REGULARS")).toMatchObject({ current: 2, target: 2, met: true });
  });

  it("ichininmae-ready: 一人前's conditions met and the fee affordable", () => {
    const { state } = stateOf("ichininmae-ready");
    expect(rankUpStatusOf(state)).toMatchObject({ targetRank: 3, conditionsMet: true, feeMet: true });
  });

  it("pre-cutover: stored without the mark, saved rank below the reputation's; the first start with the switch raises it once", () => {
    const storage = memoryStorage();
    expect(applyPromotionPreset("pre-cutover", storage)).toBe(true);
    const growth = loadSave(storage).shopGrowth!;
    expect(hasPromotionCutover(growth)).toBe(false);
    expect(growth.rank).toBe(3);
    setShopPromotionOverride(true);
    const raised = buildStartup(storage).state.shopGrowth!;
    expect(raised.rank).toBe(4);
    expect(hasPromotionCutover(raised)).toBe(true);
  });
});
