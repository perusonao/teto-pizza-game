/**
 * Topping Visuals 2.0 (Issue #824, Cycle 39 curry-pizza-japan): the placed chicken (チキン) -- three boneless, bite-sized cut pieces of cooked chicken lying loosely next to each
 * other: blocky chunks with softened corners and a slightly uneven outline, a paler cut top with faint muscle-grain lines, a darker side where each piece stands off the pizza and a
 * small wet highlight. In the oven the pale pink goes cream-white, then golden-brown with browned edges and roast patches, and finally dark and charred; the chunks shrink a little.
 * It replaces the bone-in drumstick emoji (🍗) the pizza used to show.
 *
 * PLACED-only drawing: the tray chip, drag preview, inventory, Shop and Dex thumbnail keep the 🍗 selection art (`surface="selection"`); `ingredients.ts` is untouched (chicken has no
 * `pieceVisual`, like prosciutto-crudo).
 * Self-contained, Style Lock V2 shaped: 64x64 viewBox, 1em (scaled via `--chicken-glyph-width` in references and the font size / `DOUGH_SCALED_GLYPHS` on PizzaStage),
 * aria-hidden, no id / defs / gradients.
 */
import {
  CHICKEN_CHUNKS,
  CHICKEN_CHUNK_GEOMETRIES,
  CHICKEN_PALETTE,
  CHICKEN_SHRINK,
  chickenBakeState,
} from "./chickenChunksData";

export function ChickenChunks({ bakeHeat = 0 }: { bakeHeat?: number } = {}) {
  const bakeState = chickenBakeState(bakeHeat);
  const palette = CHICKEN_PALETTE[bakeState];
  const shrink = CHICKEN_SHRINK[bakeState];
  return (
    <svg
      className="ingredient-glyph ingredient-glyph--chicken-chunks"
      data-ingredient-visual="chicken-chunks"
      data-chicken-placed="true"
      data-chicken-bake-state={bakeState}
      viewBox="0 0 64 64"
      width="1em"
      height="1em"
      style={{
        width: "var(--chicken-glyph-width, 1em)",
        height: "auto",
        transform: "rotate(var(--chicken-rotation, 0deg))",
      }}
      aria-hidden="true"
      focusable="false"
    >
      <g data-chicken-part="chunks" transform={shrink === 1 ? undefined : `translate(32 32) scale(${shrink}) translate(-32 -32)`}>
        {CHICKEN_CHUNKS.map((chunk) => {
          const g = CHICKEN_CHUNK_GEOMETRIES[chunk.id];
          return (
            <g key={chunk.id} data-chicken-chunk={chunk.id}>
              <path data-chicken-part="contact-shadow" d={g.d} transform={`translate(${g.sideOffset.dx + 0.6} ${g.sideOffset.dy + 0.9})`} fill={palette.contactShadow} opacity={palette.contactShadowOpacity} />
              <path data-chicken-part="side" d={g.d} transform={`translate(${g.sideOffset.dx} ${g.sideOffset.dy})`} fill={palette.side} stroke={palette.edge} strokeWidth="0.45" strokeLinejoin="round" />
              <path data-chicken-part="top" d={g.d} fill={palette.top} stroke={palette.edge} strokeWidth="0.4" strokeLinejoin="round" />
              <g data-chicken-part="grain" fill="none" stroke={palette.grain} strokeWidth="0.55" strokeLinecap="round" opacity={palette.grainOpacity}>
                {g.grain.map((d, i) => (
                  <path key={i} d={d} />
                ))}
              </g>
              {palette.brownOpacity > 0 && (
                <g data-chicken-part="browned" fill={palette.brown} opacity={palette.brownOpacity}>
                  {g.browns.map((b, i) => (
                    <ellipse key={i} cx={b.cx} cy={b.cy} rx={b.rx} ry={b.ry} transform={`rotate(${b.angle} ${b.cx} ${b.cy})`} />
                  ))}
                </g>
              )}
              <path data-chicken-part="gloss" d={g.glossD} fill="none" stroke={palette.gloss} strokeWidth="0.8" strokeLinecap="round" opacity={palette.glossOpacity} />
            </g>
          );
        })}
      </g>
    </svg>
  );
}
