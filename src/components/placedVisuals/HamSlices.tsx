/**
 * Topping Visuals 2.0 (Issue #824, Cycle 11 bambino): placed thin-sliced cooked ham pieces as they
 * rest on the pizza -- two softly overlapping flat quarter-cut rosy-pink slices (`prosciutto cotto`
 * / loin ham) with crisp knife-cut straight sides, a thin pale outer fat rind, natural lean meat
 * grain and delicate marbling wisps, and bake-driven golden-brown toasted tips, replacing the
 * cartoon bone-in meat 🍖 emoji.
 *
 * PLACED-only drawing: the tray chip, drag preview, inventory, Shop, and Dex / recipe-card thumbnail
 * keep the existing 🍖 selection representation (`surface="selection"`). `ingredients.ts` is untouched.
 * Self-contained, Style Lock V2 shaped: 64x64 viewBox, 1em (scaled via `--ham-glyph-width` in
 * references and `DOUGH_SCALED_GLYPHS` on PizzaStage), aria-hidden, no id / defs / gradients.
 */
import {
  HAM_PALETTE,
  HAM_SLICES,
  hamBakeState,
  type HamBakeState,
  type HamSlicePlacement,
} from "./hamSlicesData";

/**
 * Canonical flat quarter-cut thin loin ham slice centered at (0, 0), spanning ~[-16.2..16.8] x [-12.6..13.2].
 * Two gently wavy knife-cut straight edges meet at a crisp-but-soft inner corner (bottom-left),
 * opening into a broad curved outer ham arc (top-right) so it reads unmistakably as thin cut ham.
 */
const HAM_OUTLINE_D =
  "M -14.6 10.6 C -15.6 9.8 -15.4 3.4 -13.6 -3.8 C -12.6 -7.8 -11.4 -10.8 -9.6 -11.6 C -1.8 -13.2 8.2 -9.4 14.2 -1.6 C 16.4 1.2 16.8 3.4 15.6 4.8 C 9.2 7.4 0.8 9.8 -8.2 11.4 C -11.4 12.0 -13.8 11.4 -14.6 10.6 Z";

/** Thin delicate pale creamy fat border hugging only the curved outer arc of the loin ham slice. */
const HAM_FAT_RIM_D =
  "M -9.6 -11.6 C -1.8 -13.2 8.2 -9.4 14.2 -1.6 C 16.4 1.2 16.8 3.4 15.6 4.8 C 14.4 5.2 13.6 4.7 13.0 3.6 C 11.8 0.4 8.2 -3.8 3.2 -6.6 C -1.4 -9.1 -5.8 -9.8 -9.8 -9.4 C -10.2 -10.4 -10.2 -11.3 -9.6 -11.6 Z";

/** Subtle organic lean-meat muscle grain patches for realistic pressed/cured loin ham texture. */
const HAM_GRAIN_A_D =
  "M -9.8 1.2 C -7.2 -2.6 -2.4 -4.2 2.0 -2.6 C 4.2 -1.8 5.2 0.2 3.8 2.2 C 1.8 4.8 -3.4 6.2 -7.4 5.4 C -10.2 4.8 -11.0 3.0 -9.8 1.2 Z";
const HAM_GRAIN_B_D =
  "M 3.2 -3.8 C 6.0 -4.8 9.4 -2.8 11.0 0.2 C 11.8 1.8 10.8 3.2 8.6 3.8 C 6.2 4.4 3.6 3.2 2.4 1.0 C 1.4 -0.8 1.8 -3.2 3.2 -3.8 Z";

/** Whisper-thin soft ripple crease conveying paper-thin flexibility without puffy thickness. */
const HAM_CREASE_D = "M -11.2 6.8 C -5.2 4.8 1.6 3.2 8.8 2.4";

/** Delicate irregular connective-tissue marbling wisps inside the rosy ham face. */
const HAM_MARBLING_A_D = "M -10.6 -3.0 C -6.8 -4.8 -3.0 -3.2 0.6 -4.6 C 3.4 -5.6 5.8 -4.2 7.8 -2.0";
const HAM_MARBLING_B_D = "M -8.4 4.8 C -4.6 3.0 -1.2 4.4 2.4 2.6 C 5.2 1.2 7.6 1.8 10.2 1.0";
const HAM_MARBLING_C_D = "M -3.8 -7.4 C -1.2 -5.8 0.4 -3.2 -0.6 -0.8";

/** Subtle flat sheen catching light near the curved shoulder. */
const HAM_HIGHLIGHT_D = "M -6.4 -7.6 C -1.6 -8.4 3.4 -6.6 7.4 -3.2";

