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

/** Offset the cut face only along its lower edge to show the thickness of the slice. */
const CUT_EDGE_D =
  "M -18.8 0.4 C -16.2 3.2 -11.2 2.8 -7.5 1.2 C -7.5 6.8 -8.4 12.2 -7.4 15.6 C -6.7 17.5 -4 18 0 18 C 4 18 6.7 17.5 7.4 15.6 C 8.4 12.2 7.5 6.8 7.5 1.2 C 11.2 2.8 16.2 3.2 18.8 0.4 C 19.1 4.7 14.3 7.2 10.5 5.9 C 10.5 11.5 11.4 17.7 8.3 19.4 C 5.2 21.7 -5.3 21.5 -8.5 19.7 C -11.3 17.9 -10.3 11.2 -10.2 6 C -14 7.5 -19.4 5.2 -18.8 0.4 Z";

/** Highlights bring out the grain of the cut surface. */
const FLESH_HIGHLIGHT_D = "M -8.4 -7.6 C -3.4 -10 3.4 -10 8.4 -7.6";
const STEM_SHADE_D = "M -1.8 4.4 C -2 8.4 -1.6 11.8 -1 14.6";

function Slice({ slice }: { slice: MushroomSlicePlacement }) {
  const { tone } = slice;
  return (
    <g
      data-mushroom-slice={slice.id}
      transform={`translate(${slice.cx} ${slice.cy}) rotate(${slice.angle}) scale(${slice.scale})`}
    >
      <path
        data-mushroom-part="cut-edge"
        d={CUT_EDGE_D}
        fill={MUSHROOM_PALETTE.cutEdge[tone]}
        stroke={MUSHROOM_PALETTE.outline[tone]}
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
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
      style={{ width: "var(--mushroom-glyph-width, 1em)", height: "auto" }}
      aria-hidden="true"
      focusable="false"
    >
      {MUSHROOM_SLICES.map((slice) => (
        <Slice key={slice.id} slice={slice} />
      ))}
    </svg>
  );
}
