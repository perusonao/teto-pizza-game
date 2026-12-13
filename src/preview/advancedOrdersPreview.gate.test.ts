// @vitest-environment node
import path from "node:path";
import { build } from "vite";
import { afterAll, describe, expect, it } from "vitest";
import { ADVANCED_ORDERS_PREVIEW_ON_VALUE, ADVANCED_ORDERS_PREVIEW_PARAM, ADVANCED_ORDER_PRESET_PARAM } from "./advancedOrdersPreview";

/**
 * 上級注文 1.0 PR-3:
 * 本番ビルドに Preview／DEV 限定の確認スイッチ（`?advancedOrdersPreview=on`）が残らないことを、
 * 実際の in-memory `vite build`（本番ビルドと `VITE_PREVIEW_MODE=1` の Preview ビルドの 2 本）で検証するゲート。
 *
 * 注意: 本番コードにはオブジェクトのプロパティ名 `advancedOrdersEnabled` が存在するため、
 * 部分文字列 `"advancedOrders"`（セーブ項目名） ではなく、クエリ文字列リテラル `["']advancedOrdersPreview["']` の有無で検査する。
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

const QUOTED_ADVANCED_PARAM = new RegExp(`["'\`]${ADVANCED_ORDERS_PREVIEW_PARAM}["'\`]`);

const QUOTED_PRESET_PARAM = new RegExp(`["'\`]${ADVANCED_ORDER_PRESET_PARAM}["'\`]`);

let production = "";
let preview = "";
afterAll(() => {
  production = "";
  preview = "";
});

describe("AdvancedOrders Preview opt-in isolation (real vite builds)", () => {
  it("the query parameter name and value match the Owner-approved ?advancedOrdersPreview=on switch", () => {
    expect(ADVANCED_ORDERS_PREVIEW_PARAM).toBe("advancedOrdersPreview");
    expect(ADVANCED_ORDERS_PREVIEW_ON_VALUE).toBe("on");
  });

  it("the production bundle drops the Preview/DEV opt-in completely (no quoted advancedOrdersPreview query literal)", async () => {
    production = await bundleText(false);
    expect(production.length).toBeGreaterThan(100_000);
    expect(
      QUOTED_ADVANCED_PARAM.test(production),
      `production bundle contains quoted ${ADVANCED_ORDERS_PREVIEW_PARAM} query literal`,
    ).toBe(false);
    // PR-5: the preset query (`?advancedOrder=memory|bake`) goes with it.
    expect(QUOTED_PRESET_PARAM.test(production), `production bundle contains quoted ${ADVANCED_ORDER_PRESET_PARAM} query literal`).toBe(false);
    // PR-5: the stats debug panel's `?debug=1` table is gone too.
    expect(production.includes("上級注文 stats（開発用）")).toBe(false);
  }, 240_000);

  it("the scan can see it: a Preview bundle carries the quoted advancedOrdersPreview query literal (positive control)", async () => {
    preview = await bundleText(true);
    expect(
      QUOTED_ADVANCED_PARAM.test(preview),
      `Preview bundle is missing quoted ${ADVANCED_ORDERS_PREVIEW_PARAM} query literal`,
    ).toBe(true);
    expect(QUOTED_PRESET_PARAM.test(preview), `Preview bundle is missing quoted ${ADVANCED_ORDER_PRESET_PARAM} query literal`).toBe(true);
    expect(preview.includes("上級注文 stats（開発用）")).toBe(true);
  }, 240_000);
});
