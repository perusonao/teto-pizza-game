/**
 * Topping Visuals 2.0 (Issue #824, Cycle 38 sichuan-eggplant-pizza): the placed green onion (青ねぎ) -- a loose pinch of thinly sliced green onion: eighteen small hollow
 * slices about 6-9 mm across on a 30 cm pizza, each a thin tube wall (a darker skin line outside, a pale membrane inside) around an open middle where the sauce shows through.
 * Most are round or a little oval; the paler ones from the lower stalk show a second leaf inside; some opened into a C when cut; a few were pressed flat into a narrow sliver.
 * In the oven the green goes glossy, then wilts to a deeper, duller green with a few browned edges, and is scorched at the edges only when burnt; the slices shrink a little.
 * It replaces the selection icon (`GreenOnionSlices`: three big thick-walled rings with a heavy outline and a floor shadow) on the pizza surface.
 *
 * PLACED-only drawing: the tray chip, drag preview, inventory, Shop and Dex thumbnail keep the `green-onion-slices` selection icon (`surface="selection"`); `ingredients.ts` is untouched.
 * Keeps `data-ingredient-visual="green-onion-slices"` (the catalogue `pieceVisual`, same contract as `GreenPepperRings` / `ShrimpPlaced`) so stage lookups by `pieceVisual` (the train-kit
 * generated E2E specs) still find the piece; the placed art is told apart by its class and `data-green-onion-placed`.
 * Self-contained, Style Lock V2 shaped: 64x64 viewBox, 1em (scaled via `--green-onion-glyph-width` in references and the font size / `DOUGH_SCALED_GLYPHS` on PizzaStage),
 * aria-hidden, no id / defs / gradients.
 */
import {
  GREEN_ONION_PALETTE,
  GREEN_ONION_SHRINK,
  GREEN_ONION_SLICES,
  GREEN_ONION_WALL,
  greenOnionArcD,
  greenOnionBakeState,
  greenOnionSplitSpan,
  type GreenOnionPalette,
  type GreenOnionSlice,
} from "./greenOnionSlicesData";

const W = GREEN_ONION_WALL;
const LINE = 0.22;

/** A closed slice (`ring` / `double`): the wall as a stroked oval, a skin line outside it, a pale membrane inside it. */
function ClosedSlice({ slice, p }: { slice: GreenOnionSlice; p: GreenOnionPalette }) {
  const rx = slice.radius;
  const ry = slice.radius * slice.squash;
  return (
    <>
      <ellipse data-green-onion-part="contact-shadow" cx="0.25" cy="0.45" rx={rx - W / 2} ry={ry - W / 2} fill="none" stroke={p.contactShadow} strokeWidth={W + 0.3} opacity={p.contactShadowOpacity} />
      <ellipse data-green-onion-part="wall" rx={rx - W / 2} ry={ry - W / 2} fill="none" stroke={p.wall[slice.tone]} strokeWidth={W} />
      <ellipse data-green-onion-part="skin" rx={rx} ry={ry} fill="none" stroke={p.skin} strokeWidth={LINE} opacity="0.75" />
      <ellipse data-green-onion-part="inner" rx={rx - W} ry={ry - W} fill="none" stroke={p.inner} strokeWidth={LINE} opacity="0.8" />
      {slice.shape === "double" && (
        <ellipse
          data-green-onion-part="core"
          cx={r(0.25 * (rx - W))}
          cy={r(-0.1 * (ry - W))}
          rx={r((rx - W) * 0.5)}
          ry={r((ry - W) * 0.48)}
          fill="none"
          stroke={p.core}
          strokeWidth="0.5"
        />
      )}
    </>
  );
}

