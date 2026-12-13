// Cycle 41 (#824). Shared by all recipes using either ingredient.
export const GREENS_DIAMETER_RATIO = 0.30;
export const GREENS_ROTATION_RANGE = 180;

const stages = {
  raw:     { edge: "#478832", flesh: "#bade60", inner: "#fff3ac", leaf: "#398434", light: "#80bc43", scale: 1 },
  warming: { edge: "#48752b", flesh: "#c1d550", inner: "#ffe991", leaf: "#35772a", light: "#76ac35", scale: 0.98 },
  roasted: { edge: "#655727", flesh: "#b9bd42", inner: "#fbd269", leaf: "#426622", light: "#819c30", scale: 0.94 },
  charred: { edge: "#40241a", flesh: "#987032", inner: "#d69145", leaf: "#433820", light: "#79602b", scale: 0.86 },
};

function bakeStage(heat: number) {
  return heat >= 1.25 ? "charred" : heat >= 0.65 ? "roasted" : heat >= 0.25 ? "warming" : "raw";
}

type Props = { bakeHeat?: number };

export function AvocadoSlices(props: Props) {
  return <Greens ingredient="avocado" {...props} />;
}

export function ArugulaLeaves(props: Props) {
  return <Greens ingredient="arugula" {...props} />;
}

function Greens({ ingredient, bakeHeat = 0 }: Props & { ingredient: "avocado" | "arugula" }) {
  const stage = bakeStage(bakeHeat);
  const p = stages[stage];
  const browned = stage === "roasted" || stage === "charred";
  const avocado = ingredient === "avocado";
  const visual = avocado ? "avocado-slices" : "arugula-leaves";
  return (
    <svg
      className={`ingredient-glyph ingredient-glyph--${visual}`}
      data-ingredient-visual={visual}
      data-placed-greens={ingredient}
      data-bake-state={stage}
      viewBox="0 0 64 64"
      width="1em" height="1em" aria-hidden="true" focusable="false"
      style={{ width: "var(--greens-glyph-width, 1em)", height: "auto", transform: "rotate(var(--greens-rotation, 0deg))" }}
    >
      <g transform={`translate(32 32) scale(${p.scale}) translate(-32 -32)`}>
        {avocado ? ["translate(0 -8) rotate(-15 32 32)", "translate(2 7) rotate(9 32 32)"].map((transform) => (
          <g key={transform} transform={transform}>
            <path fill={p.edge} d="M5 24 Q5 19 10 22 Q33 46 55 23 Q60 20 59 28 C54 55 10 54 5 24Z" />
            <path fill={p.flesh} d="M5 22 Q5 17 10 20 Q33 42 55 21 Q61 17 59 24 C52 50 12 50 5 22Z" />
            <path fill={p.inner} d="M9 20 Q18 25 25 24 Q34 32 42 24 L55 21 Q49 36 31 36 Q15 35 9 20Z" />
            <path fill="none" stroke="#fffddd" opacity=".65" strokeWidth="1.5" strokeLinecap="round" d="M16 28 Q19 31 25 32" />
            {browned && <path fill={stage === "charred" ? "#381c13" : "#ae5822"} d="M7 20L13 22L12 25ZM33 28L40 25L37 29ZM50 23L58 20L54 26ZM20 38l7 2-4 1Z" />}
          </g>
        )) : [-48, 43, -5].map((angle) => (
          <g key={angle} transform={`rotate(${angle} 32 40) scale(1 ${angle === -5 ? 1 : 0.88})`}>
            <path fill={p.leaf} stroke={browned ? p.edge : p.leaf} strokeWidth="1.2"
              d="M32 45 Q18 39 23 34 L29 36 Q14 23 27 28 Q31 29 26 20 Q20 10 32 4 Q43 9 38 19 Q32 29 38 25 Q51 21 35 35 Q48 29 40 40Z" />
            <path fill={p.light} d="M32 6 Q23 12 29 21 L32 28Z M31 35 L23 28 L31 31Z M31 43 L24 36 L31 39Z" />
            <path stroke="#c4d870" strokeWidth="1.4" strokeLinecap="round" fill="none" d="M33 57 Q30 36 32 13 M32 32L39 27 M32 39L25 36" />
          </g>
        ))}
      </g>
    </svg>
  );
}
