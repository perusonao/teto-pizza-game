// Keep both seed holes open so the sauce or cheese shows through each slice.
const CUT_FACE = "M -16 0 A 16 12 0 1 0 16 0 A 16 12 0 1 0 -16 0 Z M -7 0 A 7 5.5 0 1 0 7 0 A 7 5.5 0 1 0 -7 0 Z";

// The lower rim gives the slice thickness while leaving the middle open.
const LOWER_RIM = "M -16 0 A 16 12 0 0 0 16 0 L 16 3 A 16 12 0 0 1 -16 3 Z";
const INNER_RIM = "M -7 0 A 7 5.5 0 0 1 7 0 L 6 1 A 6 4 0 0 0 -6 1 Z";
const RINGS = ["translate(41 21) rotate(17) scale(.86)", "translate(22 42) rotate(-22)"];

export function BlackOliveRings() {
  return (
    <svg
      className="ingredient-glyph ingredient-glyph--black-olive-rings"
      data-ingredient-visual="black-olive-rings"
      viewBox="0 0 64 64"
      width="1em"
      height="1em"
      style={{ width: "var(--black-olive-glyph-width, 1em)", height: "auto" }}
      aria-hidden="true"
      focusable="false"
    >
      {RINGS.map((transform) => (
        <g key={transform} transform={transform}>
          <path d={INNER_RIM} fill="#262026" />
          <path d={LOWER_RIM} fill="#211b24" />
          <path d={CUT_FACE} fillRule="evenodd" fill="#4c3949" stroke="#2b222d" strokeWidth="1.1" />
          <path d="M -12 -4 Q -8 -10 0 -9 M 10 6 L 12 4" fill="none" stroke="#a08b91" strokeWidth="1.7" strokeLinecap="round" opacity=".72" />
        </g>
      ))}
    </svg>
  );
}
