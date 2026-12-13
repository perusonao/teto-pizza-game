import { afterEach, describe, expect, it } from "vitest";
import { isShopScaleEnabled, SHOP_SCALE_ENABLED } from "../state/shopScaleFlag";
import { buildStartup } from "../state/startup";
import { starterStockOf } from "../state/starterPantry";
import {
  resetShopScalePreviewForTest,
  resolveShopScalePreviewOptIn,
  resolveShopScalePreviewOptOut,
  SHOP_SCALE_PREVIEW_ON_VALUE,
  SHOP_SCALE_PREVIEW_PARAM,
  shopScalePreviewOptedIn,
  shopScalePreviewOptedOut,
} from "./shopScalePreview";

const INITIAL_URL = window.location.href;

afterEach(() => {
  window.history.replaceState(null, "", INITIAL_URL);
  resetShopScalePreviewForTest();
});

describe("resolveShopScalePreviewOptIn (Q-P1-4 Option B)", () => {
  it("is on only for exactly one ?shopScale=on", () => {
    expect(SHOP_SCALE_PREVIEW_PARAM).toBe("shopScale");
    expect(SHOP_SCALE_PREVIEW_ON_VALUE).toBe("on");
    expect(resolveShopScalePreviewOptIn("?shopScale=on")).toBe(true);
    expect(resolveShopScalePreviewOptIn("?a=1&shopScale=on&b=2")).toBe(true);
  });

  it("is off for any other value, repeat, casing mismatch, or non-string", () => {
    for (const q of [
      "",
      "?",
      "?shopScale=off",
      "?shopScale=1",
      "?shopScale=true",
      "?shopScale=",
      "?shopScale=ON",
      "?shopScale=on&shopScale=on",
      "?shopScale=on&shopScale=off",
      "?shopscale=on",
      "?cookPrep=on",
    ]) {
      expect(resolveShopScalePreviewOptIn(q), q).toBe(false);
    }
    expect(resolveShopScalePreviewOptIn(undefined)).toBe(false);
    expect(resolveShopScalePreviewOptIn(null)).toBe(false);
    expect(resolveShopScalePreviewOptIn(1)).toBe(false);
  });

  it("has SHOP_SCALE_ENABLED ON in production; ?shopScale=on is only the (now redundant) Preview / DEV opt-in", () => {
    expect(SHOP_SCALE_ENABLED).toBe(true);
    expect(shopScalePreviewOptedIn()).toBe(false);
    expect(isShopScaleEnabled()).toBe(true);

    window.history.replaceState(null, "", "/?shopScale=on");
    resetShopScalePreviewForTest();

    expect(shopScalePreviewOptedIn()).toBe(true);
    expect(isShopScaleEnabled()).toBe(true);

    const startup = buildStartup(null, { now: Date.UTC(2026, 11, 10, 0, 0, 0) });
    expect(startup.state.shopScaleEnabled).toBe(true);
    expect(starterStockOf(startup.state.shopGrowth, "tomato-sauce")).toBe(10);
    expect(starterStockOf(startup.state.shopGrowth, "mozzarella")).toBe(30);
    expect(starterStockOf(startup.state.shopGrowth, "basil")).toBe(20);
  });

  it("is ON in buildStartup even without ?shopScale=on (production default)", () => {
    window.history.replaceState(null, "", "/");
    resetShopScalePreviewForTest();

    const startup = buildStartup(null, { now: Date.UTC(2026, 11, 10, 0, 0, 0) });
    expect(startup.state.shopScaleEnabled).toBe(true);
    expect(starterStockOf(startup.state.shopGrowth, "mozzarella")).toBe(30);
  });
});

describe("?shopScale=off (Preview / DEV rollback-path check)", () => {
  it("resolveShopScalePreviewOptOut is on only for exactly one ?shopScale=off", () => {
    expect(resolveShopScalePreviewOptOut("?shopScale=off")).toBe(true);
    for (const q of ["", "?shopScale=", "?shopScale=OFF", "?shopScale=on", "?shopScale=off&shopScale=off", "?shopscale=off"]) {
      expect(resolveShopScalePreviewOptOut(q), q).toBe(false);
    }
    expect(resolveShopScalePreviewOptOut(undefined)).toBe(false);
  });

  it("forces the flag OFF for the page load, even though SHOP_SCALE_ENABLED is true", () => {
    window.history.replaceState(null, "", "/?shopScale=off");
    resetShopScalePreviewForTest();
    expect(shopScalePreviewOptedOut()).toBe(true);
    expect(isShopScaleEnabled()).toBe(false);
    expect(buildStartup(null, { now: Date.UTC(2026, 11, 10, 0, 0, 0) }).state.shopScaleEnabled).toBe(false);
    window.history.replaceState(null, "", "/");
    resetShopScalePreviewForTest();
    expect(isShopScaleEnabled()).toBe(true);
  });
});
