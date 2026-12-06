// Three cross-sections with opaque whites and matte, set yolks.
const SLICES = [
  "translate(18 21) rotate(-27) scale(.91)",
  "translate(44 22) rotate(24) scale(.88)",
  "translate(32 43) rotate(-15)",
];

export function BoiledEggSlices() {
  return (
    <svg
      className="ingredient-glyph ingredient-glyph--boiled-egg-slices"
      data-ingredient-visual="boiled-egg-slices"
      viewBox="0 0 64 64"
      width="1em"
      height="1em"
      style={{ width: "var(--boiled-egg-glyph-width, 1em)", height: "auto" }}
      aria-hidden="true"
      focusable="false"
    >
      {SLICES.map((transform) => (
        <g key={transform} transform={transform}>
          <ellipse cy="2" rx="16" ry="12.5" fill="#dfc69e" stroke="#ac8250" strokeWidth="1" />
          <ellipse rx="16" ry="12" fill="#fff8e6" stroke="#c1a77c" strokeWidth="1" />
          <ellipse cx="1.7" cy=".2" rx="8.4" ry="7.5" fill="#ebac2d" stroke="#cb851b" strokeWidth=".85" />
          <path d="M -3 -2 Q 0 -5 5 -3 M -3 2 L -1 3 M 4 3 L 6 1" fill="none" stroke="#f8d369" strokeWidth="1.1" strokeLinecap="round" />
        </g>
      ))}
    </svg>
  );
}
