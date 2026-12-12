import { afterEach, describe, expect, it } from "vitest";
import { buildStartup, startupRegulars } from "../state/startup";
import { EMPTY_REGULARS_SAVE, normalizeRegularsSave } from "../state/save/regularsSave";
import { regularsBookView } from "../state/regularsBook";
import { MILESTONES, SATISFACTION_MAX } from "../state/regularsTuning";
import { REGULARS_PRESET_NAMES, regularsPresetByName } from "./regularsPresets";

const REGULARS_PRESETS: Record<string, NonNullable<ReturnType<typeof regularsPresetByName>>> = Object.fromEntries(
  REGULARS_PRESET_NAMES.map((n) => [n, regularsPresetByName(n)!]),
);
import {
  REGULARS_PRESET_PARAM,
  regularsPresetNameFromLocation,
  resetRegularsPreviewForTest,
  resolveRegularsPresetName,
} from "./regularsPreview";

const INITIAL_URL = window.location.href;
afterEach(() => {
  window.history.replaceState(null, "", INITIAL_URL);
  resetRegularsPreviewForTest();
});

describe("regulars verification presets (常連 1.0 PR-4, §6.6-5)", () => {
  it("the design's example exists: フミさん 満足度 28, request wait 0", () => {
    const p = regularsPresetByName("fumi-28")!;
    expect(p.byCustomer.fumi!.sat).toBe(28);
    expect(p.byCustomer.fumi!.reqAt).toBe(0);
  });

  it("every preset is a valid, already-normal save state (the save layer would keep it unchanged)", () => {
    for (const name of REGULARS_PRESET_NAMES) {
      const p = REGULARS_PRESETS[name];
      expect(normalizeRegularsSave(p), name).toEqual(p);
      for (const r of Object.values(p.byCustomer)) {
        expect(r!.sat).toBeGreaterThanOrEqual(0);
        expect(r!.sat).toBeLessThanOrEqual(SATISFACTION_MAX);
        // The ledger is consistent with the satisfaction: nothing reached beyond what the satisfaction ever allowed.
        for (const level of r!.ms) expect(MILESTONES[level - 1].at).toBeLessThanOrEqual(Math.max(r!.sat, 130));
        expect([...r!.ms]).toEqual([...r!.ms].sort((a, b) => a - b));
      }
    }
  });

  it("book-full shows all ten regulars met, with hearts from 0 to 4", () => {
    const view = regularsBookView(REGULARS_PRESETS["book-full"], { playerStage: 5, menuRecipeIds: [] });
    expect(view.metCount).toBe(10);
    const hearts = new Set(view.entries.map((e) => e.hearts));
    expect([...hearts].sort()).toEqual([0, 1, 2, 3, 4]);
  });

  it("an unknown or empty name gives no preset (never a prototype key)", () => {
    expect(regularsPresetByName(null)).toBeNull();
    expect(regularsPresetByName("nope")).toBeNull();
    expect(regularsPresetByName("toString")).toBeNull();
    expect(regularsPresetByName("__proto__")).toBeNull();
  });

  it("the query reads exactly one non-empty name", () => {
    expect(REGULARS_PRESET_PARAM).toBe("regularsPreset");
    expect(resolveRegularsPresetName("?regularsPreset=fumi-28")).toBe("fumi-28");
    expect(resolveRegularsPresetName("?regularsPreset=")).toBeNull();
    expect(resolveRegularsPresetName("?regularsPreset=a&regularsPreset=b")).toBeNull();
    expect(resolveRegularsPresetName("")).toBeNull();
    expect(resolveRegularsPresetName(undefined)).toBeNull();
  });

  it("the location needs ?regularsPreview=on as well (DEV build)", () => {
    window.history.replaceState(null, "", "?regularsPreset=fumi-28");
    resetRegularsPreviewForTest();
    expect(regularsPresetNameFromLocation()).toBeNull();
    window.history.replaceState(null, "", "?regularsPreview=on&regularsPreset=fumi-28");
    resetRegularsPreviewForTest();
    expect(regularsPresetNameFromLocation()).toBe("fumi-28");
  });

  it("startup: the preset replaces the held state only while the regulars are on", () => {
    const p = REGULARS_PRESETS["fumi-28"];
    expect(startupRegulars(undefined, "absent", true, p)).toBe(p);
    expect(startupRegulars(undefined, "absent", false, p)).toBeUndefined();
    expect(startupRegulars(undefined, "newer-version", true, p)).toBeUndefined();
    expect(startupRegulars(undefined, "absent", true, regularsPresetByName("unknown"))).toBe(EMPTY_REGULARS_SAVE);
    expect(startupRegulars(undefined, "absent", true, null)).toBe(EMPTY_REGULARS_SAVE);
  });

  it("buildStartup applies the preset only when asked and the regulars are on", () => {
    const storage = { getItem: () => null, setItem: () => undefined, removeItem: () => undefined } as unknown as Storage;
    const on = buildStartup(storage, { regularsEnabled: true, regularsPresetName: "fumi-28" });
    expect(on.state.regulars?.byCustomer.fumi?.sat).toBe(28);
    const off = buildStartup(storage, { regularsEnabled: false, regularsPresetName: "fumi-28" });
    expect(off.state.regulars).toBeUndefined();
    const plain = buildStartup(storage, { regularsEnabled: true });
    expect(plain.state.regulars?.byCustomer.fumi).toBeUndefined();
  });
});
