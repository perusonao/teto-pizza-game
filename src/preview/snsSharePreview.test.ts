import { describe, expect, it } from "vitest";
import { resolveSnsSharePreviewOptIn } from "./snsSharePreview";

describe("resolveSnsSharePreviewOptIn (share images PR-3)", () => {
  it("only ?snsSharePreview=on, given once, opts in", () => {
    expect(resolveSnsSharePreviewOptIn("?snsSharePreview=on")).toBe(true);
    expect(resolveSnsSharePreviewOptIn("?x=1&snsSharePreview=on")).toBe(true);
    expect(resolveSnsSharePreviewOptIn("")).toBe(false);
    expect(resolveSnsSharePreviewOptIn("?snsSharePreview=1")).toBe(false);
    expect(resolveSnsSharePreviewOptIn("?snsSharePreview=ON")).toBe(false);
    expect(resolveSnsSharePreviewOptIn("?snsSharePreview=on&snsSharePreview=on")).toBe(false);
    expect(resolveSnsSharePreviewOptIn(undefined)).toBe(false);
  });
});
