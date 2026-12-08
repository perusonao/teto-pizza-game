import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { existsSync } from "node:fs";
import { join } from "node:path";

/**
 * Phase 5 PR-2b (replaces progressionModelFlag.test.ts; legacy removal list 4-2a, Owner K1 = (a) / K2 = (a)): there is one progression
 * model and nothing selects it. No URL parameter, build mode or stored key changes it, and starting up never touches storage for it.
 * (The production-query cases of the old test are kept, now against `activeProgressionModel()`.)
 */

const DEV_KEY = "teto.dev.progressionModel";
const PREVIEW_KEY = "teto-pizza-preview-progression-model";

async function modelFor(search: string) {
  window.history.replaceState({}, "", `/${search}`);
  vi.resetModules();
  const mod = await import("./progressionModel");
  return { active: mod.activeProgressionModel(), shop: mod.SHOP_PROGRESSION };
}

beforeEach(() => window.localStorage.clear());
afterEach(() => {
  window.localStorage.clear();
  window.history.replaceState({}, "", "/");
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  vi.resetModules();
});

describe("the progression model has no switch", () => {
  it("the switch modules are gone", () => {
    for (const name of ["progressionModelFlag", "progressionParam", "progressionModelId", "shopCopy"]) {
      expect(existsSync(join(__dirname, `${name}.ts`))).toBe(false);
    }
    expect(existsSync(join(__dirname, "../dough2/dough2Flag.ts"))).toBe(false);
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
    vi.stubEnv("DEV", false);
    vi.stubEnv("VITE_PREVIEW_MODE", "");
    window.localStorage.setItem(DEV_KEY, "legacy");
    window.localStorage.setItem(PREVIEW_KEY, "legacy");
    const read = vi.spyOn(Storage.prototype, "getItem");
    const write = vi.spyOn(Storage.prototype, "setItem");
    const { active, shop } = await modelFor(search);
    expect(active).toBe(shop);
    expect(read).not.toHaveBeenCalled();
    expect(write).not.toHaveBeenCalled();
  });

  it.each(["DEV", "PREVIEW"])("%s: ?progression=legacy no longer selects anything, and nothing is remembered", async (kind) => {
    vi.stubEnv("DEV", kind === "DEV");
    vi.stubEnv("VITE_PREVIEW_MODE", kind === "PREVIEW" ? "1" : "");
    const write = vi.spyOn(Storage.prototype, "setItem");
    const { active, shop } = await modelFor("?progression=legacy");
    expect(active).toBe(shop);
    expect(write).not.toHaveBeenCalled();
  });

  it("K2: the old Preview / DEV keys are ignored and left where they are", async () => {
    window.localStorage.setItem(DEV_KEY, "legacy");
    window.localStorage.setItem(PREVIEW_KEY, "legacy");
    window.localStorage.setItem("teto-pizza-save-v1", "PRODUCTION-SAVE");
    const read = vi.spyOn(Storage.prototype, "getItem");
    const { active, shop } = await modelFor("");
    expect(active).toBe(shop);
    expect(read).not.toHaveBeenCalled();
    expect(window.localStorage.getItem(DEV_KEY)).toBe("legacy");
    expect(window.localStorage.getItem(PREVIEW_KEY)).toBe("legacy");
    expect(window.localStorage.getItem("teto-pizza-save-v1")).toBe("PRODUCTION-SAVE");
  });
});
