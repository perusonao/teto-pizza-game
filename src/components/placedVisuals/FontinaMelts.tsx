/**
 * Topping Visuals 2.0 (Issue #824, Cycle 23 quattro-formaggi): placed fontina cheese as it rests
 * and melts on the pizza -- two overlapping irregular hand-cut supple butter-gold wedges/slabs with
 * delicate beveled thickness and subtle pin-dimples when raw, melting into a deeply scalloped, rimless
 * molten butter-gold cheese pool (harmonizing with CheesePoolCanvas mozzarella) with luminous creamy
 * domes, glossy butterfat sheen, and painterly golden-amber oven mottles during BAKE -> RESULT.
 *
 * PLACED-only drawing: the tray chip, drag preview, inventory, Shop, and Dex / recipe-card thumbnail
 * keep the existing selection representation (`surface="selection"`). `ingredients.ts` is untouched.
 * Self-contained, Style Lock V2 shaped: 64x64 viewBox, 1em (scaled via `--fontina-glyph-width` in
 * references and `--cheese-glyph-size` / `DOUGH_SCALED_GLYPHS` on PizzaStage), aria-hidden, no id /
 * defs / gradients.
 */
import {
  FONTINA_BAKE_PALETTE,
  FONTINA_MELT_POOL,
  FONTINA_RAW_SLICES,
  fontinaBakeState,
  type FontinaBakeState,
  type FontinaSlicePlacement,
} from "./fontinaMeltsData";

function RawSlice({ slice, bakeState }: { slice: FontinaSlicePlacement; bakeState: FontinaBakeState }) {
  const palette = FONTINA_BAKE_PALETTE[bakeState];
  const { tone } = slice;
  return (
    <g data-fontina-slice={slice.id}>
      {/* Tight grounding contact shadow */}
      <path
        data-fontina-part="contact-shadow"
        d={slice.outerD}
        transform="translate(0.7 1.25)"
        fill={palette.contactShadow}
        opacity={palette.contactShadowOpacity}
      />
      {/* Hand-cut angular-soft butter-gold cheese slab */}
      <path
        data-fontina-part="slice-body"
        d={slice.outerD}
        fill={palette.paste[tone]}
        stroke={palette.outline}
        strokeWidth={palette.outlineWidth}
        strokeOpacity={palette.outlineOpacity}
        strokeLinejoin="round"
      />
      {/* Lower thickness bevel giving cut-slab dimension */}
      <path data-fontina-part="slice-bevel" d={slice.bevelD} fill={palette.bevel[tone]} opacity="0.58" />
      {/* Creamy smooth interior top face */}
      <path data-fontina-part="slice-inner" d={slice.innerD} fill={palette.innerPaste[tone]} />
      {/* Subtle tiny Fontina pin-dimples */}
      {palette.pinEyeOpacity > 0 && (
        <g data-fontina-part="pin-eyes" fill={palette.pinEye} opacity={palette.pinEyeOpacity}>
          {slice.pinEyes.map((eye, idx) => (
            <ellipse
              key={idx}
              cx={eye.cx}
              cy={eye.cy}
              rx={eye.rx}
              ry={eye.ry}
              transform={`rotate(${eye.angle} ${eye.cx} ${eye.cy})`}
            />
          ))}
        </g>
      )}
      {/* Creamy butterfat top edge highlight */}
      <path
        data-fontina-part="highlight"
        d={slice.highlightD}
        fill="none"
        stroke={palette.highlight}
        strokeWidth="0.95"
        strokeLinecap="round"
        opacity={palette.highlightOpacity}
      />
    </g>
  );
}

function MeltedPool({ bakeState }: { bakeState: FontinaBakeState }) {
  const palette = FONTINA_BAKE_PALETTE[bakeState];
  return (
    <g data-fontina-pool={bakeState}>
      {/* Soft grounding shadow beneath molten lobes */}
      <path
        data-fontina-part="contact-shadow"
        d={FONTINA_MELT_POOL.outerD}
        transform="translate(0.6 1.25)"
        fill={palette.contactShadow}
        opacity={palette.contactShadowOpacity}
      />
      {/* Translucent rimless outer golden apron blending softly into the pizza */}
      <path
        data-fontina-part="melt-rim"
        d={FONTINA_MELT_POOL.outerD}
        fill={palette.meltApron}
        fillOpacity={palette.meltApronOpacity}
      />
      {/* Velvety molten butter-gold cheese body */}
      <path data-fontina-part="melt-body" d={FONTINA_MELT_POOL.bodyD} fill={palette.meltBody} />
      {/* Luminous creamy melted center dome */}
      <path data-fontina-part="melt-center" d={FONTINA_MELT_POOL.creamCenterD} fill={palette.meltCenter} opacity="0.86" />
      {/* Glossy melted butterfat sheen arcs */}
      <g
        data-fontina-part="highlight"
        fill="none"
        stroke={palette.highlight}
        strokeWidth="1.05"
        strokeLinecap="round"
        opacity={palette.highlightOpacity}
      >
        {FONTINA_MELT_POOL.sheenArcs.map((d, idx) => (
          <path key={idx} d={d} />
        ))}
      </g>
      {/* Painterly golden-amber toasted cheese mottles */}
      {palette.blisterOpacity > 0 && (
        <g data-fontina-part="toast-blisters" opacity={palette.blisterOpacity}>
          {FONTINA_MELT_POOL.blisters.map((b, idx) => (
            <g key={idx}>
              <path d={b.haloD} fill={palette.blisterFill} opacity="0.62" />
              <ellipse
                cx={b.coreCx}
                cy={b.coreCy}
                rx={b.coreRx}
                ry={b.coreRy}
                transform={`rotate(${b.angle} ${b.coreCx} ${b.coreCy})`}
                fill={palette.blisterCore}
                opacity="0.72"
              />
            </g>
          ))}
        </g>
      )}
    </g>
  );
}

export function FontinaMelts({ bakeHeat = 0 }: { bakeHeat?: number } = {}) {
  const bakeState = fontinaBakeState(bakeHeat);
  const palette = FONTINA_BAKE_PALETTE[bakeState];
  const isFused = bakeState === "melted" || bakeState === "charred";

  return (
    <svg
      className="ingredient-glyph ingredient-glyph--fontina-melts"
      data-ingredient-visual="fontina-melts"
      data-fontina-bake-state={bakeState}
      viewBox="0 0 64 64"
      width="1em"
      height="1em"
      style={{
        width: "var(--fontina-glyph-width, 1em)",
        height: "auto",
        transform: "rotate(var(--fontina-rotation, 0deg))",
      }}
      aria-hidden="true"
      focusable="false"
    >
      {isFused ? (
        <MeltedPool bakeState={bakeState} />
      ) : (
        <>
          {palette.meltApronOpacity > 0 && (
            <path
              data-fontina-part="warming-apron"
              d={FONTINA_MELT_POOL.bodyD}
              fill={palette.meltApron}
              opacity={palette.meltApronOpacity}
            />
          )}
          {FONTINA_RAW_SLICES.map((slice) => (
            <RawSlice key={slice.id} slice={slice} bakeState={bakeState} />
          ))}
        </>
      )}
    </svg>
  );
}
