/**
 * Topping Visuals 2.0 (Issue #824, Cycle 34 ratatouille-pizza): the placed eggplant -- two overlapping round slices from a globe eggplant at real proportions:
 * a thin glossy deep-purple skin with a faint green-white layer under it, pale cream spongy flesh with faint lines from the middle and a loose zone of small tan seeds;
 * in the oven the flesh turns glossy and golden, the slices shrink a little, the skin dulls and wrinkles and the rim browns. It replaces the PR-P0 icon drawing
 * (`EggplantGlyph`: a thick skin ring with a heavy outline, the same stamp everywhere and no bake states of its own) on the pizza and in the reference views.
 *
 * PLACED-only drawing: the tray chip, drag preview, inventory, Shop and Dex thumbnail keep the 🍆 selection icon (`surface="selection"`); `ingredients.ts` is untouched,
 * so eggplant still has no `pieceVisual` (see the boundary tests in IngredientPieceVisual.test). `EggplantGlyph` and its palette are left as they were.
 * Keeps `data-ingredient-visual="eggplant-slices"` and adds `data-eggplant-placed` / `data-eggplant-bake-state`.
 * Self-contained, Style Lock V2 shaped: 64x64 viewBox, 1em (scaled via `--eggplant-glyph-width` in references and the font size / `DOUGH_SCALED_GLYPHS` on PizzaStage),
 * aria-hidden, no id / defs / gradients.
 */
import {
  EGGPLANT_PALETTE,
  EGGPLANT_SHRINK,
  EGGPLANT_SKIN_EDGE_WIDTH,
  EGGPLANT_SLICES,
  EGGPLANT_SLICE_GEOMETRIES,
  eggplantBakeState,
} from "./eggplantRoundsData";

export function EggplantRounds({ bakeHeat = 0 }: { bakeHeat?: number } = {}) {
  const bakeState = eggplantBakeState(bakeHeat);
  const palette = EGGPLANT_PALETTE[bakeState];
  const shrink = EGGPLANT_SHRINK[bakeState];
  return (
    <svg
      className="ingredient-glyph ingredient-glyph--eggplant-rounds"
      data-ingredient-visual="eggplant-slices"
      data-eggplant-placed="true"
      data-eggplant-bake-state={bakeState}
      viewBox="0 0 64 64"
      width="1em"
      height="1em"
      style={{
        width: "var(--eggplant-glyph-width, 1em)",
        height: "auto",
        transform: "rotate(var(--eggplant-rotation, 0deg))",
      }}
      aria-hidden="true"
      focusable="false"
    >
      {EGGPLANT_SLICES.map((slice) => {
        const g = EGGPLANT_SLICE_GEOMETRIES[slice.id];
        return (
          <g key={slice.id} data-eggplant-slice={slice.id} transform={`translate(${slice.cx} ${slice.cy}) rotate(${slice.angle}) scale(${shrink})`}>
            <path data-eggplant-part="contact-shadow" d={g.outlineD} transform="translate(0.6 1.4)" fill={palette.contactShadow} opacity={palette.contactShadowOpacity} />
            <path data-eggplant-part="skin" d={g.outlineD} fill={palette.skin} stroke={palette.skinEdge} strokeWidth={EGGPLANT_SKIN_EDGE_WIDTH} strokeLinejoin="round" />
            <path data-eggplant-part="skin-gloss" d={g.skinGlossD} fill="none" stroke="#e9dcf3" strokeWidth="0.7" strokeLinecap="round" opacity={palette.skinGlossOpacity} />
            <path data-eggplant-part="flesh" d={g.fleshD} fill={palette.flesh} />
            <path data-eggplant-part="under-skin" d={g.underSkinD} fill="none" stroke={palette.underSkin} strokeWidth="0.9" opacity="0.7" />
            <path data-eggplant-part="seed-zone" d={g.seedZoneD} fill={palette.seedZone} opacity="0.7" />
            <path data-eggplant-part="veins" d={g.veinsD} fill="none" stroke={palette.vein} strokeWidth="0.45" strokeLinecap="round" opacity="0.75" />
            <g data-eggplant-part="seeds" fill={palette.seed}>
              {g.seeds.map((s, i) => (
                <ellipse key={i} cx={s.cx} cy={s.cy} rx={s.rx} ry={s.ry} transform={`rotate(${s.angle} ${s.cx} ${s.cy})`} />
              ))}
            </g>
            {palette.browningOpacity > 0 && (
              <>
                <path data-eggplant-part="rim-browning" d={g.rimBrowningD} fill="none" stroke={palette.browning} strokeWidth="2.2" strokeDasharray="11 2 6 3" strokeLinecap="round" opacity={palette.browningOpacity} />
                <g data-eggplant-part="caramel-spots" fill={palette.char} opacity={palette.charOpacity}>
                  {g.spots.map((s, i) => (
                    <circle key={i} cx={s.cx} cy={s.cy} r={s.r} />
                  ))}
                </g>
              </>
            )}
            {palette.wrinkleOpacity > 0 && (
              <path data-eggplant-part="skin-wrinkles" d={g.wrinklesD} fill="none" stroke={palette.skinEdge} strokeWidth="0.5" strokeLinecap="round" opacity={palette.wrinkleOpacity} />
            )}
            {palette.sheenOpacity > 0 && (
              <ellipse
                data-eggplant-part="oil-sheen"
                cx={g.fleshSheen.cx}
                cy={g.fleshSheen.cy}
                rx={g.fleshSheen.rx}
                ry={g.fleshSheen.ry}
                transform={`rotate(-30 ${g.fleshSheen.cx} ${g.fleshSheen.cy})`}
                fill={palette.sheen}
                opacity={palette.sheenOpacity}
              />
            )}
          </g>
        );
      })}
    </svg>
  );
}
