/**
 * Topping Visuals 2.0 (Issue #824, Cycle 46 frutti-di-mare): the placed squid (イカ) -- two overlapping
 * plump crosswise calamari rings with open hollow centers so the tomato sauce or cheese shows through,
 * a rounded 3D tubular wall, and delicate reddish-purple thin-skin accents along the outer rim. In the
 * oven the translucent pearly flesh firms into opaque milky white, then takes on appetizing light
 * golden-tan toasted rims and roasted spots, and finally darkens when charred, shrinking slightly.
 * It replaces the pink cartoon octopus emoji (🐙) the ingredient showed on the pizza.
 *
 * PLACED-only drawing: the tray chip, drag preview, inventory, Shop and Dex thumbnail keep the
 * selection art (`surface="selection"`, the emoji); `ingredients.ts` is untouched.
 * Squid has no catalogue `pieceVisual`, so the placed art carries its own
 * `data-ingredient-visual="squid-rings"` and `data-squid-placed`.
 * Self-contained, Style Lock V2 shaped: 64x64 viewBox, 1em (scaled via `--squid-glyph-width` in
 * references and the font size / `DOUGH_SCALED_GLYPHS` on PizzaStage), aria-hidden, no id / defs / gradients.
 */
import { SQUID_PALETTE, SQUID_RINGS, SQUID_RING_GEOMETRIES, SQUID_SHRINK, squidBakeState } from "./squidRingsData";

export function SquidRings({ bakeHeat = 0 }: { bakeHeat?: number } = {}) {
  const bakeState = squidBakeState(bakeHeat);
  const p = SQUID_PALETTE[bakeState];
  const shrink = SQUID_SHRINK[bakeState];
  const browned = p.toastOpacity > 0;
  return (
    <svg
      className="ingredient-glyph ingredient-glyph--squid-rings"
      data-ingredient-visual="squid-rings"
      data-squid-placed="true"
      data-squid-bake-state={bakeState}
      viewBox="0 0 64 64"
      width="1em"
      height="1em"
      style={{
        width: "var(--squid-glyph-width, 1em)",
        height: "auto",
        transform: "rotate(var(--squid-rotation, 0deg))",
      }}
      aria-hidden="true"
      focusable="false"
    >
      {SQUID_RINGS.map((ring) => {
        const g = SQUID_RING_GEOMETRIES[ring.id];
        return (
          <g
            key={ring.id}
            data-squid-ring={ring.id}
            transform={`translate(${ring.cx} ${ring.cy}) rotate(${ring.angle})${shrink === 1 ? "" : ` scale(${shrink})`}`}
          >
            <path
              data-squid-part="contact-shadow"
              d={g.wallD}
              fillRule="evenodd"
              transform="translate(0.9 2.1)"
              fill={p.contactShadow}
              opacity={p.contactShadowOpacity}
            />
            <path
              data-squid-part="side"
              d={g.wallD}
              fillRule="evenodd"
              transform="translate(0 1.4)"
              fill={p.side}
              stroke={p.outline}
              strokeWidth="0.55"
              strokeLinejoin="round"
            />
            <path
              data-squid-part="flesh"
              d={g.wallD}
              fillRule="evenodd"
              fill={p.flesh[ring.tone]}
              fillOpacity={p.fleshOpacity}
              stroke={p.outline}
              strokeWidth="0.65"
              strokeLinejoin="round"
            />
            <path
              data-squid-part="crown"
              d={g.crownD}
              fill="none"
              stroke={p.crown}
              strokeWidth={Number((ring.wall * 0.42).toFixed(2))}
              opacity={p.crownOpacity}
            />
            <path
              data-squid-part="inner-edge"
              d={g.innerEdgeD}
              fill="none"
              stroke={p.innerEdge}
              strokeWidth="0.55"
              strokeLinejoin="round"
            />
            <path
              data-squid-part="skin-accent"
              d={g.skinD}
              fill="none"
              stroke={p.skin}
              strokeWidth="1.65"
              strokeLinecap="round"
              opacity={p.skinOpacity}
            />
            <g data-squid-part="skin-specks" fill={p.skin} opacity={p.skinOpacity}>
              {g.skinSpecks.map((s, i) => (
                <circle key={i} cx={s.cx} cy={s.cy} r={s.r} />
              ))}
            </g>
            {browned && (
              <>
                <path
                  data-squid-part="toast"
                  d={g.toastD}
                  fill="none"
                  stroke={p.toast}
                  strokeWidth="1.75"
                  strokeDasharray="6.5 2.2 3.2 3"
                  strokeLinecap="round"
                  opacity={p.toastOpacity}
                />
                <g data-squid-part="browned-spots" fill={p.char} opacity={p.charOpacity}>
                  {g.spots.map((s, i) => (
                    <circle key={i} cx={s.cx} cy={s.cy} r={s.r} />
                  ))}
                </g>
              </>
            )}
            <path
              data-squid-part="gloss"
              d={g.glossD}
              fill="none"
              stroke={p.gloss}
              strokeWidth="1.15"
              strokeLinecap="round"
              opacity={p.glossOpacity}
            />
          </g>
        );
      })}
    </svg>
  );
}
