/**
 * Topping Visuals 2.0 (Issue #824, Cycle 53 apple-cinnamon-dessert): the placed apple (りんご) -- two thin crescent slices lying loosely over each other, each with a thin red skin band on the outer arc,
 * pale cream flesh, fine fibre lines and a small core notch; in the oven the flesh goes translucent gold, then caramel with browned spots, and charred the skin and tips blacken.
 * It replaces the small red wedge with a vertical line and a seed (`apple-dessert`) that read as a shield or guitar pick on the pizza.
 *
 * PLACED-only drawing: the tray chip, drag preview, inventory, Shop and Dex thumbnail keep `apple-dessert` (`surface="selection"`); `ingredients.ts` is untouched.
 * Keeps `data-ingredient-visual="apple-dessert"` (the catalogue `pieceVisual`) so specs that find a placed piece by it still find it; the placed art is told apart by `data-apple-placed`.
 * Self-contained, Style Lock V2 shaped: 64x64 viewBox, 1em (scaled via `--apple-glyph-width` in references and `DOUGH_SCALED_GLYPHS` on PizzaStage), aria-hidden, no id / defs / gradients.
 */
import {
  APPLE_CORE_D,
  APPLE_FIBRES,
  APPLE_FLESH_D,
  APPLE_OUTLINE_D,
  APPLE_PALETTE,
  APPLE_SHRINK,
  APPLE_SLICES,
  APPLE_TOAST,
  appleBakeState,
} from "./appleSlicesData";

export function AppleSlices({ bakeHeat = 0 }: { bakeHeat?: number } = {}) {
  const bakeState = appleBakeState(bakeHeat);
  const p = APPLE_PALETTE[bakeState];
  const shrink = APPLE_SHRINK[bakeState];
  return (
    <svg
      className="ingredient-glyph ingredient-glyph--apple-slices"
      data-ingredient-visual="apple-dessert"
      data-apple-placed="true"
      data-apple-bake-state={bakeState}
      viewBox="0 0 64 64"
      width="1em"
      height="1em"
      style={{
        width: "var(--apple-glyph-width, 1em)",
        height: "auto",
        transform: "rotate(var(--apple-rotation, 0deg))",
      }}
      aria-hidden="true"
      focusable="false"
    >
      {APPLE_SLICES.map((slice) => (
        <g
          key={slice.id}
          data-apple-slice={slice.id}
          transform={`translate(${slice.cx} ${slice.cy}) rotate(${slice.angle})${shrink === 1 ? "" : ` scale(${shrink})`}`}
        >
          <path data-apple-part="contact-shadow" d={APPLE_OUTLINE_D} transform="translate(0.8 1.6)" fill={p.contactShadow} opacity={p.contactShadowOpacity} />
          <path data-apple-part="skin" d={APPLE_OUTLINE_D} fill={p.skin} stroke={p.skinEdge} strokeWidth="0.6" strokeLinejoin="round" />
          <path data-apple-part="flesh" d={APPLE_FLESH_D} fill={p.flesh[slice.tone]} />
          {APPLE_FIBRES.map((d, i) => (
            <path key={i} data-apple-part="fibre" d={d} fill="none" stroke={p.fibre} strokeWidth="0.7" strokeLinecap="round" opacity="0.8" />
          ))}
          <path data-apple-part="core" d={APPLE_CORE_D} fill={p.core} />
          {p.toastOpacity > 0 &&
            APPLE_TOAST.map((t, i) => (
              <ellipse key={i} data-apple-part="toast-spot" cx={t.cx} cy={t.cy} rx={t.rx} ry={t.ry} fill={p.toast} opacity={p.toastOpacity} />
            ))}
        </g>
      ))}
    </svg>
  );
}
