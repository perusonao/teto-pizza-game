/**
 * Topping Visuals 2.0 (Issue #824, Cycle 14 tonno-e-cipolla): placed flaked tuna chunks as they
 * rest on the pizza -- an organic pinch of ragged, frayed oil-packed tuna flakes with layered
 * muscle planes, irregular crevice depth, stray pulled shreds, and bake-driven toasted fiber tips
 * with oil sheen, replacing the tropical fish emoji (🐠).
 *
 * PLACED-only drawing: the tray chip, drag preview, inventory, Shop, and Dex / recipe-card thumbnail
 * keep the existing 🐠 selection representation (`surface="selection"`). `ingredients.ts` is untouched.
 * Self-contained, Style Lock V2 shaped: 64x64 viewBox, 1em (scaled via `--tuna-glyph-width` in
 * references and `DOUGH_SCALED_GLYPHS` on PizzaStage), aria-hidden, no id / defs / gradients.
 */
import {
  TUNA_CHUNKS,
  TUNA_CHUNK_GEOMETRIES,
  TUNA_CRUMBS,
  TUNA_PALETTE,
  tunaBakeState,
  type TunaBakeState,
  type TunaChunkPlacement,
} from "./tunaFlakesData";

function TunaChunk({ chunk, bakeState }: { chunk: TunaChunkPlacement; bakeState: TunaBakeState }) {
  const palette = TUNA_PALETTE[bakeState];
  const geometry = TUNA_CHUNK_GEOMETRIES[chunk.variant];
  const { tone } = chunk;
  const s = chunk.scale * palette.heatShrink;

  return (
    <g
      data-tuna-chunk={chunk.id}
      data-tuna-variant={chunk.variant}
      transform={`translate(${chunk.cx} ${chunk.cy}) rotate(${chunk.angle}) scale(${s.toFixed(3)})`}
    >
      {/* Subtle rendered-oil halo grounding the oil-packed tuna onto sauce and melted cheese */}
      <path
        data-tuna-part="oil-halo"
        d={geometry.outerD}
        transform="scale(1.1 1.12)"
        fill={palette.oilHalo}
        opacity={palette.oilHaloOpacity}
      />
      {/* Soft contact shadow beneath the chunk */}
      <path
        data-tuna-part="contact-shadow"
        d={geometry.outerD}
        transform="translate(0.6 1.1)"
        fill={palette.contactShadow}
        opacity={palette.contactShadowOpacity}
      />
      {/* Base ragged flaked tuna chunk body */}
      <path
        data-tuna-part="body"
        d={geometry.outerD}
        fill={palette.body[tone]}
        stroke={palette.outline[tone]}
        strokeWidth="0.58"
        strokeLinejoin="round"
      />
      {/* Upper lifted flaky muscle plane */}
      <path
        data-tuna-part="flake-layer"
        d={geometry.flakeLayerD}
        fill={palette.flakeLayer[tone]}
        opacity="0.94"
      />
      {/* Irregular torn pockets between pulled muscle bundles */}
      <path
        data-tuna-part="crevice-shadow"
        d={geometry.creviceShadowD}
        fill={palette.creviceShadow}
        opacity={palette.creviceShadowOpacity}
      />
      {/* Broken, uneven muscle-fiber striations */}
      <path
        data-tuna-part="fiber-grooves"
        d={geometry.fiberGroovesD}
        fill="none"
        stroke={palette.fiberGrooves}
        strokeWidth="0.68"
        strokeLinecap="round"
        opacity={palette.fiberGroovesOpacity}
      />
      {/* Soft fibrous ridge highlights */}
      <path
        data-tuna-part="fiber-highlights"
        d={geometry.fiberHighlightsD}
        fill="none"
        stroke={palette.fiberHighlights}
        strokeWidth="0.7"
        strokeLinecap="round"
        opacity={palette.fiberHighlightsOpacity}
      />
      {/* Moist olive-oil surface glints */}
      <path
        data-tuna-part="oil-sheen"
        d={geometry.oilSheenD}
        fill="none"
        stroke={palette.oilSheen}
        strokeWidth="0.72"
        strokeLinecap="round"
        opacity={palette.oilSheenOpacity}
      />
      {/* Oven-toasted crispy frayed fiber tips during BAKE -> RESULT */}
      {palette.roastTipsOpacity > 0 && (
        <path
          data-tuna-part="roast-tips"
          d={geometry.roastTipsD}
          fill="none"
          stroke={palette.roastTips}
          strokeWidth="0.96"
          strokeLinecap="round"
          strokeLinejoin="round"
          opacity={palette.roastTipsOpacity}
        />
      )}
    </g>
  );
}

export function TunaFlakes({ bakeHeat = 0 }: { bakeHeat?: number } = {}) {
  const bakeState = tunaBakeState(bakeHeat);
  const palette = TUNA_PALETTE[bakeState];
  return (
    <svg
      className="ingredient-glyph ingredient-glyph--tuna-flakes"
      data-ingredient-visual="tuna-flakes"
      data-tuna-bake-state={bakeState}
      viewBox="0 0 64 64"
      width="1em"
      height="1em"
      style={{
        width: "var(--tuna-glyph-width, 1em)",
        height: "auto",
        transform: "rotate(var(--tuna-rotation, 0deg))",
      }}
      aria-hidden="true"
      focusable="false"
    >
      {TUNA_CRUMBS.map((crumb) => (
        <path
          key={crumb.id}
          data-tuna-crumb={crumb.id}
          d={crumb.d}
          fill={palette.body[crumb.tone]}
          stroke={palette.outline[crumb.tone]}
          strokeWidth="0.5"
          strokeLinejoin="round"
        />
      ))}
      {TUNA_CHUNKS.map((chunk) => (
        <TunaChunk key={chunk.id} chunk={chunk} bakeState={bakeState} />
      ))}
    </svg>
  );
}
