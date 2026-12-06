/**
 * Topping Visuals 2.0 (Issue #824, Cycle 13 napoletana): placed oil-cured anchovy fillets as they
 * rest on the pizza -- a natural pair of slender, gently curved headless fillets with reddish-umber
 * salted flesh, a silvery-slate dorsal skin strip, chevron muscle striations, and bake-driven
 * tightening with heightened oil glaze and caramelized tail tips, replacing the whole blue fish
 * emoji (🐟).
 *
 * PLACED-only drawing: the tray chip, drag preview, inventory, Shop, and Dex / recipe-card thumbnail
 * keep the existing 🐟 selection representation (`surface="selection"`). `ingredients.ts` is untouched.
 * Self-contained, Style Lock V2 shaped: 64x64 viewBox, 1em (scaled via `--anchovy-glyph-width` in
 * references and `DOUGH_SCALED_GLYPHS` on PizzaStage), aria-hidden, no id / defs / gradients.
 */
import {
  ANCHOVY_FILLETS,
  ANCHOVY_FILLET_GEOMETRIES,
  ANCHOVY_PALETTE,
  anchovyBakeState,
  type AnchovyBakeState,
  type AnchovyFilletPlacement,
} from "./anchovyFilletsData";

function Fillet({ fillet, bakeState }: { fillet: AnchovyFilletPlacement; bakeState: AnchovyBakeState }) {
  const palette = ANCHOVY_PALETTE[bakeState];
  const geometry = ANCHOVY_FILLET_GEOMETRIES[fillet.variant];
  const { tone } = fillet;
  const s = fillet.scale * palette.heatShrink;

  return (
    <g
      data-anchovy-fillet={fillet.id}
      data-anchovy-variant={fillet.variant}
      transform={`translate(${fillet.cx} ${fillet.cy}) rotate(${fillet.angle}) scale(${s.toFixed(3)})`}
    >
      {/* Subtle rendered-oil halo beneath the fillet, growing warmer and richer as it bakes */}
      <path
        data-anchovy-part="oil-halo"
        d={geometry.outerD}
        transform="scale(1.06 1.24)"
        fill={palette.oilHalo}
        opacity={palette.oilHaloOpacity}
      />
      {/* Contact shadow grounding the fillet onto tomato sauce and melted mozzarella */}
      <path
        data-anchovy-part="contact-shadow"
        d={geometry.outerD}
        transform="translate(0.5 1.15)"
        fill={palette.contactShadow}
        opacity={palette.contactShadowOpacity}
      />
      {/* Cured reddish-umber fillet flesh body */}
      <path
        data-anchovy-part="flesh"
        d={geometry.outerD}
        fill={palette.flesh[tone]}
        stroke={palette.outline[tone]}
        strokeWidth="0.78"
        strokeLinejoin="round"
      />
      {/* Metallic silvery-slate dorsal skin strip */}
      <path
        data-anchovy-part="skin-band"
        d={geometry.skinBandD}
        fill={palette.skin[tone]}
        opacity="0.92"
      />
      {/* Broken silver sheen glints along the dorsal skin flank */}
      <path
        data-anchovy-part="silver-sheen"
        d={geometry.silverSheenD}
        fill="none"
        stroke={palette.silverSheen}
        strokeWidth="0.82"
        strokeLinecap="round"
        opacity={palette.silverSheenOpacity}
      />
      {/* Delicate darker lateral spine seam */}
      <path
        data-anchovy-part="spine-line"
        d={geometry.spineLineD}
        fill="none"
        stroke={palette.spine}
        strokeWidth="0.7"
        strokeLinecap="round"
        opacity="0.68"
      />
      {/* Fine chevron muscle striations across the exposed cured flesh */}
      <path
        data-anchovy-part="striations"
        d={geometry.striationsD}
        fill="none"
        stroke={palette.striations}
        strokeWidth="0.82"
        strokeLinecap="round"
        opacity="0.74"
      />
      {/* Glistening oil glaze flecks on the flesh (intensifying during baking) */}
      <path
        data-anchovy-part="oil-glaze"
        d={geometry.oilGlazeD}
        fill="none"
        stroke={palette.oilGlaze}
        strokeWidth="0.78"
        strokeLinecap="round"
        opacity={palette.oilGlazeOpacity}
      />
      {/* Caramelized crispy tail-tip and shoulder rim accents during BAKE -> RESULT */}
      {palette.roastEdgeOpacity > 0 && (
        <path
          data-anchovy-part="roast-edge"
          d={geometry.roastEdgeD}
          fill="none"
          stroke={palette.roastEdge}
          strokeWidth="1.05"
          strokeLinecap="round"
          strokeLinejoin="round"
          opacity={palette.roastEdgeOpacity}
        />
      )}
    </g>
  );
}

export function AnchovyFillets({ bakeHeat = 0 }: { bakeHeat?: number } = {}) {
  const bakeState = anchovyBakeState(bakeHeat);
  return (
    <svg
      className="ingredient-glyph ingredient-glyph--anchovy-fillets"
      data-ingredient-visual="anchovy-fillets"
      data-anchovy-bake-state={bakeState}
      viewBox="0 0 64 64"
      width="1em"
      height="1em"
      style={{
        width: "var(--anchovy-glyph-width, 1em)",
        height: "auto",
        transform: "rotate(var(--anchovy-rotation, 0deg))",
      }}
      aria-hidden="true"
      focusable="false"
    >
      {ANCHOVY_FILLETS.map((fillet) => (
        <Fillet key={fillet.id} fillet={fillet} bakeState={bakeState} />
      ))}
    </svg>
  );
}
