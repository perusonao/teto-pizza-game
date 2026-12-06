/**
 * Topping Visuals 2.0 (Issue #824, Cycle 11 bambino): placed sweetcorn kernel cluster as it scatters
 * on the pizza -- nine plump golden-yellow rounded-wedge kernels with pale cob-end tips, glossy crown
 * highlights, and bake-driven warm toasted tip spots, replacing the whole husk-on 🌽 cob emoji.
 *
 * PLACED-only drawing: the tray chip, drag preview, inventory, Shop, and Dex / recipe-card thumbnail
 * keep the existing 🌽 selection representation (`surface="selection"`). `ingredients.ts` is untouched.
 * Self-contained, Style Lock V2 shaped: 64x64 viewBox, 1em (scaled via `--corn-glyph-width` in
 * references and `DOUGH_SCALED_GLYPHS` on PizzaStage), aria-hidden, no id / defs / gradients.
 */
import {
  CORN_KERNELS,
  CORN_PALETTE,
  cornBakeState,
  type CornBakeState,
  type CornKernelPlacement,
} from "./cornKernelsData";

/**
 * Canonical plump sweetcorn kernel centered at (0, 0), spanning ~[-4.8..4.8] x [-4.4..4.3].
 * Broad rounded golden crown at the top tapering gently to a narrower cob-attachment base below.
 */
const KERNEL_BODY_D =
  "M -3.9 -2.8 C -2.2 -4.5 2.2 -4.5 3.9 -2.8 C 5.1 -1.5 4.8 1.2 3.3 2.9 C 2.2 4.1 1.2 4.4 0 4.3 C -1.2 4.4 -2.2 4.1 -3.3 2.9 C -4.8 1.2 -5.1 -1.5 -3.9 -2.8 Z";

/** Creamy-pale cob-end base tip distinguishing sweetcorn kernels from plain yellow dots. */
const KERNEL_BASE_TIP_D =
  "M -2.2 2.2 C -1.1 1.6 1.1 1.6 2.2 2.2 C 1.7 3.4 0.9 4.0 0 4.0 C -0.9 4.0 -1.7 3.4 -2.2 2.2 Z";

function Kernel({ kernel, bakeState }: { kernel: CornKernelPlacement; bakeState: CornBakeState }) {
  const palette = CORN_PALETTE[bakeState];
  return (
    <g
      data-corn-kernel={kernel.id}
      transform={`translate(${kernel.cx} ${kernel.cy}) rotate(${kernel.angle}) scale(${kernel.scale})`}
    >
      {/* Subtle grounding contact shadow */}
      <path
        data-corn-part="shadow"
        d={KERNEL_BODY_D}
        transform="translate(0.45 0.85)"
        fill={palette.shadow}
        opacity={palette.shadowOpacity}
      />
      {/* Plump golden sweetcorn kernel body */}
      <path
        data-corn-part="body"
        d={KERNEL_BODY_D}
        fill={palette.body[kernel.tone]}
        stroke={palette.outline}
        strokeWidth="0.85"
        strokeLinejoin="round"
      />
      {/* Pale cob-attachment base tip */}
      <path data-corn-part="base-tip" d={KERNEL_BASE_TIP_D} fill={palette.baseTip} opacity="0.88" />
      {/* Glossy crown highlight */}
      <ellipse
        data-corn-part="highlight"
        cx="-1.3"
        cy="-1.8"
        rx="1.65"
        ry="0.85"
        transform="rotate(-18 -1.3 -1.8)"
        fill={palette.highlight}
        opacity={palette.highlightOpacity}
      />
      {/* Subtle oven-roasted tip blister on exposed kernels during bake */}
      {kernel.roastable && palette.roastSpotOpacity > 0 && (
        <ellipse
          data-corn-part="roast-spot"
          cx="1.5"
          cy="-2.3"
          rx="1.55"
          ry="0.95"
          transform="rotate(20 1.5 -2.3)"
          fill={palette.roastSpot}
          opacity={palette.roastSpotOpacity}
        />
      )}
    </g>
  );
}

export function CornKernels({ bakeHeat = 0 }: { bakeHeat?: number } = {}) {
  const bakeState = cornBakeState(bakeHeat);
  return (
    <svg
      className="ingredient-glyph ingredient-glyph--corn-kernels"
      data-ingredient-visual="corn-kernels"
      data-corn-bake-state={bakeState}
      viewBox="0 0 64 64"
      width="1em"
      height="1em"
      style={{ width: "var(--corn-glyph-width, 1em)", height: "auto" }}
      aria-hidden="true"
      focusable="false"
    >
      {CORN_KERNELS.map((kernel) => (
        <Kernel key={kernel.id} kernel={kernel} bakeState={bakeState} />
      ))}
    </svg>
  );
}
