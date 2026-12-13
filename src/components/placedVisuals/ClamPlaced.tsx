/**
 * Topping Visuals 2.0 (Issue #824, Cycle 30 vongole): placed clams as they lie on the pizza -- two
 * asari opened and set in the half shell, cup-up: a patterned brown rim, a glossy white inside
 * stained violet at the edge, and the plump clam (ivory mantle, frilled edge, tan-orange foot) turning
 * from translucent grey-beige (raw) to opaque ivory and orange (cooked) with bake heat. Replaces the
 * closed `clam-valve` selection icon that was drawn on the pizza at the default glyph size (~11% of
 * the dough).
 *
 * PLACED-only drawing: the tray chip, drag preview, inventory, Shop, and Dex / recipe-card thumbnail
 * keep the closed `clam-valve` selection icon (`IngredientGlyph.tsx` / `ingredients.ts` untouched).
 * Keeps `data-ingredient-visual="clam-valve"` (the catalogue `pieceVisual`, same contract as
 * `ShrimpPlaced` / `FreshTomatoSlices`) so stage lookups by `pieceVisual` still match, and marks the
 * placed art with `data-clam-placed` / `data-clam-state`.
 *
 * Self-contained, Style Lock V2 shaped: 64x64 viewBox, 1em (scaled via `--clam-glyph-width` in
 * references and `DOUGH_SCALED_GLYPHS` on PizzaStage), aria-hidden, no id / defs / gradients.
 */
import {
  CLAM_HINGE_D,
  CLAM_MEAT,
  CLAM_NACRE_CORE,
  CLAM_NACRE_SCALE,
  CLAM_PALETTE,
  CLAM_PLACEMENTS,
  CLAM_RIM_DASH,
  CLAM_VALVE_D,
  clamBakeState,
  type ClamBakeState,
  type ClamPlacement,
} from "./clamPlacedData";

function HalfShell({ clam, bakeState }: { clam: ClamPlacement; bakeState: ClamBakeState }) {
  const p = CLAM_PALETTE[bakeState];
  const m = CLAM_MEAT;
  return (
    <g data-clam={clam.id} transform={`translate(${clam.cx} ${clam.cy}) rotate(${clam.angle}) scale(${clam.scale})`}>
      <path d={CLAM_VALVE_D} transform="translate(0.8 1.5)" fill={p.shadow} opacity={p.shadowOpacity} />
      <path data-clam-part="shell" d={CLAM_VALVE_D} fill={p.shellOuter} stroke={p.shellOutline} strokeWidth="0.7" strokeLinejoin="round" />
      <path d={CLAM_VALVE_D} fill="none" stroke={p.shellPattern} strokeWidth="0.9" strokeDasharray={CLAM_RIM_DASH} opacity="0.55" transform="scale(0.93)" />
      <path data-clam-part="nacre-stain" d={CLAM_VALVE_D} fill={p.nacreStain} transform={`scale(${CLAM_NACRE_SCALE})`} />
      <path
        data-clam-part="nacre"
        d={CLAM_VALVE_D}
        fill={p.nacre}
        transform={`translate(${CLAM_NACRE_CORE.dx} ${CLAM_NACRE_CORE.dy}) scale(${CLAM_NACRE_CORE.scale})`}
      />
      <path data-clam-part="hinge" d={CLAM_HINGE_D} fill="none" stroke={p.shellPattern} strokeWidth="1.4" strokeLinecap="round" opacity="0.8" />
      <g data-clam-part="meat" transform={`scale(${p.meatScale})`}>
        <path data-clam-part="mantle" d={m.mantleD} fill={p.mantle} fillOpacity={p.mantleOpacity} stroke={p.fringe} strokeWidth="0.6" strokeOpacity="0.6" />
        <path data-clam-part="fringe" d={m.fringeD} fill="none" stroke={p.fringe} strokeWidth="1.3" strokeLinecap="round" strokeDasharray="1.2 0.6" />
        <path d={m.innerFringeD} fill="none" stroke={p.fringe} strokeWidth="0.7" strokeLinecap="round" strokeDasharray="0.9 0.7" opacity="0.6" />
        <path data-clam-part="foot" d={m.footD} fill={p.foot} />
        <path d={m.siphonD} fill={p.siphon} />
        {p.singeOpacity > 0 && (
          <path data-clam-part="singe" d={m.mantleD} fill="none" stroke={p.singe} strokeWidth="1.6" opacity={p.singeOpacity} />
        )}
        <path d={m.glossD} fill="none" stroke={p.gloss} strokeWidth="1.5" strokeLinecap="round" opacity={p.glossOpacity} />
      </g>
    </g>
  );
}

export function ClamPlaced({ bakeHeat = 0 }: { bakeHeat?: number } = {}) {
  const bakeState = clamBakeState(bakeHeat);
  return (
    <svg
      className="ingredient-glyph ingredient-glyph--clam-placed"
      data-ingredient-visual="clam-valve"
      data-clam-placed="true"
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
      {CLAM_PLACEMENTS.map((clam) => (
        <HalfShell key={clam.id} clam={clam} bakeState={bakeState} />
      ))}
    </svg>
  );
}
