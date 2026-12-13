import { afterEach, describe, expect, it } from "vitest";
import { isRegularsEnabled, REGULARS_ENABLED } from "../state/regularsFlag";
import {
  REGULARS_PREVIEW_ON_VALUE,
  REGULARS_PREVIEW_PARAM,
  REGULARS_REQUEST_PRESET_PARAM,
  regularsPreviewOptedIn,
  regularsRequestPresetFromLocation,
  resetRegularsPreviewForTest,
  resolveRegularsPreviewOptIn,
  resolveRegularsRequestPreset,
} from "./regularsPreview";

const INITIAL_URL = window.location.href;

afterEach(() => {
  window.history.replaceState(null, "", INITIAL_URL);
  resetRegularsPreviewForTest();
});

describe("resolveRegularsPreviewOptIn (常連 1.0 PR-3)", () => {
  it("is on only for exactly one ?regularsPreview=on", () => {
    expect(REGULARS_PREVIEW_PARAM).toBe("regularsPreview");
    expect(REGULARS_PREVIEW_ON_VALUE).toBe("on");
    expect(resolveRegularsPreviewOptIn("?regularsPreview=on")).toBe(true);
    expect(resolveRegularsPreviewOptIn("?a=1&regularsPreview=on&b=2")).toBe(true);
  });

  it("is off for any other value, repeat, casing mismatch, or non-string", () => {
    for (const q of ["", "?regularsPreview=", "?regularsPreview=1", "?regularsPreview=ON", "?regularspreview=on", "?regularsPreview=on&regularsPreview=on"]) {
      expect(resolveRegularsPreviewOptIn(q)).toBe(false);
    }
    expect(resolveRegularsPreviewOptIn(undefined)).toBe(false);
    expect(resolveRegularsPreviewOptIn(null)).toBe(false);
  });
});

describe("regularsPreviewOptedIn / isRegularsEnabled (DEV build)", () => {
  it("has the production flag ON; the query only drives the Preview opt-in (presets / request) for the page load", () => {
    expect(REGULARS_ENABLED).toBe(true);
    expect(isRegularsEnabled()).toBe(true);
    expect(regularsPreviewOptedIn()).toBe(false);
    window.history.replaceState(null, "", "?regularsPreview=on");
    resetRegularsPreviewForTest();
    expect(regularsPreviewOptedIn()).toBe(true);
    expect(isRegularsEnabled()).toBe(true);
    window.history.replaceState(null, "", INITIAL_URL); // cached for the page load
    expect(regularsPreviewOptedIn()).toBe(true);
    resetRegularsPreviewForTest();
    expect(regularsPreviewOptedIn()).toBe(false);
    expect(isRegularsEnabled()).toBe(true);
  });
});

describe("resolveRegularsRequestPreset (常連 1.0 PR-5)", () => {
  it("is on only for exactly one ?regularsRequest=now", () => {
    expect(REGULARS_REQUEST_PRESET_PARAM).toBe("regularsRequest");
    expect(resolveRegularsRequestPreset("?regularsPreview=on&regularsRequest=now")).toBe(true);
    for (const q of ["", "?regularsRequest=", "?regularsRequest=NOW", "?regularsRequest=1", "?regularsRequest=now&regularsRequest=now", "?regularsrequest=now"]) {
      expect(resolveRegularsRequestPreset(q)).toBe(false);
    }
    expect(resolveRegularsRequestPreset(undefined)).toBe(false);
  });

  it("needs the opt-in: without ?regularsPreview=on the location preset is false", () => {
    window.history.replaceState(null, "", "/?regularsRequest=now");
    resetRegularsPreviewForTest();
    expect(regularsRequestPresetFromLocation()).toBe(false);
    window.history.replaceState(null, "", "/?regularsPreview=on&regularsRequest=now");
    resetRegularsPreviewForTest();
    expect(regularsRequestPresetFromLocation()).toBe(true);
  });
});
