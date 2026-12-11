/**
 * Topping Visuals 2.0 (Issue #824, Cycle 27 pesto-pollo): placed chicken as three boneless grilled pieces (pale ivory cut face with
 * meat fibre, golden-brown crust, grill marks, pepper / herb flecks), deepening with bake heat, replacing the bone-in 🍗 emoji.
 *
 * PLACED-only drawing: the tray chip, drag preview, inventory, Shop, and Dex / recipe-card thumbnail keep the existing 🍗 selection
 * representation (`surface="selection"`). `ingredients.ts` is untouched.
 * Self-contained, Style Lock V2 shaped: 64x64 viewBox, 1em (scaled via `--chicken-glyph-width` in references and
 * `DOUGH_SCALED_GLYPHS` on PizzaStage), aria-hidden, no id / defs / gradients.
 */
import { CHICKEN_CHUNKS, CHICKEN_PALETTE, chickenBakeState, type ChickenBakeState, type ChickenChunk } from "./chickenChunksData";

function Chunk({ chunk, bakeState }: { chunk: ChickenChunk; bakeState: ChickenBakeState }) {
  const palette = CHICKEN_PALETTE[bakeState];
  return (
    <g data-chicken-chunk={chunk.id}>
      <path d={chunk.bodyD} transform="translate(0.9 2.2)" fill={palette.shadow} opacity={palette.shadowOpacity} />
      <path data-chicken-part="body" d={chunk.bodyD} fill={palette.side} stroke={palette.outline} strokeWidth="1.2" strokeLinejoin="round" />
      <path data-chicken-part="face" d={chunk.faceD} fill={palette.face} />
      <path data-chicken-part="crust" d={chunk.crustD} fill={palette.crust} opacity={palette.crustOpacity} />
      <path data-chicken-part="fibre" d={chunk.fibreD} fill="none" stroke={palette.fibre} strokeWidth="1" strokeLinecap="round" opacity={palette.fibreOpacity} />
      <path data-chicken-part="browned" d={chunk.brownedD} fill={palette.crust} opacity={palette.crustOpacity * 0.7} />
      <path data-chicken-part="grill" d={chunk.grillD} fill="none" stroke={palette.grill} strokeWidth="1.7" strokeLinecap="round" opacity={palette.grillOpacity} />
      {chunk.flecks.map(([cx, cy, r, kind]) => (
        <circle key={`${cx}-${cy}`} data-chicken-part="fleck" cx={cx} cy={cy} r={r} fill={palette[kind]} />
      ))}
      <path
        d={chunk.faceD}
        data-chicken-part="gloss"
        fill="none"
        stroke={palette.gloss}
        strokeWidth="1.1"
        strokeLinecap="round"
        strokeDasharray="9 60"
        opacity={palette.glossOpacity}
      />
    </g>
  );
}

export function ChickenChunks({ bakeHeat = 0 }: { bakeHeat?: number } = {}) {
  const bakeState = chickenBakeState(bakeHeat);
  return (
    <svg
      className="ingredient-glyph ingredient-glyph--chicken-chunks"
      data-ingredient-visual="chicken-chunks"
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
      {CHICKEN_CHUNKS.map((chunk) => (
        <Chunk key={chunk.id} chunk={chunk} bakeState={bakeState} />
      ))}
    </svg>
  );
}
