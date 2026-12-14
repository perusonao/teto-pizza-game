/**
 * Topping Visuals 2.0 (Issue #824, Cycle 59 cuban-pizza): the placed Swiss cheese -- a flat, soft-cornered pale-yellow slice with a visible cut edge and the round "eyes" (holes)
 * Emmental-style cheese is known for; in the oven it glosses and browns in blisters. It replaces the generic 20x20 px single-colour disc (white ring, no shape) on the pizza surface.
 *
 * PLACED-only drawing: the tray chip, drag preview, inventory, Shop and Dex thumbnail keep their selection representation (`surface="selection"`); `ingredients.ts` is untouched.
 * Self-contained, Style Lock V2 shaped: 64x64 viewBox, 1em (scaled via `--swiss-cheese-glyph-width` in references and `--cheese-glyph-size` / `DOUGH_SCALED_GLYPHS` on PizzaStage),
 * aria-hidden, no id / defs / gradients.
 */
import {
  SWISS_CHEESE_PALETTE,
  SWISS_EDGE_D,
  SWISS_EYES,
  SWISS_HIGHLIGHT_D,
  SWISS_SLICE_D,
  SWISS_TOAST,
  swissCheeseBakeState,
} from "./swissCheeseSliceData";

export function SwissCheeseSlice({ bakeHeat = 0 }: { bakeHeat?: number } = {}) {
  const bakeState = swissCheeseBakeState(bakeHeat);
  const p = SWISS_CHEESE_PALETTE[bakeState];
  return (
    <svg
      className="ingredient-glyph ingredient-glyph--swiss-cheese-slice"
      data-ingredient-visual="swiss-cheese-slice"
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
      <path data-swiss-part="contact-shadow" d={SWISS_EDGE_D} transform="translate(0.8 1.4)" fill={p.contactShadow} opacity={p.contactShadowOpacity} />
      <path data-swiss-part="cut-edge" d={SWISS_EDGE_D} fill={p.edge} stroke={p.rim} strokeWidth="0.9" strokeOpacity={p.rimOpacity} strokeLinejoin="round" />
      <path data-swiss-part="slice" d={SWISS_SLICE_D} fill={p.body} stroke={p.rim} strokeWidth="0.8" strokeOpacity={p.rimOpacity} strokeLinejoin="round" />
      <path data-swiss-part="highlight" d={SWISS_HIGHLIGHT_D} fill="none" stroke={p.highlight} strokeWidth="1.5" strokeLinecap="round" opacity={p.highlightOpacity} />
      {p.toastOpacity > 0 &&
        SWISS_TOAST.map((t, i) => (
          <ellipse key={i} data-swiss-part="toast-blister" cx={t.cx} cy={t.cy} rx={t.rx} ry={t.ry} fill={p.toast} opacity={p.toastOpacity} />
        ))}
      {SWISS_EYES.map((e) => (
        <g key={e.id} data-swiss-eye={e.id}>
          <ellipse data-swiss-part="eye-lip" cx={e.cx + 0.5} cy={e.cy + 0.7} rx={e.rx + 0.9} ry={e.ry + 0.9} fill={p.eyeLip} opacity={p.eyeLipOpacity} />
          <ellipse data-swiss-part="eye" cx={e.cx} cy={e.cy} rx={e.rx} ry={e.ry} fill={p.eyeInner} opacity={p.eyeInnerOpacity} stroke={p.rim} strokeWidth="0.7" strokeOpacity={p.rimOpacity} />
        </g>
      ))}
    </svg>
  );
}
