/**
 * Topping Visuals 2.0 (Issue #824, Cycle 47 peking-duck-pizza): the placed cucumber (きゅうり) --
 * two overlapping thin slices (a round back slice and a slightly slanted front slice) with a deep
 * emerald-green thin skin, pale skin flecks, crisp watery pale-mint flesh, a translucent three-lobed
 * seed gel core with placental dividers and six tiny pale ivory seeds (never black, never a solid
 * white kiwi core). Replaces the kiwi emoji (🥝) on the pizza and reference views.
 *
 * PLACED-only drawing: the tray chip, drag preview, inventory, Shop and Dex thumbnail keep the
 * selection art (`surface="selection"`); `ingredients.ts` is untouched.
 * Cucumber has no catalogue `pieceVisual`, so the placed art carries its own
 * `data-ingredient-visual="cucumber-slices"` and `data-cucumber-placed`.
 * Self-contained, Style Lock V2 shaped: 64x64 viewBox, 1em (scaled via `--cucumber-glyph-width` in
 * references and the font size / `DOUGH_SCALED_GLYPHS` on PizzaStage), aria-hidden, no id/defs/gradients.
 */
import {
  CUCUMBER_PALETTE,
  CUCUMBER_SHRINK,
  CUCUMBER_SLICE_GEOMETRIES,
  CUCUMBER_SLICES,
  cucumberBakeState,
} from "./cucumberSlicesData";

export function CucumberSlices({ bakeHeat = 0 }: { bakeHeat?: number } = {}) {
  const bakeState = cucumberBakeState(bakeHeat);
  const p = CUCUMBER_PALETTE[bakeState];
  const shrink = CUCUMBER_SHRINK[bakeState];
  const browned = p.browningOpacity > 0;
  return (
    <svg
      className="ingredient-glyph ingredient-glyph--cucumber-slices"
      data-ingredient-visual="cucumber-slices"
      data-cucumber-placed="true"
      data-cucumber-bake-state={bakeState}
      viewBox="0 0 64 64"
      width="1em"
      height="1em"
      style={{
        width: "var(--cucumber-glyph-width, 1em)",
        height: "auto",
        transform: "rotate(var(--cucumber-rotation, 0deg))",
      }}
      aria-hidden="true"
      focusable="false"
    >
      {CUCUMBER_SLICES.map((slice) => {
        const g = CUCUMBER_SLICE_GEOMETRIES[slice.id];
        return (
          <g
            key={slice.id}
            data-cucumber-slice={slice.id}
            transform={`translate(${slice.cx} ${slice.cy}) rotate(${slice.angle})${shrink === 1 ? "" : ` scale(${shrink})`}`}
          >
            <path
              data-cucumber-part="contact-shadow"
              d={g.outlineD}
              transform="translate(0.7 1.6)"
              fill={p.contactShadow}
              opacity={p.contactShadowOpacity}
            />
            <path
              data-cucumber-part="skin"
              d={g.outlineD}
              fill={p.skin}
              stroke={p.skinEdge}
              strokeWidth="0.7"
              strokeLinejoin="round"
            />
            <g data-cucumber-part="skin-flecks" fill={p.skinFleck} opacity="0.65">
              {g.skinFlecks.map((f, i) => (
                <circle key={i} cx={f.cx} cy={f.cy} r={f.r} />
              ))}
            </g>
            <path data-cucumber-part="inner-skin" d={g.innerSkinD} fill={p.innerSkin} />
            <path data-cucumber-part="flesh" d={g.fleshD} fill={p.flesh[slice.tone]} />
            <path data-cucumber-part="seed-gel" d={g.seedGelD} fill={p.seedGel} />
            <path
              data-cucumber-part="placenta"
              d={g.placentaD}
              fill="none"
              stroke={p.placenta}
              strokeWidth="0.7"
              strokeLinecap="round"
              opacity="0.85"
            />
            <g data-cucumber-part="seeds" fill={p.seed} stroke={p.seedEdge} strokeWidth="0.28">
              {g.seeds.map((s, i) => (
                <ellipse
                  key={i}
                  cx={s.cx}
                  cy={s.cy}
                  rx={s.rx}
                  ry={s.ry}
                  transform={`rotate(${s.angle} ${s.cx} ${s.cy})`}
                />
              ))}
            </g>
            {browned && (
              <>
                <path
                  data-cucumber-part="rim-browning"
                  d={g.rimBrowningD}
                  fill="none"
                  stroke={p.browning}
                  strokeWidth="1.25"
                  strokeDasharray="6 3.5 2.5 5"
                  strokeLinecap="round"
                  opacity={p.browningOpacity}
                />
                <g data-cucumber-part="browned-spots" fill={p.char} opacity={p.charOpacity}>
                  {g.spots.map((s, i) => (
                    <circle key={i} cx={s.cx} cy={s.cy} r={s.r} />
                  ))}
                </g>
              </>
            )}
            <path
              data-cucumber-part="gloss"
              d={g.glossD}
              fill="none"
              stroke={p.gloss}
              strokeWidth="1.25"
              strokeLinecap="round"
              opacity={p.glossOpacity}
            />
          </g>
        );
      })}
    </svg>
  );
}
