/**
 * Topping Visuals 2.0 (Issue #824, Cycle 32 new-haven-apizza): placed garlic on the New Haven white
 * clam pie -- a loose pinch of coarsely minced garlic (22 small irregular bits, about 3-6 mm on a
 * 30 cm pie) instead of the shaved slices, as the pie is made in New Haven. Ivory and slightly
 * translucent raw, pale gold while warming, toasted golden at ideal bake, browned when over-baked.
 * Only this recipe uses it (`usesMincedGarlic`); every other recipe keeps the garlic slices of
 * Cycle 21 (`GarlicSlices`).
 *
 * PLACED-only drawing: the tray chip, drag preview, inventory, Shop, and Dex / recipe-card thumbnail
 * keep the 🧄 selection representation. Marks the art with `data-ingredient-visual="garlic-minced"`,
 * `data-garlic-minced` and `data-garlic-bake-state` (the same state attribute as the slices).
 *
 * Self-contained, Style Lock V2 shaped: 64x64 viewBox, 1em (scaled via `--garlic-glyph-width` in
 * references and `DOUGH_SCALED_GLYPHS` on PizzaStage, rotated by `--garlic-rotation`), aria-hidden,
 * no id / defs / gradients.
 */
import { MINCED_GARLIC_BITS, MINCED_GARLIC_PALETTE, mincedGarlicBakeState } from "./mincedGarlicData";

export function MincedGarlic({ bakeHeat = 0 }: { bakeHeat?: number } = {}) {
  const bakeState = mincedGarlicBakeState(bakeHeat);
  const p = MINCED_GARLIC_PALETTE[bakeState];
  return (
    <svg
      className="ingredient-glyph ingredient-glyph--garlic-minced"
      data-ingredient-visual="garlic-minced"
      data-garlic-minced="true"
      data-garlic-bake-state={bakeState}
      viewBox="0 0 64 64"
      width="1em"
      height="1em"
      style={{
        width: "var(--garlic-glyph-width, 1em)",
        height: "auto",
        transform: "rotate(var(--garlic-rotation, 0deg))",
      }}
      aria-hidden="true"
      focusable="false"
    >
      {MINCED_GARLIC_BITS.map((bit) => (
        <g key={bit.id} data-garlic-bit={bit.id}>
          <path d={bit.d} transform="translate(0.35 0.6)" fill={p.shadow} opacity={p.shadowOpacity} />
          <path
            data-garlic-part="flesh"
            d={bit.d}
            fill={p.flesh[bit.tone]}
            fillOpacity={p.fleshOpacity}
            stroke={p.outline}
            strokeOpacity={p.outlineOpacity}
            strokeWidth="0.45"
            strokeLinejoin="round"
          />
          <circle cx={bit.cx - bit.size * 0.12} cy={bit.cy - bit.size * 0.12} r={bit.size * 0.13} fill={p.highlight} opacity={p.highlightOpacity} />
        </g>
      ))}
    </svg>
  );
}
