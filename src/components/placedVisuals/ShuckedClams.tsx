/**
 * Topping Visuals 2.0 (Issue #824, Cycle 32 new-haven-apizza): placed clams on the New Haven white
 * clam pie -- freshly shucked littleneck meat lying on the pie out of the shell, as the pie is made in
 * New Haven: three plump meats (ivory mantle, wavy darker lip, pink-orange foot, cream adductor knobs) and two chopped bits per piece, in a thin wet sheen, firming from translucent
 * grey-beige (raw) to opaque ivory and orange (cooked) with bake heat. Only this recipe uses it
 * (`usesShuckedClams`); every other recipe keeps the half-shell clams of Cycle 30 (`ClamPlaced`).
 *
 * PLACED-only drawing: the tray chip, drag preview, inventory, Shop, and Dex / recipe-card thumbnail
 * keep the closed `clam-valve` selection icon. Keeps `data-ingredient-visual="clam-valve"` (the
 * catalogue `pieceVisual`) so stage lookups by `pieceVisual` still match, and marks the art with
 * `data-clam-shucked` / `data-clam-state`.
 *
 * Self-contained, Style Lock V2 shaped: 64x64 viewBox, 1em (scaled via `--clam-glyph-width` in
 * references and `DOUGH_SCALED_GLYPHS` on PizzaStage, rotated by `--clam-rotation`), aria-hidden,
 * no id / defs / gradients.
 */
import {
  SHUCKED_CLAM_BIT,
  SHUCKED_CLAM_MEAT,
  SHUCKED_CLAM_PALETTE,
  SHUCKED_CLAM_PLACEMENTS,
  shuckedClamBakeState,
  type ShuckedClamBakeState,
  type ShuckedClamPlacement,
} from "./shuckedClamData";

function placementTransform(placement: ShuckedClamPlacement, meatScale: number): string {
  const k = placement.scale * meatScale;
  return `translate(${placement.cx} ${placement.cy}) rotate(${placement.angle}) scale(${round(k * placement.stretch[0])} ${round(k * placement.stretch[1])})`;
}

const round = (n: number): number => Math.round(n * 1000) / 1000;

function Meat({ placement, bakeState }: { placement: ShuckedClamPlacement; bakeState: ShuckedClamBakeState }) {
  const p = SHUCKED_CLAM_PALETTE[bakeState];
  const m = SHUCKED_CLAM_MEAT;
  return (
    <g data-clam-meat={placement.id} transform={placementTransform(placement, p.meatScale)}>
      <path data-clam-part="juice" d={m.mantleD} transform="scale(1.2 1.26)" fill={p.juice} opacity={p.juiceOpacity} />
      <path d={m.mantleD} transform="translate(0.5 1)" fill={p.shadow} opacity={p.shadowOpacity} />
      <path data-clam-part="mantle" d={m.mantleD} fill={p.mantle} fillOpacity={p.mantleOpacity} />
      <path data-clam-part="frill" d={m.frillD} fill="none" stroke={p.frill} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" opacity="0.6" />
      <path d={m.innerFrillD} fill="none" stroke={p.frill} strokeWidth="0.8" strokeLinecap="round" opacity="0.35" />
      {m.adductors.map((a, index) => (
        <ellipse key={index} data-clam-part="adductor" cx={a.cx} cy={a.cy} rx={a.rx} ry={a.ry} fill={p.adductor} opacity="0.8" />
      ))}
      <path data-clam-part="foot" d={m.footD} fill={p.foot} />
      <path d={m.footFoldD} fill="none" stroke={p.footFold} strokeWidth="1.2" strokeLinecap="round" opacity="0.8" />
      {p.singeOpacity > 0 && <path data-clam-part="singe" d={m.mantleD} fill="none" stroke={p.singe} strokeWidth="1.4" opacity={p.singeOpacity} />}
      <path d={m.glossD} fill="none" stroke={p.gloss} strokeWidth="1.3" strokeLinecap="round" opacity={p.glossOpacity} />
    </g>
  );
}

function Bit({ placement, bakeState }: { placement: ShuckedClamPlacement; bakeState: ShuckedClamBakeState }) {
  const p = SHUCKED_CLAM_PALETTE[bakeState];
  return (
    <g data-clam-bit={placement.id} transform={placementTransform(placement, p.meatScale)}>
      <path d={SHUCKED_CLAM_BIT.bodyD} transform="translate(0.4 0.7)" fill={p.shadow} opacity={p.shadowOpacity} />
      <path data-clam-part="mantle" d={SHUCKED_CLAM_BIT.bodyD} fill={p.mantle} fillOpacity={p.mantleOpacity} />
      <path d={SHUCKED_CLAM_BIT.lipD} fill="none" stroke={p.frill} strokeWidth="1" strokeLinecap="round" opacity="0.55" />
      <path data-clam-part="foot" d={SHUCKED_CLAM_BIT.footD} fill={p.foot} />
      {p.singeOpacity > 0 && <path d={SHUCKED_CLAM_BIT.bodyD} fill="none" stroke={p.singe} strokeWidth="0.9" opacity={p.singeOpacity} />}
    </g>
  );
}

export function ShuckedClams({ bakeHeat = 0 }: { bakeHeat?: number } = {}) {
  const bakeState = shuckedClamBakeState(bakeHeat);
  return (
    <svg
      className="ingredient-glyph ingredient-glyph--clam-shucked"
      data-ingredient-visual="clam-valve"
      data-clam-shucked="true"
      data-clam-state={bakeState}
      viewBox="0 0 64 64"
      width="1em"
      height="1em"
      style={{
        width: "var(--clam-glyph-width, 1em)",
        height: "auto",
        transform: "rotate(var(--clam-rotation, 0deg))",
      }}
      aria-hidden="true"
      focusable="false"
    >
      {SHUCKED_CLAM_PLACEMENTS.map((placement) =>
        placement.kind === "meat" ? (
          <Meat key={placement.id} placement={placement} bakeState={bakeState} />
        ) : (
          <Bit key={placement.id} placement={placement} bakeState={bakeState} />
        ),
      )}
    </svg>
  );
}
