/**
 * Topping Visuals 2.0 (Issue #824, Cycle 10 salsiccia / Cycle 20 brazilian-calabresa): placed thick
 * diagonal-cut smoked sausage medallions as they lie on the pizza -- two staggered savoury russet-brown
 * slices with visible smoked-casing thickness, coarse creamy pork-fat marbling, crushed spice specks,
 * tight per-slice grounding shadows (removing the selection icon's detached ground-shadow oval), full
 * rotation dispersion, and 4-stage bakeHeat caramelization & rendered-fat sheen.
 *
 * PLACED-only drawing: the tray chip, drag preview, inventory, Shop, and Dex / recipe-card thumbnail keep
 * the existing `sausage-slices` selection icon (`IngredientGlyph.tsx` / `ingredients.ts` untouched).
 * Self-contained, Style Lock V2 shaped: 64x64 viewBox, 1em (scaled via `--sausage-glyph-width` in
 * references and `DOUGH_SCALED_GLYPHS` on PizzaStage), aria-hidden, no id / defs / gradients.
 */
import {
  SAUSAGE_BAKE_PALETTE,
  SAUSAGE_FAT_CHUNKS,
  SAUSAGE_SLICES,
  SAUSAGE_SPICE_SPECKS,
  sausageBakeState,
  type SausageBakeState,
  type SausageSlicePlacement,
} from "./sausagePlacedData";

/**
 * Canonical organic diagonal-cut smoked sausage medallion silhouette centered at (0, 0),
 * spanning ~[-16.2..16.4] x [-13.4..13.8] with subtle hand-sliced casing contour irregularity.
 */
const SLICE_CUT_FACE_D =
  "M -15.8 -1.8 C -16.4 -9.2 -9.4 -13.4 -0.4 -13.3 C 8.4 -13.2 15.8 -8.6 16.2 -1.0 C 16.5 6.4 10.6 12.8 1.2 13.5 C -7.8 14.1 -15.2 9.2 -15.8 -1.8 Z";

/**
 * Smoked casing thickness collar visible along the lower side of a thick (~4 mm) diagonal cut,
 * extending ~2.4 units beneath the cut face so each piece reads as a plump sliced medallion.
 */
const SLICE_CASING_COLLAR_D =
  "M -15.8 -1.8 C -16.4 -9.2 -9.4 -13.4 -0.4 -13.3 C 8.4 -13.2 15.8 -8.6 16.2 -1.0 C 16.6 2.8 15.6 6.8 13.6 9.8 C 10.6 13.8 5.4 15.8 -0.6 15.8 C -8.6 15.8 -14.8 11.2 -15.8 3.2 Z";

/** Inner cut-face bevel inset slightly inside the smoked casing rim. */
const SLICE_MEAT_INNER_D =
  "M -13.8 -1.5 C -14.3 -7.7 -8.2 -11.3 -0.4 -11.2 C 7.2 -11.1 13.7 -7.2 14.0 -0.8 C 14.3 5.4 9.1 10.8 1.0 11.4 C -6.8 11.9 -13.2 7.6 -13.8 -1.5 Z";

/** Subtle roasted browning crescent warming the upper-right cut edge during oven bake. */
const SLICE_ROAST_CRESCENT_D =
  "M -9.2 -8.4 C -3.8 -11.4 4.8 -11.0 10.6 -6.8 C 13.2 -4.8 14.2 -1.4 13.6 2.4 C 12.0 -2.6 8.2 -6.2 2.4 -7.4 C -2.8 -8.4 -6.6 -7.8 -9.2 -8.4 Z";

/** Caramelized roasted casing rim arcs appearing along the outer edge as bakeHeat climbs. */
const SLICE_ROAST_EDGE_D =
  "M -12.6 -8.8 C -6.8 -13.2 3.4 -13.6 10.4 -9.6 M 14.4 -3.2 C 16.6 1.8 14.8 8.4 10.0 12.2 M -13.2 7.4 C -9.6 12.2 -3.2 14.8 3.6 14.6";

