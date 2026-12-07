import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render } from "@testing-library/react";
import { getIngredient } from "../../data/ingredients";
import { EggSunnySideUp } from "./EggSunnySideUp";
import { EGG_WHITE, EGG_YOLK, WHITE_CENTRE, YOLK, whitePoints } from "./eggSunnySideUpData";

/**
 * Topping Visuals 2.0 PR-P0-Egg (Issue #824, audit §3). Pins the SHAPE and COLOUR contract of the placed egg -- one connected, asymmetric, wavy white with one round,
 * off-centre, vivid yolk; a blue-leaning white hue-separated from mozzarella's warm cream -- so a later edit cannot drift back to a shell egg or to round white blobs
 * that read as cheese. The drawing stays PROVISIONAL (the Owner judges it on a real iPhone); these are guard rails, not a taste test.
 */
afterEach(() => {
  cleanup();
});

function rgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** HSV hue (degrees), saturation and value (0..1). */
function hsv(hex: string): { h: number; s: number; v: number } {
  const [r, g, b] = rgb(hex);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  let h = 0;
  if (d > 0) {
    if (max === r) h = ((g - b) / d) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  return { h, s: max === 0 ? 0 : d / max, v: max / 255 };
}

/** WCAG relative luminance contrast ratio. */
function contrast(a: string, b: string): number {
  const lum = (hex: string) => {
    const [r, g, bl] = rgb(hex).map((c) => {
      const x = c / 255;
      return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

describe("EggSunnySideUp (placed-only drawing)", () => {
  it("is a self-contained 64x64, 1em, aria-hidden svg", () => {
    const { container } = render(<EggSunnySideUp />);
    const svg = container.querySelector("svg");
    expect(svg).toHaveAttribute("data-ingredient-visual", "egg-sunny-side-up");
    expect(svg).toHaveAttribute("viewBox", "0 0 64 64");
    expect(svg).toHaveAttribute("aria-hidden", "true");
    expect(svg).toHaveAttribute("width", "1em");
    expect(svg).toHaveAttribute("height", "1em");
    expect(svg).toHaveStyle({ width: "var(--egg-glyph-width, 1em)", height: "auto" });
    expect(container.innerHTML).not.toMatch(/\sid=|url\(#|<defs|Gradient/);
    for (const path of container.querySelectorAll("path")) expect(path.getAttribute("d")).not.toMatch(/NaN|undefined|Infinity/);
  });

  it.each([
    [0, "raw", "0.68", "0"],
    [0.5, "setting", "0.88", "0.45"],
    [1, "cooked", "1", "1"],
    [1.8, "browned", "1", "0.55"],
  ])("shows %s heat as %s with the matching white opacity and yolk gloss", (bakeHeat, state, opacity, gloss) => {
    const { container } = render(<EggSunnySideUp bakeHeat={bakeHeat} />);
    expect(container.querySelector("svg")).toHaveAttribute("data-egg-bake-state", state);
    expect(container.querySelector('[data-egg-part="white-body"]')).toHaveAttribute("fill-opacity", opacity);
    expect(container.querySelector('[data-egg-part="yolk-gloss"]')).toHaveAttribute("opacity", gloss);
  });

  it("changes the white outline at each stage while the baked edge becomes translucent", () => {
    const { container, rerender } = render(<EggSunnySideUp />);
    const white = () => container.querySelector('[data-egg-part="white"]');
    const outlines = new Set([white()?.getAttribute("d")]);
    let previousOpacity = Number(white()?.getAttribute("fill-opacity"));
    for (const bakeHeat of [0.5, 1, 1.8]) {
      rerender(<EggSunnySideUp bakeHeat={bakeHeat} />);
      outlines.add(white()?.getAttribute("d"));
      const rimOpacity = Number(white()?.getAttribute("fill-opacity"));
      expect(rimOpacity).toBeLessThan(previousOpacity);
      expect(white()).not.toHaveAttribute("stroke");
      previousOpacity = rimOpacity;
    }
    expect(outlines.size).toBe(4);
  });

  it("is ONE egg: exactly one white (outer + body) and exactly one yolk, so it can never read as several cheese blobs", () => {
    const { container } = render(<EggSunnySideUp />);
    expect(container.querySelectorAll('[data-egg-part="white"]')).toHaveLength(1);
    expect(container.querySelectorAll('[data-egg-part="white-body"]')).toHaveLength(1);
    expect(container.querySelectorAll('[data-egg-part="yolk"]')).toHaveLength(1);
    for (const d of [...container.querySelectorAll('[data-egg-part^="white"]')].map((el) => el.getAttribute("d") ?? "")) {
      expect(d.match(/M/g), "one closed outline, no separate sub-shapes").toHaveLength(1);
      expect(d.trim().endsWith("Z")).toBe(true);
    }
  });

  it("the white is asymmetric and wavy, not a circle or a plain ellipse", () => {
    const radii = whitePoints().map(([x, y]) => Math.hypot(x - WHITE_CENTRE.cx, y - WHITE_CENTRE.cy));
    expect(Math.max(...radii) / Math.min(...radii)).toBeGreaterThanOrEqual(1.2);
    // Wavy: the radius turns (local max/min) several times around the outline.
    let turns = 0;
    for (let i = 0; i < radii.length; i += 1) {
      const [a, b, c] = [radii[(i - 1 + radii.length) % radii.length], radii[i], radii[(i + 1) % radii.length]];
      if ((b > a && b > c) || (b < a && b < c)) turns += 1;
    }
    expect(turns).toBeGreaterThanOrEqual(6);
    // Asymmetric: not mirror-symmetric left/right or top/bottom around the centre.
    const pts = whitePoints();
    const n = pts.length;
    const mirrorX = pts.reduce((sum, [, y], i) => sum + Math.abs(y - WHITE_CENTRE.cy + (pts[(n - i) % n][1] - WHITE_CENTRE.cy)), 0) / n;
    expect(mirrorX).toBeGreaterThan(0.5);
  });

  it("the white stays inside the 64x64 viewBox and the round yolk sits wholly inside the white, offset from its centre", () => {
    const pts = whitePoints();
    for (const [x, y] of pts) {
      expect(x).toBeGreaterThanOrEqual(1);
      expect(x).toBeLessThanOrEqual(63);
      expect(y).toBeGreaterThanOrEqual(1);
      expect(y).toBeLessThanOrEqual(63);
    }
    const offset = Math.hypot(YOLK.cx - WHITE_CENTRE.cx, YOLK.cy - WHITE_CENTRE.cy);
    expect(offset).toBeGreaterThanOrEqual(3);
    // Every outline point is clear of the yolk rim, with white visible around it.
    for (const [x, y] of whitePoints(0.86)) expect(Math.hypot(x - YOLK.cx, y - YOLK.cy)).toBeGreaterThan(YOLK.r + 1.5);
    // Legible yolk: at least a third of the drawing's width, so it is ~8 CSS px at the ~24 px RESULT size.
    expect(YOLK.r * 2).toBeGreaterThanOrEqual(64 / 3);
  });

  it("uses the design palette: yolk #ffb300 / #e68a00 / #9e5200, white #fafcff with a thin browned edge", () => {
    expect(EGG_YOLK).toMatchObject({ body: "#ffb300", rim: "#e68a00", outline: "#9e5200" });
    expect(EGG_WHITE.body).toBe("#fafcff");
    const { container } = render(<EggSunnySideUp />);
    const html = container.innerHTML.toLowerCase();
    for (const c of ["#ffb300", "#e68a00", "#9e5200", "#fafcff", EGG_WHITE.edge]) expect(html).toContain(c);
    const white = container.querySelector('[data-egg-part="white"]');
    expect(white).toHaveAttribute("stroke", EGG_WHITE.edge);
    expect(Number(white?.getAttribute("stroke-width"))).toBeLessThanOrEqual(2.5);
  });

  it("the white is blue-leaning and hue-separated from mozzarella's warm cream; the yolk is vivid and stands out against the white", () => {
    const [r, , b] = rgb(EGG_WHITE.body);
    expect(b).toBeGreaterThan(r);
    const whiteHue = hsv(EGG_WHITE.body).h;
    expect(whiteHue).toBeGreaterThanOrEqual(180);
    expect(whiteHue).toBeLessThanOrEqual(260);
    const mozzarella = getIngredient("mozzarella")!.color;
    for (const cream of [mozzarella, "#fffdf5", "#f3ead0"]) {
      const [cr, , cb] = rgb(cream);
      expect(cr, `${cream} is warm`).toBeGreaterThan(cb);
      const creamHue = hsv(cream).h;
      expect(creamHue).toBeLessThan(70);
      expect(Math.min(Math.abs(whiteHue - creamHue), 360 - Math.abs(whiteHue - creamHue))).toBeGreaterThanOrEqual(120);
    }
    // Yolk: saturated orange-yellow.
    for (const c of [EGG_YOLK.body, EGG_YOLK.rim]) {
      const { h, s, v } = hsv(c);
      expect(h).toBeGreaterThanOrEqual(25);
      expect(h).toBeLessThanOrEqual(50);
      expect(s).toBeGreaterThanOrEqual(0.9);
      expect(v).toBeGreaterThanOrEqual(0.85);
    }
    expect(contrast(EGG_YOLK.outline, EGG_WHITE.body)).toBeGreaterThanOrEqual(4.5);
  });

  it("is not the shell-on egg emoji", () => {
    const { container } = render(<EggSunnySideUp />);
    expect(container.textContent).not.toContain("\u{1F95A}");
  });
});
