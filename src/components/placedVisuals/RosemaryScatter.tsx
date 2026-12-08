/**
 * Topping Visuals 2.0 (Issue #824, Cycle 22 pizza-bianca): placed fresh-to-roasted rosemary
 * rendered as two short flat-lying leafy sprig tips surrounded by 11 scattered pine-like needles
 * with silvery-sage midrib highlights, hugging contact shadows (no floating floor oval), 180-degree
 * deterministic rotation dispersion (`--rosemary-rotation`), and 4-stage bakeHeat progression
 * (`raw` -> `warming` -> `roasted` -> `charred`) that preserves green herb identity while adding
 * olive-oil sheen and delicate toasted needle tips.
 *
 * PLACED-only drawing: the tray chip, drag preview, inventory, Shop, and Dex / recipe-card thumbnail
 * keep the existing `rosemary-sprigs` selection icon (`surface="selection"`). `ingredients.ts` is
 * untouched.
 * Self-contained, Style Lock V2 shaped: 64x64 viewBox, 1em (scaled via `--rosemary-glyph-width` in
 * references and `DOUGH_SCALED_GLYPHS` on PizzaStage), aria-hidden, no id / defs / gradients.
 */
import {
  needleMidribPath,
  needlePath,
  needleTipPath,
  ROSEMARY_LOOSE_NEEDLES,
  ROSEMARY_PALETTE,
  ROSEMARY_SPRIGS,
  rosemaryBakeState,
  sprigPointAndAngle,
  type RosemaryBakeState,
  type RosemaryNeedlePlacement,
  type RosemarySprigPlacement,
} from "./rosemaryScatterData";

function LooseNeedle({ needle, bakeState }: { needle: RosemaryNeedlePlacement; bakeState: RosemaryBakeState }) {
  const palette = ROSEMARY_PALETTE[bakeState];
  const bodyD = needlePath(needle.length, needle.halfWidth, needle.curve);
  const midribD = needleMidribPath(needle.length, needle.curve);
  const tipD = needleTipPath(needle.length, needle.curve);

  return (
    <g
      data-rosemary-needle={needle.id}
      transform={`translate(${needle.cx} ${needle.cy}) rotate(${needle.angle})`}
    >
      <path
        data-rosemary-part="shadow"
        d={bodyD}
        transform="translate(0.45 0.7)"
        fill={palette.shadow}
        opacity={palette.shadowOpacity}
      />
      <path
        data-rosemary-part="needle-body"
        d={bodyD}
        fill={palette.needle[needle.tone]}
        stroke={palette.outline}
        strokeWidth={palette.outlineWidth}
        strokeLinejoin="round"
      />
      {needle.showMidrib && (
        <path
          data-rosemary-part="midrib"
          d={midribD}
          fill="none"
          stroke={palette.midrib}
          strokeWidth="0.52"
          strokeLinecap="round"
          opacity={palette.midribOpacity}
        />
      )}
      {palette.oilGlossOpacity > 0 && (
        <path
          data-rosemary-part="oil-gloss"
          d={midribD}
          transform="translate(-0.2 -0.25)"
          fill="none"
          stroke={palette.oilGloss}
          strokeWidth="0.42"
          strokeLinecap="round"
          opacity={palette.oilGlossOpacity}
        />
      )}
      {needle.toastTip && palette.tipToastOpacity > 0 && (
        <path
          data-rosemary-part="toast-tip"
          d={tipD}
          fill="none"
          stroke={palette.tipToast}
          strokeWidth={Math.max(0.75, needle.halfWidth * 0.72)}
          strokeLinecap="round"
          opacity={palette.tipToastOpacity}
        />
      )}
    </g>
  );
}

