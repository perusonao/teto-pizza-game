import { afterEach, describe, expect, it } from "vitest";
import { isAdvancedOrdersEnabled, ADVANCED_ORDERS_ENABLED } from "../state/advancedOrdersFlag";
import {
  ADVANCED_ORDERS_PREVIEW_OFF_VALUE,
  ADVANCED_ORDERS_PREVIEW_ON_VALUE,
  ADVANCED_ORDERS_PREVIEW_PARAM,
  ADVANCED_ORDER_PRESET_PARAM,
  advancedOrderPresetKindFromLocation,
  advancedOrdersPreviewOptedIn,
  advancedOrdersPreviewOptedOut,
  resetAdvancedOrdersPreviewForTest,
  resolveAdvancedOrderPresetKind,
  resolveAdvancedOrdersPreviewOptIn,
  resolveAdvancedOrdersPreviewOptOut,
} from "./advancedOrdersPreview";

const INITIAL_URL = window.location.href;

afterEach(() => {
  window.history.replaceState(null, "", INITIAL_URL);
  resetAdvancedOrdersPreviewForTest();
});

describe("resolveAdvancedOrdersPreviewOptIn (上級注文 1.0 PR-3)", () => {
  it("is on only for exactly one ?advancedOrdersPreview=on", () => {
    expect(ADVANCED_ORDERS_PREVIEW_PARAM).toBe("advancedOrdersPreview");
    expect(ADVANCED_ORDERS_PREVIEW_ON_VALUE).toBe("on");
    expect(resolveAdvancedOrdersPreviewOptIn("?advancedOrdersPreview=on")).toBe(true);
    expect(resolveAdvancedOrdersPreviewOptIn("?a=1&advancedOrdersPreview=on&b=2")).toBe(true);
  });

  it("is off for any other value, repeat, casing mismatch, or non-string", () => {
    for (const q of ["", "?advancedOrdersPreview=", "?advancedOrdersPreview=1", "?advancedOrdersPreview=ON", "?advancedorderspreview=on", "?advancedOrdersPreview=on&advancedOrdersPreview=on"]) {
      expect(resolveAdvancedOrdersPreviewOptIn(q)).toBe(false);
    }
    expect(resolveAdvancedOrdersPreviewOptIn(undefined)).toBe(false);
    expect(resolveAdvancedOrdersPreviewOptIn(null)).toBe(false);
  });
});

describe("advancedOrdersPreviewOptedIn / isAdvancedOrdersEnabled (DEV build)", () => {
  it("production flag is ON (Owner 決定 2026-12-14); ?advancedOrdersPreview=on keeps it on, =off forces OFF only for the page load", () => {
    expect(ADVANCED_ORDERS_ENABLED).toBe(true);
    expect(isAdvancedOrdersEnabled()).toBe(true);
    window.history.replaceState(null, "", "?advancedOrdersPreview=on");
    resetAdvancedOrdersPreviewForTest();
    expect(advancedOrdersPreviewOptedIn()).toBe(true);
    expect(isAdvancedOrdersEnabled()).toBe(true);
    window.history.replaceState(null, "", "?advancedOrdersPreview=off");
    resetAdvancedOrdersPreviewForTest();
    expect(isAdvancedOrdersEnabled()).toBe(false);
    window.history.replaceState(null, "", INITIAL_URL); // cached for the page load
    expect(isAdvancedOrdersEnabled()).toBe(false);
    resetAdvancedOrdersPreviewForTest();
    expect(isAdvancedOrdersEnabled()).toBe(true);
  });
});

describe("?advancedOrdersPreview=off (上級注文の有効化の条件: OFF 前提の e2e をフラグに依らず OFF で動かす)", () => {
  it("is off-forced only for exactly one ?advancedOrdersPreview=off", () => {
    expect(ADVANCED_ORDERS_PREVIEW_OFF_VALUE).toBe("off");
    expect(resolveAdvancedOrdersPreviewOptOut("?advancedOrdersPreview=off")).toBe(true);
    expect(resolveAdvancedOrdersPreviewOptOut("?a=1&advancedOrdersPreview=off&b=2")).toBe(true);
    for (const q of ["", "?advancedOrdersPreview=on", "?advancedOrdersPreview=OFF", "?advancedorderspreview=off", "?advancedOrdersPreview=off&advancedOrdersPreview=off"]) {
      expect(resolveAdvancedOrdersPreviewOptOut(q)).toBe(false);
    }
    expect(resolveAdvancedOrdersPreviewOptOut(undefined)).toBe(false);
    expect(resolveAdvancedOrdersPreviewOptIn("?advancedOrdersPreview=off")).toBe(false);
  });

  it("forces isAdvancedOrdersEnabled() OFF for the page load whatever ADVANCED_ORDERS_ENABLED is, and the preset with it", () => {
    window.history.replaceState(null, "", "/?advancedOrdersPreview=off&advancedOrder=memory");
    resetAdvancedOrdersPreviewForTest();
    expect(advancedOrdersPreviewOptedOut()).toBe(true);
    expect(advancedOrdersPreviewOptedIn()).toBe(false);
    expect(isAdvancedOrdersEnabled()).toBe(false);
    expect(advancedOrderPresetKindFromLocation()).toBeNull();
    window.history.replaceState(null, "", INITIAL_URL); // cached for the page load
    expect(isAdvancedOrdersEnabled()).toBe(false);
    resetAdvancedOrdersPreviewForTest();
    expect(advancedOrdersPreviewOptedOut()).toBe(false);
    expect(isAdvancedOrdersEnabled()).toBe(ADVANCED_ORDERS_ENABLED);
  });
});

describe("resolveAdvancedOrderPresetKind (上級注文 1.0 PR-5)", () => {
  it("reads exactly one ?advancedOrder=memory|bake", () => {
    expect(ADVANCED_ORDER_PRESET_PARAM).toBe("advancedOrder");
    expect(resolveAdvancedOrderPresetKind("?advancedOrder=memory")).toBe("MEMORY");
    expect(resolveAdvancedOrderPresetKind("?advancedOrdersPreview=on&advancedOrder=bake")).toBe("BAKE");
  });

  it("is null for any other value, repeat, casing mismatch, or non-string", () => {
    for (const q of ["", "?advancedOrder=", "?advancedOrder=both", "?advancedOrder=MEMORY", "?advancedOrder=memory&advancedOrder=bake", "?advancedorder=memory"]) {
      expect(resolveAdvancedOrderPresetKind(q)).toBeNull();
    }
    expect(resolveAdvancedOrderPresetKind(undefined)).toBeNull();
  });

  it("needs the opt-in: without ?advancedOrdersPreview=on the location preset is null", () => {
    window.history.replaceState(null, "", "/?advancedOrder=memory");
    resetAdvancedOrdersPreviewForTest();
    expect(advancedOrderPresetKindFromLocation()).toBeNull();
    window.history.replaceState(null, "", "/?advancedOrdersPreview=on&advancedOrder=memory");
    resetAdvancedOrdersPreviewForTest();
    expect(advancedOrderPresetKindFromLocation()).toBe("MEMORY");
  });
});