function Slice({ slice, bakeState }: { slice: SausageSlicePlacement; bakeState: SausageBakeState }) {
  const palette = SAUSAGE_BAKE_PALETTE[bakeState];
  const { tone } = slice;
  const s = slice.scale * palette.heatShrink;

  return (
    <g
      data-sausage-slice={slice.id}
      transform={`translate(${slice.cx} ${slice.cy}) rotate(${slice.angle}) scale(${s.toFixed(3)})`}
    >
      {/* Tight per-slice grounding contact shadow (no detached floating shelf oval) */}
      <path
        data-sausage-part="contact-shadow"
        d={SLICE_CASING_COLLAR_D}
        transform="translate(0.7 1.4)"
        fill={palette.contactShadow}
        opacity={palette.contactShadowOpacity}
      />
      {/* Smoked-casing collar showing slice thickness */}
      <path
        data-sausage-part="casing-collar"
        d={SLICE_CASING_COLLAR_D}
        fill={palette.casingWall[tone]}
        stroke={palette.casingOutline[tone]}
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      {/* Diagonal cut face rim */}
      <path
        data-sausage-part="cut-face-rim"
        d={SLICE_CUT_FACE_D}
        fill={palette.casingWall[tone]}
      />
      {/* Coarse-ground savory smoked pork meat interior */}
      <path data-sausage-part="meat-face" d={SLICE_MEAT_INNER_D} fill={palette.meat[tone]} />
      {/* Oven-roasted warmth & browning crescent */}
      <path
        data-sausage-part="roast-shade"
        d={SLICE_ROAST_CRESCENT_D}
        fill={palette.roastShade[tone]}
        opacity={palette.roastShadeOpacity}
      />
      {/* Organic coarse pork-fat marbling chunks */}
      <g data-sausage-part="fat-marbling">
        {SAUSAGE_FAT_CHUNKS.map((chunk, idx) => (
          <ellipse
            key={idx}
            cx={chunk.cx}
            cy={chunk.cy}
            rx={chunk.rx}
            ry={chunk.ry}
            transform={`rotate(${chunk.angle} ${chunk.cx} ${chunk.cy})`}
            fill={chunk.kind === "ivory" ? palette.fatIvory : palette.fatWarm}
            opacity={chunk.kind === "ivory" ? 0.88 : 0.76}
          />
        ))}
      </g>
      {/* Crushed black peppercorn & coarse spice specks */}
      <g data-sausage-part="spice-specks" fill={palette.spice} opacity="0.72">
        {SAUSAGE_SPICE_SPECKS.map((speck, idx) => (
          <circle key={idx} cx={speck.cx} cy={speck.cy} r={speck.r} />
        ))}
      </g>
      {/* Rendered-fat oil sheen glints appearing during bake */}
      {palette.renderedGlossOpacity > 0 && (
        <g data-sausage-part="rendered-gloss" fill={palette.renderedGloss} opacity={palette.renderedGlossOpacity}>
          <ellipse cx="-4.6" cy="-5.2" rx="2.7" ry="1.0" transform="rotate(-18 -4.6 -5.2)" />
          <ellipse cx="4.8" cy="1.8" rx="2.2" ry="0.85" transform="rotate(16 4.8 1.8)" />
        </g>
      )}
      {/* Caramelized roasted casing edge accents */}
      {palette.roastEdgeOpacity > 0 && (
        <path
          data-sausage-part="roast-edge"
          d={SLICE_ROAST_EDGE_D}
          fill="none"
          stroke={palette.roastEdge}
          strokeWidth="1.45"
          strokeLinecap="round"
          opacity={palette.roastEdgeOpacity}
        />
      )}
    </g>
  );
}

export function SausagePlaced({ bakeHeat = 0 }: { bakeHeat?: number } = {}) {
  const bakeState = sausageBakeState(bakeHeat);
  return (
    <svg
      className="ingredient-glyph ingredient-glyph--sausage-slices"
      data-ingredient-visual="sausage-slices"
      data-sausage-bake-state={bakeState}
      viewBox="0 0 64 64"
      width="1em"
      height="1em"
      style={{
        width: "var(--sausage-glyph-width, 1em)",
        height: "auto",
        transform: "rotate(var(--sausage-rotation, 0deg))",
      }}
      aria-hidden="true"
      focusable="false"
    >
      {SAUSAGE_SLICES.map((slice) => (
        <Slice key={slice.id} slice={slice} bakeState={bakeState} />
      ))}
    </svg>
  );
}