/** Crisp oven-toasted outer corners and curved rim curling accents when baked. */
const HAM_TOAST_ARC_A_D = "M 5.6 -8.4 C 10.4 -5.8 14.0 -1.8 15.8 2.2 C 16.4 3.4 16.2 4.4 15.2 4.9";
const HAM_TOAST_ARC_B_D = "M -11.6 -8.8 C -11.0 -10.4 -10.2 -11.3 -9.0 -11.7 C -6.8 -12.1 -4.4 -12.0 -2.0 -11.5";
const HAM_TOAST_ARC_C_D = "M -14.8 8.0 C -15.0 9.6 -14.6 10.8 -13.0 11.4 C -11.4 11.8 -9.6 11.6 -7.8 11.3";

function Slice({ slice, bakeState }: { slice: HamSlicePlacement; bakeState: HamBakeState }) {
  const palette = HAM_PALETTE[bakeState];
  const { tone } = slice;
  // Slight contraction as moisture cooks off in the oven.
  const heatShrink = bakeState === "raw" ? 1 : bakeState === "warmed" ? 0.985 : bakeState === "roasted" ? 0.965 : 0.945;
  const sx = (slice.flipX ? -1 : 1) * slice.scale * heatShrink;
  const sy = slice.scale * heatShrink;

  return (
    <g
      data-ham-slice={slice.id}
      transform={`translate(${slice.cx} ${slice.cy}) rotate(${slice.angle}) scale(${sx} ${sy})`}
    >
      {/* Subtle contact shadow grounding each thin overlapping slice */}
      <path
        data-ham-part="contact-shadow"
        d={HAM_OUTLINE_D}
        transform="translate(0.5 0.9)"
        fill={palette.contactShadow}
        opacity={palette.contactShadowOpacity}
      />
      {/* Rosy-pink flat cut cooked ham body */}
      <path data-ham-part="meat-body" d={HAM_OUTLINE_D} fill={palette.meat[tone]} />
      {/* Subtle natural lean muscle grain tonal patches */}
      <g data-ham-part="fold-shade" fill={palette.meatGrain[tone]} opacity="0.42">
        <path d={HAM_GRAIN_A_D} />
        <path d={HAM_GRAIN_B_D} />
      </g>
      {/* Thin creamy outer fat border along the curved rim */}
      <path data-ham-part="fat-rim" d={HAM_FAT_RIM_D} fill={palette.fatRim[tone]} />
      {/* Whisper-thin ripple crease */}
      <path
        data-ham-part="fold-crease"
        d={HAM_CREASE_D}
        fill="none"
        stroke={palette.foldShadow}
        strokeWidth="1.0"
        strokeLinecap="round"
        opacity={palette.foldShadowOpacity}
      />
      {/* Delicate irregular marbling wisps */}
      <g
        data-ham-part="marbling"
        fill="none"
        stroke={palette.marbling}
        strokeLinecap="round"
        opacity={palette.marblingOpacity}
      >
        <path d={HAM_MARBLING_A_D} strokeWidth="0.9" />
        <path d={HAM_MARBLING_B_D} strokeWidth="0.8" />
        <path d={HAM_MARBLING_C_D} strokeWidth="0.75" />
      </g>
      {/* Subtle shoulder sheen */}
      <path
        data-ham-part="highlight"
        d={HAM_HIGHLIGHT_D}
        fill="none"
        stroke={palette.highlight}
        strokeWidth="0.95"
        strokeLinecap="round"
        opacity={palette.highlightOpacity}
      />
      {/* Crisp thin slice contour */}
      <path
        data-ham-part="outline"
        d={HAM_OUTLINE_D}
        fill="none"
        stroke={palette.outline[tone]}
        strokeWidth="1.05"
        strokeLinejoin="round"
      />
      {/* Oven-toasted outer corners and curved rim accents */}
      {palette.toastEdgeOpacity > 0 && (
        <path
          data-ham-part="toast-edge"
          d={`${HAM_TOAST_ARC_A_D} ${HAM_TOAST_ARC_B_D} ${HAM_TOAST_ARC_C_D}`}
          fill="none"
          stroke={palette.toastEdge}
          strokeWidth="1.45"
          strokeLinecap="round"
          opacity={palette.toastEdgeOpacity}
        />
      )}
    </g>
  );
}

export function HamSlices({ bakeHeat = 0 }: { bakeHeat?: number } = {}) {
  const bakeState = hamBakeState(bakeHeat);
  return (
    <svg
      className="ingredient-glyph ingredient-glyph--ham-slices"
      data-ingredient-visual="ham-slices"
      data-ham-bake-state={bakeState}
      viewBox="0 0 64 64"
      width="1em"
      height="1em"
      style={{ width: "var(--ham-glyph-width, 1em)", height: "auto" }}
      aria-hidden="true"
      focusable="false"
    >
      {HAM_SLICES.map((slice) => (
        <Slice key={slice.id} slice={slice} bakeState={bakeState} />
      ))}
    </svg>
  );
}
