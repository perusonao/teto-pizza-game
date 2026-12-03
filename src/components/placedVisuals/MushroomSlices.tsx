/**
 * Topping Visuals 2.0 (Issue #824, funghi / mushroom): sliced champignon mushrooms as they lie on the pizza -- two
 * overlapping T-shaped cross-section slices in cream-to-beige with a tan-brown cap skin rim and distinct warm-brown
 * gill pockets flanking each stem, instead of the red polka-dot toadstool emoji.
 *
 * This is a PLACED-only drawing: the tray chip, drag preview, inventory, Shop, Dex / recipe-card thumbnail and
 * Reference keep the existing selection representation (`iconVisual: "button-mushrooms"` / `surface="selection"` in
 * IngredientPieceVisual). `ingredients.ts` is untouched (no `pieceVisual` is added to `mushroom`).
 *
 * Self-contained, Style Lock V2 shaped: 64x64 viewBox, 1em, aria-hidden, no `id` / gradient / `defs` / url
 * references, no state props. Contact shadow and bake roast tint come from `.ingredient-piece-visual__emoji` and
 * PizzaStage's existing `toppingPieceStyle`. PROVISIONAL art: Owner-HV item (iPhone Safari).
 */
import { MUSHROOM_PALETTE, MUSHROOM_SLICES, type MushroomSlicePlacement } from "./mushroomSlicesData";

/** Canonical T-shaped champignon slice silhouette centered at (0, 0), spanning ~[-20..20] x [-17..18]. */
const SLICE_OUTLINE_D =
  "M -7.5 1.2 C -11.2 2.8 -16.2 3.2 -18.8 0.4 C -21.2 -2.6 -20.5 -10.4 -14 -14.8 C -9.2 -17.8 9.2 -17.8 14 -14.8 C 20.5 -10.4 21.2 -2.6 18.8 0.4 C 16.2 3.2 11.2 2.8 7.5 1.2 C 7.5 6.8 8.4 12.2 7.4 15.6 C 6.7 17.5 4 18 0 18 C -4 18 -6.7 17.5 -7.4 15.6 C -8.4 12.2 -7.5 6.8 -7.5 1.2 Z";

/** Tan-brown outer cap skin rim hugging the rounded top dome and curled cheeks of the slice. */
const CAP_SKIN_D =
  "M -18.8 0.4 C -21.2 -2.6 -20.5 -10.4 -14 -14.8 C -9.2 -17.8 9.2 -17.8 14 -14.8 C 20.5 -10.4 21.2 -2.6 18.8 0.4 C 16.8 -1.8 15.6 -6.8 11.2 -10.2 C 6.6 -13.1 -6.6 -13.1 -11.2 -10.2 C -15.6 -6.8 -16.8 -1.8 -18.8 0.4 Z";

/** Paired under-cap gill pockets tucked directly beneath the curled cap edges on either side of the stem. */
const GILL_LEFT_D =
  "M -16 0.6 C -15.4 -5.4 -10.8 -7.2 -6.4 -5.2 C -6.4 -1.8 -6.8 0.5 -7.7 1.4 C -10.9 2.6 -14 2.3 -16 0.6 Z";
const GILL_RIGHT_D =
  "M 16 0.6 C 15.4 -5.4 10.8 -7.2 6.4 -5.2 C 6.4 -1.8 6.8 0.5 7.7 1.4 C 10.9 2.6 14 2.3 16 0.6 Z";

/** Fine radial gill accents inside each pocket so the gill texture reads cleanly at small sizes. */
const GILL_LINES_D =
  "M -13.8 0.6 L -9.4 -4.4 M -11.2 1.3 L -8 -3.2 M 13.8 0.6 L 9.4 -4.4 M 11.2 1.3 L 8 -3.2";

/** Soft cream highlight along the upper cut flesh and a light beige grain line down the stem. */
const FLESH_HIGHLIGHT_D = "M -8.4 -7.6 C -3.4 -10 3.4 -10 8.4 -7.6";
const STEM_SHADE_D = "M -1.8 4.4 C -2 8.4 -1.6 11.8 -1 14.6";

function Slice({ slice }: { slice: MushroomSlicePlacement }) {
  const { tone } = slice;
  return (
    <g
      data-mushroom-slice={slice.id}
      transform={`translate(${slice.cx} ${slice.cy}) rotate(${slice.angle}) scale(${slice.scale})`}
    >
      <path data-mushroom-part="flesh" d={SLICE_OUTLINE_D} fill={MUSHROOM_PALETTE.flesh[tone]} />
      <path data-mushroom-part="cap-skin" d={CAP_SKIN_D} fill={MUSHROOM_PALETTE.capSkin[tone]} />
      <path data-mushroom-part="gill-left" d={GILL_LEFT_D} fill={MUSHROOM_PALETTE.gill[tone]} />
      <path data-mushroom-part="gill-right" d={GILL_RIGHT_D} fill={MUSHROOM_PALETTE.gill[tone]} />
      <path
        data-mushroom-part="gill-lines"
        d={GILL_LINES_D}
        fill="none"
        stroke={MUSHROOM_PALETTE.gillLine}
        strokeWidth="1.2"
        strokeLinecap="round"
      />
      <path
        data-mushroom-part="flesh-highlight"
        d={FLESH_HIGHLIGHT_D}
        fill="none"
        stroke={MUSHROOM_PALETTE.highlight}
        strokeWidth="2.1"
        strokeLinecap="round"
      />
      <path
        data-mushroom-part="stem-shade"
        d={STEM_SHADE_D}
        fill="none"
        stroke={MUSHROOM_PALETTE.stemShade}
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <path
        data-mushroom-part="outline"
        d={SLICE_OUTLINE_D}
        fill="none"
        stroke={MUSHROOM_PALETTE.outline[tone]}
        strokeWidth="2.3"
        strokeLinejoin="round"
      />
    </g>
  );
}

export function MushroomSlices() {
  return (
    <svg
      className="ingredient-glyph ingredient-glyph--mushroom-slices"
      data-ingredient-visual="mushroom-slices"
      viewBox="0 0 64 64"
      width="1em"
      height="1em"
      aria-hidden="true"
      focusable="false"
    >
      {MUSHROOM_SLICES.map((slice) => (
        <Slice key={slice.id} slice={slice} />
      ))}
    </svg>
  );
}
