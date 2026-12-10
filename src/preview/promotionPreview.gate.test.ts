// @vitest-environment node
import path from "node:path";
import { build } from "vite";
import { afterAll, describe, expect, it } from "vitest";
import { PROMOTION_PARAM, PROMOTION_PREVIEW_MARK, PROMOTION_PRESET_PARAM } from "./promotionPreview";

/**
 * #1002 PR-C (design §6.5, R-10): the promotion switch is Preview / DEV only. The PRODUCTION bundle carries none of
 * ./promotionPreview.ts (no preset query name, no mark, no preset id); a Preview bundle does (positive control). Real, in-memory
 * `vite build`s of this tree, the same shape as ./cookPrepHv.gate.test.ts.
 */
const root = path.resolve(__dirname, "../..");

async function bundleText(previewMode: boolean): Promise<string> {
  const saved = process.env.VITE_PREVIEW_MODE;
  const savedNodeEnv = process.env.NODE_ENV;
  if (previewMode) process.env.VITE_PREVIEW_MODE = "1";
  else delete process.env.VITE_PREVIEW_MODE;
  process.env.NODE_ENV = "production"; // Vitest's "test" would make this a DEV build
  try {
    const result = await build({ root, logLevel: "silent", mode: "production", build: { write: false, minify: true, reportCompressedSize: false } });
    const outputs = (Array.isArray(result) ? result : [result]).flatMap((r) => ("output" in r ? r.output : []));
    return outputs.map((o) => (o.type === "chunk" ? o.code : "")).join("\n");
  } finally {
    if (savedNodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = savedNodeEnv;
    if (saved === undefined) delete process.env.VITE_PREVIEW_MODE;
    else process.env.VITE_PREVIEW_MODE = saved;
  }
}

const NEEDLES = [PROMOTION_PRESET_PARAM, PROMOTION_PREVIEW_MARK, "shokunin-ready-short"];

let production = "";
let preview = "";
afterAll(() => {
  production = "";
  preview = "";
});

describe("promotion Preview switch isolation (real vite builds)", () => {
  it("the names are what the Owner types (a rename here must be deliberate)", () => {
    expect(PROMOTION_PARAM).toBe("promotion");
    expect(PROMOTION_PRESET_PARAM).toBe("promotionPreset");
  });

  it("the production bundle has none of the switch", async () => {
    production = await bundleText(false);
    expect(production.length).toBeGreaterThan(100_000);
    for (const needle of NEEDLES) expect(production.includes(needle), `production bundle contains ${needle}`).toBe(false);
  }, 240_000);

  it("the scan can see it: a Preview bundle carries it (positive control)", async () => {
    preview = await bundleText(true);
    for (const needle of NEEDLES) expect(preview.includes(needle), `Preview bundle is missing ${needle}`).toBe(true);
  }, 240_000);
});
