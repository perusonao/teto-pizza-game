/**
 * Topping Visuals 2.0 (Issue #824, Cycle 36 veggie-supreme-pizza): the placed green pepper (ピーマン) -- three thin crosswise ring slices of a Japanese green pepper lying loosely over
 * each other: a lobed outline with three or four soft bulges, a wall only 3-4 mm thick (a thin glossy dark-green skin on the outside, a paler green cut face), a hollow middle where the
 * sauce and cheese show through, and small whitish pith ridges where the lobes meet. In the oven the green goes glossy, then softens to a duller olive green with browned blister spots,
 * and charred, dark scorch marks; the rings wilt and shrink a little. It replaces the thick-walled selection rings (`GreenPepperStrips`) drawn at the default glyph size.
 *
 * PLACED-only drawing: the tray chip, drag preview, inventory, Shop and Dex thumbnail keep the `green-pepper-strips` selection icon (`surface="selection"`); `ingredients.ts` is untouched.
 * Keeps `data-ingredient-visual="green-pepper-strips"` (the catalogue `pieceVisual`, same contract as `BellPepperStrips` / `ShrimpPlaced`) so stage lookups by `pieceVisual` (e.g. the
 * train-kit generated E2E specs) still find the piece; the placed art is told apart by its class and `data-green-pepper-placed`.
 * Self-contained, Style Lock V2 shaped: 64x64 viewBox, 1em (scaled via `--green-pepper-glyph-width` in references and the font size / `DOUGH_SCALED_GLYPHS` on PizzaStage),
 * aria-hidden, no id / defs / gradients.
 */
import {
  GREEN_PEPPER_PALETTE,
  GREEN_PEPPER_RINGS,
  GREEN_PEPPER_RING_GEOMETRIES,
  GREEN_PEPPER_SHRINK,
  greenPepperBakeState,
} from "./greenPepperRingsData";

export function GreenPepperRings({ bakeHeat = 0 }: { bakeHeat?: number } = {}) {
  const bakeState = greenPepperBakeState(bakeHeat);
  const palette = GREEN_PEPPER_PALETTE[bakeState];
  const shrink = GREEN_PEPPER_SHRINK[bakeState];
  return (
    <svg
      className="ingredient-glyph ingredient-glyph--green-pepper-rings"
      data-ingredient-visual="green-pepper-strips"
      data-green-pepper-placed="true"
      data-green-pepper-bake-state={bakeState}
      viewBox="0 0 64 64"
      width="1em"
      height="1em"
      style={{
        width: "var(--green-pepper-glyph-width, 1em)",
        height: "auto",
        transform: "rotate(var(--green-pepper-rotation, 0deg))",
      }}
      aria-hidden="true"
      focusable="false"
    >
      <g data-green-pepper-part="rings" transform={shrink === 1 ? undefined : `translate(32 32) scale(${shrink}) translate(-32 -32)`}>
        {GREEN_PEPPER_RINGS.map((ring) => {
          const g = GREEN_PEPPER_RING_GEOMETRIES[ring.id];
          return (
            <g key={ring.id} data-green-pepper-ring={ring.id}>
              <path data-green-pepper-part="contact-shadow" d={g.wallD} fillRule="evenodd" transform="translate(0.5 1.1)" fill={palette.contactShadow} opacity={palette.contactShadowOpacity} />
              <path data-green-pepper-part="skin" d={g.wallD} fillRule="evenodd" fill={palette.skin} stroke={palette.skinEdge} strokeWidth="0.45" strokeLinejoin="round" />
              <path data-green-pepper-part="face" d={g.faceD} fillRule="evenodd" fill={palette.face} />
              <path data-green-pepper-part="inner-edge" d={g.innerEdgeD} fill="none" stroke={palette.innerEdge} strokeWidth="0.45" strokeLinejoin="round" />
              <g data-green-pepper-part="pith" fill={palette.pith} opacity={palette.pithOpacity}>
                {g.pith.map((p, i) => (
                  <ellipse key={i} cx={p.cx} cy={p.cy} rx={p.rx} ry={p.ry} transform={`rotate(${p.angle} ${p.cx} ${p.cy})`} />
                ))}
              </g>
              {palette.blisterOpacity > 0 && (
                <g data-green-pepper-part="blisters" fill={palette.blister} opacity={palette.blisterOpacity}>
                  {g.blisters.map((b, i) => (
                    <circle key={i} cx={b.cx} cy={b.cy} r={b.r} />
                  ))}
                </g>
              )}
              {palette.scorchOpacity > 0 && (
                <path data-green-pepper-part="scorch" d={g.scorchD} fill="none" stroke={palette.scorch} strokeWidth="1" strokeLinecap="round" opacity={palette.scorchOpacity} />
              )}
              <path data-green-pepper-part="gloss" d={g.glossD} fill="none" stroke={palette.gloss} strokeWidth="0.7" strokeLinecap="round" opacity={palette.glossOpacity} />
            </g>
          );
        })}
      </g>
    </svg>
  );
}
