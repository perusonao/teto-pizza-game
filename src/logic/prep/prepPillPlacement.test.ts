import { describe, expect, it } from "vitest";
import { clearanceToBox, prepBandBox, prepCornerBox, prepPillNeedsCorner, type Box } from "./prepPillPlacement";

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
