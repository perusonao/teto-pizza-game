/**
 * Topping Visuals 2.0 (Issue #824, Cycle 12 hawaiian): placed thinly cut cooked ham slices as they rest
 * on the pizza -- a natural 3-piece cluster (quarter-fan loin slice with pale fat-cap edge, rectangular
 * pizzeria cut slice, and angled square cut piece) with savory cured-pork rose tones, delicate muscle
 * grain, and bake-driven caramelized corner browning, replacing the cartoon bone-in meat emoji (🍖).
 *
 * PLACED-only drawing: the tray chip, drag preview, inventory, Shop, and Dex / recipe-card thumbnail keep
 * the existing 🍖 selection representation (`surface="selection"`). `ingredients.ts` is untouched.
 * Self-contained, Style Lock V2 shaped: 64x64 viewBox, 1em (scaled via `--ham-glyph-width` in
 * references and `DOUGH_SCALED_GLYPHS` on PizzaStage), aria-hidden, no id / defs / gradients.
 */
import {
  HAM_PALETTE,
  HAM_SLICE_GEOMETRIES,
  HAM_SLICES,
  hamBakeState,
  type HamBakeState,
  type HamSlicePlacement,
} from "./hamSlicesData";

function Slice({ slice, bakeState }: { slice: HamSlicePlacement; bakeState: HamBakeState }) {
  const palette = HAM_PALETTE[bakeState];
  const geometry = HAM_SLICE_GEOMETRIES[slice.variant];
  const { tone } = slice;
  const s = slice.scale * palette.heatShrink;

  return (
    <g
      data-ham-slice={slice.id}
      data-ham-variant={slice.variant}
      transform={`translate(${slice.cx} ${slice.cy}) rotate(${slice.angle}) scale(${s.toFixed(3)})`}
    >
      {/* Subtle flat contact shadow grounding the thin slice onto sauce/cheese */}
      <path
        data-ham-part="contact-shadow"
        d={geometry.outerD}
        transform="translate(0.6 1.1)"
        fill={palette.contactShadow}
        opacity={palette.contactShadowOpacity}
      />
      {/* Thin knife-cut rosy ham body */}
      <path
        data-ham-part="meat-face"
        d={geometry.outerD}
        fill={palette.meat[tone]}
        stroke={palette.outline[tone]}
        strokeWidth="1.05"
        strokeLinejoin="round"
      />
      {/* Subtle thin edge shading */}
      <path
        data-ham-part="fold-shade"
        d={geometry.foldShadeD}
        fill={palette.meatShade[tone]}
        opacity="0.44"
      />
      {/* Thin creamy-ivory fat-cap trim on outer rim */}
      {geometry.fatCapD && (
        <path
          data-ham-part="fat-cap"
          d={geometry.fatCapD}
          fill={palette.fatCap[tone]}
          opacity="0.88"
        />
      )}
      {/* Fine cured-pork muscle grain and pale marbling striations */}
      <path
        data-ham-part="muscle-grain"
        d={geometry.grainD}
        fill="none"
        stroke={palette.grain}
        strokeWidth="0.85"
        strokeLinecap="round"
        opacity="0.38"
      />
      <path
        data-ham-part="marbling"
        d={geometry.marblingD}
        fill="none"
        stroke={palette.marbling}
        strokeWidth="1.05"
        strokeLinecap="round"
        opacity="0.62"
      />
      {/* Caramelized browned cut edges and corners during BAKE -> RESULT */}
      {palette.roastEdgeOpacity > 0 && (
        <path
          data-ham-part="roast-edge"
          d={geometry.roastEdgeD}
          fill="none"
          stroke={palette.roastEdge}
          strokeWidth="1.55"
          strokeLinecap="round"
          strokeLinejoin="round"
          opacity={palette.roastEdgeOpacity}
        />
      )}
    </g>
  );
}

export function HamSlices({ bakeHeat = 0 }: { bakeHeat?: number } = {}) {
  const bakeState = hamBakeState(bakeHeat);
  return (
    <svg
      className="ingredient-glyph ingredient-glyph--ham-slices"
      data-ingredient-visual="ham-slices"
      data-ham-bake-state={bakeState}
      viewBox="0 0 64 64"
      width="1em"
      height="1em"
      style={{ width: "var(--ham-glyph-width, 1em)", height: "auto" }}
      aria-hidden="true"
      focusable="false"
    >
      {HAM_SLICES.map((slice) => (
        <Slice key={slice.id} slice={slice} bakeState={bakeState} />
      ))}
    </svg>
  );
}
