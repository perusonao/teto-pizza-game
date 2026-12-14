/**
 * Topping Visuals 2.0 (Issue #824, Cycle 57 cuban-pizza): the placed Swiss cheese -- two overlapping hand-laid slices of pale ivory-yellow cheese with the round "eyes" (holes) Swiss is known for,
 * a thin darker cut rim and a thickness edge. In the oven they gloss, deepen and go golden at the corners and around the holes. It replaces the generic single-colour disc (white ring, no shape)
 * on the pizza surface.
 *
 * PLACED-only drawing: the tray chip, drag preview, inventory, Shop and Dex thumbnail keep their selection representation; `ingredients.ts` is untouched.
 * Self-contained, Style Lock V2 shaped: 64x64 viewBox, 1em (scaled via `--swiss-cheese-glyph-width` in references and `--cheese-glyph-size` / `DOUGH_SCALED_GLYPHS` on PizzaStage),
 * aria-hidden, no id / defs / gradients.
 */
import { SWISS_CHEESE_PALETTE, SWISS_SLICES, SWISS_TOAST, swissCheeseBakeState } from "./swissCheeseSlicesData";

export function SwissCheeseSlices({ bakeHeat = 0 }: { bakeHeat?: number } = {}) {
  const bakeState = swissCheeseBakeState(bakeHeat);
  const p = SWISS_CHEESE_PALETTE[bakeState];
  return (
    <svg
      className="ingredient-glyph ingredient-glyph--swiss-cheese-slices"
      data-ingredient-visual="swiss-cheese-slices"
      data-swiss-cheese-placed="true"
      data-swiss-cheese-bake-state={bakeState}
      viewBox="0 0 64 64"
      width="1em"
      height="1em"
      style={{
        width: "var(--swiss-cheese-glyph-width, 1em)",
        height: "auto",
        transform: "rotate(var(--swiss-cheese-rotation, 0deg))",
      }}
      aria-hidden="true"
      focusable="false"
    >
      {SWISS_SLICES.map((s) => (
        <g key={s.id} data-swiss-slice={s.id}>
          <path data-swiss-part="contact-shadow" d={s.edgeD} transform="translate(0.6 1.2)" fill={p.contactShadow} opacity={p.contactShadowOpacity} />
          <path data-swiss-part="slice-edge" d={s.edgeD} fill={p.edge} />
          <path data-swiss-part="slice" d={s.d} fill={p.body} stroke={p.rim} strokeWidth="0.9" strokeOpacity={p.rimOpacity} strokeLinejoin="round" />
          <path
            data-swiss-part="highlight"
            d={s.d}
            fill="none"
            stroke={p.highlight}
            strokeWidth="1"
            strokeLinecap="round"
            strokeDasharray="9 40"
            opacity={p.highlightOpacity}
          />
          {s.holes.map((h, i) => (
            <g key={i} data-swiss-part="hole-group">
              <ellipse cx={h.cx + 0.5} cy={h.cy + 0.7} rx={h.rx} ry={h.ry} fill={p.holeRim} />
              <ellipse data-swiss-part="hole" cx={h.cx} cy={h.cy} rx={h.rx} ry={h.ry} fill={p.hole} />
            </g>
          ))}
          {p.toastOpacity > 0 &&
            SWISS_TOAST.filter((t) => t.sliceId === s.id).map((t, i) => (
              <ellipse key={i} data-swiss-part="toast-spot" cx={t.cx} cy={t.cy} rx={t.rx} ry={t.ry} fill={p.toast} opacity={p.toastOpacity} />
            ))}
        </g>
      ))}
    </svg>
  );
}
