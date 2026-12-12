import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { BellPepperStrips } from "./BellPepperStrips";
import {
  BELL_PEPPER_GLYPH_DIAMETER_RATIO,
  BELL_PEPPER_ROTATION_RANGE_DEGREES,
  BELL_PEPPER_STRIPS,
  bellPepperBakeState,
} from "./bellPepperStripsData";

describe("BellPepperStrips (Topping Visuals 2.0, Cycle 33 pesto-vegetariana)", () => {
  it("renders a Style Lock V2 64x64 SVG without ids, defs or gradients, keeping the catalogue visual key", () => {
    const html = renderToStaticMarkup(<BellPepperStrips />);
    expect(html).toContain('viewBox="0 0 64 64"');
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain('class="ingredient-glyph ingredient-glyph--bell-pepper-strips"');
    expect(html).toContain('data-ingredient-visual="bell-pepper-quarter"');
    expect(html).toContain('data-bell-pepper-placed="true"');
    expect(html).toContain('data-bell-pepper-bake-state="raw"');
    expect(html).not.toMatch(/<defs|linearGradient|radialGradient|url\(#|\sid=/);
  });

  it("is a pile of four strips at different angles, each with a skin, a pale flesh edge and a gloss line and no stem", () => {
    const html = renderToStaticMarkup(<BellPepperStrips />);
    expect(BELL_PEPPER_STRIPS).toHaveLength(4);
    for (const part of ["skin", "flesh-edge", "gloss"]) {
      expect((html.match(new RegExp(`data-bell-pepper-part="${part}"`, "g")) ?? []).length).toBe(4);
    }
    expect(new Set(BELL_PEPPER_STRIPS.map((s) => s.angle)).size).toBe(4);
    // arches bow both ways so the pile does not read as parallel stripes
    expect(BELL_PEPPER_STRIPS.some((s) => s.bow > 0)).toBe(true);
    expect(BELL_PEPPER_STRIPS.some((s) => s.bow < 0)).toBe(true);
  });

  it("keeps every strip end inside the 64x64 box", () => {
    for (const s of BELL_PEPPER_STRIPS) {
      const a = (s.angle * Math.PI) / 180;
      const reachX = (s.len / 2) * Math.abs(Math.cos(a)) + (s.half + Math.abs(s.bow)) * Math.abs(Math.sin(a));
      const reachY = (s.len / 2) * Math.abs(Math.sin(a)) + (s.half + Math.abs(s.bow)) * Math.abs(Math.cos(a));
      expect(s.cx - reachX).toBeGreaterThanOrEqual(-2);
      expect(s.cx + reachX).toBeLessThanOrEqual(66);
      expect(s.cy - reachY).toBeGreaterThanOrEqual(-2);
      expect(s.cy + reachY).toBeLessThanOrEqual(66);
    }
  });

  it("blisters from roasted on and chars the tips, across four ordered bake states", () => {
    expect(bellPepperBakeState(0)).toBe("raw");
    expect(bellPepperBakeState(0.4)).toBe("warming");
    expect(bellPepperBakeState(0.9)).toBe("roasted");
    expect(bellPepperBakeState(1.5)).toBe("charred");
    expect(renderToStaticMarkup(<BellPepperStrips bakeHeat={0.4} />)).not.toContain("blisters");
    expect((renderToStaticMarkup(<BellPepperStrips bakeHeat={0.9} />).match(/data-bell-pepper-part="blisters"/g) ?? []).length).toBe(4);
    expect((renderToStaticMarkup(<BellPepperStrips bakeHeat={1.5} />).match(/data-bell-pepper-part="tip-char"/g) ?? []).length).toBe(4);
  });

  it("is sized at 30% of the dough and allows +/-180 degrees of rotation", () => {
    expect(BELL_PEPPER_GLYPH_DIAMETER_RATIO).toBeCloseTo(0.3, 5);
    expect(BELL_PEPPER_ROTATION_RANGE_DEGREES).toBe(180);
  });
});
