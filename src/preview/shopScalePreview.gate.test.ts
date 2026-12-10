// @vitest-environment node
import path from "node:path";
import { build } from "vite";
import { afterAll, describe, expect, it } from "vitest";
import { SHOP_SCALE_PREVIEW_ON_VALUE, SHOP_SCALE_PREVIEW_PARAM } from "./shopScalePreview";

/**
 * 店の規模＋食材庫・在庫ライン P1-b（Owner 判断 Q-P1-4 B 案、2026-12-10）:
 * 本番ビルドに Preview／DEV 限定の確認スイッチ（`?shopScale=on`）が残らないことを、
 * 実際の in-memory `vite build`（本番ビルドと `VITE_PREVIEW_MODE=1` の Preview ビルドの 2 本）で検証するゲート。
 *
 * 注意: 本番コードにはオブジェクトのプロパティ名 `shopScaleEnabled` が存在するため、
 * 部分文字列 `"shopScale"` ではなく、クエリ文字列リテラル `["']shopScale["']` の有無で検査する。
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

const QUOTED_SHOP_SCALE_PARAM = new RegExp(`["'\`]${SHOP_SCALE_PREVIEW_PARAM}["'\`]`);

let production = "";
let preview = "";
afterAll(() => {
  production = "";
  preview = "";
});

describe("Shop Scale Preview opt-in isolation (real vite builds)", () => {
  it("the query parameter name and value match the Owner-approved ?shopScale=on switch", () => {
    expect(SHOP_SCALE_PREVIEW_PARAM).toBe("shopScale");
    expect(SHOP_SCALE_PREVIEW_ON_VALUE).toBe("on");
  });

  it("the production bundle drops the Preview/DEV opt-in completely (no quoted shopScale query literal)", async () => {
    production = await bundleText(false);
    expect(production.length).toBeGreaterThan(100_000);
    expect(
      QUOTED_SHOP_SCALE_PARAM.test(production),
      `production bundle contains quoted ${SHOP_SCALE_PREVIEW_PARAM} query literal`,
    ).toBe(false);
  }, 240_000);

  it("the scan can see it: a Preview bundle carries the quoted shopScale query literal (positive control)", async () => {
    preview = await bundleText(true);
    expect(
      QUOTED_SHOP_SCALE_PARAM.test(preview),
      `Preview bundle is missing quoted ${SHOP_SCALE_PREVIEW_PARAM} query literal`,
    ).toBe(true);
  }, 240_000);
});
