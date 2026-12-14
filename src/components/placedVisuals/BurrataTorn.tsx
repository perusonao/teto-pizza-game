/**
 * Topping Visuals 2.0 (Issue #824, Cycle 51 pesto-burrata-pizza): the placed burrata -- a torn-open, slumped ivory shell with the stracciatella cream running out of the tear,
 * going golden in spots in the oven. It replaces the upright knotted ball (brown outline, floor-shadow oval) of the selection icon on the pizza surface.
 *
 * PLACED-only drawing: the tray chip, drag preview, inventory, Shop and Dex thumbnail keep `BurrataTornBall` (`surface="selection"`); `ingredients.ts` is untouched.
 * Keeps `data-ingredient-visual="burrata-torn-ball"` (the catalogue `pieceVisual`, same contract as `CreamCheeseDollops`) so the train-kit E2E specs that find a placed piece
 * on the stage by its `pieceVisual` still find it; the placed art is told apart by its class and `data-burrata-placed`.
 * Self-contained, Style Lock V2 shaped: 64x64 viewBox, 1em (scaled via `--burrata-glyph-width` in references and `--cheese-glyph-size` / `DOUGH_SCALED_GLYPHS` on PizzaStage),
 * aria-hidden, no id / defs / gradients.
 */
import {
  BURRATA_CREASES,
  BURRATA_HIGHLIGHT_D,
  BURRATA_PALETTE,
  BURRATA_POOL_D,
  BURRATA_SHADOW_D,
  BURRATA_SHELL_D,
  BURRATA_STRANDS,
  BURRATA_TEAR_D,
  BURRATA_TOAST,
  burrataBakeState,
} from "./burrataTornData";

export function BurrataTorn({ bakeHeat = 0 }: { bakeHeat?: number } = {}) {
  const bakeState = burrataBakeState(bakeHeat);
  const p = BURRATA_PALETTE[bakeState];
  return (
    <svg
      className="ingredient-glyph ingredient-glyph--burrata-torn"
      data-ingredient-visual="burrata-torn-ball"
      data-burrata-placed="true"
      data-burrata-bake-state={bakeState}
      viewBox="0 0 64 64"
      width="1em"
      height="1em"
      style={{
        width: "var(--burrata-glyph-width, 1em)",
        height: "auto",
        transform: "rotate(var(--burrata-rotation, 0deg))",
      }}
      aria-hidden="true"
      focusable="false"
    >
      <path data-burrata-part="contact-shadow" d={BURRATA_POOL_D} transform="translate(0.6 1.4)" fill={p.contactShadow} opacity={p.contactShadowOpacity} />
      <path data-burrata-part="pool" d={BURRATA_POOL_D} fill={p.pool} stroke={p.rim} strokeWidth="0.9" strokeOpacity={p.rimOpacity} strokeLinejoin="round" />
      <path data-burrata-part="shell-shade" d={BURRATA_SHADOW_D} fill={p.shellShade} opacity="0.5" />
      <path data-burrata-part="shell" d={BURRATA_SHELL_D} fill={p.shell} stroke={p.rim} strokeWidth="1" strokeOpacity={p.rimOpacity} strokeLinejoin="round" />
      {BURRATA_CREASES.map((d, i) => (
        <path key={i} data-burrata-part="crease" d={d} fill="none" stroke={p.crease} strokeWidth="1.1" strokeLinecap="round" opacity="0.55" />
      ))}
      {p.toastOpacity > 0 &&
        BURRATA_TOAST.map((t, i) => (
          <ellipse key={i} data-burrata-part="toast-spot" cx={t.cx} cy={t.cy} rx={t.rx} ry={t.ry} fill={p.toast} opacity={p.toastOpacity} />
        ))}
      <path data-burrata-part="tear" d={BURRATA_TEAR_D} fill={p.tear} stroke={p.rim} strokeWidth="0.8" strokeOpacity={p.rimOpacity} strokeLinejoin="round" />
      {BURRATA_STRANDS.map((d, i) => (
        <path key={i} data-burrata-part="strand" d={d} fill="none" stroke={p.strand} strokeWidth="2.4" strokeLinecap="round" opacity="0.95" />
      ))}
      <path data-burrata-part="highlight" d={BURRATA_HIGHLIGHT_D} fill="none" stroke={p.highlight} strokeWidth="1.6" strokeLinecap="round" opacity={p.highlightOpacity} />
    </svg>
  );
}

