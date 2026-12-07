/** One sunny-side-up egg. The yolk stays readable over the white and melted mozzarella. */
import { EGG_WHITE, EGG_YOLK, WHITE_CENTRE, YOLK, smoothClosedPath, whitePoints } from "./eggSunnySideUpData";

const RAW_OUTER = smoothClosedPath(whitePoints());
const RAW_BODY = smoothClosedPath(whitePoints(0.86));
// Bake-set albumen pools unevenly. The wide lobes taper into the translucent rim.
const SETTING_POINTS = [
  [0, 29], [5, 17], [13, 15], [19, 7], [31, 9], [42, 5], [48, 14], [58, 18],
  [61, 27], [66, 39], [55, 44], [52, 52], [39, 57], [29, 55], [17, 62], [10, 53],
  [8, 44], [1, 39],
] as const;
const COOKED_POINTS = [
  [-7, 29], [1, 19], [10, 16], [15, 7], [26, 9], [34, 3], [48, 0], [51, 12],
  [56, 18], [68, 19], [66, 29], [65, 34], [74, 44], [65, 49], [55, 48],
  [47, 59], [35, 57], [22, 66], [12, 63], [11, 50], [3, 45], [4, 37],
] as const;
const BROWNED_POINTS = [
  [-9, 27], [0, 17], [9, 16], [13, 5], [26, 8], [32, 0], [48, -3], [50, 10],
  [55, 17], [71, 17], [67, 26], [66, 34], [75, 46], [67, 52], [55, 50],
  [45, 63], [34, 59], [21, 68], [9, 64], [9, 50], [0, 46], [3, 36],
] as const;

function spreadWhite(points: readonly (readonly [number, number])[], bodyScale: number) {
  const { cx, cy } = WHITE_CENTRE;
  const inset = (scale: number) => smoothClosedPath(
    points.map(([x, y]) => [cx + (x - cx) * scale, cy + (y - cy) * scale]),
  );
  return { outer: smoothClosedPath(points), feather: inset((1 + bodyScale) / 2), body: inset(bodyScale) };
}

const FRAMES = {
  raw: { outer: RAW_OUTER, feather: null, body: RAW_BODY, opacity: 0.68, rimOpacity: 0.68, band: EGG_WHITE.band, yolk: EGG_YOLK.body, gloss: 0 },
  setting: { ...spreadWhite(SETTING_POINTS, 0.85), opacity: 0.88, rimOpacity: 0.51, band: "#f3e9d5", yolk: EGG_YOLK.body, gloss: 0.45 },
  cooked: { ...spreadWhite(COOKED_POINTS, 0.79), opacity: 1, rimOpacity: 0.37, band: "#eedbb6", yolk: "#ffbf18", gloss: 1 },
  browned: { ...spreadWhite(BROWNED_POINTS, 0.73), opacity: 1, rimOpacity: 0.31, band: "#cf985e", yolk: "#ed9d16", gloss: 0.55 },
} as const;

export function EggSunnySideUp({ bakeHeat = 0 }: { bakeHeat?: number } = {}) {
  // Visual thresholds on the existing heat curve, where 1 is the recipe's bake target center.
  const state = bakeHeat < 0.42 ? "raw" : bakeHeat < 0.68 ? "setting" : bakeHeat < 1.6 ? "cooked" : "browned";
  const frame = FRAMES[state];
  return (
    <svg
      className="ingredient-glyph ingredient-glyph--egg-sunny-side-up"
      data-ingredient-visual="egg-sunny-side-up"
      data-egg-bake-state={state}
      viewBox="0 0 64 64"
      width="1em"
      height="1em"
      style={{ width: "var(--egg-glyph-width, 1em)", height: "auto" }}
      aria-hidden="true"
      focusable="false"
    >
      <path
        data-egg-part="white"
        d={frame.outer}
        fill={frame.band}
        fillOpacity={frame.rimOpacity}
        stroke={state === "raw" ? EGG_WHITE.edge : undefined}
        strokeWidth={state === "raw" ? 1.8 : undefined}
        strokeLinejoin="round"
        style={frame.feather ? { filter: "blur(0.024em)" } : undefined}
      />
      {frame.feather && <path d={frame.feather} fill="#fff6e6" fillOpacity="0.52" style={{ filter: "blur(0.016em)" }} />}
      <path data-egg-part="white-body" d={frame.body} fill={EGG_WHITE.body} fillOpacity={frame.opacity} />
      <circle data-egg-part="yolk" cx={YOLK.cx} cy={YOLK.cy} r={YOLK.r} fill={EGG_YOLK.rim} stroke={EGG_YOLK.outline} strokeWidth="1.6" />
      <circle data-egg-part="yolk-body" cx={YOLK.cx - 1} cy={YOLK.cy - 1} r={YOLK.r - 2.6} fill={frame.yolk} />
      <path data-egg-part="yolk-gloss" d="M 29.5 30 Q 31.7 25 37.8 26" fill="none" stroke="#fff0ab" strokeWidth="2.8" strokeLinecap="round" opacity={frame.gloss} />
      <ellipse data-egg-part="yolk-highlight" cx={YOLK.cx - 4.2} cy={YOLK.cy - 4.4} rx="3.2" ry="2.1" transform={`rotate(-35 ${YOLK.cx - 4.2} ${YOLK.cy - 4.4})`} fill={EGG_YOLK.highlight} />
      <circle cx="40.5" cy="28" r="1.1" fill="#fff8d3" opacity={frame.gloss} />
    </svg>
  );
}
