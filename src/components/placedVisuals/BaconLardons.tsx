/**
 * Topping Visuals 2.0 (Issue #824, Cycle 37 flammkuchen): placed bacon on the tarte flambée -- a loose
 * scatter of smoked bacon lardons (short batons about 2-3 cm long and 5-8 mm thick), as the Alsatian
 * tart is made, instead of the long wavy tanzaku strips. Each baton shows the slab's layers along its
 * length (a rosy cured lean band and a creamy fat band, faint grain in the lean) over a darker cut side
 * for thickness. With bake heat the fat turns translucent golden and renders onto the sauce, the lean
 * darkens and the edges crisp and brown. Only this recipe uses it (`usesBaconLardons`); every other
 * recipe keeps the bacon strips of Cycles 4 / 17 (`BaconStrips`).
 *
 * PLACED-only drawing: the tray chip, drag preview, inventory, Shop, and Dex / recipe-card thumbnail keep
 * the `bacon-rashers` selection icon. Keeps `data-ingredient-visual="bacon-strips"` (the placed bacon's
 * key) so stage lookups still match, and marks the art with `data-bacon-lardons` / `data-bacon-bake-state`.
 *
 * Self-contained, Style Lock V2 shaped: 64x64 viewBox, 1em (scaled via `--bacon-glyph-width` in
 * references and `DOUGH_SCALED_GLYPHS` on PizzaStage, rotated by `--bacon-rotation`), aria-hidden,
 * no id / defs / gradients.
 */
import {
  BACON_LARDONS,
  BACON_LARDON_PALETTE,
  BACON_LARDON_SIDE_DEPTH,
  baconLardonBakeState,
  lardonPath,
  leanBand,
  type BaconLardonBakeState,
  type BaconLardonPlacement,
} from "./baconLardonsData";

const round = (n: number): number => Math.round(n * 1000) / 1000;

function Lardon({ lardon, bakeState }: { lardon: BaconLardonPlacement; bakeState: BaconLardonBakeState }) {
  const p = BACON_LARDON_PALETTE[bakeState];
  const outline = lardonPath(lardon.length, lardon.width, lardon.bend, lardon.slant);
  const lean = leanBand(lardon);
  const leanD = lardonPath(lardon.length, lardon.width, lardon.bend, lardon.slant, lean.top, lean.bottom);
  const leanMid = (lean.top + lean.bottom) / 2;
  const fatMid = lardon.leanSide === "top" ? (lean.bottom + lardon.width / 2) / 2 : (lean.top - lardon.width / 2) / 2;
  const a = (lardon.length / 2) * 0.72;
  const grainD = `M ${round(-a)} ${round(leanMid + lardon.bend * 0.6)} Q 0 ${round(leanMid + lardon.bend * 1.4)} ${round(a)} ${round(leanMid + lardon.bend * 0.6)}`;
  // A thin streak of fat through the lean and a fleck of lean in the fat, placed differently on each baton.
  const phase = (lardon.id.charCodeAt(0) % 3) - 1;
  const leanEdge = lardon.leanSide === "top" ? lean.bottom - (lean.bottom - lean.top) * 0.3 : lean.top + (lean.bottom - lean.top) * 0.3;
  const marbleD = `M ${round(a * (phase * 0.4 - 0.45))} ${round(leanEdge + lardon.bend * 0.7)} Q ${round(a * phase * 0.4)} ${round(leanEdge + lardon.bend * 1.1)} ${round(a * (phase * 0.4 + 0.5))} ${round(leanEdge + lardon.bend * 0.7)}`;
  const fleckD = `M ${round(a * (0.35 - phase * 0.45))} ${round(fatMid + lardon.bend * 0.8)} l ${round(a * 0.22)} 0`;
  const glossD = `M ${round(-a * 0.7)} ${round(fatMid + lardon.bend * 0.6)} Q ${round(-a * 0.1)} ${round(fatMid + lardon.bend * 1.2)} ${round(a * 0.45)} ${round(fatMid + lardon.bend * 0.7)}`;
  const at = (dx: number, dy: number) =>
    `translate(${round(lardon.cx + dx)} ${round(lardon.cy + dy)}) rotate(${lardon.angle}) scale(${round(p.shrink)})`;
  return (
    <g data-bacon-lardon={lardon.id}>
      {p.renderedFatOpacity > 0 && (
        <path
          data-bacon-part="rendered-fat"
          d={outline}
          transform={`${at(0, 0.6)} scale(1.22 1.6)`}
          fill={p.renderedFat}
          opacity={p.renderedFatOpacity}
        />
      )}
      <path d={outline} transform={at(0.6, BACON_LARDON_SIDE_DEPTH + 0.7)} fill={p.shadow} opacity={p.shadowOpacity} />
      <path data-bacon-part="side" d={outline} transform={at(0, BACON_LARDON_SIDE_DEPTH)} fill={p.side} />
      <g transform={at(0, 0)}>
        <path data-bacon-part="fat" d={outline} fill={p.fat} fillOpacity={p.fatOpacity} />
        <path data-bacon-part="lean" d={leanD} fill={p.lean} />
        <path d={grainD} fill="none" stroke={p.grain} strokeWidth="0.55" strokeLinecap="round" opacity="0.45" />
        <path data-bacon-part="marbling" d={marbleD} fill="none" stroke={p.fat} strokeWidth="0.7" strokeLinecap="round" opacity="0.6" />
        <path d={fleckD} fill="none" stroke={p.lean} strokeWidth="0.6" strokeLinecap="round" opacity="0.4" />
        <path data-bacon-part="gloss" d={glossD} fill="none" stroke={p.gloss} strokeWidth="0.8" strokeLinecap="round" opacity={p.glossOpacity} />
        {p.crispOpacity > 0 && (
          <path data-bacon-part="crisp" d={outline} fill="none" stroke={p.crisp} strokeWidth="0.85" strokeLinejoin="round" opacity={p.crispOpacity} />
        )}
        <path data-bacon-part="outline" d={outline} fill="none" stroke={p.outline} strokeWidth="0.55" strokeLinejoin="round" opacity="0.5" />
      </g>
    </g>
  );
}

export function BaconLardons({ bakeHeat = 0 }: { bakeHeat?: number } = {}) {
  const bakeState = baconLardonBakeState(bakeHeat);
  return (
    <svg
      className="ingredient-glyph ingredient-glyph--bacon-lardons"
      data-ingredient-visual="bacon-strips"
      data-bacon-lardons="true"
      data-bacon-bake-state={bakeState}
      viewBox="0 0 64 64"
      width="1em"
      height="1em"
      style={{
        width: "var(--bacon-glyph-width, 1em)",
        height: "auto",
        transform: "rotate(var(--bacon-rotation, 0deg))",
      }}
      aria-hidden="true"
      focusable="false"
    >
      {BACON_LARDONS.map((lardon) => (
        <Lardon key={lardon.id} lardon={lardon} bakeState={bakeState} />
      ))}
    </svg>
  );
}
