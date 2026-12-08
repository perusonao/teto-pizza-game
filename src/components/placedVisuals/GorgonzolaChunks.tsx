/**
 * Topping Visuals 2.0 (Issue #824, Cycle 23 quattro-formaggi): placed gorgonzola cheese as it rests
 * and melts on the pizza -- three hand-crumbled irregular ivory-cream chunks with organic mottled
 * Penicillium blue-green clouds and fine teal specks when raw, slumping and fusing into a deeply
 * organic multi-lobed melted creamy pool (harmonizing with CheesePoolCanvas mozzarella) with diffused
 * slate-teal marbling, soft butterfat sheen, and delicate golden toasted freckles during BAKE -> RESULT.
 *
 * PLACED-only drawing: the tray chip, drag preview, inventory, Shop, and Dex / recipe-card thumbnail
 * keep the existing selection representation (`surface="selection"`). `ingredients.ts` is untouched.
 * Self-contained, Style Lock V2 shaped: 64x64 viewBox, 1em (scaled via `--gorgonzola-glyph-width` in
 * references and `--cheese-glyph-size` / `DOUGH_SCALED_GLYPHS` on PizzaStage), aria-hidden, no id /
 * defs / gradients.
 */
import {
  GORGONZOLA_BAKE_PALETTE,
  GORGONZOLA_MELT_POOL,
  GORGONZOLA_RAW_CHUNKS,
  gorgonzolaBakeState,
  type GorgonzolaBakeState,
  type GorgonzolaChunkPlacement,
} from "./gorgonzolaChunksData";

function RawChunk({ chunk, bakeState }: { chunk: GorgonzolaChunkPlacement; bakeState: GorgonzolaBakeState }) {
  const palette = GORGONZOLA_BAKE_PALETTE[bakeState];
  const { tone } = chunk;
  return (
    <g data-gorgonzola-chunk={chunk.id}>
      {/* Tight grounding contact shadow beneath each crumbled piece */}
      <path
        data-gorgonzola-part="contact-shadow"
        d={chunk.outerD}
        transform="translate(0.7 1.2)"
        fill={palette.contactShadow}
        opacity={palette.contactShadowOpacity}
      />
      {/* Fractured ivory-cream outer body */}
      <path
        data-gorgonzola-part="chunk-body"
        d={chunk.outerD}
        fill={palette.paste[tone]}
        stroke={palette.outline}
        strokeWidth={palette.outlineWidth}
        strokeOpacity={palette.outlineOpacity}
        strokeLinejoin="round"
      />
      {/* Raised broken interior facet for crumbly cheese depth */}
      <path data-gorgonzola-part="chunk-facet" d={chunk.facetD} fill={palette.facet[tone]} />
      {/* Soft diffused blue-green Penicillium marbling clouds */}
      <g data-gorgonzola-part="vein-pockets">
        {chunk.clouds.map((c, idx) => (
          <path key={idx} d={c.d} fill={palette.veinCloud} opacity={c.opacity * palette.veinOpacity} />
        ))}
      </g>
      {/* Delicate short irregular blue-green fissures and scattered organic specks */}
      <g data-gorgonzola-part="veins" opacity={palette.veinOpacity}>
        {chunk.streaks.map((d, idx) => (
          <path
            key={`s-${idx}`}
            d={d}
            fill="none"
            stroke={palette.veinMid}
            strokeWidth="0.95"
            strokeLinecap="round"
            opacity="0.72"
          />
        ))}
        {chunk.specks.map((sp, idx) => (
          <ellipse
            key={`p-${idx}`}
            cx={sp.cx}
            cy={sp.cy}
            rx={sp.rx}
            ry={sp.ry}
            transform={`rotate(${sp.angle} ${sp.cx} ${sp.cy})`}
            fill={sp.tone === "deep" ? palette.veinDeep : palette.veinMid}
            opacity={sp.tone === "deep" ? 0.92 : 0.74}
          />
        ))}
      </g>
      {/* Creamy broken top edge highlight */}
      <path
        data-gorgonzola-part="highlight"
        d={chunk.highlightD}
        fill="none"
        stroke={palette.highlight}
        strokeWidth="0.85"
        strokeLinecap="round"
        opacity={palette.highlightOpacity}
      />
    </g>
  );
}

