/**
 * Topping Visuals 2.0 (Issue #824, Cycle 49 diavola-pizza): the placed spicy salami (サラミピカンテ) --
 * a shingled pair of two thin, slightly oval Italian *salame piccante* slices with deeper spiced
 * crimson-ruby meat, coarse irregular pearly-cream lard cubes (`lardo`), crushed red Calabrian chili
 * flakes (`peperoncino`) with tiny pale-gold chili seeds, dark cracked peppercorns, hugging contact
 * shadows, +/-180 degree deterministic rotation dispersion (`--spicy-salami-rotation`), and 4-stage
 * `bakeHeat` progression (`raw` -> `warming` -> `roasted` -> `charred`: edge ruffling/curling, crisp
 * scorched rim crests, and glistening orange-red chili oil). Replaces the cherry emoji (🍒) on the
 * pizza and reference views.
 *
 * PLACED-only drawing: the tray chip, drag preview, inventory, Shop and Dex thumbnail keep the
 * selection art (`surface="selection"`, the emoji); `ingredients.ts` is untouched.
 * `spicy-salami` has no catalogue `pieceVisual`, so the placed art carries its own
 * `data-ingredient-visual="spicy-salami-slices"` and `data-spicy-salami-placed`.
 * Self-contained, Style Lock V2 shaped: 64x64 viewBox, 1em (scaled via `--spicy-salami-glyph-width`
 * in references and the font size / `DOUGH_SCALED_GLYPHS` on PizzaStage), aria-hidden, no id/defs/gradients.
 */
import {
  SPICY_SALAMI_CHILI_FLAKES,
  SPICY_SALAMI_CHILI_SEEDS,
  SPICY_SALAMI_FAT_CUBES,
  SPICY_SALAMI_PALETTE,
  SPICY_SALAMI_PEPPERCORNS,
  SPICY_SALAMI_SHRINK,
  SPICY_SALAMI_SLICES,
  chiliFlakePath,
  ruffledOvalArcPath,
  ruffledOvalPath,
  spicySalamiBakeState,
  type SpicySalamiBakeState,
  type SpicySalamiSlice,
} from "./spicySalamiSlicesData";

/** Concave inner curl shadow crescent tucked under the upper-left ruffled casing lip. */
const INNER_CURL_SHADOW_D =
  "M -14.2 -2.8 C -13.4 -10.0 -5.2 -13.2 3.8 -11.6 C 8.4 -10.8 11.8 -8.2 13.0 -5.2 C 9.8 -8.8 3.8 -10.2 -2.4 -9.2 C -8.8 -8.2 -12.0 -4.2 -11.6 1.5 C -11.3 4.4 -9.8 7.0 -7.2 8.8 C -12.2 6.8 -14.8 2.2 -14.2 -2.8 Z";

/** Fiery rendered chili oil (`olio piccante`) pooling inside the gently cupped center during bake. */
const CHILI_OIL_POOL_D =
  "M -7.8 2.8 C -4.6 7.8 4.0 8.8 8.8 4.6 C 10.4 3.2 11.0 1.2 10.4 -0.6 C 8.4 3.2 3.0 5.4 -2.2 4.8 C -4.6 4.5 -6.4 3.8 -7.8 2.8 Z";

