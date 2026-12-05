/**
 * Topping Visuals 2.0 (Issue #824, Cycle 7 pepperoni): placed round pepperoni slices as they lie on the
 * pizza -- two slightly overlapping cured paprika-red slices with fine pork-fat marbling flecks, subtle
 * organic casing ruffle, and bake-driven cup-and-char edge curling (curled outer lip, crispy charred edge
 * arcs, inner concave cup shadow, and rendered paprika-oil sheen), replacing the plain red circle emoji.
 *
 * PLACED-only drawing: the tray chip, drag preview, inventory, Shop, and Dex / recipe-card thumbnail keep
 * the existing selection representation (`surface="selection"`). `ingredients.ts` is untouched.
 * Self-contained, Style Lock V2 shaped: 64x64 viewBox, 1em (scaled via `--pepperoni-glyph-width` in
 * references and `DOUGH_SCALED_GLYPHS` on PizzaStage), aria-hidden, no id / defs / gradients.
 */
import {
  PEPPERONI_FAT_FLECKS,
  PEPPERONI_PALETTE,
  PEPPERONI_SLICES,
  PEPPERONI_SPICE_SPECKS,
  pepperoniBakeState,
  ruffledArcPath,
  ruffledDiscPath,
  type PepperoniBakeState,
  type PepperoniSlicePlacement,
} from "./pepperoniSlicesData";

/** Concave inner bowl shadow crescent tucked beneath the upper-left upturned lip. */
const INNER_CUP_SHADOW_D =
  "M -12.4 -3.2 C -11.6 -10.8 -4.4 -14.2 3.4 -12.6 C 7.6 -11.8 10.6 -9.0 11.8 -5.8 C 9.0 -9.6 3.6 -11.2 -2.2 -10.2 C -8.0 -9.2 -10.8 -4.6 -10.4 1.6 C -10.2 4.8 -8.8 7.8 -6.4 9.8 C -10.8 7.6 -13.0 2.4 -12.4 -3.2 Z";

/** Rendered paprika-oil pool glinting softly inside the lower concave hollow of a cupped slice. */
const OIL_POOL_D =
  "M -6.8 3.2 C -4.2 8.4 3.4 9.6 7.8 5.2 C 9.2 3.8 9.8 1.6 9.4 -0.4 C 7.6 3.6 2.8 6.0 -1.8 5.4 C -4.0 5.1 -5.6 4.2 -6.8 3.2 Z";

