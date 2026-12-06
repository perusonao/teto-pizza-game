/**
 * Topping Visuals 2.0 (Issue #824, Cycle 4 breakfast-pizza / Cycle 17 meat-lovers): cut tanzaku bacon
 * strips as they lie on the pizza -- two staggered, wavy-curled cut strips with cured lean bands,
 * muscle grain, warm cream-to-golden rendered fat marbling, a smoked curled thickness edge, and
 * bake-driven crisp caramelization & rendered-fat sheen, instead of the thin emoji rasher.
 *
 * PLACED-only drawing: the tray chip, drag preview, inventory, Shop, and Dex / recipe-card thumbnail
 * keep the existing selection representation (`iconVisual: "bacon-rashers"` / `surface="selection"` in
 * IngredientPieceVisual). `ingredients.ts` is untouched (no `pieceVisual` is added to `bacon`).
 *
 * Self-contained, Style Lock V2 shaped: 64x64 viewBox, 1em (scaled via `--bacon-glyph-width` in
 * references and `DOUGH_SCALED_GLYPHS` on PizzaStage), aria-hidden, no `id` / gradient / `defs` /
 * url references. PROVISIONAL art: Owner-HV item (iPhone Safari).
 */
import {
  BACON_BAKE_PALETTE,
  BACON_STRIPS,
  baconBakeState,
  type BaconBakeState,
  type BaconStripPlacement,
} from "./baconStripsData";

/**
 * Canonical wavy-curled cut tanzaku bacon strip silhouette centered at (0, 0), spanning ~[-21.5..21.5] x [-11.5..12.0].
 * Pronounced S-wave curl with cleanly cut, slightly rounded ends so it reads unmistakably as cut bacon from
 * thumbnail size up to full dough-scaled size (~75–100px).
 */
const STRIP_OUTLINE_D =
  "M -21.0 -5.6 C -12.8 -12.6 -3.8 -3.0 4.6 -8.8 C 10.6 -12.8 16.4 -10.8 20.8 -6.6 C 21.8 -2.8 21.6 3.6 20.0 8.2 C 15.2 4.6 9.8 3.2 4.2 7.2 C -4.2 13.0 -13.0 3.6 -20.4 9.8 C -21.8 5.2 -21.8 -1.2 -21.0 -5.6 Z";

/**
 * Curled bottom thickness edge along the lower S-curve so each cut bacon piece reads with real thickness
 * and a crisp smoked underside rim.
 */
const THICKNESS_EDGE_D =
  "M -20.8 6.4 C -13.2 0.2 -4.4 9.6 4.0 3.8 C 9.8 -0.2 15.4 1.2 20.6 4.8 C 20.5 6.3 20.3 7.4 20.0 8.2 C 15.2 4.6 9.8 3.2 4.2 7.2 C -4.2 13.0 -13.0 3.6 -20.4 9.8 C -20.7 8.7 -20.9 7.6 -20.8 6.4 Z";

/** Deeper lower lean meat band sitting directly above the curled thickness lip. */
const LEAN_LOWER_D =
  "M -21.1 2.2 C -13.2 -4.0 -4.2 5.4 4.2 -0.4 C 10.0 -4.4 15.6 -2.8 21.0 1.2 L 20.6 4.8 C 15.4 1.2 9.8 -0.2 4.0 3.8 C -4.4 9.6 -13.2 0.2 -20.8 6.4 Z";

/** Translucent peachy-amber fat cushion framing the primary cream fat ribbon. */
const FAT_TRANSITION_D =
  "M -21.2 -1.8 C -13.0 -8.4 -4.0 1.2 4.4 -4.6 C 10.2 -8.6 16.0 -6.8 21.2 -2.6 L 21.0 1.6 C 15.6 -2.4 10.0 -4.0 4.2 0.0 C -4.2 5.8 -13.2 -3.6 -21.1 2.6 Z";

/** Undulating cream-ivory fat ribbon sweeping end-to-end across the middle of the cut strip. */
const FAT_PRIMARY_D =
  "M -21.1 -0.6 C -13.0 -7.2 -4.0 2.4 4.4 -3.4 C 10.2 -7.4 16.0 -5.6 21.1 -1.4 L 21.0 0.8 C 15.8 -3.2 10.0 -4.8 4.2 -0.8 C -4.2 5.0 -13.2 -4.4 -21.1 1.6 Z";

/** Fine secondary cream marbling accent nestled along the upper lean stripe. */
const FAT_SECONDARY_D = "M -17.4 -5.4 C -10.8 -10.0 -3.4 -2.8 4.0 -7.4 C 9.0 -10.4 13.8 -9.2 17.6 -6.2";

/** Crisp highlight glinting along the curled crest of the main fat ribbon. */
const FAT_HIGHLIGHT_D = "M -16.8 -1.2 C -10.2 -5.8 -2.8 1.2 4.4 -3.2 C 9.2 -6.2 13.8 -5.0 17.4 -2.2";

