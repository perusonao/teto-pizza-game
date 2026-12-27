import { describe, expect, it } from "vitest";
import { blobPath, hashedRotation, leafLine, leafPath } from "./organicShapes";

describe("organicShapes (Issue #824)", () => {
  it("produces deterministic finite paths and rotations for normal inputs", () => {
    const rot = hashedRotation(50, 50, 180, 1);
    expect(Number.isFinite(rot)).toBe(true);
    expect(rot).toBeGreaterThanOrEqual(-180);
    expect(rot).toBeLessThanOrEqual(180);
    expect(hashedRotation(50, 50, 180, 1)).toBe(rot);

    const blob = blobPath(50, 50, 20, 15, 0.5);
    expect(blob).toMatch(/^M-?\d/);
    expect(blob).not.toContain("NaN");

    const leaf = leafPath(50, 50, 30, 10, 45, 0.7, 0.1, 0.3);
    expect(leaf).toMatch(/^M-?\d/);
    expect(leaf).not.toContain("NaN");

    const line = leafLine(50, 50, 45, 0, 0, 20, 0);
    expect(line).toMatch(/^M-?\d/);
    expect(line).not.toContain("NaN");
  });

  it("hashedRotation returns 0 instead of NaN/Infinity when range is non-finite", () => {
    expect(hashedRotation(50, 50, Number.NaN, 1)).toBe(0);
    expect(hashedRotation(50, 50, Number.POSITIVE_INFINITY, 1)).toBe(0);
    expect(hashedRotation(50, 50, Number.NEGATIVE_INFINITY, 1)).toBe(0);
  });

  it("blobPath falls back to default polygon points for invalid or non-finite counts", () => {
    const fallback = blobPath(50, 50, 20, 15, 0.5, 0.09, 32);
    expect(blobPath(50, 50, 20, 15, 0.5, 0.09, 0)).toBe(fallback);
    expect(blobPath(50, 50, 20, 15, 0.5, 0.09, -5)).toBe(fallback);
    expect(blobPath(50, 50, 20, 15, 0.5, 0.09, 2)).toBe(fallback);
    expect(blobPath(50, 50, 20, 15, 0.5, 0.09, Number.NaN)).toBe(fallback);
    expect(blobPath(50, 50, 20, 15, 0.5, 0.09, Number.POSITIVE_INFINITY)).toBe(fallback);
  });

  it("leafPath does not emit NaN coordinates when fullness is non-positive or non-finite", () => {
    const neutral = leafPath(50, 50, 30, 10, 45, 1, 0.1, 0.3);
    for (const bad of [-1, 0, Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY]) {
      const path = leafPath(50, 50, 30, 10, 45, bad, 0.1, 0.3);
      expect(path).not.toContain("NaN");
      expect(path).toBe(neutral);
    }
  });
});
