/**
 * Topping Visuals 2.0 (Issue #824, Cycle 29 puttanesca-pizza): the placed capers (ケッパー) --
 * a natural hand-scattered pinch of 7 pickled `Capparis spinosa` flower buds in muted olive-khaki
 * green with 3 organic silhouettes (`teardrop`, `plump`, `splitTip`), overlapping folded sepal/bract
 * creases, fine pale rutin/brine speckles, close contact shadows, +/-180 deg deterministic rotation
 * dispersion, and 4-stage `bakeHeat` progression (`raw` -> `warming` -> `roasted` -> `charred`).
 *
 * PLACED-only drawing: the tray chip, drag preview, inventory, Shop, and Dex thumbnail keep the
 * existing 32x32 `caper-cluster` selection icon (`surface="selection"`); `ingredients.ts` and
 * `IngredientGlyph.tsx` are untouched.
 * Keeps `data-ingredient-visual="caper-cluster"` (same contract as `FreshTomatoSlices` / `ClamPlaced`
 * / `GreenPepperRings`) so W1/catalogue visual-key lookups stay green; the placed art is identified
 * by its class and `data-capers-placed="true"`.
 *
 * Self-contained, Style Lock V2 shaped: 64x64 viewBox, 1em (scaled via `--capers-glyph-width` in
 * references and `DOUGH_SCALED_GLYPHS` on PizzaStage), aria-hidden, no id / defs / gradients.
 */
import {
  CAPERS_PALETTE,
  CAPER_BUD_GEOMETRIES,
  CAPER_BUD_PLACEMENTS,
  capersBakeState,
} from "./caperBudsData";

export function CaperBuds({ bakeHeat = 0 }: { bakeHeat?: number } = {}) {
  const bakeState = capersBakeState(bakeHeat);
  const palette = CAPERS_PALETTE[bakeState];
  const shrink = palette.heatShrink;
  return (
    <svg
      className="ingredient-glyph ingredient-glyph--caper-buds"
      data-ingredient-visual="caper-cluster"
      data-capers-placed="true"
      data-capers-bake-state={bakeState}
      viewBox="0 0 64 64"
      width="1em"
      height="1em"
      style={{
        width: "var(--capers-glyph-width, 1em)",
        height: "auto",
        transform: "rotate(var(--capers-rotation, 0deg))",
      }}
      aria-hidden="true"
      focusable="false"
    >
      <g
        data-capers-part="scatter"
        transform={shrink === 1 ? undefined : `translate(32 32) scale(${shrink}) translate(-32 -32)`}
      >
        {CAPER_BUD_PLACEMENTS.map((bud) => {
          const g = CAPER_BUD_GEOMETRIES[bud.variant];
          return (
            <g
              key={bud.id}
              data-capers-bud={bud.id}
              data-capers-variant={bud.variant}
              transform={`translate(${bud.cx} ${bud.cy}) rotate(${bud.angle}) scale(${bud.scale})`}
            >
              <path
                data-capers-part="contact-shadow"
                d={g.outerD}
                transform="translate(0.7 1.1)"
                fill={palette.contactShadow}
                opacity={palette.contactShadowOpacity}
              />
              <path
                data-capers-part="body"
                d={g.outerD}
                fill={palette.body[bud.tone]}
                stroke={palette.outline}
                strokeWidth="0.65"
                strokeLinejoin="round"
              />
              <path
                data-capers-part="highlight"
                d={g.highlightD}
                fill={palette.highlight}
                opacity={palette.highlightOpacity}
              />
              {g.cleftD && (
                <path
                  data-capers-part="cleft"
                  d={g.cleftD}
                  fill={palette.cleft}
                />
              )}
              {g.foldsD.map((d, i) => (
                <path
                  key={i}
                  data-capers-part="fold"
                  d={d}
                  fill="none"
                  stroke={palette.fold}
                  strokeWidth="0.6"
                  strokeLinecap="round"
                  opacity={palette.foldOpacity}
                />
              ))}
              <g data-capers-part="speckles" fill={palette.speckle} opacity={palette.speckleOpacity}>
                {g.speckles.map((sp, i) => (
                  <circle key={i} cx={sp.cx} cy={sp.cy} r={sp.r} />
                ))}
              </g>
              <path
                data-capers-part="gloss"
                d="M -2.1 -1.9 C -1.4 -3.1 -0.3 -3.5 0.6 -3.2"
                fill="none"
                stroke={palette.gloss}
                strokeWidth="0.65"
                strokeLinecap="round"
                opacity={palette.glossOpacity}
              />
              {palette.roastTipOpacity > 0 && (
                <path
                  data-capers-part="roast-tip"
                  d={g.roastTipD}
                  fill="none"
                  stroke={palette.roastTip}
                  strokeWidth="0.95"
                  strokeLinecap="round"
                  opacity={palette.roastTipOpacity}
                />
              )}
            </g>
          );
        })}
      </g>
    </svg>
  );
}