/** Subtle longitudinal cured-pork muscle fibers inside the upper and lower lean bands. */
const MUSCLE_GRAIN_D =
  "M -15.5 -6.9 C -9.8 -10.2 -3.6 -4.6 2.8 -8.2 M -14.2 4.1 C -8.2 0.8 -2.0 6.2 5.2 2.4 M 8.8 -9.4 C 12.6 -10.2 16.0 -8.8 18.8 -6.6";

/** Caramelized crisp roast-edge arcs along the curled outer wave crests and cut ends during bake. */
const ROAST_EDGE_D =
  "M -20.8 -5.4 C -15.6 -9.8 -9.8 -9.4 -5.2 -6.8 M 5.2 -9.0 C 10.8 -12.4 16.2 -10.6 20.6 -6.4 M -19.8 9.2 C -13.4 4.4 -5.0 12.2 3.8 7.2 M 13.8 4.6 C 16.6 5.4 18.6 6.6 20.0 8.0";

function Strip({ strip, bakeState }: { strip: BaconStripPlacement; bakeState: BaconBakeState }) {
  const palette = BACON_BAKE_PALETTE[bakeState];
  const { tone } = strip;
  const s = strip.scale * palette.heatShrink;
  const sx = strip.flipX ? -s : s;

  return (
    <g
      data-bacon-strip={strip.id}
      transform={`translate(${strip.cx} ${strip.cy}) rotate(${strip.angle}) scale(${sx.toFixed(3)} ${s.toFixed(3)})`}
    >
      {/* Grounding contact shadow separating the curled strip from tomato sauce / melted cheese */}
      <path
        data-bacon-part="contact-shadow"
        d={STRIP_OUTLINE_D}
        transform="translate(0.7 1.4)"
        fill={palette.contactShadow}
        opacity={palette.contactShadowOpacity}
      />
      <path data-bacon-part="lean" d={STRIP_OUTLINE_D} fill={palette.lean[tone]} />
      <path data-bacon-part="lean-deep" d={LEAN_LOWER_D} fill={palette.leanDeep[tone]} />
      <path
        data-bacon-part="muscle-grain"
        d={MUSCLE_GRAIN_D}
        fill="none"
        stroke={palette.grain}
        strokeWidth="0.8"
        strokeLinecap="round"
        opacity="0.34"
      />
      <path data-bacon-part="thickness-edge" d={THICKNESS_EDGE_D} fill={palette.thicknessEdge[tone]} />
      <path data-bacon-part="fat-transition" d={FAT_TRANSITION_D} fill={palette.fatTransition[tone]} />
      <path data-bacon-part="fat-cream" d={FAT_PRIMARY_D} fill={palette.fatCream[tone]} />
      <path
        data-bacon-part="fat-secondary"
        d={FAT_SECONDARY_D}
        fill="none"
        stroke={palette.fatCream[tone]}
        strokeWidth="1.35"
        strokeLinecap="round"
        opacity="0.78"
      />
      <path
        data-bacon-part="fat-highlight"
        d={FAT_HIGHLIGHT_D}
        fill="none"
        stroke={palette.fatHighlight}
        strokeWidth="1.15"
        strokeLinecap="round"
        opacity="0.88"
      />
      {/* Glistening rendered-fat sheen glints appearing during oven bake */}
      {palette.renderedGlossOpacity > 0 && (
        <g data-bacon-part="rendered-gloss" fill={palette.renderedGloss} opacity={palette.renderedGlossOpacity}>
          <ellipse cx="-10.6" cy="-3.4" rx="2.6" ry="0.85" transform="rotate(-14 -10.6 -3.4)" />
          <ellipse cx="7.4" cy="-4.6" rx="2.9" ry="0.9" transform="rotate(-12 7.4 -4.6)" />
          <ellipse cx="-1.8" cy="0.3" rx="2.1" ry="0.75" transform="rotate(16 -1.8 0.3)" />
        </g>
      )}
      <path
        data-bacon-part="outline"
        d={STRIP_OUTLINE_D}
        fill="none"
        stroke={palette.outline[tone]}
        strokeWidth="1.45"
        strokeLinejoin="round"
      />
      {/* Crispy caramelized dark-brown rim highlights along curled wave crests and cut ends */}
      {palette.roastEdgeOpacity > 0 && (
        <path
          data-bacon-part="roast-edge"
          d={ROAST_EDGE_D}
          fill="none"
          stroke={palette.roastEdge}
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
          opacity={palette.roastEdgeOpacity}
        />
      )}
    </g>
  );
}

export function BaconStrips({ bakeHeat = 0 }: { bakeHeat?: number } = {}) {
  const bakeState = baconBakeState(bakeHeat);
  return (
    <svg
      className="ingredient-glyph ingredient-glyph--bacon-strips"
      data-ingredient-visual="bacon-strips"
      data-bacon-bake-state={bakeState}
      viewBox="0 0 64 64"
      width="1em"
      height="1em"
      style={{
        width: "var(--bacon-glyph-width, 1em)",
        height: "auto",
        transform: "rotate(var(--bacon-rotation, 0deg))",
      }}
      aria-hidden="true"
      focusable="false"
    >
      {BACON_STRIPS.map((strip) => (
        <Strip key={strip.id} strip={strip} bakeState={bakeState} />
      ))}
    </svg>
  );
}
