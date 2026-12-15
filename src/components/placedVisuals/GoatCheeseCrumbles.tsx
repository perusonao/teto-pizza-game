/**
 * Topping Visuals 2.0 (Issue #824, Cycle 55 california-style-pizza): the placed goat cheese -- a loose hand-crumbled pile of chalk-white chevre lumps and fine crumbs that
 * soften and go golden in spots in the oven. It replaces the generic 20x20 px single-colour disc (white ring, no shape) on the pizza surface.
 *
 * PLACED-only drawing: the tray chip, drag preview, inventory, Shop and Dex thumbnail keep their selection representation (`surface="selection"`); `ingredients.ts` is untouched.
 * Self-contained, Style Lock V2 shaped: 64x64 viewBox, 1em (scaled via `--goat-cheese-glyph-width` in references and `--cheese-glyph-size` / `DOUGH_SCALED_GLYPHS` on PizzaStage),
 * aria-hidden, no id / defs / gradients.
 */
import {
  GOAT_CHEESE_PALETTE,
  GOAT_CRUMBLES,
  GOAT_FINE_CRUMBS,
  GOAT_HIGHLIGHT_LUMPS,
  GOAT_PORES,
  GOAT_TOAST,
  goatCheeseBakeState,
} from "./goatCheeseCrumblesData";

export function GoatCheeseCrumbles({ bakeHeat = 0 }: { bakeHeat?: number } = {}) {
  const bakeState = goatCheeseBakeState(bakeHeat);
  const p = GOAT_CHEESE_PALETTE[bakeState];
  return (
    <svg
      className="ingredient-glyph ingredient-glyph--goat-cheese-crumbles"
      data-ingredient-visual="goat-cheese-crumbles"
      data-goat-cheese-placed="true"
      data-goat-cheese-bake-state={bakeState}
      viewBox="0 0 64 64"
      width="1em"
      height="1em"
      style={{
        width: "var(--goat-cheese-glyph-width, 1em)",
        height: "auto",
        transform: "rotate(var(--goat-cheese-rotation, 0deg))",
      }}
      aria-hidden="true"
      focusable="false"
    >
      {GOAT_CRUMBLES.map((c) => (
        <path key={`s-${c.id}`} data-goat-part="contact-shadow" d={c.d} transform="translate(0.7 1.5)" fill={p.contactShadow} opacity={p.contactShadowOpacity} />
      ))}
      {GOAT_FINE_CRUMBS.map((c, i) => (
        <path key={`f-${i}`} data-goat-part="fine-crumb" d={c.d} fill={p.body} stroke={p.rim} strokeWidth="0.6" strokeOpacity={p.rimOpacity} strokeLinejoin="round" />
      ))}
      {GOAT_CRUMBLES.map((c) => (
        <g key={c.id} data-goat-crumble={c.id}>
          <path data-goat-part="crumble-shade" d={c.shadeD} fill={p.shade} opacity="0.55" />
          <path data-goat-part="crumble" d={c.d} fill={p.body} stroke={p.rim} strokeWidth="0.9" strokeOpacity={p.rimOpacity} strokeLinejoin="round" />
          {GOAT_PORES.map((pore, i) => (
            <circle key={i} data-goat-part="pore" cx={Math.round((c.cx + pore.fx * c.rx) * 10) / 10} cy={Math.round((c.cy + pore.fy * c.ry) * 10) / 10} r={pore.r} fill={p.pore} opacity={p.poreOpacity} />
          ))}
          {GOAT_HIGHLIGHT_LUMPS.includes(c.id) && (
            <path
              data-goat-part="highlight"
              d={`M${Math.round((c.cx - c.rx * 0.62) * 10) / 10} ${Math.round((c.cy - c.ry * 0.18) * 10) / 10} C${Math.round((c.cx - c.rx * 0.5) * 10) / 10} ${Math.round((c.cy - c.ry * 0.62) * 10) / 10} ${Math.round((c.cx - c.rx * 0.2) * 10) / 10} ${Math.round((c.cy - c.ry * 0.78) * 10) / 10} ${Math.round((c.cx + c.rx * 0.1) * 10) / 10} ${Math.round((c.cy - c.ry * 0.8) * 10) / 10}`}
              fill="none"
              stroke={p.highlight}
              strokeWidth="1.4"
              strokeLinecap="round"
              opacity={p.highlightOpacity}
            />
          )}
        </g>
      ))}
      {p.toastOpacity > 0 &&
        GOAT_TOAST.map((t) => {
          const c = GOAT_CRUMBLES.find((x) => x.id === t.crumbleId)!;
          return (
            <ellipse
              key={t.crumbleId}
              data-goat-part="toast-spot"
              cx={Math.round((c.cx + t.fx * c.rx) * 10) / 10}
              cy={Math.round((c.cy + t.fy * c.ry) * 10) / 10}
              rx={Math.round(c.rx * t.s * 10) / 10}
              ry={Math.round(c.ry * t.s * 10) / 10}
              fill={p.toast}
              opacity={p.toastOpacity}
            />
          );
        })}
    </svg>
  );
}
