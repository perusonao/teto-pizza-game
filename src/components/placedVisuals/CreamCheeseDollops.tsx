/**
 * Topping Visuals 2.0 (Issue #824, Cycle 25 spinach-artichoke-pizza): the placed cream cheese -- three soft ivory dollops with swirled peaks, a shaded underside and a wet
 * highlight, going golden in spots in the oven. It replaces the foil-wrapped block of the selection icon on the pizza surface.
 *
 * PLACED-only drawing: the tray chip, drag preview, inventory, Shop and Dex thumbnail keep `CreamCheeseBlock` (`surface="selection"`); `ingredients.ts` is untouched.
 * Keeps `data-ingredient-visual="cream-cheese-block"` (the catalogue `pieceVisual`, same contract as `FreshTomatoSlices` / `SausagePlaced`) so the train-kit E2E specs that
 * find a placed piece on the stage by its `pieceVisual` still find it; the placed art is told apart by its class and `data-cream-cheese-placed`.
 * Self-contained, Style Lock V2 shaped: 64x64 viewBox, 1em (scaled via `--cream-cheese-glyph-width` in references and `--cheese-glyph-size` /
 * `DOUGH_SCALED_GLYPHS` on PizzaStage), aria-hidden, no id / defs / gradients.
 */
import {
  CREAM_CHEESE_DOLLOPS,
  CREAM_CHEESE_PALETTE,
  creamCheeseBakeState,
} from "./creamCheeseDollopsData";

export function CreamCheeseDollops({ bakeHeat = 0 }: { bakeHeat?: number } = {}) {
  const bakeState = creamCheeseBakeState(bakeHeat);
  const palette = CREAM_CHEESE_PALETTE[bakeState];
  return (
    <svg
      className="ingredient-glyph ingredient-glyph--cream-cheese-dollops"
      data-ingredient-visual="cream-cheese-block"
      data-cream-cheese-placed="true"
      data-cream-cheese-bake-state={bakeState}
      viewBox="0 0 64 64"
      width="1em"
      height="1em"
      style={{
        width: "var(--cream-cheese-glyph-width, 1em)",
        height: "auto",
        transform: "rotate(var(--cream-cheese-rotation, 0deg))",
      }}
      aria-hidden="true"
      focusable="false"
    >
      {CREAM_CHEESE_DOLLOPS.map((d) => (
        <g key={d.id} data-cream-cheese-dollop={d.id}>
          <path data-cream-cheese-part="contact-shadow" d={d.shadeD} transform="translate(0.6 1.4)" fill={palette.contactShadow} opacity={palette.contactShadowOpacity} />
          <path data-cream-cheese-part="body" d={d.bodyD} fill={palette.body} stroke={palette.rim} strokeWidth="1" strokeOpacity={palette.rimOpacity} strokeLinejoin="round" />
          <path data-cream-cheese-part="shade" d={d.shadeD} fill={palette.shade} opacity="0.34" />
          {palette.toastOpacity > 0 && (
            <ellipse data-cream-cheese-part="toast-spot" cx={d.toast.cx} cy={d.toast.cy} rx={d.toast.rx} ry={d.toast.ry} fill={palette.toast} opacity={palette.toastOpacity} />
          )}
          <path data-cream-cheese-part="peak" d={d.peakD} fill={palette.peak} stroke={palette.rim} strokeWidth="0.9" strokeOpacity={palette.rimOpacity} strokeLinecap="round" strokeLinejoin="round" />
          <path data-cream-cheese-part="highlight" d={d.highlightD} fill="none" stroke={palette.highlight} strokeWidth="1.5" strokeLinecap="round" opacity={palette.highlightOpacity} />
        </g>
      ))}
    </svg>
  );
}
