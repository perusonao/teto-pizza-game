// Two lengthwise cuts, each roughly 5 cm long on a 30 cm pizza.
export const PORCINI_GLYPH_DIAMETER_RATIO = 0.3;
export const PORCINI_ROTATION_RANGE_DEGREES = 180;

const colors = {
  raw:     { cap: "#92512d", rim: "#63351f", pores: "#c8b570", flesh: "#fff5dc", shrink: 1 },
  warming: { cap: "#874320", rim: "#5e3019", pores: "#baa254", flesh: "#f9e4b6", shrink: 0.98 },
  roasted: { cap: "#723617", rim: "#50240e", pores: "#a57835", flesh: "#eabb78", shrink: 0.94 },
  charred: { cap: "#422313", rim: "#27140c", pores: "#68401b", flesh: "#b57a45", shrink: 0.89 },
};

const cut = "M-17 0 C-16-15 12-18 17-2 Q18 3 6 3 C5 10 15 21 5 24 Q-12 27-8 15 L-5 3 Q-17 5-17 0Z";

export function PorciniSlices({ bakeHeat = 0 }: { bakeHeat?: number } = {}) {
  const state = bakeHeat >= 1.25 ? "charred" : bakeHeat >= 0.65 ? "roasted" : bakeHeat >= 0.25 ? "warming" : "raw";
  const p = colors[state];
  return (
    <svg className="ingredient-glyph ingredient-glyph--porcini-placed"
      data-ingredient-visual="porcini-slice" data-porcini-bake-state={state}
      viewBox="0 0 64 64" aria-hidden="true" focusable="false"
      style={{ width: "var(--porcini-glyph-width, 1em)", height: "auto", transform: "rotate(var(--porcini-rotation, 0deg))" }}>
      {["translate(42 21) rotate(38)", "translate(21 32) rotate(-28)"].map((pose) => (
        <g key={pose} transform={`${pose} scale(${p.shrink})`}>
          <path d={cut} fill="#421e0c" opacity=".24" transform="translate(0 3)" />
          <path d={cut} fill={p.rim} transform="translate(0 1.6)" />
          <path d={cut} fill={p.flesh} stroke={p.rim} strokeWidth="1.2" />
          <path d="M-17 0 C-16-15 12-18 17-2 Q12-6 5-7 Q-9-9-17 0" fill={p.cap} />
          <path d="M-12-5 Q-8-10 0-10" fill="none" stroke="#ffdfa6" strokeWidth="1.4" opacity=".55" />
          <path d="M-16 0 L-5-2 L-5 3 Q-15 5-16 0 M6-2 L16-2 Q17 2 6 3Z" fill={p.pores} />
          <path d="M-13 1h2m2 0h2M8 0h2m2 0h2 M-2 4 Q-2 9-5 16 M3 7 Q7 17 4 21" stroke={p.cap} opacity=".44" fill="none" />
          {bakeHeat >= 0.65 && <path d="M-8 17 Q-6 23 1 24 Q-9 26-8 17 M4 11l3 4-2 2Z M-6-4l6-2-3 3Z" fill={p.cap} opacity=".8" />}
        </g>
      ))}
    </svg>
  );
}
