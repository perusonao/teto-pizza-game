/**
 * Topping Visuals 2.0 (Issue #824, Cycle 24 pesto-caprese): placed fresh tomato slices as they lie
 * on the pizza -- two generous organically overlapping thick-cut vine/heirloom tomato slices (a
 * broad irregular 4-chamber round cross-section slice overlapping a plump 3-chamber half-moon
 * slice) with deep crimson skin rim, vibrant ripe-red pericarp flesh, dark translucent ruby-garnet
 * jelly seed locules, soft rosy central placenta/septa, delicate pale cream-gold seeds, wet juice
 * glints, and 4-stage bake-heat progression (`raw` -> `warming` -> `roasted` -> `charred`),
 * replacing the tiny fixed-pixel orange-yellow selection icon on the pizza surface.
 *
 * PLACED-only drawing: the tray chip, drag preview, inventory, Shop, and Dex / recipe-card
 * thumbnail keep the existing `tomato-slice` selection icon (`IngredientGlyph.tsx` / `ingredients.ts`
 * untouched). Keeps `data-ingredient-visual="tomato-slice"` (matching `SausagePlaced`'s contract so
 * generated train-kit E2E specs continue matching the stage glyph) while distinguishing placed art
 * via `className="ingredient-glyph ingredient-glyph--fresh-tomato-slices"`,
 * `data-fresh-tomato-placed="true"`, and `data-fresh-tomato-bake-state`.
 *
 * Self-contained, Style Lock V2 shaped: 64x64 viewBox, 1em (scaled via `--fresh-tomato-glyph-width`
 * in references and `DOUGH_SCALED_GLYPHS` on PizzaStage), aria-hidden, no id / defs / gradients.
 */
import {
  FRESH_TOMATO_GEOMETRIES,
  FRESH_TOMATO_PALETTE,
  FRESH_TOMATO_SLICES,
  freshTomatoBakeState,
  type FreshTomatoBakeState,
  type FreshTomatoSlicePlacement,
} from "./freshTomatoSlicesData";

function TomatoSlicePiece({
  slice,
  bakeState,
}: {
  slice: FreshTomatoSlicePlacement;
  bakeState: FreshTomatoBakeState;
}) {
  const palette = FRESH_TOMATO_PALETTE[bakeState];
  const geometry = FRESH_TOMATO_GEOMETRIES[slice.variant];
  const { tone } = slice;
  const s = slice.scale * palette.heatShrink;

  return (
    <g
      data-fresh-tomato-slice={slice.id}
      data-fresh-tomato-variant={slice.variant}
      transform={`translate(${slice.cx} ${slice.cy}) rotate(${slice.angle}) scale(${s.toFixed(3)})`}
    >
      {/* Subtle warm ruby juice halo seeping onto pesto / mozzarella as the slice bakes */}
      <path
        data-fresh-tomato-part="juice-halo"
        d={geometry.outerD}
        transform="scale(1.08 1.08)"
        fill={palette.juiceHalo}
        opacity={palette.juiceHaloOpacity}
      />
      {/* Tight per-slice grounding contact shadow (no detached floating shelf oval) */}
      <path
        data-fresh-tomato-part="contact-shadow"
        d={geometry.outerD}
        transform="translate(0.6 1.25)"
        fill={palette.contactShadow}
        opacity={palette.contactShadowOpacity}
      />
      {/* Deep crimson outer tomato skin rim */}
      <path
        data-fresh-tomato-part="skin"
        d={geometry.outerD}
        fill={palette.skin[tone]}
        stroke={palette.outline[tone]}
        strokeWidth="0.8"
        strokeLinejoin="round"
      />
      {/* Vibrant juicy ripe tomato-red pericarp flesh */}
      <path data-fresh-tomato-part="flesh" d={geometry.fleshD} fill={palette.flesh[tone]} />
      {/* Dark translucent ruby-garnet jelly seed chambers (multi-locule vine tomato structure) */}
      {geometry.loculesD.map((d, idx) => (
        <path
          key={idx}
          data-fresh-tomato-part="locule"
          d={d}
          fill={palette.locule[tone]}
          opacity="0.92"
        />
      ))}
      {/* Soft pale central placenta */}
      <path data-fresh-tomato-part="core" d={geometry.coreD} fill={palette.core[tone]} opacity="0.85" />
      <path
        data-fresh-tomato-part="core-highlight"
        d={geometry.coreHighlightD}
        fill={palette.coreHighlight}
        opacity={palette.coreHighlightOpacity}
      />
      {/* Wet lighter jelly pooled around each seed, as on a freshly cut tomato */}
      {geometry.seeds.map((seed, idx) => (
        <ellipse
          key={idx}
          data-fresh-tomato-part="gel"
          cx={seed.cx}
          cy={seed.cy}
          rx={seed.rx * 1.9}
          ry={seed.ry * 2.5}
          transform={`rotate(${seed.angle} ${seed.cx} ${seed.cy})`}
          fill={palette.gel}
          opacity={palette.gelOpacity}
        />
      ))}
      {/* Delicate pale cream-gold teardrop seeds nestled inside the ruby jelly chambers */}
      {geometry.seeds.map((seed, idx) => (
        <ellipse
          key={idx}
          data-fresh-tomato-part="seed"
          cx={seed.cx}
          cy={seed.cy}
          rx={seed.rx}
          ry={seed.ry}
          transform={`rotate(${seed.angle} ${seed.cx} ${seed.cy})`}
          fill={palette.seed}
          stroke={palette.seedOutline}
          strokeWidth="0.34"
        />
      ))}
      {/* Broken wet specular juice glints across the flesh rim and jelly chambers */}
      <path
        data-fresh-tomato-part="gloss"
        d={geometry.glossD}
        fill="none"
        stroke={palette.gloss}
        strokeWidth="1.05"
        strokeLinecap="round"
        opacity={palette.glossOpacity}
      />
      {/* Subtle oven-softened skin wrinkle creases appearing during BAKE -> RESULT */}
      {palette.wrinkleOpacity > 0 && (
        <path
          data-fresh-tomato-part="skin-wrinkle"
          d={geometry.wrinkleD}
          fill="none"
          stroke={palette.wrinkle}
          strokeWidth="0.88"
          strokeLinecap="round"
          opacity={palette.wrinkleOpacity}
        />
      )}
      {/* Delicate caramelized / lightly blistered rim accents during BAKE -> RESULT */}
      {palette.roastEdgeOpacity > 0 && (
        <path
          data-fresh-tomato-part="roast-edge"
          d={geometry.roastEdgeD}
          fill="none"
          stroke={palette.roastEdge}
          strokeWidth="1.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          opacity={palette.roastEdgeOpacity}
        />
      )}
    </g>
  );
}

export function FreshTomatoSlices({ bakeHeat = 0 }: { bakeHeat?: number } = {}) {
  const bakeState = freshTomatoBakeState(bakeHeat);
  return (
    <svg
      className="ingredient-glyph ingredient-glyph--fresh-tomato-slices"
      data-ingredient-visual="tomato-slice"
      data-fresh-tomato-placed="true"
      data-fresh-tomato-bake-state={bakeState}
      viewBox="0 0 64 64"
      width="1em"
      height="1em"
      style={{
        width: "var(--fresh-tomato-glyph-width, 1em)",
        height: "auto",
        transform: "rotate(var(--fresh-tomato-rotation, 0deg))",
      }}
      aria-hidden="true"
      focusable="false"
    >
      {FRESH_TOMATO_SLICES.map((slice) => (
        <TomatoSlicePiece key={slice.id} slice={slice} bakeState={bakeState} />
      ))}
    </svg>
  );
}
