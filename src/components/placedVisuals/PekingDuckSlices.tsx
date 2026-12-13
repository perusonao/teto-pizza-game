/**
 * Topping Visuals 2.0 (Issue #824, Cycle 47 peking-duck-pizza): the placed Peking duck (北京ダック) --
 * a fanned shingle of three thin bias-cut slices of roasted duck breast/leg, each with a glossy
 * lacquered mahogany-amber crispy skin edge, a thin creamy-golden rendered fat ribbon, tender warm
 * rosy-tan roasted duck meat with lengthwise muscle grain, and a slice-thickness band. Replaces the
 * live-duck emoji (🦆) on the pizza and reference views.
 *
 * PLACED-only drawing: the tray chip, drag preview, inventory, Shop and Dex thumbnail keep the
 * selection art (`surface="selection"`, the emoji); `ingredients.ts` is untouched.
 * Peking duck has no catalogue `pieceVisual`, so the placed art carries its own
 * `data-ingredient-visual="peking-duck-slices"` and `data-peking-duck-placed`.
 * Self-contained, Style Lock V2 shaped: 64x64 viewBox, 1em (scaled via `--peking-duck-glyph-width`
 * in references and the font size / `DOUGH_SCALED_GLYPHS` on PizzaStage), aria-hidden, no id/defs/gradients.
 */
import {
  PEKING_DUCK_GEOMETRIES,
  PEKING_DUCK_PALETTE,
  PEKING_DUCK_SHRINK,
  PEKING_DUCK_SLICES,
  pekingDuckBakeState,
} from "./pekingDuckSlicesData";

export function PekingDuckSlices({ bakeHeat = 0 }: { bakeHeat?: number } = {}) {
  const bakeState = pekingDuckBakeState(bakeHeat);
  const p = PEKING_DUCK_PALETTE[bakeState];
  const shrink = PEKING_DUCK_SHRINK[bakeState];
  const browned = p.toastOpacity > 0;
  return (
    <svg
      className="ingredient-glyph ingredient-glyph--peking-duck-slices"
      data-ingredient-visual="peking-duck-slices"
      data-peking-duck-placed="true"
      data-peking-duck-bake-state={bakeState}
      viewBox="0 0 64 64"
      width="1em"
      height="1em"
      style={{
        width: "var(--peking-duck-glyph-width, 1em)",
        height: "auto",
        transform: "rotate(var(--peking-duck-rotation, 0deg))",
      }}
      aria-hidden="true"
      focusable="false"
    >
      {PEKING_DUCK_SLICES.map((slice) => {
        const g = PEKING_DUCK_GEOMETRIES[slice.id];
        return (
          <g
            key={slice.id}
            data-peking-duck-slice={slice.id}
            transform={`translate(${slice.cx} ${slice.cy}) rotate(${slice.angle})${shrink === 1 ? "" : ` scale(${shrink})`}`}
          >
            <path
              data-peking-duck-part="contact-shadow"
              d={g.outlineD}
              transform="translate(0.8 1.9)"
              fill={p.contactShadow}
              opacity={p.contactShadowOpacity}
            />
            <path
              data-peking-duck-part="side"
              d={g.outlineD}
              transform="translate(0 1.05)"
              fill={p.side}
              stroke={p.meatEdge}
              strokeWidth="0.5"
              strokeLinejoin="round"
            />
            <path
              data-peking-duck-part="meat"
              d={g.outlineD}
              fill={p.meat[slice.tone]}
              stroke={p.meatEdge}
              strokeWidth="0.6"
              strokeLinejoin="round"
            />
            <path
              data-peking-duck-part="grain"
              d={g.grainD}
              fill="none"
              stroke={p.grain}
              strokeWidth="0.5"
              strokeLinecap="round"
              opacity={p.grainOpacity}
            />
            <path data-peking-duck-part="fat" d={g.fatD} fill={p.fat} opacity={p.fatOpacity} />
            <path data-peking-duck-part="skin" d={g.skinD} fill={p.skin} />
            <path
              data-peking-duck-part="skin-rim"
              d={g.skinRimD}
              fill="none"
              stroke={p.skinRim}
              strokeWidth="1.05"
              strokeLinecap="round"
            />
            <path
              data-peking-duck-part="skin-gloss"
              d={g.skinGlossD}
              fill="none"
              stroke={p.skinGloss}
              strokeWidth="1.0"
              strokeLinecap="round"
              opacity={p.skinGlossOpacity}
            />
            {browned && (
              <>
                <path
                  data-peking-duck-part="toast"
                  d={g.toastD}
                  fill="none"
                  stroke={p.toast}
                  strokeWidth="1.15"
                  strokeDasharray="7.5 2.5 3 4"
                  strokeLinecap="round"
                  opacity={p.toastOpacity}
                />
                <g data-peking-duck-part="browned-spots" fill={p.char} opacity={p.charOpacity}>
                  {g.spots.map((s, i) => (
                    <circle key={i} cx={s.cx} cy={s.cy} r={s.r} />
                  ))}
                </g>
              </>
            )}
            <path
              data-peking-duck-part="meat-gloss"
              d={g.meatGlossD}
              fill="none"
              stroke={p.meatGloss}
              strokeWidth="1.05"
              strokeLinecap="round"
              opacity={p.meatGlossOpacity}
            />
          </g>
        );
      })}
    </svg>
  );
}
