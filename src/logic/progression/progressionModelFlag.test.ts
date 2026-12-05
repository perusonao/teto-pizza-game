import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import flagSource from "./progressionModelFlag.ts?raw";
import { parseProgressionParam } from "./progressionParam";

/**
 * Phase 5 PR-2a (legacy removal list §1-1, Owner K1 = (a) / K2 = (a)): the flag is resolved once at module initialization.
 * Production is always shop; Preview / DEV honour `?progression=legacy` for one page load only; no stored key is read or written;
 * there is no readiness fallback. The production bundle is also exercised by the isolation gate and the built-Web smoke test.
 */

const DEV_KEY = "teto.dev.progressionModel";
const PREVIEW_KEY = "teto-pizza-preview-progression-model";

async function idFor(search: string): Promise<string> {
  window.history.replaceState({}, "", `/${search}`);
  vi.resetModules();
  const flag = await import("./progressionModelFlag");
  expect(flag.progressionModelId()).toBe(flag.PROGRESSION_MODEL_ID);
  return flag.PROGRESSION_MODEL_ID;
}

async function activeIdFor(search: string): Promise<string> {
  window.history.replaceState({}, "", `/${search}`);
  vi.resetModules();
  return (await import("./progressionModel")).activeProgressionModel().id;
}

function asProduction() {
  vi.stubEnv("DEV", false);
  vi.stubEnv("VITE_PREVIEW_MODE", "");
}

beforeEach(() => window.localStorage.clear());
afterEach(() => {
  window.localStorage.clear();
  window.history.replaceState({}, "", "/");
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.resetModules();
});

describe("progression model flag", () => {
  it("has no production default to roll back, no stored keys and no readiness gate any more", () => {
    expect(flagSource).not.toMatch(/PROGRESSION_MODEL_PRODUCTION_DEFAULT/);
    expect(flagSource).not.toMatch(/localStorage/);
    expect(flagSource).not.toMatch(/canEnableShopProgression/);
  });

  it("nothing set: shop", async () => {
    expect(await idFor("")).toBe("shop");
    expect(await activeIdFor("")).toBe("shop");
  });

  it("an unrelated parameter or an unknown value changes nothing", async () => {
    expect(await idFor("?hv=normal")).toBe("shop");
    expect(await idFor("?progression=reputation")).toBe("shop");
    expect(window.localStorage.getItem(PREVIEW_KEY)).toBeNull();
  });

  it("DEV: ?progression=legacy selects legacy for this page load only; nothing is remembered", async () => {
    const write = vi.spyOn(Storage.prototype, "setItem");
    expect(await idFor("?progression=legacy")).toBe("legacy");
    expect(await idFor("")).toBe("shop");
    expect(await idFor("?progression=shop")).toBe("shop");
    expect(write).not.toHaveBeenCalled();
  });

  it("K2: the old Preview / DEV keys are ignored and left where they are", async () => {
    window.localStorage.setItem(DEV_KEY, "legacy");
    window.localStorage.setItem(PREVIEW_KEY, "legacy");
    window.localStorage.setItem("teto-pizza-save-v1", "PRODUCTION-SAVE");
    const read = vi.spyOn(Storage.prototype, "getItem");
    expect(await idFor("")).toBe("shop");
    expect(read).not.toHaveBeenCalled();
    expect(window.localStorage.getItem(DEV_KEY)).toBe("legacy");
    expect(window.localStorage.getItem(PREVIEW_KEY)).toBe("legacy");
    expect(window.localStorage.getItem("teto-pizza-save-v1")).toBe("PRODUCTION-SAVE");
  });

  it.each([
    "",
    "?progression=",
    "?progression=reputation",
    "?progression=shop",
    "?progression=legacy",
    "?progression=legacy&progression=shop",
    "?progression=shop&progression=legacy",
  ])("production is shop for %j without consulting storage", async (search) => {
    asProduction();
    window.localStorage.setItem(DEV_KEY, "legacy");
    window.localStorage.setItem(PREVIEW_KEY, "legacy");
    const read = vi.spyOn(Storage.prototype, "getItem");
    const write = vi.spyOn(Storage.prototype, "setItem");
    expect(await idFor(search)).toBe("shop");
    expect(await activeIdFor(search)).toBe("shop");
    const { resolveProgressionModelId } = await import("./progressionModelFlag");
    expect(resolveProgressionModelId()).toBe("shop");
    expect(read).not.toHaveBeenCalled();
    expect(write).not.toHaveBeenCalled();
  });

  it("production treats a missing location as no query", async () => {
    asProduction();
    vi.stubGlobal("location", undefined);
    vi.resetModules();
    const { PROGRESSION_MODEL_ID, resolveProgressionModelId } = await import("./progressionModelFlag");
    expect(PROGRESSION_MODEL_ID).toBe("shop");
    expect(resolveProgressionModelId()).toBe("shop");
  });

  it("a Preview build (not DEV) honours the URL for one load, never a stored key", async () => {
    vi.stubEnv("DEV", false);
    vi.stubEnv("VITE_PREVIEW_MODE", "1");
    window.localStorage.setItem(DEV_KEY, "legacy");
    window.localStorage.setItem(PREVIEW_KEY, "legacy");
    expect(await idFor("")).toBe("shop");
    expect(await idFor("?progression=legacy&progression=shop")).toBe("legacy");
    expect(await idFor("")).toBe("shop");
    expect(await idFor("?progression=shop")).toBe("shop");
    expect(await idFor("")).toBe("shop");
  });
});

describe("Preview / DEV instruction parsing", () => {
  it("parses only shop / legacy", () => {
    expect(parseProgressionParam("?progression=shop")).toBe("shop");
    expect(parseProgressionParam("?progression=legacy")).toBe("legacy");
    expect(parseProgressionParam("?progression=")).toBeNull();
    expect(parseProgressionParam("?progression=SHOP")).toBeNull();
    expect(parseProgressionParam(undefined)).toBeNull();
    expect(parseProgressionParam("?progression=legacy&progression=shop")).toBe("legacy");
    expect(parseProgressionParam("?progression=shop&progression=legacy")).toBe("shop");
    expect(parseProgressionParam("?progression=unknown&progression=legacy")).toBeNull();
  });
});