/** A `split` slice: the wall opened into a C. */
function SplitSlice({ slice, p }: { slice: GreenOnionSlice; p: GreenOnionPalette }) {
  const { fromDeg, sweepDeg } = greenOnionSplitSpan(slice);
  const mid = greenOnionArcD(slice, W / 2, fromDeg, sweepDeg);
  return (
    <>
      <path data-green-onion-part="contact-shadow" d={mid} transform="translate(0.25 0.45)" fill="none" stroke={p.contactShadow} strokeWidth={W + 0.3} strokeLinecap="round" opacity={p.contactShadowOpacity} />
      <path data-green-onion-part="wall" d={mid} fill="none" stroke={p.wall[slice.tone]} strokeWidth={W} strokeLinecap="round" />
      <path data-green-onion-part="skin" d={greenOnionArcD(slice, 0, fromDeg, sweepDeg)} fill="none" stroke={p.skin} strokeWidth={LINE} opacity="0.75" />
      <path data-green-onion-part="inner" d={greenOnionArcD(slice, W, fromDeg, sweepDeg)} fill="none" stroke={p.inner} strokeWidth={LINE} opacity="0.8" />
    </>
  );
}

/** A `flat` slice: the two walls pressed together into a narrow two-layer sliver. */
function FlatSlice({ slice, p }: { slice: GreenOnionSlice; p: GreenOnionPalette }) {
  const rx = slice.radius;
  const ry = slice.radius * slice.squash;
  return (
    <>
      <ellipse data-green-onion-part="contact-shadow" cx="0.25" cy="0.45" rx={rx} ry={ry} fill={p.contactShadow} opacity={p.contactShadowOpacity} />
      <ellipse data-green-onion-part="wall" rx={rx} ry={ry} fill={p.wall[slice.tone]} stroke={p.skin} strokeWidth={LINE} strokeOpacity="0.75" />
      <path data-green-onion-part="inner" d={`M ${r(-rx * 0.78)} 0 Q 0 ${r(ry * 0.25)} ${r(rx * 0.78)} 0`} fill="none" stroke={p.inner} strokeWidth={LINE} opacity="0.8" />
    </>
  );
}

const r = (n: number): number => Math.round(n * 100) / 100;

export function GreenOnionRings({ bakeHeat = 0 }: { bakeHeat?: number } = {}) {
  const bakeState = greenOnionBakeState(bakeHeat);
  const p = GREEN_ONION_PALETTE[bakeState];
  const shrink = GREEN_ONION_SHRINK[bakeState];
  return (
    <svg
      className="ingredient-glyph ingredient-glyph--green-onion-rings"
      data-ingredient-visual="green-onion-slices"
      data-green-onion-placed="true"
      data-green-onion-bake-state={bakeState}
      viewBox="0 0 64 64"
      width="1em"
      height="1em"
      style={{
        width: "var(--green-onion-glyph-width, 1em)",
        height: "auto",
        transform: "rotate(var(--green-onion-rotation, 0deg))",
      }}
      aria-hidden="true"
      focusable="false"
    >
      {GREEN_ONION_SLICES.map((slice) => (
        <g
          key={slice.id}
          data-green-onion-slice={slice.id}
          data-green-onion-shape={slice.shape}
          transform={`translate(${slice.cx} ${slice.cy}) rotate(${slice.angle})${shrink === 1 ? "" : ` scale(${shrink})`}`}
        >
          {slice.shape === "split" ? <SplitSlice slice={slice} p={p} /> : slice.shape === "flat" ? <FlatSlice slice={slice} p={p} /> : <ClosedSlice slice={slice} p={p} />}
          {slice.shape !== "flat" && (
            <path data-green-onion-part="gloss" d={greenOnionArcD(slice, W * 0.45, 200, 55)} fill="none" stroke={p.gloss} strokeWidth="0.28" strokeLinecap="round" opacity={p.glossOpacity} />
          )}
          {slice.toastEdge && p.toastOpacity > 0 && (
            <path data-green-onion-part="toast" d={greenOnionArcD(slice, 0.1, 20, 80)} fill="none" stroke={p.toast} strokeWidth="0.45" strokeLinecap="round" opacity={p.toastOpacity} />
          )}
        </g>
      ))}
    </svg>
  );
}
