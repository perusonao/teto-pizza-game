/**
 * Topping Visuals 2.0 (Issue #824, Cycle 15 genovese): placed halved cherry tomatoes as they rest
 * on the pizza -- a natural stemless pair consisting of one cut-face-up half (bright crimson skin
 * rim, juicy pericarp wall, pale coral-pink central septum, twin translucent jelly locules with
 * tiny golden-cream seeds, and glossy moisture glints) and one tilted companion half (plump glossy
 * red dome curving into an exposed cut-face crescent), with bake-driven slight shrinkage, subtle
 * roasted skin wrinkles, heightened glossy glaze, and caramelized rim accents, replacing the whole
 * stem-on 🍅 emoji.
 *
 * PLACED-only drawing: the tray chip, drag preview, inventory, Shop, and Dex / recipe-card thumbnail
 * keep the existing 🍅 selection representation (`surface="selection"`). `ingredients.ts` is untouched.
 * Self-contained, Style Lock V2 shaped: 64x64 viewBox, 1em (scaled via `--cherry-tomato-glyph-width`
 * in references and `DOUGH_SCALED_GLYPHS` on PizzaStage), aria-hidden, no id / defs / gradients.
 */
import {
  CHERRY_TOMATO_GEOMETRIES,
  CHERRY_TOMATO_HALVES,
  CHERRY_TOMATO_PALETTE,
  cherryTomatoBakeState,
  type CherryTomatoBakeState,
  type CherryTomatoHalfPlacement,
} from "./cherryTomatoHalvesData";

function TomatoHalf({
  half,
  bakeState,
}: {
  half: CherryTomatoHalfPlacement;
  bakeState: CherryTomatoBakeState;
}) {
  const palette = CHERRY_TOMATO_PALETTE[bakeState];
  const geometry = CHERRY_TOMATO_GEOMETRIES[half.variant];
  const { tone } = half;
  const s = half.scale * palette.heatShrink;

  return (
    <g
      data-cherry-tomato-half={half.id}
      data-cherry-tomato-variant={half.variant}
      transform={`translate(${half.cx} ${half.cy}) rotate(${half.angle}) scale(${s.toFixed(3)})`}
    >
      {/* Subtle warm ruby juice halo seeping onto pesto and mozzarella as the tomato roasts */}
      <path
        data-cherry-tomato-part="juice-halo"
        d={geometry.outerD}
        transform="scale(1.12 1.12)"
        fill={palette.juiceHalo}
        opacity={palette.juiceHaloOpacity}
      />
      {/* Grounding contact shadow */}
      <path
        data-cherry-tomato-part="contact-shadow"
        d={geometry.outerD}
        transform="translate(0.55 1.15)"
        fill={palette.contactShadow}
        opacity={palette.contactShadowOpacity}
      />
      {/* Vibrant ripe red outer skin body (stemless) */}
      <path
        data-cherry-tomato-part="skin"
        d={geometry.outerD}
        fill={palette.skin[tone]}
        stroke={palette.outline[tone]}
        strokeWidth="0.95"
        strokeLinejoin="round"
      />
      {/* Juicy fleshy pericarp cut face */}
      <path data-cherry-tomato-part="flesh" d={geometry.fleshD} fill={palette.flesh[tone]} />
      {/* Twin translucent jelly seed locules */}
      {geometry.loculesD.map((d, idx) => (
        <path
          key={idx}
          data-cherry-tomato-part="locule"
          d={d}
          fill={palette.locule}
          opacity="0.9"
        />
      ))}
      {/* Pale coral-pink central septum separating the twin locules */}
      <path data-cherry-tomato-part="septum" d={geometry.septumD} fill={palette.septum} opacity="0.88" />
      {/* Tiny teardrop golden-cream seeds nestled inside the jelly chambers */}
      {geometry.seeds.map((seed, idx) => (
        <ellipse
          key={idx}
          data-cherry-tomato-part="seed"
          cx={seed.cx}
          cy={seed.cy}
          rx={seed.rx}
          ry={seed.ry}
          transform={`rotate(${seed.angle} ${seed.cx} ${seed.cy})`}
          fill={palette.seed}
          stroke={palette.seedOutline}
          strokeWidth="0.32"
        />
      ))}
      {/* Glossy curved specular highlight on the red tomato skin dome (tilted half) */}
      {geometry.domeHighlightD && (
        <path
          data-cherry-tomato-part="dome-highlight"
          d={geometry.domeHighlightD}
          fill="none"
          stroke={palette.gloss}
          strokeWidth="1.25"
          strokeLinecap="round"
          opacity={palette.domeHighlightOpacity}
        />
      )}
      {/* Broken wet specular juice glints on the cut face */}
      <path
        data-cherry-tomato-part="gloss"
        d={geometry.glossD}
        fill="none"
        stroke={palette.gloss}
        strokeWidth="0.9"
        strokeLinecap="round"
        opacity={palette.glossOpacity}
      />
      {/* Subtle oven-roasted skin wrinkle creases appearing during BAKE -> RESULT */}
      {palette.wrinkleOpacity > 0 && (
        <path
          data-cherry-tomato-part="skin-wrinkle"
          d={geometry.wrinkleD}
          fill="none"
          stroke={palette.wrinkle}
          strokeWidth="0.82"
          strokeLinecap="round"
          opacity={palette.wrinkleOpacity}
        />
      )}
      {/* Delicate caramelized / lightly blistered rim accents during BAKE -> RESULT */}
      {palette.roastEdgeOpacity > 0 && (
        <path
          data-cherry-tomato-part="roast-edge"
          d={geometry.roastEdgeD}
          fill="none"
          stroke={palette.roastEdge}
          strokeWidth="1.12"
          strokeLinecap="round"
          strokeLinejoin="round"
          opacity={palette.roastEdgeOpacity}
        />
      )}
    </g>
  );
}

export function CherryTomatoHalves({ bakeHeat = 0 }: { bakeHeat?: number } = {}) {
  const bakeState = cherryTomatoBakeState(bakeHeat);
  return (
    <svg
      className="ingredient-glyph ingredient-glyph--cherry-tomato-halves"
      data-ingredient-visual="cherry-tomato-halves"
      data-cherry-tomato-bake-state={bakeState}
      viewBox="0 0 64 64"
      width="1em"
      height="1em"
      style={{
        width: "var(--cherry-tomato-glyph-width, 1em)",
        height: "auto",
        transform: "rotate(var(--cherry-tomato-rotation, 0deg))",
      }}
      aria-hidden="true"
      focusable="false"
    >
      {CHERRY_TOMATO_HALVES.map((half) => (
        <TomatoHalf key={half.id} half={half} bakeState={bakeState} />
      ))}
    </svg>
  );
}