function Sprig({ sprig, bakeState }: { sprig: RosemarySprigPlacement; bakeState: RosemaryBakeState }) {
  const palette = ROSEMARY_PALETTE[bakeState];
  const stemD = `M ${sprig.x0} ${sprig.y0} Q ${sprig.cx} ${sprig.cy} ${sprig.x1} ${sprig.y1}`;

  return (
    <g data-rosemary-sprig={sprig.id}>
      {/* Contact shadow under stem */}
      <path
        data-rosemary-part="shadow"
        d={stemD}
        transform="translate(0.45 0.75)"
        fill="none"
        stroke={palette.shadow}
        strokeWidth={sprig.stemWidth + 0.6}
        strokeLinecap="round"
        opacity={palette.shadowOpacity}
      />
      {/* Slender woody sprig stem */}
      <path
        data-rosemary-part="stem-outline"
        d={stemD}
        fill="none"
        stroke={palette.stemOutline}
        strokeWidth={sprig.stemWidth + 0.7}
        strokeLinecap="round"
      />
      <path
        data-rosemary-part="stem"
        d={stemD}
        fill="none"
        stroke={palette.stem}
        strokeWidth={sprig.stemWidth}
        strokeLinecap="round"
      />
      {/* Fanning pine-like needles anchored directly onto the stem */}
      {sprig.needles.map((n) => {
        const anchor = sprigPointAndAngle(sprig, n.t);
        const angle = anchor.angleDeg + n.splayDeg;
        const rad = (angle * Math.PI) / 180;
        const cx = anchor.x + Math.cos(rad) * (n.length * 0.44);
        const cy = anchor.y + Math.sin(rad) * (n.length * 0.44);
        const curve = n.side * 0.55;
        const bodyD = needlePath(n.length, n.halfWidth, curve);
        const midribD = needleMidribPath(n.length, curve);
        const tipD = needleTipPath(n.length, curve);

        return (
          <g
            key={n.id}
            data-rosemary-sprig-needle={n.id}
            transform={`translate(${cx.toFixed(2)} ${cy.toFixed(2)}) rotate(${angle.toFixed(1)})`}
          >
            <path
              data-rosemary-part="shadow"
              d={bodyD}
              transform="translate(0.4 0.65)"
              fill={palette.shadow}
              opacity={palette.shadowOpacity}
            />
            <path
              data-rosemary-part="needle-body"
              d={bodyD}
              fill={palette.needle[n.tone]}
              stroke={palette.outline}
              strokeWidth={palette.outlineWidth}
              strokeLinejoin="round"
            />
            <path
              data-rosemary-part="midrib"
              d={midribD}
              fill="none"
              stroke={palette.midrib}
              strokeWidth="0.48"
              strokeLinecap="round"
              opacity={palette.midribOpacity}
            />
            {palette.oilGlossOpacity > 0 && (
              <path
                data-rosemary-part="oil-gloss"
                d={midribD}
                transform="translate(-0.15 -0.2)"
                fill="none"
                stroke={palette.oilGloss}
                strokeWidth="0.38"
                strokeLinecap="round"
                opacity={palette.oilGlossOpacity}
              />
            )}
            {n.toastTip && palette.tipToastOpacity > 0 && (
              <path
                data-rosemary-part="toast-tip"
                d={tipD}
                fill="none"
                stroke={palette.tipToast}
                strokeWidth={Math.max(0.72, n.halfWidth * 0.7)}
                strokeLinecap="round"
                opacity={palette.tipToastOpacity}
              />
            )}
          </g>
        );
      })}
    </g>
  );
}

export function RosemaryScatter({ bakeHeat = 0 }: { bakeHeat?: number } = {}) {
  const bakeState = rosemaryBakeState(bakeHeat);
  return (
    <svg
      className="ingredient-glyph ingredient-glyph--rosemary-scatter"
      data-ingredient-visual="rosemary-scatter"
      data-rosemary-bake-state={bakeState}
      viewBox="0 0 64 64"
      width="1em"
      height="1em"
      style={{
        width: "var(--rosemary-glyph-width, 1em)",
        height: "auto",
        transform: "rotate(var(--rosemary-rotation, 0deg))",
      }}
      aria-hidden="true"
      focusable="false"
    >
      {ROSEMARY_LOOSE_NEEDLES.map((needle) => (
        <LooseNeedle key={needle.id} needle={needle} bakeState={bakeState} />
      ))}
      {ROSEMARY_SPRIGS.map((sprig) => (
        <Sprig key={sprig.id} sprig={sprig} bakeState={bakeState} />
      ))}
    </svg>
  );
}
