/**
 * Topping Visuals 2.0 (Issue #824, Cycle 8 marinara; refreshed in Cycle 31 chilean-napolitana): placed dried oregano as
 * a loose pinch of crumbled dried oregano -- small crumbled and curled leaf pieces, flecks, dust-like specks and short
 * stalk bits in grey-olive to dusty sage -- instead of the compact triangular mound on the pizza. Bake heat deepens the
 * green, adds a small oil glint and browns the crumb edges; over-baking scorches it. Each placement turns by its own
 * stable angle (`--oregano-rotation`, up to 180°) so two pinches never look like the same stamp.
 *
 * PLACED-only drawing: the tray chip, drag preview, inventory, Shop, and Dex / recipe-card thumbnail keep the existing
 * `oregano-flakes` mound SVG (`surface="selection"`). Keeps `data-ingredient-visual="oregano-scatter"` and adds
 * `data-oregano-placed` and `data-oregano-state`.
 *
 * Self-contained, Style Lock V2 shaped: 64x64 viewBox, 1em (scaled via `--oregano-glyph-width` in references and
 * `DOUGH_SCALED_GLYPHS` on PizzaStage), aria-hidden, no id / defs / gradients.
 */
import { OREGANO_FLAKES, OREGANO_PALETTE, OREGANO_SHAPES, oreganoBakeState } from "./oreganoScatterData";

export function OreganoScatter({ bakeHeat = 0 }: { bakeHeat?: number } = {}) {
  const bakeState = oreganoBakeState(bakeHeat);
  const p = OREGANO_PALETTE[bakeState];
  return (
    <svg
      className="ingredient-glyph ingredient-glyph--oregano-scatter"
      data-ingredient-visual="oregano-scatter"
      data-oregano-placed="true"
      data-oregano-state={bakeState}
      viewBox="0 0 64 64"
      width="1em"
      height="1em"
      style={{
        width: "var(--oregano-glyph-width, 1em)",
        height: "auto",
        transform: "rotate(var(--oregano-rotation, 0deg))",
      }}
      aria-hidden="true"
      focusable="false"
    >
      {OREGANO_FLAKES.map((flake) => {
        const outlined = flake.shape === "crumb" || flake.shape === "curl";
        return (
          <g
            key={flake.id}
            data-oregano-flake={flake.id}
            data-oregano-shape={flake.shape}
            transform={`translate(${flake.cx} ${flake.cy}) rotate(${flake.angle}) scale(${flake.scale})`}
          >
            <path
              d={OREGANO_SHAPES[flake.shape]}
              fill={p.tones[flake.tone]}
              fillOpacity={flake.opacity}
              stroke={outlined ? p.edge : undefined}
              strokeOpacity={outlined ? p.edgeOpacity : undefined}
              strokeWidth={outlined ? 0.25 : undefined}
              strokeLinejoin="round"
            />
            {flake.toastEdge && p.toastOpacity > 0 && (
              <path
                data-oregano-part="toast"
                d={OREGANO_SHAPES[flake.shape]}
                fill="none"
                stroke={p.toast}
                strokeWidth="0.45"
                strokeLinejoin="round"
                opacity={p.toastOpacity}
              />
            )}
            {flake.shape === "crumb" && p.sheenOpacity > 0 && (
              <path data-oregano-part="sheen" d="M -0.7 -0.5 L 0.3 -0.7" stroke="#ffffff" strokeWidth="0.35" strokeLinecap="round" opacity={p.sheenOpacity} />
            )}
          </g>
        );
      })}
    </svg>
  );
}
