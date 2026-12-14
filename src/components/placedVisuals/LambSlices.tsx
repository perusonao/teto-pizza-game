/**
 * Topping Visuals 2.0 (Issue #824, Cycle 58 new-zealand-lamb-pizza): the placed lamb (ラム) -- a loose handful of three roast-lamb medallions, each about 3.4 x 2.8 cm:
 * a rosy brick-red lean face, a creamy-white fat cap running round the edge, faint lengthwise grain, a few flecks of herb crust and a darker band where the thickness shows;
 * in the oven the red goes through pink-brown to roasted brown, the fat turns translucent and glossy, the edge browns and, charred, blackens.
 * It replaces the whole-sheep emoji (🐑) the ingredient showed on the pizza.
 *
 * PLACED-only drawing: the tray chip, drag preview, inventory, Shop and Dex thumbnail keep the selection art (`surface="selection"`, the emoji); `ingredients.ts` is untouched.
 * Lamb has no catalogue `pieceVisual`, so the placed art carries its own `data-ingredient-visual="lamb-slices"` and `data-lamb-placed`.
 * Self-contained, Style Lock V2 shaped: 64x64 viewBox, 1em (scaled via `--lamb-glyph-width` in references and the font size / `DOUGH_SCALED_GLYPHS` on PizzaStage),
 * aria-hidden, no id / defs / gradients.
 */
import { LAMB_GEOMETRIES, LAMB_PALETTE, LAMB_SHRINK, LAMB_SLICES, lambBakeState } from "./lambSlicesData";

export function LambSlices({ bakeHeat = 0 }: { bakeHeat?: number } = {}) {
  const bakeState = lambBakeState(bakeHeat);
  const p = LAMB_PALETTE[bakeState];
  const shrink = LAMB_SHRINK[bakeState];
  const browned = p.toastOpacity > 0;
  return (
    <svg
      className="ingredient-glyph ingredient-glyph--lamb-slices"
      data-ingredient-visual="lamb-slices"
      data-lamb-placed="true"
      data-lamb-bake-state={bakeState}
      viewBox="0 0 64 64"
      width="1em"
      height="1em"
      style={{
        width: "var(--lamb-glyph-width, 1em)",
        height: "auto",
        transform: "rotate(var(--lamb-rotation, 0deg))",
      }}
      aria-hidden="true"
      focusable="false"
    >
      {LAMB_SLICES.map((slice) => {
        const g = LAMB_GEOMETRIES[slice.id];
        return (
          <g
            key={slice.id}
            data-lamb-slice={slice.id}
            transform={`translate(${slice.cx} ${slice.cy}) rotate(${slice.angle})${shrink === 1 ? "" : ` scale(${shrink})`}`}
          >
            <path data-lamb-part="contact-shadow" d={g.outlineD} transform="translate(0.8 1.9)" fill={p.contactShadow} opacity={p.contactShadowOpacity} />
            <path data-lamb-part="side" d={g.outlineD} transform="translate(0 1.2)" fill={p.side} stroke={p.meatEdge} strokeWidth="0.5" strokeLinejoin="round" />
            <path data-lamb-part="fat" d={g.outlineD} fill={p.fat} fillOpacity={p.fatOpacity} stroke={p.fatEdge} strokeWidth="0.6" strokeLinejoin="round" />
            <path data-lamb-part="meat" d={g.meatD} fill={p.meat[slice.tone]} stroke={p.meatEdge} strokeWidth="0.55" strokeLinejoin="round" />
            <path data-lamb-part="grain" d={g.grainD} fill="none" stroke={p.grain} strokeWidth="0.5" strokeLinecap="round" opacity={p.grainOpacity} />
            <g data-lamb-part="flecks" fill={p.fleck} opacity="0.85">
              {g.flecks.map((fl, i) => (
                <circle key={i} cx={fl.cx} cy={fl.cy} r={fl.r} />
              ))}
            </g>
            {browned && (
              <>
                <path data-lamb-part="toast" d={g.toastD} fill="none" stroke={p.toast} strokeWidth="1.2" strokeDasharray="8 2.5 3.5 4" strokeLinecap="round" opacity={p.toastOpacity} />
                <g data-lamb-part="browned-spots" fill={p.char} opacity={p.charOpacity}>
                  {g.spots.map((s, i) => (
                    <circle key={i} cx={s.cx} cy={s.cy} r={s.r} />
                  ))}
                </g>
              </>
            )}
            <path data-lamb-part="gloss" d={g.glossD} fill="none" stroke={p.gloss} strokeWidth="1.1" strokeLinecap="round" opacity={p.glossOpacity} />
          </g>
        );
      })}
    </svg>
  );
}
