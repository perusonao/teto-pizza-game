/**
 * Topping Visuals 2.0 (Issue #824, Cycle 50 goulash-pizza): the placed beef (牛肉) --
 * three bite-sized, knife-cut beef chunks lying loosely together with angular-organic block
 * silhouettes, extruded thickness bands, subtle fat-cap rims, short muscle-fiber grain, delicate
 * marbling, browned crust rims, hugging contact shadows (no detached floor-shadow oval), +/-180 deg
 * deterministic rotation dispersion (`--beef-rotation`), and 4-stage `bakeHeat` progression
 * (`raw` -> `warming` -> `roasted` -> `charred`: heat shrinkage, deep roasted mahogany browning,
 * caramelized spots, and rendered-juice sheen).
 *
 * PLACED-only drawing: the tray chip, drag preview, inventory, Shop, Dex thumbnail, and the
 * dormant pan preview keep the existing `beef-slices` selection icon (`surface="selection"`);
 * `ingredients.ts` and `IngredientGlyph.tsx` are untouched.
 * Keeps `data-ingredient-visual="beef-slices"` for E2E compatibility (e.g. `e2e/b17.spec.ts`)
 * and adds `data-beef-placed="true"` and `data-beef-bake-state`.
 * Self-contained, Style Lock V2 shaped: 64x64 viewBox, 1em (scaled via `--beef-glyph-width` in
 * references and `DOUGH_SCALED_GLYPHS` on PizzaStage), aria-hidden, no id / defs / gradients.
 */
import {
  BEEF_CHUNKS,
  BEEF_CHUNK_GEOMETRIES,
  BEEF_PALETTE,
  BEEF_SHRINK,
  beefBakeState,
} from "./beefChunksData";

export function BeefChunks({ bakeHeat = 0 }: { bakeHeat?: number } = {}) {
  const bakeState = beefBakeState(bakeHeat);
  const p = BEEF_PALETTE[bakeState];
  const shrink = BEEF_SHRINK[bakeState];
  const hasBrowns = p.brownOpacity > 0;
  return (
    <svg
      className="ingredient-glyph ingredient-glyph--beef-chunks"
      data-ingredient-visual="beef-slices"
      data-beef-placed="true"
      data-beef-bake-state={bakeState}
      viewBox="0 0 64 64"
      width="1em"
      height="1em"
      style={{
        width: "var(--beef-glyph-width, 1em)",
        height: "auto",
        transform: "rotate(var(--beef-rotation, 0deg))",
      }}
      aria-hidden="true"
      focusable="false"
    >
      {BEEF_CHUNKS.map((chunk) => {
        const g = BEEF_CHUNK_GEOMETRIES[chunk.id];
        return (
          <g
            key={chunk.id}
            data-beef-chunk={chunk.id}
            transform={`translate(${chunk.cx} ${chunk.cy}) rotate(${chunk.angle})${shrink === 1 ? "" : ` scale(${shrink})`}`}
          >
            {/* Hugging contact shadow directly beneath the meat chunk */}
            <path
              data-beef-part="contact-shadow"
              d={g.outlineD}
              transform={`translate(${(g.sideOffset.dx + 0.7).toFixed(2)} ${(g.sideOffset.dy + 1.0).toFixed(2)})`}
              fill={p.contactShadow}
              opacity={p.contactShadowOpacity}
            />
            {/* Extruded cut thickness band */}
            <path
              data-beef-part="side"
              d={g.outlineD}
              transform={`translate(${g.sideOffset.dx} ${g.sideOffset.dy})`}
              fill={p.side}
              stroke={p.edge}
              strokeWidth="0.55"
              strokeLinejoin="round"
            />
            {/* Knife-cut angular-organic beef face */}
            <path
              data-beef-part="meat"
              d={g.outlineD}
              fill={p.meat[chunk.tone]}
              stroke={p.edge}
              strokeWidth="0.6"
              strokeLinejoin="round"
            />
            {/* Thin fat-cap ribbon along upper cut rim */}
            <path
              data-beef-part="fat-rim"
              d={g.fatRimD}
              fill={p.fatRim}
              opacity={p.fatRimOpacity}
            />
            {/* Lower shaded bevel for cut-block depth */}
            <path
              data-beef-part="bevel"
              d={g.bevelD}
              fill={p.bevel}
              opacity={p.bevelOpacity}
            />
            {/* Browned outer rim along the roasted edge */}
            <path
              data-beef-part="crust"
              d={g.crustD}
              fill="none"
              stroke={p.crust}
              strokeWidth="1.25"
              strokeLinecap="round"
              opacity={p.crustOpacity}
            />
            {/* Short natural muscle-fiber grain */}
            <g
              data-beef-part="grain"
              fill="none"
              stroke={p.grain}
              strokeWidth="0.55"
              strokeLinecap="round"
              opacity={p.grainOpacity}
            >
              {g.grain.map((d, idx) => (
                <path key={idx} d={d} />
              ))}
            </g>
            {/* Delicate irregular intramuscular marbling */}
            <g
              data-beef-part="marbling"
              fill="none"
              stroke={p.marbling}
              strokeWidth="0.62"
              strokeLinecap="round"
              opacity={p.marblingOpacity}
            >
              {g.marbling.map((d, idx) => (
                <path key={idx} d={d} />
              ))}
            </g>
            {/* Caramelized/browned patches during bake */}
            {hasBrowns && (
              <g data-beef-part="browned" fill={p.brown} opacity={p.brownOpacity}>
                {g.browns.map((spot, idx) => (
                  <ellipse
                    key={idx}
                    cx={spot.cx}
                    cy={spot.cy}
                    rx={spot.rx}
                    ry={spot.ry}
                    transform={`rotate(${spot.angle} ${spot.cx} ${spot.cy})`}
                  />
                ))}
              </g>
            )}
            {/* Rendered-juice highlight along the upper edge */}
            <path
              data-beef-part="gloss"
              d={g.glossD}
              fill="none"
              stroke={p.gloss}
              strokeWidth="0.95"
              strokeLinecap="round"
              opacity={p.glossOpacity}
            />
          </g>
        );
      })}
    </svg>
  );
}
