import { describe, expect, it } from "vitest";
import {
  clearanceToBox,
  prepBandBox,
  prepCornerBox,
  prepPillNeedsCorner,
  prepPillPlacement,
  prepSquareCornerBox,
  PREP_SQUARE_DONE_H,
  type Box,
} from "./prepPillPlacement";

const box = (l: number, t: number, r: number, b: number): Box => ({ left: l, top: t, right: r, bottom: b });
/** A stage of `w` x `h` with a dough of `dw` x `dh` centred in it (how the game lays it out). */
function layout(w: number, h: number, dw: number, dh = dw) {
  return { stage: box(0, 100, w, 100 + h), dough: box((w - dw) / 2, 100 + (h - dh) / 2, (w + dw) / 2, 100 + (h + dh) / 2) };
}

describe("prepPillNeedsCorner: measured from the live rects", () => {
  it("keeps the band when the stage leaves room under the dough (390x844, legacy 360x800 with its 4px gap)", () => {
    expect(prepPillNeedsCorner(layout(390, 450, 290).stage, layout(390, 450, 290).dough)).toBe(false);
    expect(prepPillNeedsCorner(layout(360, 406, 274).stage, layout(360, 406, 274).dough)).toBe(false);
  });

  it("moves to the corner when the band would sit on the dough (360x800 shop model: ~8px on it)", () => {
    // stage bottom 538, band top 476, dough bottom 484.3 (the WebKit failure on main)
    const stage = box(0, 538 - 380, 360, 538);
    const dough = box(43, 484.3 - 274, 317, 484.3);
    expect(prepBandBox(stage).top).toBe(476);
    expect(prepPillNeedsCorner(stage, dough)).toBe(true);
  });

  it("the boundary is the band's clearance, not a magic height", () => {
    const d = 290;
    // clear when stage height >= dough + 2 * (18 + 44 + 3)
    expect(prepPillNeedsCorner(layout(390, d + 130, d).stage, layout(390, d + 130, d).dough)).toBe(false);
    expect(prepPillNeedsCorner(layout(390, d + 128, d).stage, layout(390, d + 128, d).dough)).toBe(true);
  });

  it("an oval shorter than it is wide keeps the band on the same stage", () => {
    expect(prepPillNeedsCorner(layout(360, 380, 300, 230).stage, layout(360, 380, 300, 230).dough)).toBe(false);
  });

  it("an empty or non-finite rect (not laid out yet) keeps the band", () => {
    expect(prepPillNeedsCorner(box(0, 0, 0, 0), box(0, 0, 0, 0))).toBe(false);
    expect(prepPillNeedsCorner(box(0, 0, 390, NaN), box(50, 0, 340, 290))).toBe(false);
    // Stage with width > 0 but height <= 0 (not vertically laid out yet) must also keep the band.
    expect(prepPillNeedsCorner(box(0, 100, 360, 100), box(80, 50, 280, 250))).toBe(false);
    expect(prepPillNeedsCorner(box(0, 200, 360, 150), box(80, 50, 280, 250))).toBe(false);
  });
});

describe("prepCornerBox / clearanceToBox", () => {
  it("the corner is 56x44, 8px in from the stage's right and bottom", () => {
    expect(prepCornerBox(box(0, 100, 360, 480))).toEqual(box(296, 428, 352, 472));
  });

  it("at 360x800 the corner clears the square pan's box (measured in WebKit: stage bottom 538, pan 43.2..316.8 x 210.7..484.3)", () => {
    expect(clearanceToBox(prepCornerBox(box(0, 157, 360, 538)), box(43.2, 210.7, 316.8, 484.3))).toBeCloseTo(1.7, 1);
  });

  it("box gaps: apart, touching, overlapping, diagonal", () => {
    expect(clearanceToBox(box(0, 0, 10, 10), box(15, 0, 20, 10))).toBe(5);
    expect(clearanceToBox(box(0, 0, 10, 10), box(10, 0, 20, 10))).toBe(0);
    expect(clearanceToBox(box(0, 0, 10, 10), box(5, 5, 20, 20))).toBe(-5);
    expect(clearanceToBox(box(0, 0, 10, 10), box(13, 14, 20, 20))).toBe(5);
  });
});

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

describe("prepPillPlacement: the square pan's own corner", () => {
  it("is a 44x44 square 4px in from the right and 6px up from the bottom", () => {
    expect(prepSquareCornerBox(box(0, 100, 360, 480))).toEqual(box(312, 430, 356, 474));
    expect(prepSquareCornerBox(box(0, 100, 360, 480), PREP_SQUARE_DONE_H)).toEqual(box(312, 438, 356, 474));
  });

  it("the round / oval dough keeps the 56x44 corner, the square pan takes its own, and a clear band stays the band", () => {
    const { stage, dough } = PROFILES.N360;
    expect(prepPillPlacement(stage, dough, false)).toBe("corner");
    expect(prepPillPlacement(stage, dough, true)).toBe("corner-square");
    expect(prepPillPlacement(PROFILES.N390.stage, PROFILES.N390.dough, true)).toBe("band");
  });

  it("the old 56x44 corner sat on the square pan's rim on three profiles (why the square pan needs its own)", () => {
    expect(clearanceToBox(prepCornerBox(PROFILES.S390.stage), PROFILES.S390.dough)).toBeLessThan(0);
    expect(clearanceToBox(prepCornerBox(PROFILES.S360.stage), PROFILES.S360.dough)).toBeLessThan(0);
    expect(clearanceToBox(prepCornerBox(PROFILES.P390i.stage), PROFILES.P390i.dough)).toBeLessThan(0);
  });

  for (const [id, { stage, dough, famTop }] of Object.entries(PROFILES)) {
    it(`${id}: wherever the pill goes on the square pan, the pill and the done mark keep >= 2px from the pan and above the family chips`, () => {
      const where = prepPillPlacement(stage, dough, true);
      if (where === "band") return;
      expect(where).toBe("corner-square");
      for (const b of [prepSquareCornerBox(stage), prepSquareCornerBox(stage, PREP_SQUARE_DONE_H)]) {
        expect(clearanceToBox(b, dough)).toBeGreaterThanOrEqual(2);
        expect(famTop - b.bottom).toBeGreaterThanOrEqual(2);
        expect(b.right).toBeLessThanOrEqual(stage.right);
      }
    });
  }
});
