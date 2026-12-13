/**
 * Topping Visuals 2.0 (Issue #824, Cycle 33 pesto-vegetariana): the placed bell pepper (パプリカ) -- a loose pile of four curved red strips lying at different angles, each with a glossy red skin
 * on the outside of the arch and a pale orange-yellow cut-flesh edge on the inside, blistering and charring at the tips in the oven. It replaces the small stemmed quarter of the selection icon.
 *
 * PLACED-only drawing: the tray chip, drag preview, inventory, Shop and Dex thumbnail keep the `bell-pepper-quarter` selection icon (`surface="selection"`); `ingredients.ts` is untouched.
 * Keeps `data-ingredient-visual="bell-pepper-quarter"` (the catalogue `pieceVisual`, same contract as `ArtichokeQuarters` / `ShrimpPlaced`) so stage lookups by `pieceVisual` (e.g. the train-kit
 * generated E2E specs) still find the piece; the placed art is told apart by its class and `data-bell-pepper-placed`.
 * Self-contained, Style Lock V2 shaped: 64x64 viewBox, 1em (scaled via `--bell-pepper-glyph-width` in references and the font size / `DOUGH_SCALED_GLYPHS` on PizzaStage),
 * aria-hidden, no id / defs / gradients.
 */
import { BELL_PEPPER_PALETTE, BELL_PEPPER_STRIPS, BELL_PEPPER_STRIP_GEOMETRIES, bellPepperBakeState } from "./bellPepperStripsData";

export function BellPepperStrips({ bakeHeat = 0 }: { bakeHeat?: number } = {}) {
  const bakeState = bellPepperBakeState(bakeHeat);
  const palette = BELL_PEPPER_PALETTE[bakeState];
  return (
    <svg
      className="ingredient-glyph ingredient-glyph--bell-pepper-strips"
      data-ingredient-visual="bell-pepper-quarter"
      data-bell-pepper-placed="true"
      data-bell-pepper-bake-state={bakeState}
      viewBox="0 0 64 64"
      width="1em"
      height="1em"
      style={{
        width: "var(--bell-pepper-glyph-width, 1em)",
        height: "auto",
        transform: "rotate(var(--bell-pepper-rotation, 0deg))",
      }}
      aria-hidden="true"
      focusable="false"
    >
      {BELL_PEPPER_STRIPS.map((strip) => {
        const g = BELL_PEPPER_STRIP_GEOMETRIES[strip.id];
        return (
          <g key={strip.id} data-bell-pepper-strip={strip.id} transform={`translate(${strip.cx} ${strip.cy}) rotate(${strip.angle})`}>
            <path data-bell-pepper-part="contact-shadow" d={g.bodyD} transform="translate(0.6 1.4)" fill={palette.contactShadow} opacity={palette.contactShadowOpacity} />
            <path data-bell-pepper-part="skin" d={g.bodyD} fill={palette.skin} stroke={palette.skinEdge} strokeWidth="0.9" strokeLinejoin="round" />
            <path data-bell-pepper-part="flesh-edge" d={g.fleshD} fill={palette.flesh} opacity="0.95" />
            <path data-bell-pepper-part="gloss" d={g.glossD} fill="none" stroke={palette.gloss} strokeWidth="1.1" strokeLinecap="round" opacity={palette.glossOpacity} />
            {palette.blisterOpacity > 0 && (
              <g data-bell-pepper-part="blisters" fill={palette.blister} opacity={palette.blisterOpacity}>
                {g.blisters.map((b, i) => (
                  <ellipse key={i} cx={b.cx} cy={b.cy} rx={b.rx} ry={b.ry} />
                ))}
              </g>
            )}
            {palette.tipCharOpacity > 0 && (
              <g data-bell-pepper-part="tip-char" fill={palette.tipChar} opacity={palette.tipCharOpacity}>
                {g.tips.map((t, i) => (
                  <circle key={i} cx={t.cx} cy={t.cy} r={t.r} />
                ))}
              </g>
            )}
          </g>
        );
      })}
    </svg>
  );
}
