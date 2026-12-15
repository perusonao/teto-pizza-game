/**
 * Topping Visuals 2.0 (Issue #824, Cycle 56 cuban-pizza): the placed Swiss cheese -- two thin, softly rounded straw-yellow slices (one askew underneath) with the
 * characteristic round "eyes", softening and blistering golden in the oven. It replaces the generic single-colour disc (white ring, no shape) on the pizza surface.
 *
 * PLACED-only drawing: the tray chip, drag preview, inventory, Shop and Dex thumbnail keep their selection representation (`surface="selection"`); `ingredients.ts` is untouched.
 * Self-contained, Style Lock V2 shaped: 64x64 viewBox, 1em (scaled via `--swiss-cheese-glyph-width` in references and `--cheese-glyph-size` / `DOUGH_SCALED_GLYPHS` on PizzaStage),
 * aria-hidden, no id / defs / gradients.
 */
import {
  SWISS_BLISTERS,
  SWISS_CHEESE_PALETTE,
  SWISS_EYES,
  SWISS_SLICES,
  swissCheeseBakeState,
} from "./swissCheeseSlicesData";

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
        <path key={`s-${s.id}`} data-swiss-part="contact-shadow" d={s.d} transform="translate(0.8 1.7)" fill={p.contactShadow} opacity={p.contactShadowOpacity} />
      ))}
      {SWISS_SLICES.map((s) => (
        <g key={s.id} data-swiss-slice={s.id}>
          <path data-swiss-part="slice-edge" d={s.edgeD} fill={p.edge} />
          <path data-swiss-part="slice" d={s.d} fill={s.id === "back" ? p.backBody : p.body} stroke={p.rim} strokeWidth="0.8" strokeOpacity={p.rimOpacity} strokeLinejoin="round" />
          {SWISS_EYES.filter((e) => e.slice === s.id).map((e, i) => (
            <g key={i} data-swiss-part="eye">
              <circle cx={e.cx} cy={e.cy} r={e.r} fill={p.eye} opacity={p.eyeOpacity} />
              <circle cx={Math.round((e.cx + e.r * 0.18) * 10) / 10} cy={Math.round((e.cy + e.r * 0.2) * 10) / 10} r={Math.round(e.r * 0.78 * 10) / 10} fill={p.eyeShade} opacity="0.75" />
              <path
                data-swiss-part="eye-rim"
                d={`M${Math.round((e.cx - e.r * 0.75) * 10) / 10} ${Math.round((e.cy + e.r * 0.7) * 10) / 10} A${e.r} ${e.r} 0 0 0 ${Math.round((e.cx + e.r * 0.75) * 10) / 10} ${Math.round((e.cy + e.r * 0.7) * 10) / 10}`}
                fill="none"
                stroke={p.highlight}
                strokeWidth="0.8"
                strokeLinecap="round"
                opacity={p.highlightOpacity}
              />
            </g>
          ))}
          {s.id === "front" && (
            <path
              data-swiss-part="highlight"
              d={`M${Math.round((s.cx - 12) * 10) / 10} ${Math.round((s.cy - 8) * 10) / 10} C${Math.round((s.cx - 9) * 10) / 10} ${Math.round((s.cy - 14) * 10) / 10} ${Math.round((s.cx - 3) * 10) / 10} ${Math.round((s.cy - 16) * 10) / 10} ${Math.round((s.cx + 4) * 10) / 10} ${Math.round((s.cy - 15) * 10) / 10}`}
              fill="none"
              stroke={p.highlight}
              strokeWidth="1.5"
              strokeLinecap="round"
              opacity={p.highlightOpacity}
            />
          )}
        </g>
      ))}
      {p.blisterOpacity > 0 &&
        SWISS_BLISTERS.map((b, i) => (
          <ellipse key={i} data-swiss-part="blister" cx={b.cx} cy={b.cy} rx={b.rx} ry={b.ry} fill={p.blister} opacity={p.blisterOpacity} />
        ))}
    </svg>
  );
}