function Slice({ slice, bakeState }: { slice: SpicySalamiSlice; bakeState: SpicySalamiBakeState }) {
  const p = SPICY_SALAMI_PALETTE[bakeState];
  const shrink = SPICY_SALAMI_SHRINK[bakeState];
  const { tone } = slice;
  const rx = slice.rx * shrink;
  const ry = slice.ry * shrink;
  const innerRx = rx * 0.87;
  const innerRy = ry * 0.87;

  const outerPath = ruffledOvalPath(rx, ry, p.curlAmount, slice.phase, 1);
  const innerPath = ruffledOvalPath(innerRx, innerRy, p.curlAmount * 0.72, slice.phase + 0.25, 1);
  const highlightArcA = ruffledOvalArcPath(rx, ry, p.curlAmount * 0.85, slice.phase, 18, 122, 0.93);
  const highlightArcB = ruffledOvalArcPath(rx, ry, p.curlAmount * 0.85, slice.phase, 206, 268, 0.93);
  const charArcA = ruffledOvalArcPath(rx, ry, p.curlAmount, slice.phase, -54, 24, 1.01);
  const charArcB = ruffledOvalArcPath(rx, ry, p.curlAmount, slice.phase, 126, 212, 1.01);

  return (
    <g
      data-spicy-salami-slice={slice.id}
      transform={`translate(${slice.cx} ${slice.cy}) rotate(${slice.angle})`}
    >
      {/* Hugging contact shadow on the pizza surface */}
      <path
        data-spicy-salami-part="contact-shadow"
        d={outerPath}
        transform="translate(0.75 1.75)"
        fill={p.contactShadow}
        opacity={p.contactShadowOpacity}
      />
      {/* Natural cured casing outer wall and ruffled rim */}
      <path
        data-spicy-salami-part="casing-rim"
        d={outerPath}
        fill={p.casingWall[tone]}
        stroke={p.rimOuter[tone]}
        strokeWidth={p.rimStrokeWidth}
        strokeLinejoin="round"
      />
      {/* Deep spiced crimson-ruby meat face recessed inside the curled lip */}
      <path data-spicy-salami-part="meat-face" d={innerPath} fill={p.meat[tone]} />
      {/* Inner curl shadow beneath upturned casing lip */}
      <path
        data-spicy-salami-part="curl-shadow"
        d={INNER_CURL_SHADOW_D}
        transform={`scale(${(shrink * 0.96).toFixed(3)})`}
        fill={p.curlShadow[tone]}
        opacity={p.curlShadowOpacity}
      />
      {/* Coarse irregular Italian lard chunks (`lardo`) */}
      <g data-spicy-salami-part="fat-marbling">
        {SPICY_SALAMI_FAT_CUBES.map((cube, idx) => {
          const cx = Number((cube.nx * innerRx * 0.82).toFixed(2));
          const cy = Number((cube.ny * innerRy * 0.82).toFixed(2));
          const crx = Number((cube.rx * shrink).toFixed(2));
          const cry = Number((cube.ry * shrink).toFixed(2));
          return (
            <ellipse
              key={idx}
              cx={cx}
              cy={cy}
              rx={crx}
              ry={cry}
              transform={`rotate(${cube.angle} ${cx} ${cy})`}
              fill={cube.kind === "cream" ? p.fatCream : p.fatPaprika}
              opacity={cube.kind === "cream" ? 0.88 : 0.76}
            />
          );
        })}
      </g>
      {/* Crushed Calabrian red chili pepper flakes (`peperoncino`) */}
      <g data-spicy-salami-part="chili-flakes">
        {SPICY_SALAMI_CHILI_FLAKES.map((flake, idx) => {
          const fx = Number((flake.nx * innerRx * 0.84).toFixed(2));
          const fy = Number((flake.ny * innerRy * 0.84).toFixed(2));
          return (
            <path
              key={idx}
              d={chiliFlakePath(flake.size * shrink)}
              transform={`translate(${fx} ${fy}) rotate(${flake.angle})`}
              fill={flake.bright ? p.chiliBright : p.chiliDeep}
              opacity={flake.bright ? 0.92 : 0.84}
            />
          );
        })}
      </g>
      {/* Pale golden chili pepper seeds */}
      <g data-spicy-salami-part="chili-seeds" fill={p.chiliSeed} opacity="0.9">
        {SPICY_SALAMI_CHILI_SEEDS.map((seed, idx) => {
          const sx = Number((seed.nx * innerRx * 0.84).toFixed(2));
          const sy = Number((seed.ny * innerRy * 0.84).toFixed(2));
          return (
            <ellipse
              key={idx}
              cx={sx}
              cy={sy}
              rx={Number((0.72 * shrink).toFixed(2))}
              ry={Number((0.46 * shrink).toFixed(2))}
              transform={`rotate(${seed.angle} ${sx} ${sy})`}
            />
          );
        })}
      </g>
      {/* Cracked dark black peppercorn specks */}
      <g data-spicy-salami-part="peppercorns" fill={p.peppercorn} opacity="0.68">
        {SPICY_SALAMI_PEPPERCORNS.map((spec, idx) => (
          <circle
            key={idx}
            cx={Number((spec.nx * innerRx * 0.82).toFixed(2))}
            cy={Number((spec.ny * innerRy * 0.82).toFixed(2))}
            r={Number((spec.r * shrink).toFixed(2))}
          />
        ))}
      </g>
      {/* Rendered fiery chili oil (`olio piccante`) pooling & glinting during bake */}
      <path
        data-spicy-salami-part="chili-oil"
        d={CHILI_OIL_POOL_D}
        transform={`scale(${(shrink * 0.96).toFixed(3)})`}
        fill={p.chiliOil}
        opacity={p.oilOpacity}
      />
      <ellipse
        data-spicy-salami-part="oil-glint"
        cx={Number((3.4 * shrink).toFixed(2))}
        cy={Number((4.6 * shrink).toFixed(2))}
        rx={Number((2.5 * shrink).toFixed(2))}
        ry={Number((1.05 * shrink).toFixed(2))}
        transform={`rotate(-22 ${(3.4 * shrink).toFixed(2)} ${(4.6 * shrink).toFixed(2)})`}
        fill={p.chiliOilGlint}
        opacity={p.oilOpacity * 0.86}
      />
      {/* Upturned casing rim catch-light */}
      <path
        data-spicy-salami-part="rim-highlight"
        d={`${highlightArcA} ${highlightArcB}`}
        fill="none"
        stroke={p.rimHighlight}
        strokeWidth="1.4"
        strokeLinecap="round"
        opacity={p.rimHighlightOpacity}
      />
      {/* Crispy scorched dark-mahogany arcs along curled crests from warming onwards */}
      {p.charOpacity > 0 && (
        <path
          data-spicy-salami-part="char-edge"
          d={`${charArcA} ${charArcB}`}
          fill="none"
          stroke={p.charArc}
          strokeWidth="1.45"
          strokeLinecap="round"
          opacity={p.charOpacity}
        />
      )}
    </g>
  );
}

export function SpicySalamiSlices({ bakeHeat = 0 }: { bakeHeat?: number } = {}) {
  const bakeState = spicySalamiBakeState(bakeHeat);
  return (
    <svg
      className="ingredient-glyph ingredient-glyph--spicy-salami-slices"
      data-ingredient-visual="spicy-salami-slices"
      data-spicy-salami-placed="true"
      data-spicy-salami-bake-state={bakeState}
      viewBox="0 0 64 64"
      width="1em"
      height="1em"
      style={{
        width: "var(--spicy-salami-glyph-width, 1em)",
        height: "auto",
        transform: "rotate(var(--spicy-salami-rotation, 0deg))",
      }}
      aria-hidden="true"
      focusable="false"
    >
      {SPICY_SALAMI_SLICES.map((slice) => (
        <Slice key={slice.id} slice={slice} bakeState={bakeState} />
      ))}
    </svg>
  );
}
