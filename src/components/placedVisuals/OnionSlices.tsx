// Long, thin onion layers with gently curled ends and a narrower broken layer.
const SLICES = [
  "M 7 19 C 15 5 37 3 52 13 C 55 15 55 17 52 16 C 36 10 17 13 9 21 C 7 23 6 21 7 19 Z",
  "M 10 37 C 20 20 41 18 56 24 C 61 26 61 31 57 29 C 39 24 23 29 14 39 C 10 43 7 41 10 37 Z",
  "M 20 53 C 26 44 38 36 50 37 C 55 37 55 41 51 41 C 39 43 30 49 24 55 C 21 58 18 57 20 53 Z",
];

const TOASTED_EDGES = [
  "M 9 15 C 13 11 18 9 24 8",
  "M 41 21 C 47 21 52 23 56 24 C 58 25 59 26 60 27",
  "M 23 51 C 26 47 30 44 34 42",
];

export function OnionSlices({ bakeHeat = 0 }: { bakeHeat?: number }) {
  const softened = bakeHeat >= 0.55;
  const toasted = bakeHeat >= 0.68;
  return (
    <svg
      className="ingredient-glyph ingredient-glyph--onion-slices"
      data-ingredient-visual="onion-slices"
      data-onion-bake-state={toasted ? "toasted" : softened ? "softened" : "fresh"}
      viewBox="0 0 64 64"
      width="1em"
      height="1em"
      style={{
        width: "var(--onion-glyph-width, 1em)",
        height: "auto",
        transform: "rotate(var(--onion-rotation, 0deg))",
      }}
      aria-hidden="true"
      focusable="false"
    >
      {SLICES.map((path) => (
        <path
          key={path}
          data-onion-slice=""
          d={path}
          fill={softened ? "#f7dca8" : "#fff5dc"}
          fillOpacity={softened ? 0.8 : 0.96}
          stroke={softened ? "#b98854" : "#c6b491"}
          strokeWidth="0.9"
          strokeLinejoin="round"
        />
      ))}
      {toasted && TOASTED_EDGES.map((path) => (
        <path key={path} d={path} fill="none" stroke="#a66a34" strokeWidth="1.3" strokeLinecap="round" />
      ))}
    </svg>
  );
}
