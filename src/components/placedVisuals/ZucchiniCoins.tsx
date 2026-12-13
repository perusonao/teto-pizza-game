/**
 * Topping Visuals 2.0 (Issue #824, Cycle 33 pesto-vegetariana): the placed zucchini -- a loose shingle of three thin coins (two nearly round, the front one cut on the slant into an oval):
 * a dark-green skin ring, pale cream-green flesh, a faint seed ring (three placental lines and eight small seeds) in the middle, a soft gloss, and in the oven a glassy yellower flesh,
 * a browned rim and golden-brown spots. It replaces the whole-cucumber emoji (🥒) at the default glyph size.
 *
 * PLACED-only drawing: the tray chip, drag preview, inventory, Shop and Dex thumbnail keep the 🥒 selection icon (`surface="selection"`); `ingredients.ts` is untouched.
 * Zucchini has no catalogue `pieceVisual`, so the placed art carries its own `data-ingredient-visual="zucchini-coins"` and `data-zucchini-placed`.
 * Self-contained, Style Lock V2 shaped: 64x64 viewBox, 1em (scaled via `--zucchini-glyph-width` in references and the font size / `DOUGH_SCALED_GLYPHS` on PizzaStage),
 * aria-hidden, no id / defs / gradients.
 */
import { ZUCCHINI_COINS, ZUCCHINI_COIN_GEOMETRIES, ZUCCHINI_PALETTE, zucchiniBakeState } from "./zucchiniCoinsData";

export function ZucchiniCoins({ bakeHeat = 0 }: { bakeHeat?: number } = {}) {
  const bakeState = zucchiniBakeState(bakeHeat);
  const palette = ZUCCHINI_PALETTE[bakeState];
  return (
    <svg
      className="ingredient-glyph ingredient-glyph--zucchini-coins"
      data-ingredient-visual="zucchini-coins"
      data-zucchini-placed="true"
      data-zucchini-bake-state={bakeState}
      viewBox="0 0 64 64"
      width="1em"
      height="1em"
      style={{
        width: "var(--zucchini-glyph-width, 1em)",
        height: "auto",
        transform: "rotate(var(--zucchini-rotation, 0deg))",
      }}
      aria-hidden="true"
      focusable="false"
    >
      {ZUCCHINI_COINS.map((coin) => {
        const g = ZUCCHINI_COIN_GEOMETRIES[coin.id];
        return (
          <g key={coin.id} data-zucchini-coin={coin.id} transform={`translate(${coin.cx} ${coin.cy}) rotate(${coin.angle})`}>
            <path data-zucchini-part="contact-shadow" d={g.outlineD} transform="translate(0.7 1.5)" fill={palette.contactShadow} opacity={palette.contactShadowOpacity} />
            <path data-zucchini-part="skin" d={g.outlineD} fill={palette.skin} stroke={palette.skinEdge} strokeWidth="0.9" strokeLinejoin="round" />
            <path data-zucchini-part="flesh" d={g.fleshD} fill={palette.flesh} />
            <path data-zucchini-part="flesh-ring" d={g.ringD} fill="none" stroke={palette.ring} strokeWidth="2.2" opacity="0.8" />
            <path data-zucchini-part="seed-core" d={g.coreD} fill={palette.core} />
            <path data-zucchini-part="spokes" d={g.spokesD} fill="none" stroke={palette.spoke} strokeWidth="0.7" strokeLinecap="round" opacity="0.85" />
            <g data-zucchini-part="seeds" fill={palette.seed} stroke={palette.spoke} strokeWidth="0.25">
              {g.seeds.map((s, i) => (
                <ellipse key={i} cx={s.cx} cy={s.cy} rx={s.rx} ry={s.ry} transform={`rotate(${s.angle} ${s.cx} ${s.cy})`} />
              ))}
            </g>
            {palette.browningOpacity > 0 && (
              <>
                <path data-zucchini-part="rim-browning" d={g.rimBrowningD} fill="none" stroke={palette.browning} strokeWidth="1.5" strokeDasharray="6 3 2.5 5" strokeLinecap="round" opacity={palette.browningOpacity} />
                <g data-zucchini-part="browned-spots" fill={palette.char} opacity={palette.charOpacity}>
                  {g.spots.map((s, i) => (
                    <circle key={i} cx={s.cx} cy={s.cy} r={s.r} />
                  ))}
                </g>
              </>
            )}
            <path data-zucchini-part="gloss" d={g.glossD} fill="none" stroke={palette.gloss} strokeWidth="1.3" strokeLinecap="round" opacity={palette.glossOpacity} />
          </g>
        );
      })}
    </svg>
  );
}
