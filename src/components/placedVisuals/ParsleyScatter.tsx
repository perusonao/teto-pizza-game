/**
 * Topping Visuals 2.0 (Issue #824, Cycle 30 vongole): placed parsley as a loose pinch of chopped
 * flat-leaf parsley -- torn toothed leaf pieces with pale midribs, chopped bits, fine specks and short
 * stems in fresh greens -- instead of the clover emoji on the pizza. Bake heat deepens the green, adds
 * an oil sheen and crisps a few edges (parsley is `bakeRoastResistant`, so it stays green until burnt).
 *
 * PLACED-only drawing: the tray chip, drag preview, inventory, Shop, and Dex / recipe-card thumbnail keep
 * the existing emoji (`ingredients.ts` / `IngredientGlyph.tsx` untouched). Marks the art with
 * `data-ingredient-visual="parsley-scatter"`, `data-parsley-placed` and `data-parsley-state`.
 *
 * Self-contained, Style Lock V2 shaped: 64x64 viewBox, 1em (scaled via `--parsley-glyph-width` in
 * references and `DOUGH_SCALED_GLYPHS` on PizzaStage), aria-hidden, no id / defs / gradients.
 */
import {
  PARSLEY_FLAKES,
  PARSLEY_MIDRIB_D,
  PARSLEY_PALETTE,
  PARSLEY_SHAPES,
  parsleyBakeState,
} from "./parsleyScatterData";

export function ParsleyScatter({ bakeHeat = 0 }: { bakeHeat?: number } = {}) {
  const bakeState = parsleyBakeState(bakeHeat);
  const p = PARSLEY_PALETTE[bakeState];
  return (
    <svg
      className="ingredient-glyph ingredient-glyph--parsley-scatter"
      data-ingredient-visual="parsley-scatter"
      data-parsley-placed="true"
      data-parsley-state={bakeState}
      viewBox="0 0 64 64"
      width="1em"
      height="1em"
      style={{
        width: "var(--parsley-glyph-width, 1em)",
        height: "auto",
        transform: "rotate(var(--parsley-rotation, 0deg))",
      }}
      aria-hidden="true"
      focusable="false"
    >
      {PARSLEY_FLAKES.map((flake) => {
        const isLeaf = flake.shape === "leaf";
        const outlined = isLeaf || flake.shape === "chunk";
        return (
          <g
            key={flake.id}
            data-parsley-flake={flake.id}
            data-parsley-shape={flake.shape}
            transform={`translate(${flake.cx} ${flake.cy}) rotate(${flake.angle}) scale(${flake.scale})`}
          >
            <path
              d={PARSLEY_SHAPES[flake.shape]}
              fill={flake.shape === "stem" ? p.tones.light : p.tones[flake.tone]}
              stroke={outlined ? p.edge : undefined}
              strokeOpacity={outlined ? 0.45 : undefined}
              strokeWidth={outlined ? 0.35 : undefined}
              strokeLinejoin="round"
            />
            {isLeaf && (
              <path d={PARSLEY_MIDRIB_D} fill="none" stroke={p.midrib} strokeWidth="0.35" strokeLinecap="round" opacity={p.midribOpacity} />
            )}
            {flake.toastEdge && p.toastOpacity > 0 && (
              <path
                data-parsley-part="toast"
                d={PARSLEY_SHAPES[flake.shape]}
                fill="none"
                stroke={p.toast}
                strokeWidth="0.6"
                strokeLinejoin="round"
                opacity={p.toastOpacity}
              />
            )}
            {isLeaf && p.sheenOpacity > 0 && (
              <ellipse data-parsley-part="sheen" cx="-0.6" cy="-0.8" rx="0.9" ry="0.45" fill="#ffffff" opacity={p.sheenOpacity} />
            )}
          </g>
        );
      })}
    </svg>
  );
}
