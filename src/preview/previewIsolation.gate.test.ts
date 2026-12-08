// @vitest-environment node
import path from "node:path";
import { build } from "vite";
import { afterAll, describe, expect, it } from "vitest";
import { DEV_SETTINGS_LINK_LABEL, DEV_SETTINGS_SECTION_TITLE, DEV_STATE_EDITOR_QUERY, DEV_BACKUP_KEY_SUFFIX, DEV_EDITOR_BACKUP_TITLE, DEV_EDITOR_REVIEW_TITLE, DEV_STATE_EDITOR_MARK, DEV_STATE_EDITOR_TITLE } from "../devtools/marks";
import { PRESETS, STAR_PRESETS } from "../devtools/presets";
import { HV_SCENARIOS } from "./hvSeeds";
import { B18_HV_SCENARIOS } from "./b18HvSeeds";
import { B21_HV_SCENARIOS } from "./b21HvSeeds";
import { B22_HV_SCENARIOS } from "./b22HvSeeds";
import { B23_HV_SCENARIOS } from "./b23HvSeeds";
import { B23B_HV_SCENARIOS } from "./b23bHvSeeds";
import { T24_HV_SCENARIOS } from "./t24HvSeeds";
import { T25_HV_SCENARIOS } from "./t25HvSeeds";
import { T25I7_HV_SCENARIOS } from "./t25i7HvSeeds";

/**
 * Discovery Hint 5.0 H5-5, gates P1 / P4 (bundle level): the production bundle contains none of the
 * Preview Hint 5.0 helper, and a Preview bundle does (so this scan can see what it looks for).
 *
 * Both builds are real `vite build`s of this repo, made in memory (nothing is written), one without and
 * one with `VITE_PREVIEW_MODE` (what the Preview pipeline sets). The behavioural counterparts on the built
 * apps: the production half is e2e/production-ignores-dev-params.spec.ts (the Preview-build specs were removed in Phase 5 Q11, K7 / K8).
 */

const root = path.resolve(__dirname, "../..");

