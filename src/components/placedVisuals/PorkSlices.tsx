/**
 * Topping Visuals 2.0 (Issue #824, Cycle 40 cuban-pizza): the placed pork (豚肉) -- a handful of three slices of roast pork lying loosely over each other: each a rounded oblong
 * about 4 x 2.7 cm with a pale pinkish-tan face and faint lengthwise grain, a creamy-white fat layer and a thin brown roasted crust along the outside of the roast, and a darker band
 * where the thickness of the slice shows; in the oven the fat turns translucent and glossy, the meat and the cut edges brown to golden, and charred, the edges blacken.
 * It replaces the whole-pig emoji (🐖) the ingredient showed on the pizza.
 *
 * PLACED-only drawing: the tray chip, drag preview, inventory, Shop and Dex thumbnail keep the selection art (`surface="selection"`, the emoji); `ingredients.ts` is untouched.
 * Pork has no catalogue `pieceVisual`, so the placed art carries its own `data-ingredient-visual="pork-slices"` and `data-pork-placed`.
 * Self-contained, Style Lock V2 shaped: 64x64 viewBox, 1em (scaled via `--pork-glyph-width` in references and the font size / `DOUGH_SCALED_GLYPHS` on PizzaStage),
 * aria-hidden, no id / defs / gradients.
 */
import { PORK_GEOMETRIES, PORK_PALETTE, PORK_SHRINK, PORK_SLICES, porkBakeState } from "./porkSlicesData";

export function PorkSlices({ bakeHeat = 0 }: { bakeHeat?: number } = {}) {
  const bakeState = porkBakeState(bakeHeat);
  const p = PORK_PALETTE[bakeState];
  const shrink = PORK_SHRINK[bakeState];
  const browned = p.toastOpacity > 0;
  return (
    <svg
      className="ingredient-glyph ingredient-glyph--pork-slices"
      data-ingredient-visual="pork-slices"
      data-pork-placed="true"
      data-pork-bake-state={bakeState}
      viewBox="0 0 64 64"
      width="1em"
      height="1em"
      style={{
        width: "var(--pork-glyph-width, 1em)",
        height: "auto",
        transform: "rotate(var(--pork-rotation, 0deg))",
      }}
      aria-hidden="true"
      focusable="false"
    >
      {PORK_SLICES.map((slice) => {
        const g = PORK_GEOMETRIES[slice.id];
        return (
          <g
            key={slice.id}
            data-pork-slice={slice.id}
            transform={`translate(${slice.cx} ${slice.cy}) rotate(${slice.angle})${shrink === 1 ? "" : ` scale(${shrink})`}`}
          >
            <path data-pork-part="contact-shadow" d={g.outlineD} transform="translate(0.8 1.9)" fill={p.contactShadow} opacity={p.contactShadowOpacity} />
            <path data-pork-part="side" d={g.outlineD} transform="translate(0 1.1)" fill={p.side} stroke={p.meatEdge} strokeWidth="0.5" strokeLinejoin="round" />
            <path data-pork-part="meat" d={g.outlineD} fill={p.meat[slice.tone]} stroke={p.meatEdge} strokeWidth="0.6" strokeLinejoin="round" />
            <path data-pork-part="grain" d={g.grainD} fill="none" stroke={p.grain} strokeWidth="0.5" strokeLinecap="round" opacity={p.grainOpacity} />
            <g data-pork-part="pores" fill={p.pore} opacity="0.8">
              {g.pores.map((pore, i) => (
                <circle key={i} cx={pore.cx} cy={pore.cy} r={pore.r} />
              ))}
            </g>
            <path data-pork-part="fat" d={g.fatD} fill={p.fat} opacity={p.fatOpacity} />
            <path data-pork-part="fat-edge" d={g.fatD} fill="none" stroke={p.fatEdge} strokeWidth="0.45" strokeLinejoin="round" opacity="0.8" />
            <path data-pork-part="crust" d={g.crustD} fill="none" stroke={p.crust} strokeWidth="1.1" strokeLinecap="round" />
            {browned && (
              <>
                <path data-pork-part="toast" d={g.toastD} fill="none" stroke={p.toast} strokeWidth="1.2" strokeDasharray="8 2.5 3.5 4" strokeLinecap="round" opacity={p.toastOpacity} />
                <g data-pork-part="browned-spots" fill={p.char} opacity={p.charOpacity}>
                  {g.spots.map((s, i) => (
                    <circle key={i} cx={s.cx} cy={s.cy} r={s.r} />
                  ))}
                </g>
              </>
            )}
            <path data-pork-part="gloss" d={g.glossD} fill="none" stroke={p.gloss} strokeWidth="1.1" strokeLinecap="round" opacity={p.glossOpacity} />
          </g>
        );
      })}
    </svg>
  );
}
