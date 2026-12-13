/**
 * Topping Visuals 2.0 (Issue #824, Cycle 48 thai-chicken-pizza): the placed cilantro (パクチー) --
 * a loose hand-scattered pinch of seven flat-lying fresh torn cilantro leaflets (three-lobed
 * scalloped fan leaves with delicate radiating palmate veins) around a short tender pale-green
 * sprig tip, with hugging contact shadows (no floating floor oval), +/-180 degree deterministic
 * rotation dispersion (`--cilantro-rotation`), and 4-stage `bakeHeat` progression (`raw` ->
 * `warming` -> `roasted` -> `charred`) that wilts gently while preserving fresh herb green.
 *
 * PLACED-only drawing: the tray chip, drag preview, inventory, Shop and Dex thumbnail keep the
 * `cilantro-leaf` selection icon (`surface="selection"`); `ingredients.ts` is untouched.
 * Keeps `data-ingredient-visual="cilantro-leaf"` (the catalogue `pieceVisual`, same contract as
 * `GreenOnionRings` / `GreenPepperRings` / `SpinachPlaced`) so stage lookups by `pieceVisual`
 * (including `e2e/t24.spec.ts` and `e2e/b18.spec.ts`) still find the piece; the placed art is
 * told apart by its class (`ingredient-glyph--cilantro-sprigs`) and `data-cilantro-placed`.
 * Self-contained, Style Lock V2 shaped: 64x64 viewBox, 1em (scaled via `--cilantro-glyph-width`
 * in references and the font size / `DOUGH_SCALED_GLYPHS` on PizzaStage), aria-hidden, no
 * id / defs / gradients.
 */
import {
  CILANTRO_LEAF_GEOMETRIES,
  CILANTRO_LEAVES,
  CILANTRO_PALETTE,
  CILANTRO_SHRINK,
  CILANTRO_STEMS,
  cilantroBakeState,
} from "./cilantroSprigsData";

export function CilantroSprigs({ bakeHeat = 0 }: { bakeHeat?: number } = {}) {
  const bakeState = cilantroBakeState(bakeHeat);
  const p = CILANTRO_PALETTE[bakeState];
  const shrink = CILANTRO_SHRINK[bakeState];
  const toasted = p.edgeToastOpacity > 0;
  return (
    <svg
      className="ingredient-glyph ingredient-glyph--cilantro-sprigs"
      data-ingredient-visual="cilantro-leaf"
      data-cilantro-placed="true"
      data-cilantro-bake-state={bakeState}
      viewBox="0 0 64 64"
      width="1em"
      height="1em"
      style={{
        width: "var(--cilantro-glyph-width, 1em)",
        height: "auto",
        transform: "rotate(var(--cilantro-rotation, 0deg))",
      }}
      aria-hidden="true"
      focusable="false"
    >
      <g transform={shrink === 1 ? undefined : `translate(32 32) scale(${shrink}) translate(-32 -32)`}>
        {CILANTRO_STEMS.map((stem) => (
          <g key={stem.id} data-cilantro-stem={stem.id}>
            <path
              data-cilantro-part="contact-shadow"
              d={stem.d}
              transform="translate(0.45 0.9)"
              fill="none"
              stroke={p.contactShadow}
              strokeWidth={stem.strokeWidth + 0.7}
              strokeLinecap="round"
              opacity={p.contactShadowOpacity}
            />
            <path
              data-cilantro-part="stem"
              d={stem.d}
              fill="none"
              stroke={p.stemOutline}
              strokeWidth={stem.strokeWidth + 0.65}
              strokeLinecap="round"
            />
            <path
              d={stem.d}
              fill="none"
              stroke={p.stem}
              strokeWidth={stem.strokeWidth}
              strokeLinecap="round"
            />
          </g>
        ))}
        {CILANTRO_LEAVES.map((leaf) => {
          const g = CILANTRO_LEAF_GEOMETRIES[leaf.variant];
          return (
            <g
              key={leaf.id}
              data-cilantro-leaf={leaf.id}
              data-cilantro-variant={leaf.variant}
              transform={`translate(${leaf.cx} ${leaf.cy}) rotate(${leaf.angle}) scale(${leaf.scale})`}
            >
              <path
                data-cilantro-part="contact-shadow"
                d={g.outlineD}
                transform="translate(0.5 1.05)"
                fill={p.contactShadow}
                opacity={p.contactShadowOpacity}
              />
              <path
                data-cilantro-part="leaf-body"
                d={g.outlineD}
                fill={p.leaf[leaf.tone]}
                stroke={p.outline}
                strokeWidth="0.85"
                strokeLinejoin="round"
              />
              <path
                data-cilantro-part="veins"
                d={g.veinsD}
                fill="none"
                stroke={p.veins}
                strokeWidth="0.58"
                strokeLinecap="round"
                opacity={p.veinsOpacity}
              />
              {toasted && leaf.toastEdge && (
                <path
                  data-cilantro-part="edge-toast"
                  d={g.outlineD}
                  fill="none"
                  stroke={p.edgeToast}
                  strokeWidth="1.05"
                  strokeDasharray="4.5 3.5 2.2 4.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  opacity={p.edgeToastOpacity}
                />
              )}
              <ellipse
                data-cilantro-part="sheen"
                cx={g.sheen.cx}
                cy={g.sheen.cy}
                rx={g.sheen.rx}
                ry={g.sheen.ry}
                transform={`rotate(${g.sheen.angle} ${g.sheen.cx} ${g.sheen.cy})`}
                fill={p.sheen}
                opacity={p.sheenOpacity}
              />
            </g>
          );
        })}
      </g>
    </svg>
  );
}
