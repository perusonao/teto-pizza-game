/**
 * Topping Visuals 2.0 (Issue #824, Cycle 8 marinara): placed dried oregano as a fine, airy scattering of
 * crushed Mediterranean herb flakes across the pizza surface, replacing the compact triangular mound
 * (`OreganoPile`) on the pizza.
 *
 * PLACED-only drawing: the tray chip, drag preview, inventory, Shop, and Dex / recipe-card thumbnail keep
 * the existing `oregano-flakes` mound SVG (`surface="selection"`). `ingredients.ts` and `herbGlyphs.tsx`
 * are untouched.
 * Self-contained, Style Lock V2 shaped: 64x64 viewBox, 1em (scaled via `--oregano-glyph-width` in
 * references and `DOUGH_SCALED_GLYPHS` on PizzaStage), aria-hidden, no id / defs / gradients.
 */
import {
  OREGANO_COLORS,
  OREGANO_FLAKES,
  OREGANO_SHAPES,
  OREGANO_SOFT_EDGE,
} from "./oreganoScatterData";

export function OreganoScatter() {
  return (
    <svg
      className="ingredient-glyph ingredient-glyph--oregano-scatter"
      data-ingredient-visual="oregano-scatter"
      viewBox="0 0 64 64"
      width="1em"
      height="1em"
      style={{ width: "var(--oregano-glyph-width, 1em)", height: "auto" }}
      aria-hidden="true"
      focusable="false"
    >
      {OREGANO_FLAKES.map((flake) => {
        const isPrimary = flake.shape === "shred" || flake.shape === "torn";
        return (
          <path
            key={flake.id}
            data-oregano-flake={flake.id}
            d={OREGANO_SHAPES[flake.shape]}
            transform={`translate(${flake.cx} ${flake.cy}) rotate(${flake.angle}) scale(${flake.scale})`}
            fill={OREGANO_COLORS[flake.tone]}
            fillOpacity={flake.opacity}
            stroke={isPrimary ? OREGANO_SOFT_EDGE : undefined}
            strokeOpacity={isPrimary ? 0.42 : undefined}
            strokeWidth={isPrimary ? 0.4 : undefined}
            strokeLinejoin="round"
          />
        );
      })}
    </svg>
  );
}
