// @vitest-environment node
import path from "node:path";
import { build } from "vite";
import { afterAll, describe, expect, it } from "vitest";
import { SNS_SHARE_PREVIEW_ON_VALUE, SNS_SHARE_PREVIEW_PARAM } from "./snsSharePreview";

/**
 * シェア画像 1.0 PR-3: 本番ビルドに Preview／DEV 限定の確認スイッチ（`?snsSharePreview=on`）が残らないことを、
 * 実際の in-memory `vite build`（本番ビルドと `VITE_PREVIEW_MODE=1` の Preview ビルドの 2 本）で検証するゲート。
 * 書き方は ./advancedOrdersPreview.gate.test.ts と同じ。
 */
const root = path.resolve(__dirname, "../..");

async function bundleText(previewMode: boolean): Promise<string> {
  const saved = process.env.VITE_PREVIEW_MODE;
  const savedNodeEnv = process.env.NODE_ENV;
  if (previewMode) process.env.VITE_PREVIEW_MODE = "1";
  else delete process.env.VITE_PREVIEW_MODE;
  process.env.NODE_ENV = "production";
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

const QUOTED_PARAM = new RegExp(`["'\`]${SNS_SHARE_PREVIEW_PARAM}["'\`]`);

let production = "";
let preview = "";
afterAll(() => {
  production = "";
  preview = "";
});

describe("SNS share Preview opt-in isolation (real vite builds)", () => {
  it("the query parameter is ?snsSharePreview=on", () => {
    expect(SNS_SHARE_PREVIEW_PARAM).toBe("snsSharePreview");
    expect(SNS_SHARE_PREVIEW_ON_VALUE).toBe("on");
  });

  it("the production bundle drops the Preview/DEV opt-in completely", async () => {
    production = await bundleText(false);
    expect(production.length).toBeGreaterThan(100_000);
    expect(QUOTED_PARAM.test(production), `production bundle contains quoted ${SNS_SHARE_PREVIEW_PARAM} query literal`).toBe(false);
  }, 240_000);

  it("the scan can see it: a Preview bundle carries the quoted snsSharePreview query literal (positive control)", async () => {
    preview = await bundleText(true);
    expect(QUOTED_PARAM.test(preview), `Preview bundle is missing quoted ${SNS_SHARE_PREVIEW_PARAM} query literal`).toBe(true);
  }, 240_000);
});