function MeltedPool({ bakeState }: { bakeState: GorgonzolaBakeState }) {
  const palette = GORGONZOLA_BAKE_PALETTE[bakeState];
  return (
    <g data-gorgonzola-pool={bakeState}>
      {/* Subtle soft grounding shadow hugging the melted lobes */}
      <path
        data-gorgonzola-part="contact-shadow"
        d={GORGONZOLA_MELT_POOL.outerD}
        transform="translate(0.6 1.2)"
        fill={palette.contactShadow}
        opacity={palette.contactShadowOpacity}
      />
      {/* Translucent rimless outer melt apron blending seamlessly into the pizza surface */}
      <path
        data-gorgonzola-part="melt-rim"
        d={GORGONZOLA_MELT_POOL.outerD}
        fill={palette.meltApron}
        fillOpacity={palette.meltApronOpacity}
      />
      {/* Creamy fused gorgonzola body */}
      <path data-gorgonzola-part="melt-body" d={GORGONZOLA_MELT_POOL.bodyD} fill={palette.meltBody} />
      {/* Soft billowing creamy interior domes */}
      <path data-gorgonzola-part="melt-ridge" d={GORGONZOLA_MELT_POOL.ridgeD} fill={palette.meltRidge} opacity="0.86" />
      {/* Softly diffused blue-green Penicillium clouds suspended in melted paste */}
      <g data-gorgonzola-part="vein-pockets">
        {GORGONZOLA_MELT_POOL.clouds.map((c, idx) => (
          <path key={idx} d={c.d} fill={palette.veinCloud} opacity={c.opacity * palette.veinOpacity} />
        ))}
      </g>
      {/* Delicate wispy veins and organic scattered blue-teal flecks */}
      <g data-gorgonzola-part="veins" opacity={palette.veinOpacity}>
        {GORGONZOLA_MELT_POOL.streaks.map((d, idx) => (
          <path
            key={`s-${idx}`}
            d={d}
            fill="none"
            stroke={palette.veinMid}
            strokeWidth="1.05"
            strokeLinecap="round"
            opacity="0.62"
          />
        ))}
        {GORGONZOLA_MELT_POOL.specks.map((sp, idx) => (
          <ellipse
            key={`p-${idx}`}
            cx={sp.cx}
            cy={sp.cy}
            rx={sp.rx}
            ry={sp.ry}
            transform={`rotate(${sp.angle} ${sp.cx} ${sp.cy})`}
            fill={sp.tone === "deep" ? palette.veinDeep : palette.veinMid}
            opacity={sp.tone === "deep" ? 0.88 : 0.68}
          />
        ))}
      </g>
      {/* Soft glossy melted-butterfat sheen arcs */}
      <g
        data-gorgonzola-part="highlight"
        fill="none"
        stroke={palette.highlight}
        strokeWidth="1.05"
        strokeLinecap="round"
        opacity={palette.highlightOpacity}
      >
        {GORGONZOLA_MELT_POOL.sheenArcs.map((d, idx) => (
          <path key={idx} d={d} />
        ))}
      </g>
      {/* Painterly golden-amber toasted ridge freckles */}
      {palette.blisterOpacity > 0 && (
        <g data-gorgonzola-part="toast-blisters" opacity={palette.blisterOpacity}>
          {GORGONZOLA_MELT_POOL.blisters.map((b, idx) => (
            <g key={idx}>
              <path d={b.d} fill={palette.blisterHalo} opacity="0.62" />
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

export function GorgonzolaChunks({ bakeHeat = 0 }: { bakeHeat?: number } = {}) {
  const bakeState = gorgonzolaBakeState(bakeHeat);
  const palette = GORGONZOLA_BAKE_PALETTE[bakeState];
  const isFused = bakeState === "melted" || bakeState === "charred";

  return (
    <svg
      className="ingredient-glyph ingredient-glyph--gorgonzola-chunks"
      data-ingredient-visual="gorgonzola-chunks"
      data-gorgonzola-bake-state={bakeState}
      viewBox="0 0 64 64"
      width="1em"
      height="1em"
      style={{
        width: "var(--gorgonzola-glyph-width, 1em)",
        height: "auto",
        transform: "rotate(var(--gorgonzola-rotation, 0deg))",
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
              data-gorgonzola-part="warming-apron"
              d={GORGONZOLA_MELT_POOL.bodyD}
              fill={palette.meltApron}
              opacity={palette.meltApronOpacity}
            />
          )}
          {GORGONZOLA_RAW_CHUNKS.map((chunk) => (
            <RawChunk key={chunk.id} chunk={chunk} bakeState={bakeState} />
          ))}
        </>
      )}
    </svg>
  );
}
