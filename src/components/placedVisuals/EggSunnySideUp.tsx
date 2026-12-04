/**
 * Topping Visuals 2.0 PR-P0-Egg (Issue #824, design: docs/reports/TETO_TOPPING-VISUALS-2_Fresh-Audit.md §3): the egg as it lies on the pizza -- ONE sunny-side-up
 * egg, not the shell-on raw egg emoji. A single connected, asymmetric, softly wavy white with a round yolk set off-centre: never several round blobs that could read
 * as cheese. Cooking references also use this drawing. The tray chip, drag preview, inventory and Dex / recipe card retain the selection representation.
 *
 * Colour: the yolk is a vivid orange-yellow body / rim with a dark orange outline so it still jumps out at the smaller RESULT size; the white is a clean,
 * blue-leaning white -- hue-separated from mozzarella's warm cream -- with a cooler edge band and a thin, lightly browned edge so its border still reads on top of
 * melted cheese. The bake look uses the existing topping wrapper's roast filter (`toppingPieceStyle`), and this palette
 * is chosen so that filter neither dulls the yolk nor yellows the white.
 *
 * Self-contained, Style Lock V2 shaped: 64x64 viewBox, 1em, aria-hidden, no `id` / gradient / `defs` / url references, no state props. The contact shadow comes from
 * the `.ingredient-piece-visual__emoji` wrapper's drop-shadow. Geometry is computed once at module load (deterministic). PROVISIONAL art: Owner-HV item (iPhone Safari).
 */
import { EGG_WHITE, EGG_YOLK, YOLK, smoothClosedPath, whitePoints } from "./eggSunnySideUpData";

const WHITE_OUTER = smoothClosedPath(whitePoints(1));
const WHITE_INNER = smoothClosedPath(whitePoints(0.86));

export function EggSunnySideUp() {
  return (
    <svg
      className="ingredient-glyph ingredient-glyph--egg-sunny-side-up"
      data-ingredient-visual="egg-sunny-side-up"
      viewBox="0 0 64 64"
      width="1em"
      height="1em"
      aria-hidden="true"
      focusable="false"
    >
      <path data-egg-part="white" d={WHITE_OUTER} fill={EGG_WHITE.band} stroke={EGG_WHITE.edge} strokeWidth="1.8" strokeLinejoin="round" />
      <path data-egg-part="white-body" d={WHITE_INNER} fill={EGG_WHITE.body} />
      <circle data-egg-part="yolk" cx={YOLK.cx} cy={YOLK.cy} r={YOLK.r} fill={EGG_YOLK.rim} stroke={EGG_YOLK.outline} strokeWidth="1.6" />
      <circle data-egg-part="yolk-body" cx={YOLK.cx - 1} cy={YOLK.cy - 1} r={YOLK.r - 2.6} fill={EGG_YOLK.body} />
      <ellipse data-egg-part="yolk-highlight" cx={YOLK.cx - 4.2} cy={YOLK.cy - 4.4} rx="3.2" ry="2.1" transform={`rotate(-35 ${YOLK.cx - 4.2} ${YOLK.cy - 4.4})`} fill={EGG_YOLK.highlight} />
    </svg>
  );
}
