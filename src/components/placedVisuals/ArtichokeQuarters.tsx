/**
 * Topping Visuals 2.0 (Issue #824, Cycle 25 spinach-artichoke-pizza): the placed artichoke -- two quartered hearts lying on their cut side and overlapping: a plump pale-olive
 * back of layered petal rows, a cream-yellow cut face and a darker choke point, browning at the petal tips in the oven. It replaces the small upright bud of the selection icon.
 *
 * PLACED-only drawing: the tray chip, drag preview, inventory, Shop and Dex thumbnail keep the `artichoke-quarter` selection icon (`surface="selection"`); `ingredients.ts` is untouched.
 * Keeps `data-ingredient-visual="artichoke-quarter"` (the catalogue `pieceVisual`, same contract as `FreshTomatoSlices` / `SausagePlaced`) so stage lookups by `pieceVisual`
 * still find the piece; the placed art is told apart by its class and `data-artichoke-placed`.
 * Self-contained, Style Lock V2 shaped: 64x64 viewBox, 1em (scaled via `--artichoke-glyph-width` in references and the font size / `DOUGH_SCALED_GLYPHS` on PizzaStage),
 * aria-hidden, no id / defs / gradients.
 */
import { ARTICHOKE_PALETTE, ARTICHOKE_QUARTERS, ARTICHOKE_QUARTER_GEOMETRY as g, artichokeBakeState } from "./artichokeQuartersData";

export function ArtichokeQuarters({ bakeHeat = 0 }: { bakeHeat?: number } = {}) {
  const bakeState = artichokeBakeState(bakeHeat);
  const palette = ARTICHOKE_PALETTE[bakeState];
  return (
    <svg
      className="ingredient-glyph ingredient-glyph--artichoke-quarters"
      data-ingredient-visual="artichoke-quarter"
      data-artichoke-placed="true"
      data-artichoke-bake-state={bakeState}
      viewBox="0 0 64 64"
      width="1em"
      height="1em"
      style={{
        width: "var(--artichoke-glyph-width, 1em)",
        height: "auto",
        transform: "rotate(var(--artichoke-rotation, 0deg))",
      }}
      aria-hidden="true"
      focusable="false"
    >
      {ARTICHOKE_QUARTERS.map((q) => (
        <g key={q.id} data-artichoke-quarter={q.id} transform={`translate(${q.cx} ${q.cy}) rotate(${q.angle}) scale(${q.scale})`}>
          <path data-artichoke-part="contact-shadow" d={g.bodyD} transform="translate(0.6 1.3)" fill={palette.contactShadow} opacity={palette.contactShadowOpacity} />
          <path data-artichoke-part="back" d={g.bodyD} fill={palette.body[q.tone]} stroke={palette.outline} strokeWidth="1.2" strokeLinejoin="round" />
          <path data-artichoke-part="cut-face" d={g.faceD} fill={palette.face[q.tone]} stroke={palette.petalRow} strokeWidth="0.8" strokeOpacity="0.6" strokeLinejoin="round" />
          <path data-artichoke-part="face-lines" d={g.faceLinesD} fill="none" stroke={palette.petalRow} strokeWidth="0.7" strokeLinecap="round" opacity="0.5" />
          <path data-artichoke-part="choke" d={g.chokeD} fill={palette.choke} opacity="0.9" />
          <g data-artichoke-part="petal-rows" strokeLinejoin="round" strokeWidth="0.6" stroke={palette.petalRow}>
            {g.scaleRows.map((row) => (
              <g key={row.fill} fill={palette.scale[row.fill]}>
                {row.d.map((d, i) => (
                  <path key={i} d={d} />
                ))}
              </g>
            ))}
          </g>
          {palette.edgeToastOpacity > 0 && (
            <path data-artichoke-part="tip-toast" d={g.bodyD} fill="none" stroke={palette.edgeToast} strokeWidth="1.5" strokeLinejoin="round" opacity={palette.edgeToastOpacity} />
          )}
          <path data-artichoke-part="highlight" d={g.highlightD} fill="none" stroke={palette.highlight} strokeWidth="1.2" strokeLinecap="round" opacity={palette.highlightOpacity} />
        </g>
      ))}
    </svg>
  );
}
