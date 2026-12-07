/**
 * Topping Visuals 2.0 (Issue #824, Cycle 10 salsiccia / Cycle 20 brazilian-calabresa): placed thick
 * diagonal-cut smoked sausage medallions as they lie on the pizza -- two staggered savoury russet-brown
 * slices with visible smoked-casing thickness, coarse creamy pork-fat marbling, crushed spice specks,
 * tight per-slice grounding shadows (removing the selection icon's detached ground-shadow oval), full
 * rotation dispersion, and 4-stage bakeHeat caramelization & rendered-fat sheen.
 *
 * Each slice keeps exactly two `<path>` children in order (`path:nth-of-type(1)` = smoked casing collar,
 * `path:nth-of-type(2)` = meat face), plus `<g fill="#f5dcc6">` (fat marbling) and `<g fill="#6e2a1e">`
 * (spice specks) in the raw state so CSS attribute / nth-of-type recolouring overrides work accurately
 * on both slices without touching grounding shadows or oven-roast accents (drawn with `<ellipse>` / `<polyline>`).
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
 * Smoked casing thickness collar visible along the lower side of a thick (~4 mm) diagonal cut,
 * extending ~2.4 units beneath the cut face so each piece reads as a plump sliced medallion.
 */
const SLICE_CASING_COLLAR_D =
  "M -15.8 -1.8 C -16.4 -9.2 -9.4 -13.4 -0.4 -13.3 C 8.4 -13.2 15.8 -8.6 16.2 -1.0 C 16.6 2.8 15.6 6.8 13.6 9.8 C 10.6 13.8 5.4 15.8 -0.6 15.8 C -8.6 15.8 -14.8 11.2 -15.8 3.2 Z";

/** Inner cut-face meat interior inset cleanly inside the smoked casing rim. */
const SLICE_MEAT_INNER_D =
  "M -13.8 -1.5 C -14.3 -7.7 -8.2 -11.3 -0.4 -11.2 C 7.2 -11.1 13.7 -7.2 14.0 -0.8 C 14.3 5.4 9.1 10.8 1.0 11.4 C -6.8 11.9 -13.2 7.6 -13.8 -1.5 Z";

/** Caramelized roasted casing rim arcs rendered as polylines so CSS path:nth-of-type rules stay strictly on casing/meat. */
const ROAST_EDGE_ARCS: readonly string[] = [
  "-12.4,-8.6 -9.4,-11.0 -5.4,-12.5 -0.8,-13.1 4.0,-12.7 8.0,-11.2 10.8,-9.2",
  "14.4,-3.2 15.7,-0.4 15.8,2.8 14.8,6.2 12.8,9.4 10.2,11.9",
  "-13.0,7.2 -10.8,10.2 -7.4,12.6 -3.4,14.1 0.8,14.7 4.0,14.4",
];

function Slice({ slice, bakeState }: { slice: SausageSlicePlacement; bakeState: SausageBakeState }) {
  const palette = SAUSAGE_BAKE_PALETTE[bakeState];
  const { tone } = slice;
  const s = slice.scale * palette.heatShrink;

  return (
    <g
      data-sausage-slice={slice.id}
      transform={`translate(${slice.cx} ${slice.cy}) rotate(${slice.angle}) scale(${s.toFixed(3)})`}
    >
      {/* Tight per-slice grounding contact shadow (ellipse; no detached floating shelf oval) */}
      <ellipse
        data-sausage-part="contact-shadow"
        cx="0.6"
        cy="2.4"
        rx="16.1"
        ry="14.2"
        fill={palette.contactShadow}
        opacity={palette.contactShadowOpacity}
      />
      {/* path:nth-of-type(1) — smoked-casing collar showing slice thickness */}
      <path
        data-sausage-part="casing-collar"
        d={SLICE_CASING_COLLAR_D}
        fill={palette.casingWall[tone]}
        stroke={palette.casingOutline[tone]}
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      {/* path:nth-of-type(2) — coarse-ground savory smoked pork meat interior */}
      <path data-sausage-part="meat-face" d={SLICE_MEAT_INNER_D} fill={palette.meat[tone]} />
      {/* Oven-roasted warmth & browning tint */}
      <g data-sausage-part="roast-shade" fill={palette.roastShade[tone]} opacity={palette.roastShadeOpacity}>
        <ellipse cx="4.4" cy="-4.6" rx="7.6" ry="4.4" transform="rotate(24 4.4 -4.6)" />
        <ellipse cx="8.6" cy="1.8" rx="4.4" ry="5.6" transform="rotate(-14 8.6 1.8)" />
      </g>
      {/* Organic coarse pork-fat marbling chunks */}
      <g data-sausage-part="fat-marbling" fill={palette.fatIvory}>
        {SAUSAGE_FAT_CHUNKS.map((chunk, idx) => (
          <ellipse
            key={idx}
            cx={chunk.cx}
            cy={chunk.cy}
            rx={chunk.rx}
            ry={chunk.ry}
            transform={`rotate(${chunk.angle} ${chunk.cx} ${chunk.cy})`}
            opacity={chunk.kind === "ivory" ? 0.9 : 0.62}
          />
        ))}
      </g>
      {/* Crushed black peppercorn & coarse spice specks */}
      <g data-sausage-part="spice-specks" fill={palette.spice} opacity="0.78">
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
        <g
          data-sausage-part="roast-edge"
          fill="none"
          stroke={palette.roastEdge}
          strokeWidth="1.45"
          strokeLinecap="round"
          strokeLinejoin="round"
          opacity={palette.roastEdgeOpacity}
        >
          {ROAST_EDGE_ARCS.map((points, idx) => (
            <polyline key={idx} points={points} />
          ))}
        </g>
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
