import { afterEach, describe, expect, it } from "vitest";
import { isPurchaseEnabled, PURCHASE_ENABLED } from "../state/purchaseFlag";
import {
  PURCHASE_ENTITLEMENT_PARAM,
  PURCHASE_PREVIEW_ON_VALUE,
  PURCHASE_PREVIEW_PARAM,
  purchaseEntitlementOverrideFromLocation,
  purchasePreviewOptedIn,
  resetPurchasePreviewForTest,
  resolvePurchaseEntitlementOverride,
  resolvePurchasePreviewOptIn,
} from "./purchasePreview";

const INITIAL_URL = window.location.href;

afterEach(() => {
  window.history.replaceState(null, "", INITIAL_URL);
  resetPurchasePreviewForTest();
});

describe("resolvePurchasePreviewOptIn (本編購入 1.0 PR-1)", () => {
  it("is on only for exactly one ?purchasePreview=on", () => {
    expect(PURCHASE_PREVIEW_PARAM).toBe("purchasePreview");
    expect(PURCHASE_PREVIEW_ON_VALUE).toBe("on");
    expect(resolvePurchasePreviewOptIn("?purchasePreview=on")).toBe(true);
    expect(resolvePurchasePreviewOptIn("?a=1&purchasePreview=on")).toBe(true);
  });

  it("is off for any other value, repeat, casing mismatch, or non-string", () => {
    for (const q of ["", "?purchasePreview=", "?purchasePreview=1", "?purchasePreview=ON", "?purchasepreview=on", "?purchasePreview=on&purchasePreview=on"]) {
      expect(resolvePurchasePreviewOptIn(q)).toBe(false);
    }
    expect(resolvePurchasePreviewOptIn(undefined)).toBe(false);
  });
});

describe("resolvePurchaseEntitlementOverride", () => {
  it("accepts exactly one owned / none", () => {
    expect(PURCHASE_ENTITLEMENT_PARAM).toBe("purchaseEntitlement");
    expect(resolvePurchaseEntitlementOverride("?purchaseEntitlement=owned")).toBe("owned");
    expect(resolvePurchaseEntitlementOverride("?purchaseEntitlement=none")).toBe("none");
    for (const q of ["", "?purchaseEntitlement=", "?purchaseEntitlement=OWNED", "?purchaseEntitlement=owned&purchaseEntitlement=owned", "?purchaseEntitlement=yes"]) {
      expect(resolvePurchaseEntitlementOverride(q)).toBeNull();
    }
    expect(resolvePurchaseEntitlementOverride(null)).toBeNull();
  });
});

describe("isPurchaseEnabled / overrides (DEV build)", () => {
  it("the production flag is OFF and nothing turns it on without the query", () => {
    expect(PURCHASE_ENABLED).toBe(false);
    expect(purchasePreviewOptedIn()).toBe(false);
    expect(isPurchaseEnabled()).toBe(false);
    expect(purchaseEntitlementOverrideFromLocation()).toBeNull();
  });

  it("?purchasePreview=on turns it on for the page load; the value is read once", () => {
    window.history.replaceState(null, "", "/?purchasePreview=on&purchaseEntitlement=owned");
    expect(isPurchaseEnabled()).toBe(true);
    expect(purchaseEntitlementOverrideFromLocation()).toBe("owned");
    window.history.replaceState(null, "", "/");
    expect(isPurchaseEnabled()).toBe(true);
    expect(purchaseEntitlementOverrideFromLocation()).toBe("owned");
  });
});
