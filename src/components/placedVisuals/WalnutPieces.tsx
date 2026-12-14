/**
 * Topping Visuals 2.0 (Issue #824, Cycle 52 pesto-noci-pizza): the placed walnut (くるみ) -- a loose pinch of three hand-broken walnut
 * pieces (a half kernel with two lobes and a centre groove, a broken quarter and a small chunk) in pale cream-tan flesh with a thin papery skin edge,
 * folded wrinkles, a pale sheen and close contact shadows; in the oven the flesh toasts to honey, then golden walnut brown, then scorched, and the
 * pieces shrink a little. It replaces the selection icon (`WalnutGlyph`: one fat kernel, a heavy outline and a floating second piece, fixed 0 degrees) on the pizza.
 *
 * PLACED-only drawing: the tray chip, drag preview, inventory, Shop and Dex thumbnail keep the `walnut-kernel` selection icon (`surface="selection"`);
 * `ingredients.ts`, `IngredientGlyph.tsx` and `WalnutGlyph` are untouched.
 * Keeps `data-ingredient-visual="walnut-kernel"` (the catalogue `pieceVisual`, same contract as `BeefChunks` / `CaperBuds`) so stage lookups by `pieceVisual` still find the piece;
 * the placed art is told apart by its class and `data-walnut-placed`.
 * Self-contained, Style Lock V2 shaped: 64x64 viewBox, 1em (scaled via `--walnut-glyph-width` in references and `DOUGH_SCALED_GLYPHS` on PizzaStage),
 * aria-hidden, no id / defs / gradients.
 */
import { WALNUT_PALETTE, WALNUT_PIECE_GEOMETRIES, WALNUT_PIECE_PLACEMENTS, walnutBakeState } from "./walnutPiecesData";

export function WalnutPieces({ bakeHeat = 0 }: { bakeHeat?: number } = {}) {
  const bakeState = walnutBakeState(bakeHeat);
  const palette = WALNUT_PALETTE[bakeState];
  const shrink = palette.heatShrink;
  return (
    <svg
      className="ingredient-glyph ingredient-glyph--walnut-pieces"
      data-ingredient-visual="walnut-kernel"
      data-walnut-placed="true"
      data-walnut-bake-state={bakeState}
      viewBox="0 0 64 64"
      width="1em"
      height="1em"
      style={{
        width: "var(--walnut-glyph-width, 1em)",
        height: "auto",
        transform: "rotate(var(--walnut-rotation, 0deg))",
      }}
      aria-hidden="true"
      focusable="false"
    >
      <g data-walnut-part="scatter" transform={shrink === 1 ? undefined : `translate(32 32) scale(${shrink}) translate(-32 -32)`}>
        {WALNUT_PIECE_PLACEMENTS.map((piece) => {
          const g = WALNUT_PIECE_GEOMETRIES[piece.variant];
          return (
            <g key={piece.id} data-walnut-piece={piece.variant} transform={`translate(${piece.cx} ${piece.cy}) rotate(${piece.angle}) scale(${piece.scale})`}>
              <path data-walnut-part="contact-shadow" d={g.outerD} transform="translate(0.5 1.1)" fill={palette.contactShadow} opacity={palette.contactShadowOpacity} />
              <path data-walnut-part="body" d={g.outerD} fill={palette.flesh} stroke={palette.skin} strokeWidth="0.7" strokeLinejoin="round" />
              <path data-walnut-part="highlight" d={g.highlightD} fill={palette.highlight} opacity={palette.highlightOpacity} />
              <path data-walnut-part="folds" d={g.foldsD} fill="none" stroke={palette.fold} strokeWidth="0.6" strokeLinecap="round" opacity={palette.foldOpacity} />
              {palette.toastOpacity > 0 && (
                <path data-walnut-part="toast" d={g.toastD} fill="none" stroke={palette.toast} strokeWidth="1.3" strokeLinecap="round" opacity={palette.toastOpacity} />
              )}
            </g>
          );
        })}
      </g>
    </svg>
  );
}
