/**
 * Topping Visuals 2.0 (Issue #824, Cycle 26 full-english-pizza): one placed spoonful of baked beans --
 * twelve plump pale-orange beans heaped in a glossy tomato sauce, deepening and picking up toasted skins
 * with bake heat, replacing the 🫘 emoji (three dark dried kidney beans).
 *
 * PLACED-only drawing: the tray chip, drag preview, inventory, Shop, and Dex / recipe-card thumbnail
 * keep the existing 🫘 selection representation (`surface="selection"`). `ingredients.ts` is untouched.
 * Self-contained, Style Lock V2 shaped: 64x64 viewBox, 1em (scaled via `--baked-beans-glyph-width` in
 * references and `DOUGH_SCALED_GLYPHS` on PizzaStage), aria-hidden, no id / defs / gradients.
 */
import {
  BAKED_BEANS,
  BAKED_BEANS_PALETTE,
  BAKED_BEANS_SAUCE_D,
  bakedBeansState,
  type BakedBeanPlacement,
  type BakedBeansState,
} from "./bakedBeansData";

/** Haricot bean centered at (0, 0), ~14 x 10 units: a plump oval with a very slight kidney dent below. */
const BEAN_BODY_D =
  "M -7 0.2 C -7 -3.4 -3.8 -5 0 -5 C 3.9 -5 7 -3.2 7 0.1 C 7 3.3 4.4 5 2.2 4.7 C 0.8 4.5 -0.8 4.5 -2.2 4.7 C -4.5 5 -7 3.5 -7 0.2 Z";

function Bean({ bean, bakeState }: { bean: BakedBeanPlacement; bakeState: BakedBeansState }) {
  const palette = BAKED_BEANS_PALETTE[bakeState];
  return (
    <g data-baked-bean={bean.id} transform={`translate(${bean.cx} ${bean.cy}) rotate(${bean.angle}) scale(${bean.scale})`}>
      <path d={BEAN_BODY_D} transform="translate(0.6 1.4)" fill={palette.shadow} opacity={palette.shadowOpacity} />
      <path
        data-baked-beans-part="bean"
        d={BEAN_BODY_D}
        fill={palette.bean[bean.tone]}
        stroke={palette.beanOutline}
        strokeWidth="0.85"
        strokeLinejoin="round"
      />
      <ellipse cx="-2.1" cy="-2.2" rx="2.8" ry="1.15" transform="rotate(-12 -2.1 -2.2)" fill={palette.highlight} opacity={palette.highlightOpacity} />
      {bean.toastable && palette.toastOpacity > 0 && (
        <ellipse data-baked-beans-part="toast-spot" cx="2.6" cy="1.1" rx="2.4" ry="1.5" transform="rotate(24 2.6 1.1)" fill={palette.toast} opacity={palette.toastOpacity} />
      )}
    </g>
  );
}

export function BakedBeans({ bakeHeat = 0 }: { bakeHeat?: number } = {}) {
  const bakeState = bakedBeansState(bakeHeat);
  const palette = BAKED_BEANS_PALETTE[bakeState];
  return (
    <svg
      className="ingredient-glyph ingredient-glyph--baked-beans"
      data-ingredient-visual="baked-beans"
      data-baked-beans-state={bakeState}
      viewBox="0 0 64 64"
      width="1em"
      height="1em"
      style={{
        width: "var(--baked-beans-glyph-width, 1em)",
        height: "auto",
        transform: "rotate(var(--baked-beans-rotation, 0deg))",
      }}
      aria-hidden="true"
      focusable="false"
    >
      <path data-baked-beans-part="sauce" d={BAKED_BEANS_SAUCE_D} fill={palette.sauce} stroke={palette.sauceRim} strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M 9 33 C 9.5 25 12 21.5 15 19.5" fill="none" stroke={palette.sauceGloss} strokeWidth="2" strokeLinecap="round" opacity="0.85" />
      <path d="M 45 52 C 50 49.5 53.5 46 55.5 41.5" fill="none" stroke={palette.sauceGloss} strokeWidth="1.6" strokeLinecap="round" opacity="0.7" />
      {BAKED_BEANS.map((bean) => (
        <Bean key={bean.id} bean={bean} bakeState={bakeState} />
      ))}
    </svg>
  );
}
