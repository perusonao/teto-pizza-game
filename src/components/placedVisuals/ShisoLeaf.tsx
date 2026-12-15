/**
 * Topping Visuals 2.0 (Issue #824, Cycle 54 ikura-salmon-pizza): the placed shiso (大葉) -- one whole,
 * flat-lying, sharply serrated ovate leaf with a pale midrib, branching lateral veins, a short cut stalk
 * and a hugging contact shadow (no floating floor oval), +/-180 degree deterministic rotation dispersion
 * (`--shiso-rotation`), and 4-stage `bakeHeat` progression (`raw` -> `warming` -> `roasted` -> `charred`)
 * that stays fresh green (it is mostly laid on after the bake) and only crisps at the tips once burnt.
 *
 * PLACED-only drawing: the tray chip, drag preview, inventory, Shop and Dex thumbnail keep the
 * `shiso-leaf` selection icon (`surface="selection"`); `ingredients.ts` is untouched.
 * Keeps `data-ingredient-visual="shiso-leaf"` (the catalogue `pieceVisual`) so stage lookups by
 * `pieceVisual` still find the piece; the placed art is told apart by its class
 * (`ingredient-glyph--shiso-placed`) and `data-shiso-placed`.
 * Self-contained, Style Lock V2 shaped: 64x64 viewBox, 1em (scaled via `--shiso-glyph-width` in references
 * and `DOUGH_SCALED_GLYPHS` on PizzaStage), aria-hidden, no id / defs / gradients.
 */
import {
  SHISO_BLADE_D,
  SHISO_LATERAL_VEINS_D,
  SHISO_LIGHT_HALF_D,
  SHISO_MIDRIB_D,
  SHISO_PALETTE,
  SHISO_SHEEN,
  SHISO_SHRINK,
  SHISO_STALK_D,
  SHISO_TOAST_D,
  shisoBakeState,
} from "./shisoLeafData";

export function ShisoPlaced({ bakeHeat = 0 }: { bakeHeat?: number } = {}) {
  const bakeState = shisoBakeState(bakeHeat);
  const p = SHISO_PALETTE[bakeState];
  const shrink = SHISO_SHRINK[bakeState];
  return (
    <svg
      className="ingredient-glyph ingredient-glyph--shiso-placed"
      data-ingredient-visual="shiso-leaf"
      data-shiso-placed="true"
      data-shiso-bake-state={bakeState}
      viewBox="0 0 64 64"
      width="1em"
      height="1em"
      style={{
        width: "var(--shiso-glyph-width, 1em)",
        height: "auto",
        transform: "rotate(var(--shiso-rotation, 0deg))",
      }}
      aria-hidden="true"
      focusable="false"
    >
      <g transform={shrink === 1 ? undefined : `translate(32 32) scale(${shrink}) translate(-32 -32)`}>
        <path data-shiso-part="contact-shadow" d={SHISO_BLADE_D} transform="translate(0.6 1.3)" fill={p.contactShadow} opacity={p.contactShadowOpacity} />
        <path data-shiso-part="stalk" d={SHISO_STALK_D} fill="none" stroke={p.stalk} strokeWidth="2.2" strokeLinecap="round" />
        <path data-shiso-part="leaf-body" d={SHISO_BLADE_D} fill={p.leaf} stroke={p.outline} strokeWidth="0.9" strokeLinejoin="round" />
        <path data-shiso-part="light-half" d={SHISO_LIGHT_HALF_D} fill={p.lightHalf} />
        <path data-shiso-part="veins" d={SHISO_LATERAL_VEINS_D} fill="none" stroke={p.veins} strokeWidth="0.8" strokeLinecap="round" opacity={p.veinsOpacity} />
        <path data-shiso-part="midrib" d={SHISO_MIDRIB_D} fill="none" stroke={p.midrib} strokeWidth="1.4" strokeLinecap="round" />
        {p.toastOpacity > 0 && (
          <path data-shiso-part="edge-toast" d={SHISO_TOAST_D} fill="none" stroke={p.toast} strokeWidth="1.3" strokeLinecap="round" opacity={p.toastOpacity} />
        )}
        <ellipse
          data-shiso-part="sheen"
          cx={SHISO_SHEEN.cx}
          cy={SHISO_SHEEN.cy}
          rx={SHISO_SHEEN.rx}
          ry={SHISO_SHEEN.ry}
          transform={`rotate(${SHISO_SHEEN.angle} ${SHISO_SHEEN.cx} ${SHISO_SHEEN.cy})`}
          fill={p.sheen}
          opacity={p.sheenOpacity}
        />
      </g>
    </svg>
  );
}
