/**
 * Topping Visuals 2.0 (Issue #824, breakfast-pizza / bacon): cut tanzaku bacon strips as they lie on the pizza --
 * two staggered, wavy-curled cut strips with rosy-red cured lean bands, warm cream-ivory fat marbling, and a
 * smoked curled thickness edge, instead of the thin emoji rasher.
 *
 * This is a PLACED-only drawing: the tray chip, drag preview, inventory, Shop, Dex / recipe-card thumbnail and
 * Reference keep the existing selection representation (`iconVisual: "bacon-rashers"` / `surface="selection"` in
 * IngredientPieceVisual). `ingredients.ts` is untouched (no `pieceVisual` is added to `bacon`).
 *
 * Stage 1 (PizzaStage unchanged): contact shadow and roast colour shift come from `.ingredient-piece-visual__emoji`
 * and PizzaStage's existing `toppingPieceStyle`. Self-contained, Style Lock V2 shaped: 64x64 viewBox, 1em,
 * aria-hidden, no `id` / gradient / `defs` / url references, no state props. PROVISIONAL art: Owner-HV item
 * (iPhone Safari).
 */
import { BACON_PALETTE, BACON_STRIPS, type BaconStripPlacement } from "./baconStripsData";

/**
 * Canonical wavy-curled cut tanzaku bacon strip silhouette centered at (0, 0), spanning ~[-21.5..21.5] x [-11.5..12.0].
 * Pronounced S-wave curl with cleanly cut, slightly rounded ends so it reads unmistakably as cut bacon at 24-32px.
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

function Strip({ strip }: { strip: BaconStripPlacement }) {
  const { tone } = strip;
  const sx = strip.flipX ? -strip.scale : strip.scale;
  return (
    <g
      data-bacon-strip={strip.id}
      transform={`translate(${strip.cx} ${strip.cy}) rotate(${strip.angle}) scale(${sx} ${strip.scale})`}
    >
      <path data-bacon-part="lean" d={STRIP_OUTLINE_D} fill={BACON_PALETTE.lean[tone]} />
      <path data-bacon-part="lean-deep" d={LEAN_LOWER_D} fill={BACON_PALETTE.leanDeep[tone]} />
      <path data-bacon-part="thickness-edge" d={THICKNESS_EDGE_D} fill={BACON_PALETTE.thicknessEdge[tone]} />
      <path data-bacon-part="fat-transition" d={FAT_TRANSITION_D} fill={BACON_PALETTE.fatTransition[tone]} />
      <path data-bacon-part="fat-cream" d={FAT_PRIMARY_D} fill={BACON_PALETTE.fatCream[tone]} />
      <path
        data-bacon-part="fat-secondary"
        d={FAT_SECONDARY_D}
        fill="none"
        stroke={BACON_PALETTE.fatCream[tone]}
        strokeWidth="1.4"
        strokeLinecap="round"
        opacity="0.78"
      />
      <path
        data-bacon-part="fat-highlight"
        d={FAT_HIGHLIGHT_D}
        fill="none"
        stroke={BACON_PALETTE.fatHighlight}
        strokeWidth="1.2"
        strokeLinecap="round"
        opacity="0.9"
      />
      <path
        data-bacon-part="outline"
        d={STRIP_OUTLINE_D}
        fill="none"
        stroke={BACON_PALETTE.outline[tone]}
        strokeWidth="2.3"
        strokeLinejoin="round"
      />
    </g>
  );
}

export function BaconStrips() {
  return (
    <svg
      className="ingredient-glyph ingredient-glyph--bacon-strips"
      data-ingredient-visual="bacon-strips"
      viewBox="0 0 64 64"
      width="1em"
      height="1em"
      aria-hidden="true"
      focusable="false"
    >
      {BACON_STRIPS.map((strip) => (
        <Strip key={strip.id} strip={strip} />
      ))}
    </svg>
  );
}
