/**
 * Topping Visuals 2.0 (Issue #824, Cycle 50 goulash-pizza): the placed paprika powder
 * (パプリカパウダー) -- subtle dispersed dusting wisps and a feathered pinch of 84 fine crimson-vermilion
 * Hungarian paprika powder grains, tiny clumps, coarse flecks and micro-specks (34% of dough
 * diameter, matching OreganoScatter / RosemaryScatter / ParsleyScatter) instead of the small
 * triangular mound + floor shadow on the pizza. Responds to `bakeHeat` across 4 stages
 * (`raw` -> `warming` -> `roasted` -> `charred`) and rotates deterministically over +/-180 deg
 * (`--paprika-powder-rotation`) so repeated pinches never look like identical stamps.
 *
 * PLACED-only drawing: the tray chip, drag preview, inventory, Shop and Dex thumbnail keep the
 * existing `paprika-powder-pile` selection icon (`surface="selection"`); `ingredients.ts` and
 * `IngredientGlyph.tsx` are untouched.
 * Keeps `data-ingredient-visual="paprika-powder-pile"` for E2E compatibility (e.g. `e2e/b17.spec.ts`)
 * and adds `data-paprika-powder-placed="true"` and `data-paprika-powder-bake-state`.
 * Self-contained, Style Lock V2 shaped: 64x64 viewBox, 1em (scaled via
 * `--paprika-powder-glyph-width` in references and `DOUGH_SCALED_GLYPHS` on PizzaStage),
 * aria-hidden, no id / defs / gradients.
 */
import {
  PAPRIKA_DUST_CLOUDS,
  PAPRIKA_GRAINS,
  PAPRIKA_GRAIN_SHAPES,
  PAPRIKA_POWDER_PALETTE,
  paprikaPowderBakeState,
} from "./paprikaPowderScatterData";

export function PaprikaPowderScatter({ bakeHeat = 0 }: { bakeHeat?: number } = {}) {
  const bakeState = paprikaPowderBakeState(bakeHeat);
  const p = PAPRIKA_POWDER_PALETTE[bakeState];
  return (
    <svg
      className="ingredient-glyph ingredient-glyph--paprika-powder-scatter"
      data-ingredient-visual="paprika-powder-pile"
      data-paprika-powder-placed="true"
      data-paprika-powder-bake-state={bakeState}
      viewBox="0 0 64 64"
      width="1em"
      height="1em"
      style={{
        width: "var(--paprika-powder-glyph-width, 1em)",
        height: "auto",
        transform: "rotate(var(--paprika-powder-rotation, 0deg))",
      }}
      aria-hidden="true"
      focusable="false"
    >
      {/* Soft overlapping powder-dusting veil (no stroke, no detached floor shadow) */}
      <g data-paprika-powder-part="dust-clouds">
        {PAPRIKA_DUST_CLOUDS.map((cloud) => (
          <ellipse
            key={cloud.id}
            data-paprika-cloud={cloud.id}
            cx={cloud.cx}
            cy={cloud.cy}
            rx={cloud.rx}
            ry={cloud.ry}
            transform={`rotate(${cloud.angle} ${cloud.cx} ${cloud.cy})`}
            fill={p.tones[cloud.tone]}
            opacity={Number((p.dustOpacity * cloud.opacityScale).toFixed(3))}
          />
        ))}
      </g>
      {/* Scattered Hungarian paprika spice particles */}
      <g data-paprika-powder-part="grains">
        {PAPRIKA_GRAINS.map((grain) => (
          <g
            key={grain.id}
            data-paprika-grain={grain.id}
            data-paprika-shape={grain.shape}
            transform={`translate(${grain.cx} ${grain.cy}) rotate(${grain.angle}) scale(${grain.scale})`}
          >
            <path
              d={PAPRIKA_GRAIN_SHAPES[grain.shape]}
              fill={p.tones[grain.tone]}
              fillOpacity={grain.opacity}
            />
            {grain.toastEdge && p.toastOpacity > 0 && (
              <path
                data-paprika-powder-part="toast"
                d={PAPRIKA_GRAIN_SHAPES[grain.shape]}
                fill="none"
                stroke={p.toast}
                strokeWidth="0.38"
                strokeLinejoin="round"
                opacity={p.toastOpacity}
              />
            )}
            {grain.shape === "clump" && p.sheenOpacity > 0 && (
              <path
                data-paprika-powder-part="sheen"
                d="M -0.55 -0.45 L 0.30 -0.55"
                stroke="#ffdfcc"
                strokeWidth="0.32"
                strokeLinecap="round"
                opacity={p.sheenOpacity}
              />
            )}
          </g>
        ))}
      </g>
    </svg>
  );
}
