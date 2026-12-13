import { clamBakeState } from "./clamPlacedData";

// Cycle 45 (#824). A single 6.6 cm half shell on a 30 cm pizza.
export const MUSSEL_GLYPH_DIAMETER_RATIO = 0.26;
export const MUSSEL_ROTATION_RANGE_DEGREES = 180;

// Both shellfish firm up at the same bake thresholds. Only the meat contracts.
const meat = {
  raw: { flesh: "#f4c593", edge: "#b86d47", scale: 1 },
  warmed: { flesh: "#ffb45a", edge: "#c5652a", scale: 0.96 },
  cooked: { flesh: "#ff962d", edge: "#ad4116", scale: 0.9 },
  charred: { flesh: "#b96029", edge: "#592618", scale: 0.79 },
};

export function MusselPlaced({ bakeHeat = 0 }: { bakeHeat?: number } = {}) {
  const state = clamBakeState(bakeHeat);
  const { flesh, edge, scale } = meat[state];
  return (
    <svg
      className="ingredient-glyph ingredient-glyph--mussel-placed"
      data-ingredient-visual="mussel-shell"
      data-mussel-placed="true"
      data-mussel-state={state}
      viewBox="0 0 64 64"
      width="1em"
      height="1em"
      style={{
        width: "var(--mussel-glyph-width, 1em)",
        height: "auto",
        transform: "rotate(var(--mussel-rotation, 0deg))",
      }}
      aria-hidden="true"
      focusable="false"
    >
      {/* Blue-black valve, tapered hinge and iridescent inner lip. */}
      <path fill="#18192d" d="M5 35Q2 31 10 28C23 22 35 12 50 17C62 21 63 37 54 44C43 53 18 43 5 35Z" />
      <path fill="#454875" d="M7 33C24 26 37 13 51 20C62 26 59 42 47 45Q29 47 7 33Z" />
      <path fill="#afd1dc" d="M12 33C26 28 38 16 51 23C60 29 55 42 45 43Q29 44 12 33Z" />
      <path fill="#fff1dc" d="M18 34Q42 19 51 26Q58 33 49 39Q37 46 18 34Z" />
      <path d="M27 23Q40 16 47 18M49 43Q55 41 57 35" fill="none" stroke="#91b9d6" strokeWidth="1.5" strokeLinecap="round" />
      <g transform={`translate(37 32) scale(${scale}) translate(-37 -32)`}>
        <path fill={edge} d="M17 33Q20 29 27 29C37 20 51 20 53 30Q56 39 45 41Q30 43 17 33Z" />
        <path fill={flesh} d="M20 33Q25 30 30 31C34 25 46 21 50 29Q55 38 43 39Q31 41 20 33Z" />
        <path fill={edge} d="M27 34Q37 36 43 29Q42 37 35 37Z" />
        <path d="M34 30Q40 25 45 27M47 35L45 36" fill="none" stroke="#fff3ce" strokeWidth="2" strokeLinecap="round" opacity={state === "charred" ? 0.25 : 0.8} />
      </g>
    </svg>
  );
}
