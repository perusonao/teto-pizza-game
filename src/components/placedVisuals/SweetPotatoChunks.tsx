/**
 * Topping Visuals 2.0 (Issue #824, Cycle 58 new-zealand-lamb-pizza): the placed sweet potato (さつまいも) -- a loose tumble of four roasted chunks, each about 2.2 cm across:
 * a golden-orange flesh, a thin purple-red skin left along one side, fine fibrous veins and a soft sheen; in the oven the flesh deepens to amber, caramel spots and a darker roasted
 * edge appear and, charred, the chunks blacken and shrink a little. It replaces the whole-tuber emoji (🍠) the ingredient showed on the pizza.
 *
 * PLACED-only drawing: the tray chip, drag preview, inventory, Shop and Dex thumbnail keep the selection art (`surface="selection"`, the emoji); `ingredients.ts` is untouched.
 * Sweet potato has no catalogue `pieceVisual`, so the placed art carries its own `data-ingredient-visual="sweet-potato-chunks"` and `data-sweet-potato-placed`.
 * Self-contained, Style Lock V2 shaped: 64x64 viewBox, 1em (scaled via `--sweet-potato-glyph-width` in references and the font size / `DOUGH_SCALED_GLYPHS` on PizzaStage),
 * aria-hidden, no id / defs / gradients.
 */
import {
  SWEET_POTATO_CHUNKS,
  SWEET_POTATO_GEOMETRIES,
  SWEET_POTATO_PALETTE,
  SWEET_POTATO_SHRINK,
  sweetPotatoBakeState,
} from "./sweetPotatoChunksData";

export function SweetPotatoChunks({ bakeHeat = 0 }: { bakeHeat?: number } = {}) {
  const bakeState = sweetPotatoBakeState(bakeHeat);
  const p = SWEET_POTATO_PALETTE[bakeState];
  const shrink = SWEET_POTATO_SHRINK[bakeState];
  const roasted = p.toastOpacity > 0;
  return (
    <svg
      className="ingredient-glyph ingredient-glyph--sweet-potato-chunks"
      data-ingredient-visual="sweet-potato-chunks"
      data-sweet-potato-placed="true"
      data-sweet-potato-bake-state={bakeState}
      viewBox="0 0 64 64"
      width="1em"
      height="1em"
      style={{
        width: "var(--sweet-potato-glyph-width, 1em)",
        height: "auto",
        transform: "rotate(var(--sweet-potato-rotation, 0deg))",
      }}
      aria-hidden="true"
      focusable="false"
    >
      {SWEET_POTATO_CHUNKS.map((chunk) => {
        const g = SWEET_POTATO_GEOMETRIES[chunk.id];
        return (
          <g
            key={chunk.id}
            data-sweet-potato-chunk={chunk.id}
            transform={`translate(${chunk.cx} ${chunk.cy}) rotate(${chunk.angle})${shrink === 1 ? "" : ` scale(${shrink})`}`}
          >
            <path data-sweet-potato-part="contact-shadow" d={g.outlineD} transform="translate(0.7 1.6)" fill={p.contactShadow} opacity={p.contactShadowOpacity} />
            <path data-sweet-potato-part="flesh" d={g.outlineD} fill={p.flesh} stroke={p.edge} strokeWidth="0.6" strokeLinejoin="round" />
            <path data-sweet-potato-part="skin" d={g.skinD} fill="none" stroke={p.skin} strokeWidth="1.6" strokeLinecap="round" />
            <path data-sweet-potato-part="veins" d={g.veinsD} fill="none" stroke={p.vein} strokeWidth="0.5" strokeLinecap="round" opacity={p.veinOpacity} />
            {roasted && (
              <>
                <path data-sweet-potato-part="toast" d={g.toastD} fill="none" stroke={p.toast} strokeWidth="1.1" strokeLinecap="round" opacity={p.toastOpacity} />
                <g data-sweet-potato-part="caramel-spots" fill={p.spot} opacity={p.spotOpacity}>
                  {g.spots.map((s, i) => (
                    <circle key={i} cx={s.cx} cy={s.cy} r={s.r} />
                  ))}
                </g>
              </>
            )}
            <path data-sweet-potato-part="gloss" d={g.glossD} fill="none" stroke={p.gloss} strokeWidth="1" strokeLinecap="round" opacity={p.glossOpacity} />
          </g>
        );
      })}
    </svg>
  );
}
