/**
 * Topping Visuals 2.0 (Issue #824, Cycle 8 marinara): placed thinly sliced garlic cloves as they rest on
 * the pizza -- three varied natural slices (lengthwise crescent, oblique slice, thin chip) with delicate
 * translucent ivory flesh, subtle central germ-core hint, and bake-driven golden-brown edge toasting,
 * replacing the whole unpeeled 🧄 bulb emoji.
 *
 * PLACED-only drawing: the tray chip, drag preview, inventory, Shop, and Dex / recipe-card thumbnail keep
 * the existing 🧄 selection representation (`surface="selection"`). `ingredients.ts` is untouched.
 * Self-contained, Style Lock V2 shaped: 64x64 viewBox, 1em (scaled via `--garlic-glyph-width` in
 * references and `DOUGH_SCALED_GLYPHS` on PizzaStage), aria-hidden, no id / defs / gradients.
 */
import {
  GARLIC_PALETTE,
  GARLIC_SLICE_GEOMETRIES,
  GARLIC_SLICES,
  garlicBakeState,
  type GarlicBakeState,
  type GarlicSlicePlacement,
} from "./garlicSlicesData";

function Slice({ slice, bakeState }: { slice: GarlicSlicePlacement; bakeState: GarlicBakeState }) {
  const palette = GARLIC_PALETTE[bakeState];
  const geometry = GARLIC_SLICE_GEOMETRIES[slice.variant];
  const { tone } = slice;

  return (
    <g
      data-garlic-slice={slice.id}
      transform={`translate(${slice.cx} ${slice.cy}) rotate(${slice.angle}) scale(${slice.scale})`}
    >
      {/* Subtle contact shadow grounding the thin slice onto the tomato sauce */}
      <path
        data-garlic-part="shadow"
        d={geometry.outerD}
        transform="translate(0.6 1.1)"
        fill={palette.sauceShadow}
        opacity={palette.sauceShadowOpacity}
      />
      {/* Outer beveled rim (thinner margin that browns first in the oven) */}
      <path
        data-garlic-part="outer-rim"
        d={geometry.outerD}
        fill={palette.rim[tone]}
        stroke={palette.outline[tone]}
        strokeWidth="1.05"
        strokeLinejoin="round"
      />
      {/* Main translucent ivory-cream garlic flesh */}
      <path data-garlic-part="flesh" d={geometry.innerD} fill={palette.flesh[tone]} />
      {/* Delicate central germ-core contour (芽芯) */}
      <path
        data-garlic-part="germ-core"
        d={geometry.coreD}
        fill={palette.coreFill}
        stroke={palette.coreStroke}
        strokeWidth="0.65"
        opacity="0.72"
      />
      {/* Soft top shoulder highlight */}
      <path
        data-garlic-part="highlight"
        d={geometry.highlightD}
        fill="none"
        stroke={palette.highlight}
        strokeWidth="1.05"
        strokeLinecap="round"
        opacity={palette.highlightOpacity}
      />
      {/* Golden-brown toasted outer edge arcs during bake */}
      {palette.toastArcOpacity > 0 && (
        <path
          data-garlic-part="toast-edge"
          d={geometry.toastArcD}
          fill="none"
          stroke={palette.toastArc}
          strokeWidth="1.45"
          strokeLinecap="round"
          opacity={palette.toastArcOpacity}
        />
      )}
    </g>
  );
}

export function GarlicSlices({ bakeHeat = 0 }: { bakeHeat?: number } = {}) {
  const bakeState = garlicBakeState(bakeHeat);
  return (
    <svg
      className="ingredient-glyph ingredient-glyph--garlic-slices"
      data-ingredient-visual="garlic-slices"
      data-garlic-bake-state={bakeState}
      viewBox="0 0 64 64"
      width="1em"
      height="1em"
      style={{ width: "var(--garlic-glyph-width, 1em)", height: "auto" }}
      aria-hidden="true"
      focusable="false"
    >
      {GARLIC_SLICES.map((slice) => (
        <Slice key={slice.id} slice={slice} bakeState={bakeState} />
      ))}
    </svg>
  );
}
