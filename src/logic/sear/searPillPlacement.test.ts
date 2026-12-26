import { describe, expect, it } from "vitest";
import { clearanceToCircle, searPillNeedsCorner, searPillPlacement, searSquareCornerBox, type Box } from "./searPillPlacement";

const box = (l: number, t: number, r: number, b: number): Box => ({ left: l, top: t, right: r, bottom: b });
/** A stage of `w` x `h` with a round dough of `d` centred in it (how the game lays it out). */
function layout(w: number, h: number, d: number) {
  return { stage: box(0, 100, w, 100 + h), dough: box((w - d) / 2, 100 + (h - d) / 2, (w + d) / 2, 100 + (h + d) / 2) };
}

describe("searPillNeedsCorner: measured from the live rects", () => {
  it.each([
    // [label, stage w, stage h, dough, expected]  (numbers measured in the real layout, e2e/cooking-sear-pill-position.spec.ts)
    ["390x844 authority", 390, 450, 290, false],
    ["360x800 authority (4px clear)", 360, 406, 274, false],
    ["390x760", 390, 366, 290, true],
    ["390x750", 390, 356, 290, true],
    ["390x664", 390, 282, 274, true],
    ["360x700", 360, 318, 274, true],
    ["360x640", 360, 258, 250, true],
  ])("%s", (_label, w, h, d, expected) => {
    const { stage, dough } = layout(w, h, d);
    expect(searPillNeedsCorner(stage, dough)).toBe(expected);
  });

  it("the boundary is the geometry, not a magic height: just tall enough -> band, a few px shorter -> corner", () => {
    const d = 290;
    // the band is clear when the stage is >= dough + 2 * (18 + 44) plus the clearance margin
    expect(searPillNeedsCorner(layout(390, 420, d).stage, layout(390, 420, d).dough)).toBe(false);
    expect(searPillNeedsCorner(layout(390, 410, d).stage, layout(390, 410, d).dough)).toBe(true);
  });

  it("not laid out yet (zero / non-finite rects) keeps the band", () => {
    expect(searPillNeedsCorner(box(0, 0, 0, 0), box(0, 0, 0, 0))).toBe(false);
    expect(searPillNeedsCorner(box(0, 0, 390, NaN), box(50, 0, 340, 290))).toBe(false);
    expect(searPillNeedsCorner(box(0, 100, 390, 100), box(50, 0, 340, 290))).toBe(false);
    expect(searPillNeedsCorner(box(0, 200, 390, 100), box(50, 0, 340, 290))).toBe(false);
  });

  it("clearanceToCircle: negative when overlapping, positive when apart", () => {
    const c = { cx: 100, cy: 100, r: 50 };
    expect(clearanceToCircle(box(90, 90, 110, 110), c)).toBeLessThan(0);
    expect(clearanceToCircle(box(200, 200, 220, 220), c)).toBeGreaterThan(0);
    expect(clearanceToCircle(box(160, 90, 180, 110), c)).toBeCloseTo(10, 5);
  });
});

/** Gap between two boxes (negative = overlap), the same measure as the square pan check in ../prep/prepPillPlacement.ts. */
function gap(a: Box, b: Box): number {
  const dx = Math.max(b.left - a.right, a.left - b.right);
  const dy = Math.max(b.top - a.bottom, a.top - b.bottom);
  return dx > 0 && dy > 0 ? Math.hypot(dx, dy) : Math.max(dx, dy);
}
/** The 56x52 corner (./Sear.css `[data-placement="corner"]`). */
const oldCorner = (stage: Box): Box => box(stage.right - 64, stage.bottom - 60, stage.right - 8, stage.bottom - 8);

/**
 * The seven Layout Contract profiles as measured in the browser on 2026-12-11 (layout-chromium, CDP safe-area insets): the stage, the dough / square
 * pan's box (the same box for every shape), and the top of the family chips below the stage.
 */
const PROFILES = {
  N390: { stage: box(0, 157, 390, 582), dough: box(50, 224.5, 340, 514.5), famTop: 580 },
  N360: { stage: box(0, 157, 360, 538), dough: box(43.2, 210.7, 316.8, 484.3), famTop: 536 },
  S390: { stage: box(0, 153, 390, 428), dough: box(59.5, 155, 330.5, 426), famTop: 424 },
  S360: { stage: box(0, 153, 360, 404), dough: box(56.5, 155, 303.5, 402), famTop: 400 },
  P390i: { stage: box(0, 204, 390, 548), dough: box(50, 231, 340, 521), famTop: 546 },
  E390i: { stage: box(0, 200, 390, 394), dough: box(100, 202, 290, 392), famTop: 390 },
  E360i: { stage: box(0, 200, 360, 370), dough: box(97, 202, 263, 368), famTop: 366 },
} as const;

describe("searPillPlacement: the square pan's own corner", () => {
  it("is a 44x44 square 4px in from the right and 6px up from the bottom", () => {
    expect(searSquareCornerBox(box(0, 100, 360, 480))).toEqual(box(312, 430, 356, 474));
  });

  it("the round dough keeps the 56x52 corner, the square pan takes its own, and a clear band stays the band", () => {
    const { stage, dough } = PROFILES.N360;
    expect(searPillPlacement(stage, dough, false)).toBe("corner");
    expect(searPillPlacement(stage, dough, true)).toBe("corner-square");
    expect(searPillPlacement(PROFILES.N390.stage, PROFILES.N390.dough, true)).toBe("band");
  });

  it("the 56x52 corner sat on the square pan's rim on four profiles (why the square pan needs its own)", () => {
    for (const id of ["N360", "S390", "S360", "P390i"] as const) expect(gap(oldCorner(PROFILES[id].stage), PROFILES[id].dough), id).toBeLessThan(0);
  });

  for (const [id, { stage, dough, famTop }] of Object.entries(PROFILES)) {
    it(`${id}: wherever the pill goes on the square pan, it keeps >= 2px from the pan and sits above the family chips`, () => {
      const where = searPillPlacement(stage, dough, true);
      if (where === "band") return;
      expect(where).toBe("corner-square");
      const b = searSquareCornerBox(stage);
      expect(gap(b, dough)).toBeGreaterThanOrEqual(2);
      expect(famTop - b.bottom).toBeGreaterThanOrEqual(2);
      expect(b.right).toBeLessThanOrEqual(stage.right);
    });
  }
});
