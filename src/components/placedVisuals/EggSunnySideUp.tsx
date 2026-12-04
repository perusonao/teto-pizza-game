/** One sunny-side-up egg. The yolk stays readable over the white and melted mozzarella. */
import { EGG_WHITE, EGG_YOLK, YOLK, smoothClosedPath, whitePoints } from "./eggSunnySideUpData";

const RAW_OUTER = smoothClosedPath(whitePoints());
const RAW_BODY = smoothClosedPath(whitePoints(0.86));
const SETTING_BODY = smoothClosedPath(whitePoints(0.91));
const SET_OUTER = smoothClosedPath(whitePoints(1.028));
const SET_BODY = smoothClosedPath(whitePoints(0.96));

const FRAMES = {
  raw: { outer: RAW_OUTER, body: RAW_BODY, opacity: 0.68, band: EGG_WHITE.band, edge: EGG_WHITE.edge, yolk: EGG_YOLK.body, gloss: 0 },
  setting: { outer: RAW_OUTER, body: SETTING_BODY, opacity: 0.88, band: EGG_WHITE.band, edge: "#d6b381", yolk: EGG_YOLK.body, gloss: 0.45 },
  cooked: { outer: SET_OUTER, body: SET_BODY, opacity: 1, band: "#efdfc2", edge: "#c69057", yolk: "#ffbf18", gloss: 1 },
  browned: { outer: SET_OUTER, body: SET_BODY, opacity: 1, band: "#e7c593", edge: "#a86a37", yolk: "#ed9d16", gloss: 0.55 },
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
      aria-hidden="true"
      focusable="false"
    >
      <path data-egg-part="white" d={frame.outer} fill={frame.band} fillOpacity={frame.opacity} stroke={frame.edge} strokeWidth="1.8" strokeLinejoin="round" />
      <path data-egg-part="white-body" d={frame.body} fill={EGG_WHITE.body} fillOpacity={frame.opacity} />
      <circle data-egg-part="yolk" cx={YOLK.cx} cy={YOLK.cy} r={YOLK.r} fill={EGG_YOLK.rim} stroke={EGG_YOLK.outline} strokeWidth="1.6" />
      <circle data-egg-part="yolk-body" cx={YOLK.cx - 1} cy={YOLK.cy - 1} r={YOLK.r - 2.6} fill={frame.yolk} />
      <path data-egg-part="yolk-gloss" d="M 29.5 30 Q 31.7 25 37.8 26" fill="none" stroke="#fff0ab" strokeWidth="2.8" strokeLinecap="round" opacity={frame.gloss} />
      <ellipse data-egg-part="yolk-highlight" cx={YOLK.cx - 4.2} cy={YOLK.cy - 4.4} rx="3.2" ry="2.1" transform={`rotate(-35 ${YOLK.cx - 4.2} ${YOLK.cy - 4.4})`} fill={EGG_YOLK.highlight} />
      <circle cx="40.5" cy="28" r="1.1" fill="#fff8d3" opacity={frame.gloss} />
    </svg>
  );
}
