/**
 * Topping Visuals 2.0 (Issue #824, Cycle 25 spinach-artichoke-pizza): the placed spinach -- a clump of six wilted, deep-green, slightly glossy leaves lying flat and overlapping,
 * each with a lighter midrib and side veins, darkening and crisping at the edges in the oven. It replaces the bright two-leaf bunch with a stem of the selection icon on the pizza surface.
 *
 * PLACED-only drawing: the tray chip, drag preview, inventory, Shop and Dex thumbnail keep the `spinach-leaves` selection icon (`surface="selection"`); `ingredients.ts` is untouched.
 * Keeps `data-ingredient-visual="spinach-leaves"` (the catalogue `pieceVisual`, same contract as `FreshTomatoSlices` / `SausagePlaced`) so stage lookups by `pieceVisual` still
 * find the piece; the placed art is told apart by its class and `data-spinach-placed`.
 * Self-contained, Style Lock V2 shaped: 64x64 viewBox, 1em (scaled via `--spinach-glyph-width` in references and the font size / `DOUGH_SCALED_GLYPHS` on PizzaStage),
 * aria-hidden, no id / defs / gradients.
 */
import { SPINACH_LEAVES, SPINACH_PALETTE, spinachBakeState } from "./spinachLeavesData";

export function SpinachPlaced({ bakeHeat = 0 }: { bakeHeat?: number } = {}) {
  const bakeState = spinachBakeState(bakeHeat);
  const palette = SPINACH_PALETTE[bakeState];
  return (
    <svg
      className="ingredient-glyph ingredient-glyph--spinach-placed"
      data-ingredient-visual="spinach-leaves"
      data-spinach-placed="true"
      data-spinach-bake-state={bakeState}
      viewBox="0 0 64 64"
      width="1em"
      height="1em"
      style={{
        width: "var(--spinach-glyph-width, 1em)",
        height: "auto",
        transform: "rotate(var(--spinach-rotation, 0deg))",
      }}
      aria-hidden="true"
      focusable="false"
    >
      {SPINACH_LEAVES.map((leaf) => (
        <g key={leaf.id} data-spinach-leaf={leaf.id}>
          <path data-spinach-part="contact-shadow" d={leaf.bodyD} transform="translate(0.5 1.1)" fill={palette.contactShadow} opacity={palette.contactShadowOpacity} />
          <path data-spinach-part="leaf-body" d={leaf.bodyD} fill={palette.leaf[leaf.tone]} stroke={palette.outline} strokeWidth="1.1" strokeLinejoin="round" />
          {palette.edgeToastOpacity > 0 && (
            <path data-spinach-part="edge-toast" d={leaf.bodyD} fill="none" stroke={palette.edgeToast} strokeWidth="1.4" strokeLinejoin="round" opacity={palette.edgeToastOpacity} />
          )}
          <path data-spinach-part="midrib" d={leaf.ribD} fill="none" stroke={palette.rib} strokeWidth="1.1" strokeLinecap="round" opacity={palette.ribOpacity} />
          <path data-spinach-part="veins" d={leaf.veinsD} fill="none" stroke={palette.rib} strokeWidth="0.6" strokeLinecap="round" opacity={palette.ribOpacity * 0.7} />
          <ellipse
            data-spinach-part="glint"
            cx={leaf.glint.cx}
            cy={leaf.glint.cy}
            rx={leaf.glint.rx}
            ry={leaf.glint.ry}
            transform={`rotate(${leaf.glint.angle} ${leaf.glint.cx} ${leaf.glint.cy})`}
            fill={palette.glint}
            opacity={palette.glintOpacity}
          />
        </g>
      ))}
    </svg>
  );
}
