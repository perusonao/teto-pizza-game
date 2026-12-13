/**
 * Topping Visuals 2.0 (Issue #824, Cycle 42 shirasu-pizza): the placed lemon (レモン) -- two thin slices lying loosely over each other: a whole wheel (a thin yellow rind, a white pith ring, nine
 * juicy segments divided by pale membranes around a small core) with a half wheel overlapping it (five segments and a flat cut edge); in the oven the flesh turns glossy, then dulls to a deeper
 * gold with a browned rind and caramel spots on the segments, and charred, the rim and the segments blacken.
 * It replaces the whole-lemon emoji (🍋) the ingredient showed on the pizza.
 *
 * PLACED-only drawing: the tray chip, drag preview, inventory, Shop and Dex thumbnail keep the selection art (`surface="selection"`, the emoji); `ingredients.ts` is untouched.
 * Lemon has no catalogue `pieceVisual`, so the placed art carries its own `data-ingredient-visual="lemon-slices"` and `data-lemon-placed`.
 * Self-contained, Style Lock V2 shaped: 64x64 viewBox, 1em (scaled via `--lemon-glyph-width` in references and the font size / `DOUGH_SCALED_GLYPHS` on PizzaStage),
 * aria-hidden, no id / defs / gradients.
 */
import { LEMON_GEOMETRIES, LEMON_PALETTE, LEMON_SHRINK, LEMON_SLICES, lemonBakeState } from "./lemonSlicesData";

export function LemonSlices({ bakeHeat = 0 }: { bakeHeat?: number } = {}) {
  const bakeState = lemonBakeState(bakeHeat);
  const p = LEMON_PALETTE[bakeState];
  const shrink = LEMON_SHRINK[bakeState];
  const browned = p.toastOpacity > 0;
  return (
    <svg
      className="ingredient-glyph ingredient-glyph--lemon-slices"
      data-ingredient-visual="lemon-slices"
      data-lemon-placed="true"
      data-lemon-bake-state={bakeState}
      viewBox="0 0 64 64"
      width="1em"
      height="1em"
      style={{
        width: "var(--lemon-glyph-width, 1em)",
        height: "auto",
        transform: "rotate(var(--lemon-rotation, 0deg))",
      }}
      aria-hidden="true"
      focusable="false"
    >
      {LEMON_SLICES.map((slice) => {
        const g = LEMON_GEOMETRIES[slice.id];
        return (
          <g
            key={slice.id}
            data-lemon-slice={slice.id}
            data-lemon-kind={slice.kind}
            transform={`translate(${slice.cx} ${slice.cy}) rotate(${slice.angle})${shrink === 1 ? "" : ` scale(${shrink})`}`}
          >
            <path data-lemon-part="contact-shadow" d={g.outlineD} transform="translate(0.8 1.8)" fill={p.contactShadow} opacity={p.contactShadowOpacity} />
            <path data-lemon-part="side" d={g.outlineD} transform="translate(0 1)" fill={p.side} stroke={p.rindEdge} strokeWidth="0.5" strokeLinejoin="round" />
            <path data-lemon-part="rind" d={g.rindD} fill={p.rind} fillRule="evenodd" stroke={p.rindEdge} strokeWidth="0.5" strokeLinejoin="round" />
            <path data-lemon-part="pith" d={g.pithD} fill={p.pith} />
            <g data-lemon-part="segments" fill={p.flesh[slice.tone]}>
              {g.segmentDs.map((d, i) => (
                <path key={i} d={d} />
              ))}
            </g>
            <path data-lemon-part="membranes" d={g.membraneD} fill="none" stroke={p.membrane} strokeWidth="0.7" strokeLinecap="round" />
            <g data-lemon-part="sacs" fill={p.sac} opacity="0.75">
              {g.sacs.map((s, i) => (
                <circle key={i} cx={s.cx} cy={s.cy} r={s.r} />
              ))}
            </g>
            {g.cutEdgeD && <path data-lemon-part="cut-edge" d={g.cutEdgeD} fill="none" stroke={p.pith} strokeWidth="1.1" strokeLinecap="round" />}
            {browned && (
              <>
                <path data-lemon-part="toast" d={g.toastD} fill="none" stroke={p.toast} strokeWidth="1.1" strokeDasharray="8 2.5 3.5 4" strokeLinecap="round" opacity={p.toastOpacity} />
                <g data-lemon-part="browned-spots" fill={p.char} opacity={p.charOpacity}>
                  {g.spots.map((s, i) => (
                    <circle key={i} cx={s.cx} cy={s.cy} r={s.r} />
                  ))}
                </g>
              </>
            )}
            <path data-lemon-part="gloss" d={g.glossD} fill="none" stroke={p.gloss} strokeWidth="1.1" strokeLinecap="round" opacity={p.glossOpacity} />
          </g>
        );
      })}
    </svg>
  );
}
