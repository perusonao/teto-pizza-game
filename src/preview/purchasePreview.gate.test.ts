// @vitest-environment node
import path from "node:path";
import { build } from "vite";
import { afterAll, describe, expect, it } from "vitest";
import { PURCHASE_ENTITLEMENT_PARAM, PURCHASE_PREVIEW_ON_VALUE, PURCHASE_PREVIEW_PARAM } from "./purchasePreview";

/**
 * 本編購入 1.0 PR-2（docs/design/TETO_PURCHASE_1.0_DESIGN_2026-12-14.md §6）:
 * 購入の確認スイッチ（`?purchasePreview=on`・`?purchaseEntitlement=owned|none`）が本番ビルドに残らないことを、
 * 実際の in-memory `vite build`（本番ビルドと `VITE_PREVIEW_MODE=1` の Preview ビルドの 2 本）で検証するゲート。
 * PR-2 で進行モデルが ../state/purchase/fullGameAccess.ts を読むようになったので、Preview ビルドに入る（陽性対照が取れる）。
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

const QUOTED_PREVIEW_PARAM = new RegExp(`["'\`]${PURCHASE_PREVIEW_PARAM}["'\`]`);
const QUOTED_ENTITLEMENT_PARAM = new RegExp(`["'\`]${PURCHASE_ENTITLEMENT_PARAM}["'\`]`);

let production = "";
let preview = "";
afterAll(() => {
  production = "";
  preview = "";
});

describe("Purchase Preview opt-in isolation (real vite builds)", () => {
  it("the query parameter names and value are the ones the design records (§6)", () => {
    expect(PURCHASE_PREVIEW_PARAM).toBe("purchasePreview");
    expect(PURCHASE_PREVIEW_ON_VALUE).toBe("on");
    expect(PURCHASE_ENTITLEMENT_PARAM).toBe("purchaseEntitlement");
  });

  it("the production bundle drops both switches (no quoted purchasePreview / purchaseEntitlement query literal)", async () => {
    production = await bundleText(false);
    expect(production.length).toBeGreaterThan(100_000);
    expect(QUOTED_PREVIEW_PARAM.test(production), `production bundle contains quoted ${PURCHASE_PREVIEW_PARAM}`).toBe(false);
    expect(QUOTED_ENTITLEMENT_PARAM.test(production), `production bundle contains quoted ${PURCHASE_ENTITLEMENT_PARAM}`).toBe(false);
  }, 240_000);

  it("the scan can see them: a Preview bundle carries both quoted query literals (positive control)", async () => {
    preview = await bundleText(true);
    expect(QUOTED_PREVIEW_PARAM.test(preview), `Preview bundle is missing quoted ${PURCHASE_PREVIEW_PARAM}`).toBe(true);
    expect(QUOTED_ENTITLEMENT_PARAM.test(preview), `Preview bundle is missing quoted ${PURCHASE_ENTITLEMENT_PARAM}`).toBe(true);
  }, 240_000);
});
