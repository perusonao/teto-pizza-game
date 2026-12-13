// @vitest-environment node
import path from "node:path";
import { build } from "vite";
import { afterAll, describe, expect, it } from "vitest";
import { REGULARS_PRESET_PARAM, REGULARS_PREVIEW_ON_VALUE, REGULARS_PREVIEW_PARAM, REGULARS_REQUEST_PRESET_PARAM } from "./regularsPreview";
import { REGULARS_PRESET_NAMES } from "./regularsPresets";

/**
 * 常連 1.0 PR-3（設計書 §6.6-5）:
 * 本番ビルドに Preview／DEV 限定の確認スイッチ（`?regularsPreview=on`）が残らないことを、
 * 実際の in-memory `vite build`（本番ビルドと `VITE_PREVIEW_MODE=1` の Preview ビルドの 2 本）で検証するゲート。
 *
 * 注意: 本番コードにはオブジェクトのプロパティ名 `regularsEnabled` が存在するため、
 * 部分文字列 `"regulars"`（セーブ項目名） ではなく、クエリ文字列リテラル `["']regularsPreview["']` の有無で検査する。
 */
const root = path.resolve(__dirname, "../..");

async function bundleText(previewMode: boolean): Promise<string> {
  const saved = process.env.VITE_PREVIEW_MODE;
  const savedNodeEnv = process.env.NODE_ENV;
  if (previewMode) process.env.VITE_PREVIEW_MODE = "1";
  else delete process.env.VITE_PREVIEW_MODE;
  process.env.NODE_ENV = "production"; // Vitest の "test" は DEV ビルド扱いになるため明示的に production にする
  try {
    const result = await build({
      root,
      logLevel: "silent",
      mode: "production",
      build: { write: false, minify: true, reportCompressedSize: false },
    });
    const outputs = (Array.isArray(result) ? result : [result]).flatMap((r) => ("output" in r ? r.output : []));
    return outputs.map((o) => (o.type === "chunk" ? o.code : "")).join("\n");
  } finally {
    if (savedNodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = savedNodeEnv;
    if (saved === undefined) delete process.env.VITE_PREVIEW_MODE;
    else process.env.VITE_PREVIEW_MODE = saved;
  }
}

const QUOTED_REGULARS_PARAM = new RegExp(`["'\`]${REGULARS_PREVIEW_PARAM}["'\`]`);

const QUOTED_REQUEST_PRESET_PARAM = new RegExp(`["'\`]${REGULARS_REQUEST_PRESET_PARAM}["'\`]`);
const QUOTED_PRESET_PARAM = new RegExp(`["'\`]${REGULARS_PRESET_PARAM}["'\`]`);
/** PR-4: a preset's name is a distinctive string literal; it must not be in the production bundle either. */
const quotedPresetName = (name: string) => new RegExp(`["'\`]${name}["'\`]`);

let production = "";
let preview = "";
afterAll(() => {
  production = "";
  preview = "";
});

describe("Regulars Preview opt-in isolation (real vite builds)", () => {
  it("the query parameter name and value match the Owner-approved ?regularsPreview=on switch", () => {
    expect(REGULARS_PREVIEW_PARAM).toBe("regularsPreview");
    expect(REGULARS_PREVIEW_ON_VALUE).toBe("on");
  });

  it("the production bundle drops the Preview/DEV opt-in completely (no quoted regularsPreview query literal)", async () => {
    production = await bundleText(false);
    expect(production.length).toBeGreaterThan(100_000);
    expect(
      QUOTED_REGULARS_PARAM.test(production),
      `production bundle contains quoted ${REGULARS_PREVIEW_PARAM} query literal`,
    ).toBe(false);
  }, 240_000);

  it("PR-4: the production bundle also drops the verification presets (query name and every preset name)", () => {
    expect(QUOTED_PRESET_PARAM.test(production), `production bundle contains quoted ${REGULARS_PRESET_PARAM}`).toBe(false);
    for (const name of REGULARS_PRESET_NAMES) {
      expect(quotedPresetName(name).test(production), `production bundle contains preset ${name}`).toBe(false);
    }
  });

  it("PR-5: the production bundle also drops the request preset query and the stats panel", () => {
    expect(QUOTED_REQUEST_PRESET_PARAM.test(production), `production bundle contains quoted ${REGULARS_REQUEST_PRESET_PARAM}`).toBe(false);
    expect(production.includes("常連 stats（開発用）")).toBe(false);
  });

  it("the scan can see it: a Preview bundle carries the quoted regularsPreview query literal (positive control)", async () => {
    preview = await bundleText(true);
    expect(
      QUOTED_REGULARS_PARAM.test(preview),
      `Preview bundle is missing quoted ${REGULARS_PREVIEW_PARAM} query literal`,
    ).toBe(true);
  }, 240_000);

  it("PR-5 positive control: the Preview bundle carries the request preset query and the stats panel", () => {
    expect(QUOTED_REQUEST_PRESET_PARAM.test(preview), `Preview bundle is missing quoted ${REGULARS_REQUEST_PRESET_PARAM}`).toBe(true);
    expect(preview.includes("常連 stats（開発用）")).toBe(true);
  });

  it("PR-4 positive control: the Preview bundle carries the preset query name and every preset name", () => {
    expect(QUOTED_PRESET_PARAM.test(preview), `Preview bundle is missing quoted ${REGULARS_PRESET_PARAM}`).toBe(true);
    for (const name of REGULARS_PRESET_NAMES) {
      expect(quotedPresetName(name).test(preview), `Preview bundle is missing preset ${name}`).toBe(true);
    }
  });
});
