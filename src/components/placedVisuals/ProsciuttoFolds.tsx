/**
 * Topping Visuals 2.0 (Issue #824, Cycle 35 prosciutto-funghi): the placed prosciutto crudo -- one paper-thin slice of dry-cured ham draped in three soft folds along an S-shaped
 * spine: a deep rose lean, lighter and translucent at its thin edges, a creamy fat ribbon along the outside of each fold, pale marbling streaks, faint muscle seams and shadowed creases
 * where the slice turns under; in the oven the fat turns translucent and glossy, the lean deepens to brick red, the thin edges crisp, brown and curl, and charred, the tips blacken.
 * It replaces the pink-swirl fish-cake emoji (🍥) the ingredient showed on the pizza.
 *
 * PLACED-only drawing: the tray chip, drag preview, inventory, Shop and Dex thumbnail keep the selection art (`surface="selection"`); `ingredients.ts` is untouched.
 * Prosciutto has no catalogue `pieceVisual`, so the placed art carries its own `data-ingredient-visual="prosciutto-folds"` and `data-prosciutto-placed`.
 * Self-contained, Style Lock V2 shaped: 64x64 viewBox, 1em (scaled via `--prosciutto-glyph-width` in references and the font size / `DOUGH_SCALED_GLYPHS` on PizzaStage),
 * aria-hidden, no id / defs / gradients.
 */
import {
  PROSCIUTTO_FOLDS,
  PROSCIUTTO_FOLD_GEOMETRIES,
  PROSCIUTTO_PALETTE,
  PROSCIUTTO_SHRINK,
  prosciuttoBakeState,
} from "./prosciuttoFoldsData";

export function ProsciuttoFolds({ bakeHeat = 0 }: { bakeHeat?: number } = {}) {
  const bakeState = prosciuttoBakeState(bakeHeat);
  const palette = PROSCIUTTO_PALETTE[bakeState];
  const shrink = PROSCIUTTO_SHRINK[bakeState];
  const browned = palette.crispOpacity > 0;
  return (
    <svg
      className="ingredient-glyph ingredient-glyph--prosciutto-folds"
      data-ingredient-visual="prosciutto-folds"
      data-prosciutto-placed="true"
      data-prosciutto-bake-state={bakeState}
      viewBox="0 0 64 64"
      width="1em"
      height="1em"
      style={{
        width: "var(--prosciutto-glyph-width, 1em)",
        height: "auto",
        transform: "rotate(var(--prosciutto-rotation, 0deg))",
      }}
      aria-hidden="true"
      focusable="false"
    >
      <g data-prosciutto-part="slice" transform={shrink === 1 ? undefined : `translate(32 32) scale(${shrink}) translate(-32 -32)`}>
        {PROSCIUTTO_FOLDS.map((fold) => {
          const g = PROSCIUTTO_FOLD_GEOMETRIES[fold.id];
          return (
            <g key={fold.id} data-prosciutto-fold={fold.id} transform={`translate(${fold.cx} ${fold.cy}) rotate(${fold.angle})`}>
              <path data-prosciutto-part="contact-shadow" d={g.outlineD} transform="translate(0.8 1.6)" fill={palette.contactShadow} opacity={palette.contactShadowOpacity} />
              <path data-prosciutto-part="lean" d={g.outlineD} fill={palette.lean[fold.tone]} stroke={palette.leanEdge} strokeWidth="0.6" strokeLinejoin="round" />
              <path
                data-prosciutto-part="translucent-edge"
                d={g.translucentEdgeD}
                fill="none"
                stroke={palette.translucentEdge}
                strokeWidth="1.3"
                strokeLinejoin="round"
                opacity={palette.translucentEdgeOpacity}
              />
              <path data-prosciutto-part="pleats" d={g.pleatD} fill="none" stroke={palette.pleat} strokeWidth="2.2" strokeLinecap="round" opacity="0.22" />
              <path data-prosciutto-part="marbling" d={g.marblingD} fill="none" stroke={palette.marbling} strokeWidth="0.7" strokeLinecap="round" opacity={palette.marblingOpacity} />
              <path data-prosciutto-part="seams" d={g.seamD} fill="none" stroke={palette.seam} strokeWidth="0.6" strokeLinecap="round" opacity="0.6" />
              <path data-prosciutto-part="fat" d={g.fatD} fill={palette.fat} opacity={palette.fatOpacity} />
              <path data-prosciutto-part="fat-edge" d={g.fatEdgeD} fill="none" stroke={palette.fatEdge} strokeWidth="0.7" strokeLinecap="round" opacity="0.8" />
              <path data-prosciutto-part="crease" d={g.creaseD} fill="none" stroke={palette.crease} strokeWidth="1.6" strokeLinecap="round" opacity={palette.creaseOpacity} />
              {browned && (
                <>
                  <path
                    data-prosciutto-part="crisp-edge"
                    d={g.crispEdgeD}
                    fill="none"
                    stroke={palette.crisp}
                    strokeWidth="1.4"
                    strokeDasharray="7 2.5 3 4"
                    strokeLinecap="round"
                    opacity={palette.crispOpacity}
                  />
                  <path data-prosciutto-part="curled-edges" d={g.curlD} fill="none" stroke={palette.crisp} strokeWidth="1.1" strokeLinecap="round" opacity={palette.crispOpacity} />
                  <g data-prosciutto-part="browned-spots" fill={palette.char} opacity={palette.charOpacity}>
                    {g.spots.map((s, i) => (
                      <circle key={i} cx={s.cx} cy={s.cy} r={s.r} />
                    ))}
                  </g>
                </>
              )}
              <path data-prosciutto-part="gloss" d={g.glossD} fill="none" stroke={palette.gloss} strokeWidth="1.2" strokeLinecap="round" opacity={palette.glossOpacity} />
            </g>
          );
        })}
      </g>
    </svg>
  );
}
