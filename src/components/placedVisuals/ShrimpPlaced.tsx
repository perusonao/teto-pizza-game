/**
 * Topping Visuals 2.0 (Issue #824, Cycle 28 pesto-gamberi): placed shrimp as they lie on the pizza --
 * two peeled, tail-on shrimp curled into a loose "C", with a coral-red back, a pearly belly, segment
 * seams, a red fan tail and an oil gloss, turning from translucent grey-pink (raw) to opaque white and
 * coral (cooked) with bake heat. Replaces the small selection icon that was drawn on the pizza at the
 * default glyph size (~11% of the dough).
 *
 * PLACED-only drawing: the tray chip, drag preview, inventory, Shop, and Dex / recipe-card thumbnail
 * keep the `shrimp-curl` selection icon (`IngredientGlyph.tsx` / `ingredients.ts` untouched). Keeps
 * `data-ingredient-visual="shrimp-curl"` (the catalogue `pieceVisual`, same contract as
 * `FreshTomatoSlices` / `SausagePlaced`) so the train-kit E2E specs that look the stage glyph up by its
 * `pieceVisual` still match, and marks the placed art with `data-shrimp-placed` / `data-shrimp-state`.
 *
 * Self-contained, Style Lock V2 shaped: 64x64 viewBox, 1em (scaled via `--shrimp-glyph-width` in
 * references and `DOUGH_SCALED_GLYPHS` on PizzaStage), aria-hidden, no id / defs / gradients.
 */
import {
  SHRIMP_GEOMETRY,
  SHRIMP_PALETTE,
  SHRIMP_PLACEMENTS,
  shrimpBakeState,
  type ShrimpBakeState,
  type ShrimpPlacement,
} from "./shrimpPlacedData";

function Shrimp({ shrimp, bakeState }: { shrimp: ShrimpPlacement; bakeState: ShrimpBakeState }) {
  const palette = SHRIMP_PALETTE[bakeState];
  const g = SHRIMP_GEOMETRY;
  const s = (shrimp.scale * palette.shrink).toFixed(3);
  return (
    <g data-shrimp={shrimp.id} transform={`translate(${shrimp.cx} ${shrimp.cy}) rotate(${shrimp.angle}) scale(${s})`}>
      <g transform="translate(0.7 1.4)" fill={palette.shadow} opacity={palette.shadowOpacity}>
        <path d={g.bodyD} />
        <path d={g.tailD} />
      </g>
      <path data-shrimp-part="tail" d={g.tailD} fill={palette.tail} stroke={palette.fleshOutline} strokeWidth="0.8" strokeLinejoin="round" />
      <path d={g.tailTipD} fill={palette.tailTip} opacity="0.85" />
      <path data-shrimp-part="body" d={g.bodyD} fill={palette.flesh} stroke={palette.fleshOutline} strokeWidth="0.9" strokeLinejoin="round" />
      <path data-shrimp-part="back" d={g.backD} fill={palette.back} opacity={palette.backOpacity} />
      <ellipse
        data-shrimp-part="cut-face"
        cx={g.cutFace.cx}
        cy={g.cutFace.cy}
        rx={g.cutFace.rx}
        ry={g.cutFace.ry}
        transform={`rotate(${g.cutFace.angle} ${g.cutFace.cx} ${g.cutFace.cy})`}
        fill={palette.flesh}
        opacity="0.75"
      />
      {palette.singeOpacity > 0 && (
        <path data-shrimp-part="singe" d={g.backD} fill={palette.tailTip} opacity={palette.singeOpacity} transform="scale(1.01)" />
      )}
      <path d={g.veinD} fill="none" stroke={palette.vein} strokeWidth="0.8" strokeLinecap="round" opacity={palette.veinOpacity} />
      {g.seamDs.map((d, i) => (
        <path key={i} data-shrimp-part="seam" d={d} fill="none" stroke={palette.seam} strokeWidth="0.85" strokeLinecap="round" opacity={palette.seamOpacity} />
      ))}
      <path d={g.glossD} fill="none" stroke={palette.gloss} strokeWidth="1.5" strokeLinecap="round" opacity={palette.glossOpacity} />
    </g>
  );
}

export function ShrimpPlaced({ bakeHeat = 0 }: { bakeHeat?: number } = {}) {
  const bakeState = shrimpBakeState(bakeHeat);
  return (
    <svg
      className="ingredient-glyph ingredient-glyph--shrimp-placed"
      data-ingredient-visual="shrimp-curl"
      data-shrimp-placed="true"
      data-shrimp-state={bakeState}
      viewBox="0 0 64 64"
      width="1em"
      height="1em"
      style={{
        width: "var(--shrimp-glyph-width, 1em)",
        height: "auto",
        transform: "rotate(var(--shrimp-rotation, 0deg))",
      }}
      aria-hidden="true"
      focusable="false"
    >
      {SHRIMP_PLACEMENTS.map((shrimp) => (
        <Shrimp key={shrimp.id} shrimp={shrimp} bakeState={bakeState} />
      ))}
    </svg>
  );
}
