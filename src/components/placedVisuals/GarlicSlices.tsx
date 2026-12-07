/**
 * Topping Visuals 2.0 (Issue #824, Cycle 8 marinara -> refreshed Cycle 21 grandma-pizza): placed
 * thinly shaved/sliced garlic cloves as they rest on the pizza -- four varied slim papery slices
 * (lengthwise clove slice, oblique notched cross-section, ultra-thin crescent sliver, and crisp
 * chopped chip) with delicate translucent ivory flesh, subtle open germ-vein lines, 180-degree
 * deterministic rotation dispersion (`--garlic-rotation`), and selective golden-amber tip toasting
 * during BAKE -> RESULT, replacing the whole unpeeled 🧄 bulb emoji.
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
      {/* Subtle contact shadow grounding the thin slice onto the tomato / oil base */}
      <path
        data-garlic-part="shadow"
        d={geometry.outerD}
        transform="translate(0.5 0.95)"
        fill={palette.sauceShadow}
        opacity={palette.sauceShadowOpacity}
      />
      {/* Papery thin outer beveled rim (thinner margin that turns golden first in the oven) */}
      <path
        data-garlic-part="outer-rim"
        d={geometry.outerD}
        fill={palette.rim[tone]}
        stroke={palette.outline[tone]}
        strokeWidth={palette.outlineWidth}
        strokeLinejoin="round"
      />
      {/* Main translucent ivory-cream garlic flesh */}
      <path data-garlic-part="flesh" d={geometry.innerD} fill={palette.flesh[tone]} />
      {/* Delicate open central germ-vein line (芽芯の細い筋) */}
      <path
        data-garlic-part="germ-core"
        d={geometry.coreD}
        fill={palette.coreFill}
        stroke={palette.coreStroke}
        strokeWidth="0.62"
        strokeLinecap="round"
        opacity="0.62"
      />
      {/* Soft top shoulder translucent sheen / roasted oil gloss */}
      <path
        data-garlic-part="highlight"
        d={geometry.highlightD}
        fill="none"
        stroke={palette.highlight}
        strokeWidth="0.92"
        strokeLinecap="round"
        opacity={palette.highlightOpacity}
      />
      {/* Selective caramelized amber-brown toasted tips & thin outer edge curls during bake */}
      {palette.toastArcOpacity > 0 && (
        <path
          data-garlic-part="toast-edge"
          d={geometry.toastArcD}
          fill="none"
          stroke={palette.toastArc}
          strokeWidth={palette.toastArcWidth}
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
      style={{
        width: "var(--garlic-glyph-width, 1em)",
        height: "auto",
        transform: "rotate(var(--garlic-rotation, 0deg))",
      }}
      aria-hidden="true"
      focusable="false"
    >
      {GARLIC_SLICES.map((slice) => (
        <Slice key={slice.id} slice={slice} bakeState={bakeState} />
      ))}
    </svg>
  );
}