async function bundleText(previewMode: boolean): Promise<string> {
  const saved = process.env.VITE_PREVIEW_MODE;
  const savedNodeEnv = process.env.NODE_ENV;
  if (previewMode) process.env.VITE_PREVIEW_MODE = "1";
  else delete process.env.VITE_PREVIEW_MODE;
  // Vitest runs with NODE_ENV=test, which Vite would read as a DEV build (import.meta.env.DEV = true).
  // A production build has NODE_ENV=production.
  process.env.NODE_ENV = "production";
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

/** Strings that exist only in the Preview Hint 5.0 helper (./hint5PreviewOptIn.ts, ./hvSeeds.ts). */
const PREVIEW_ONLY_STRINGS = [
  "h5-preview-helper-v1", // PREVIEW_HELPER_MARK: in both helper modules
  "teto-pizza-preview-hint5-optin", // the opt-in key
  // Every seed id except "normal" (an ordinary word that production code uses too), and every seed label.
  ...HV_SCENARIOS.map((s) => s.id).filter((id) => id !== "normal"),
  ...HV_SCENARIOS.map((s) => s.labelJa),
  // Batch 18 (#748): the B18 HV seed ids and labels (./b18HvSeeds.ts).
  ...B18_HV_SCENARIOS.map((s) => s.id),
  ...B18_HV_SCENARIOS.map((s) => s.labelJa),
  // Expansion Batch 21 (#780): the B21 HV seed ids and labels (./b21HvSeeds.ts).
  ...B21_HV_SCENARIOS.map((s) => s.id),
  ...B21_HV_SCENARIOS.map((s) => s.labelJa),
  // Expansion Batch 22 (#780): the B22 HV seed ids and labels (./b22HvSeeds.ts).
  ...B22_HV_SCENARIOS.map((s) => s.id),
  ...B22_HV_SCENARIOS.map((s) => s.labelJa),
  // Expansion Batch 23 (#780): the B23 HV seed ids and labels (./b23HvSeeds.ts).
  ...B23_HV_SCENARIOS.map((s) => s.id),
  ...B23_HV_SCENARIOS.map((s) => s.labelJa),
  // Expansion Batch 23-b (#780): the B23-b HV seed ids and labels (./b23bHvSeeds.ts).
  ...B23B_HV_SCENARIOS.map((s) => s.id),
  ...B23B_HV_SCENARIOS.map((s) => s.labelJa),
  // Expansion Batch 24 (#780): the HV seed ids and labels (./t24HvSeeds.ts).
  ...T24_HV_SCENARIOS.map((s) => s.id),
  ...T24_HV_SCENARIOS.map((s) => s.labelJa),
  // Expansion Batch 25 independent (#780): the HV seed ids and labels (./t25HvSeeds.ts).
  ...T25_HV_SCENARIOS.map((s) => s.id),
  ...T25_HV_SCENARIOS.map((s) => s.labelJa),
  // Expansion Batch 25 I-7 final (#780): the HV seed ids and labels (./t25i7HvSeeds.ts).
  ...T25I7_HV_SCENARIOS.map((s) => s.id),
  ...T25I7_HV_SCENARIOS.map((s) => s.labelJa),
  "teto-pizza-preview-save-v1", // the Preview save namespace (already compiled out before H5-5)
  "teto.dev.hint5Ladder", // the DEV opt-in key (already compiled out before H5-5)
  "post-layer-bench-v1", // POST_LAYER_BENCH_MARK: the DEV / Preview-only post-bake layer bench (src/dev/PostLayerBench.tsx, FINISH D2-2a)
  "discovery-progression-inspector-v1", // INSPECTOR_MARK: the DEV / Preview-only Discovery Progression Inspector (src/dev)
  // Issue #403: the DEV / Preview-only State Editor (src/devtools): its mark, title, backup-key suffix and preset labels / ids.
  DEV_STATE_EDITOR_MARK,
  DEV_STATE_EDITOR_TITLE,
  DEV_BACKUP_KEY_SUFFIX,
  DEV_EDITOR_REVIEW_TITLE,
  DEV_EDITOR_BACKUP_TITLE,
  DEV_SETTINGS_SECTION_TITLE,
  DEV_SETTINGS_LINK_LABEL,
  DEV_STATE_EDITOR_QUERY,
  ...PRESETS.map((p) => p.labelJa),
  // Issue #441: a fixed phrase of the star-state presets' description (their ids / labels are derived at run time, so
  // they are never bundle literals: the production-only check below covers them).
  "⭐条件付き材料",
  "research-step12-ready",
  "step12-abc-undiscovered",
];

let production = "";
let preview = "";

afterAll(() => {
  production = "";
  preview = "";
});

describe("Preview Hint 5.0 helper isolation (real vite builds)", () => {
  it("P1: the production bundle has no Preview opt-in, no seed and no Preview key", async () => {
    production = await bundleText(false);
    expect(production.length).toBeGreaterThan(100_000); // a real app bundle, not an empty result
    for (const needle of PREVIEW_ONLY_STRINGS) expect(production.includes(needle), `production bundle contains ${needle}`).toBe(false);
    // Issue #441: the derived star-state preset ids / labels (stars-119, ⭐119 ...) are in no production bundle either.
    for (const p of STAR_PRESETS) {
      expect(production.includes(p.id), `production bundle contains ${p.id}`).toBe(false);
      expect(production.includes(p.labelJa), `production bundle contains ${p.labelJa}`).toBe(false);
    }
  }, 180_000);

  it("the scan can see the helper: a Preview bundle has the opt-in, every seed and the Preview keys", async () => {
    preview = await bundleText(true);
    // Phase 5 PR-3 (K7): nothing reads the Hint 5.0 flag any more, so its Preview opt-in key is tree-shaken out of the Preview bundle too
    // (it stays asserted absent from production above; the module itself goes with the Hint 5.0 layer cleanup).
    const NOT_IN_PREVIEW_ANY_MORE = new Set(["teto.dev.hint5Ladder", "teto-pizza-preview-hint5-optin"]);
    for (const needle of PREVIEW_ONLY_STRINGS.filter((n) => !NOT_IN_PREVIEW_ANY_MORE.has(n))) {
      expect(preview.includes(needle), `Preview bundle is missing ${needle}`).toBe(true);
    }
    // The DEV opt-in stays out of every non-DEV build, Preview included.
    expect(preview.includes("teto.dev.hint5Ladder")).toBe(false);
  }, 180_000);

  it("the two builds differ only by the Preview helper, badge and save namespace: the ladder code itself is in both (it is behind a flag that is off)", () => {
    expect(preview.length).toBeGreaterThan(production.length);
  });

  // B案 Phase 1a (Issue #901, design §3.2.1): the progression-model flag. Phase 5 PR-2a (legacy removal list §1-1d, Owner K2):
  // the remembered choice is gone, so neither the Preview key nor the DEV key is in any non-DEV build. Reuses the two builds above.
  it("progression flag: neither the Preview key nor the DEV key is in any non-DEV build", () => {
    expect(production.length).toBeGreaterThan(100_000);
    expect(preview.length).toBeGreaterThan(100_000);
    expect(production.includes("teto-pizza-preview-progression-model"), "production bundle contains the progression Preview key").toBe(false);
    expect(production.includes("teto.dev.progressionModel"), "production bundle contains the progression DEV key").toBe(false);
    expect(preview.includes("teto-pizza-preview-progression-model"), "Preview bundle contains the progression Preview key").toBe(false);
    expect(preview.includes("teto.dev.progressionModel"), "Preview bundle contains the progression DEV key").toBe(false);
  });
});