function Slice({ slice, bakeState }: { slice: PepperoniSlicePlacement; bakeState: PepperoniBakeState }) {
  const palette = PEPPERONI_PALETTE[bakeState];
  const { tone } = slice;
  // Slight heat shrinkage as natural casing contracts and curls up during bake.
  const heatShrink = bakeState === "raw" ? 1 : bakeState === "cupping" ? 0.98 : bakeState === "cupped" ? 0.96 : 0.94;
  const outerR = 16.4 * heatShrink;
  const innerR = 14.3 * heatShrink;
  const rimHighlightR = 15.1 * heatShrink;

  const outerPath = ruffledDiscPath(outerR, palette.curlAmount, slice.rufflePhase);
  const innerPath = ruffledDiscPath(innerR, palette.curlAmount * 0.75, slice.rufflePhase + 0.2);
  const highlightArcA = ruffledArcPath(rimHighlightR, palette.curlAmount * 0.85, slice.rufflePhase, 20, 118);
  const highlightArcB = ruffledArcPath(rimHighlightR, palette.curlAmount * 0.85, slice.rufflePhase, 210, 265);
  const charArcA = ruffledArcPath(outerR + 0.1, palette.curlAmount, slice.rufflePhase, -52, 22);
  const charArcB = ruffledArcPath(outerR + 0.1, palette.curlAmount, slice.rufflePhase, 128, 208);

  return (
    <g
      data-pepperoni-slice={slice.id}
      transform={`translate(${slice.cx} ${slice.cy}) rotate(${slice.angle}) scale(${slice.scale})`}
    >
      {/* Outer curled lip / natural casing rim */}
      <path
        data-pepperoni-part="curled-rim"
        d={outerPath}
        fill={palette.curledWall[tone]}
        stroke={palette.rimOuter[tone]}
        strokeWidth={palette.rimStrokeWidth}
        strokeLinejoin="round"
      />
      {/* Cured paprika-red meat face recessed slightly inside the upturned lip */}
      <path data-pepperoni-part="meat-face" d={innerPath} fill={palette.meat[tone]} />
      {/* Concave cup inner shadow */}
      <path
        data-pepperoni-part="cup-shadow"
        d={INNER_CUP_SHADOW_D}
        fill={palette.cupShadow[tone]}
        opacity={palette.cupShadowOpacity}
      />
      {/* Fine pork-fat marbling flecks */}
      <g data-pepperoni-part="fat-marbling">
        {PEPPERONI_FAT_FLECKS.map((fleck, idx) => (
          <ellipse
            key={idx}
            cx={fleck.cx * heatShrink}
            cy={fleck.cy * heatShrink}
            rx={fleck.rx}
            ry={fleck.ry}
            transform={`rotate(${fleck.angle} ${(fleck.cx * heatShrink).toFixed(2)} ${(fleck.cy * heatShrink).toFixed(2)})`}
            fill={fleck.kind === "cream" ? palette.fatCream : palette.fatWarm}
            opacity={fleck.kind === "cream" ? 0.82 : 0.68}
          />
        ))}
      </g>
      {/* Paprika / peppercorn grain specks */}
      <g data-pepperoni-part="spice-specks" fill={palette.spice} opacity="0.58">
        {PEPPERONI_SPICE_SPECKS.map((speck, idx) => (
          <circle key={idx} cx={speck.cx * heatShrink} cy={speck.cy * heatShrink} r={speck.r} />
        ))}
      </g>
      {/* Rendered paprika-oil gloss pooling inside the concave hollow during bake */}
      <path
        data-pepperoni-part="oil-pool"
        d={OIL_POOL_D}
        fill={palette.oilPool}
        opacity={palette.oilOpacity}
      />
      <ellipse
        data-pepperoni-part="oil-glint"
        cx="3.2"
        cy="5.2"
        rx="2.3"
        ry="1.05"
        transform="rotate(-24 3.2 5.2)"
        fill={palette.oilGlint}
        opacity={palette.oilOpacity * 0.85}
      />
      {/* Upturned rim catch-light conveying upward edge curl */}
      <path
        data-pepperoni-part="rim-highlight"
        d={`${highlightArcA} ${highlightArcB}`}
        fill="none"
        stroke={palette.rimHighlight}
        strokeWidth="1.45"
        strokeLinecap="round"
        opacity={palette.rimHighlightOpacity}
      />
      {/* Crispy charred outer edge accents on curled crests */}
      {palette.charOpacity > 0 && (
        <path
          data-pepperoni-part="char-edge"
          d={`${charArcA} ${charArcB}`}
          fill="none"
          stroke={palette.charArc}
          strokeWidth="1.4"
          strokeLinecap="round"
          opacity={palette.charOpacity}
        />
      )}
    </g>
  );
}

export function PepperoniSlices({ bakeHeat = 0 }: { bakeHeat?: number } = {}) {
  const bakeState = pepperoniBakeState(bakeHeat);
  return (
    <svg
      className="ingredient-glyph ingredient-glyph--pepperoni-slices"
      data-ingredient-visual="pepperoni-slices"
      data-pepperoni-bake-state={bakeState}
      viewBox="0 0 64 64"
      width="1em"
      height="1em"
      style={{ width: "var(--pepperoni-glyph-width, 1em)", height: "auto" }}
      aria-hidden="true"
      focusable="false"
    >
      {PEPPERONI_SLICES.map((slice) => (
        <Slice key={slice.id} slice={slice} bakeState={bakeState} />
      ))}
    </svg>
  );
}
