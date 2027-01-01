import { CheesePoolCanvas, cheesePoolReachPercent } from "./CheesePoolCanvas";
import { cheesePoolBakeParams } from "../logic/cheesePoolBake";
import { CHEESE_RENDER_MODE } from "../preview/cheeseRenderMode";
import {
  Fragment,
  useEffect,
  useLayoutEffect,
  useState,
  useCallback,
  useId,
  useMemo,
  useReducer as useReactReducer,
  useRef,
  type CSSProperties,
  type ReactNode,
  type MouseEvent as ReactMouseEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { getIngredient, type Ingredient } from "../data/ingredients";
import { SQUEEZE_MAX_LENGTH, SQUEEZE_MIN_LENGTH, SQUEEZE_MIN_STEP, capTrailLength, densifyTrail, isSqueezeIngredientId, trailAnchor, trailLength, trailPathD, type TrailPoint } from "../logic/squeeze";
import { IngredientPieceVisual } from "./IngredientPieceVisual";
import { IngredientGlyph } from "./IngredientGlyph";
import { preparedPieceVisual } from "../logic/prep/beefDoneness";
import { searedPieceVisual } from "../logic/sear/sausageSear";
import { PostBakePiece } from "./PostBakePiece";
import { activeToppingRankScale } from "../preview/toppingScalePreview";
import { RESULT_TOPPING_SCALE, toppingPhaseScale } from "../preview/resultScalePreview";
import type { Recipe } from "../data/recipes";
import type { PizzaState, PlacementFeedback, SauceDeposit } from "../state/pizzaState";
import type { MakingStep } from "../state/gameReducer";
import { classifyBake } from "../logic/bake";
import {
  charIntensity,
  bakeTintVars,
  cheeseVisualFrame,
  computeBakeHeat,
  doughVisualColors,
  rawSheenIntensity,
  toppingVisualFrame,
} from "../logic/bakeVisual";
import { SauceDispenseController } from "../logic/sauceDispenseController";
import { useDough2Shaping } from "./dough2/useDough2Shaping";
import { Dough2Layer } from "./dough2/Dough2Layer";
import { dough2OutlineFor } from "../logic/dough2/dough2Session";
import { outlinePath, outlinePolygonCss } from "../logic/dough2/doughModel";
import type { SquareDough } from "../logic/pan/squareDough";
import { getPanGeometry } from "../logic/pan/panGeometry";
import { effectivePanShape } from "../logic/pan/effectivePan";
import type { PanShape } from "../logic/pan/panShape";
import { doughOutlineOf } from "../logic/dough/doughOutline";
import { SquareTargetGuide } from "./square/SquareTargetGuide";
import { squareCheesePoolClipPath } from "./square/squarePanStage";
import "./square/squarePanStage.css";
import { PointerTimestampNormalizer } from "../logic/pointerTimestampNormalizer";
import { smoothDoughShapeForDisplay, type DoughShape } from "../logic/doughShape";
import { computeSauceMetrics, SAUCE_TARGET_RADIUS } from "../logic/sauceField";
import { isLightSauceId } from "../logic/sauceDisplay";
import { OverflowMarkerCanvas } from "./OverflowMarkerCanvas";
import { PieceReliefFilter } from "./PieceReliefFilter";
import { pieceReliefFilterCss, RESULT_RELIEF_SCALE } from "./pieceRelief";
import { currentSauceId, sauceHeadroom, sauceUsedTotal } from "../state/sauceLedger";
import { SauceRemainingGauge } from "./SauceRemainingGauge";
import { sauceGaugeDetail, sauceGaugeUsed } from "../logic/sauceRemaining";
import { layersWithPending, planSauceLayers, sauceBudgetForPieces, SAUCE_PIZZA_BUDGET, sauceRunsOf, type SauceLayer } from "../state/sauceLayers";
import { SauceHeatmapCanvas } from "./SauceHeatmapCanvas";
import { SauceDotsFallback, SauceLayersBoundary } from "./SauceCanvasFallback";
import { layeredFallbackRuns } from "./sauceCanvasSupport";
import { SauceMergedHeatmapCanvas, SauceMergedOverflowCanvas } from "./SauceMergedCanvas";
import {
  clientPointToDoughPercent,
  DOUGH_CENTER,
  DOUGH_RADIUS,
  toSauceLayerPercent,
  type DoughPoint,
} from "../logic/pizzaCoordinates";
import { stablePieceRotation } from "../logic/pieceDrag";
import { partitionPiecesByBakeClass } from "../state/pieceBakeClass";
import { resolveRequestedSliceCount, type CutLine } from "../logic/cut/types";
import { buildCutVisual } from "../logic/cut/cutVisual";
import { PIECE_CLIP_DEPTH, TOPPING_REACH, computePieceLayout, placeTopping } from "../logic/cut/pieces";
import { TOPPING_BOX_PX, toppingFootprintRadiusPercent } from "../logic/cut/toppingFootprint";
import { buildDragCutPath, buildTracedCutLine } from "../logic/cut/trace";
import { requiredCutCount } from "../logic/cut/evaluation";
import type { CutState } from "../logic/cut/state";
import { computeGuideOpacity } from "../logic/bakeGuideFade";
import { EGG_GLYPH_DIAMETER_RATIO, usesBoiledEggSlices } from "./placedVisuals/eggPlacedData";
import { BLACK_OLIVE_GLYPH_DIAMETER_RATIO } from "./placedVisuals/blackOliveRingsData";
import { ANCHOVY_GLYPH_DIAMETER_RATIO, ANCHOVY_ROTATION_RANGE_DEGREES } from "./placedVisuals/anchovyFilletsData";
import { BACON_GLYPH_DIAMETER_RATIO, BACON_ROTATION_RANGE_DEGREES } from "./placedVisuals/baconStripsData";
import { CHERRY_TOMATO_GLYPH_DIAMETER_RATIO, CHERRY_TOMATO_ROTATION_RANGE_DEGREES } from "./placedVisuals/cherryTomatoHalvesData";
import { TUNA_GLYPH_DIAMETER_RATIO, TUNA_ROTATION_RANGE_DEGREES } from "./placedVisuals/tunaFlakesData";
import { SAUSAGE_GLYPH_DIAMETER_RATIO, SAUSAGE_ROTATION_RANGE_DEGREES } from "./placedVisuals/sausagePlacedData";
import { CORN_GLYPH_DIAMETER_RATIO } from "./placedVisuals/cornKernelsData";
import { ONION_GLYPH_DIAMETER_RATIO, ONION_ROTATION_RANGE_DEGREES } from "./placedVisuals/onionSlicesData";
import { GARLIC_GLYPH_DIAMETER_RATIO, garlicPlacementRotation } from "./placedVisuals/garlicSlicesData";
import { GORGONZOLA_GLYPH_DIAMETER_RATIO, gorgonzolaPlacementRotation } from "./placedVisuals/gorgonzolaChunksData";
import { FONTINA_GLYPH_DIAMETER_RATIO, fontinaPlacementRotation } from "./placedVisuals/fontinaMeltsData";
import { FRESH_TOMATO_GLYPH_DIAMETER_RATIO, freshTomatoPlacementRotation } from "./placedVisuals/freshTomatoSlicesData";
import { CREAM_CHEESE_GLYPH_DIAMETER_RATIO, creamCheesePlacementRotation } from "./placedVisuals/creamCheeseDollopsData";
import { SPINACH_GLYPH_DIAMETER_RATIO, spinachPlacementRotation } from "./placedVisuals/spinachLeavesData";
import { ARTICHOKE_GLYPH_DIAMETER_RATIO, artichokePlacementRotation } from "./placedVisuals/artichokeQuartersData";
import { HAM_GLYPH_DIAMETER_RATIO } from "./placedVisuals/hamSlicesData";
import { MUSHROOM_GLYPH_DIAMETER_RATIO } from "./placedVisuals/mushroomSlicesData";
import { OREGANO_GLYPH_DIAMETER_RATIO, OREGANO_ROTATION_RANGE_DEGREES } from "./placedVisuals/oreganoScatterData";
import { PEPPERONI_GLYPH_DIAMETER_RATIO } from "./placedVisuals/pepperoniSlicesData";
import { ROSEMARY_GLYPH_DIAMETER_RATIO, rosemaryPlacementRotation } from "./placedVisuals/rosemaryScatterData";
import { BAKED_BEANS_GLYPH_DIAMETER_RATIO, BAKED_BEANS_ROTATION_RANGE_DEGREES } from "./placedVisuals/bakedBeansData";
import { SHRIMP_GLYPH_DIAMETER_RATIO, SHRIMP_ROTATION_RANGE_DEGREES } from "./placedVisuals/shrimpPlacedData";
import { CLAM_GLYPH_DIAMETER_RATIO, CLAM_ROTATION_RANGE_DEGREES } from "./placedVisuals/clamPlacedData";
import { MUSSEL_GLYPH_DIAMETER_RATIO, MUSSEL_ROTATION_RANGE_DEGREES } from "./placedVisuals/MusselPlaced";
import { ZUCCHINI_GLYPH_DIAMETER_RATIO, ZUCCHINI_ROTATION_RANGE_DEGREES } from "./placedVisuals/zucchiniCoinsData";
import { BELL_PEPPER_GLYPH_DIAMETER_RATIO, BELL_PEPPER_ROTATION_RANGE_DEGREES } from "./placedVisuals/bellPepperStripsData";
import { EGGPLANT_GLYPH_DIAMETER_RATIO, EGGPLANT_ROTATION_RANGE_DEGREES } from "./placedVisuals/eggplantRoundsData";
import { GREENS_DIAMETER_RATIO, GREENS_ROTATION_RANGE } from "./placedVisuals/californiaGreens";
import { PROSCIUTTO_GLYPH_DIAMETER_RATIO, PROSCIUTTO_ROTATION_RANGE_DEGREES } from "./placedVisuals/prosciuttoFoldsData";
import { GREEN_PEPPER_GLYPH_DIAMETER_RATIO, GREEN_PEPPER_ROTATION_RANGE_DEGREES } from "./placedVisuals/greenPepperRingsData";
import { CHICKEN_GLYPH_DIAMETER_RATIO, CHICKEN_ROTATION_RANGE_DEGREES } from "./placedVisuals/chickenChunksData";
import { CAPERS_GLYPH_DIAMETER_RATIO, capersPlacementRotation } from "./placedVisuals/caperBudsData";
import { GREEN_ONION_GLYPH_DIAMETER_RATIO, GREEN_ONION_ROTATION_RANGE_DEGREES } from "./placedVisuals/greenOnionSlicesData";
import { PORK_GLYPH_DIAMETER_RATIO, PORK_ROTATION_RANGE_DEGREES } from "./placedVisuals/porkSlicesData";
import { LEMON_GLYPH_DIAMETER_RATIO, LEMON_ROTATION_RANGE_DEGREES } from "./placedVisuals/lemonSlicesData";
import { SQUID_GLYPH_DIAMETER_RATIO, SQUID_ROTATION_RANGE_DEGREES } from "./placedVisuals/squidRingsData";
import { PORCINI_GLYPH_DIAMETER_RATIO, PORCINI_ROTATION_RANGE_DEGREES } from "./placedVisuals/PorciniSlices";
import { PARSLEY_GLYPH_DIAMETER_RATIO, PARSLEY_ROTATION_RANGE_DEGREES } from "./placedVisuals/parsleyScatterData";
import { CUCUMBER_GLYPH_DIAMETER_RATIO, CUCUMBER_ROTATION_RANGE_DEGREES } from "./placedVisuals/cucumberSlicesData";
import { PEKING_DUCK_GLYPH_DIAMETER_RATIO, PEKING_DUCK_ROTATION_RANGE_DEGREES } from "./placedVisuals/pekingDuckSlicesData";
import { CILANTRO_GLYPH_DIAMETER_RATIO, CILANTRO_ROTATION_RANGE_DEGREES } from "./placedVisuals/cilantroSprigsData";
import { SPICY_SALAMI_GLYPH_DIAMETER_RATIO, SPICY_SALAMI_ROTATION_RANGE_DEGREES } from "./placedVisuals/spicySalamiSlicesData";
import { BEEF_GLYPH_DIAMETER_RATIO, BEEF_ROTATION_RANGE_DEGREES } from "./placedVisuals/beefChunksData";
import { PAPRIKA_POWDER_GLYPH_DIAMETER_RATIO, PAPRIKA_POWDER_ROTATION_RANGE_DEGREES } from "./placedVisuals/paprikaPowderScatterData";
import { WALNUT_GLYPH_DIAMETER_RATIO, WALNUT_ROTATION_RANGE_DEGREES } from "./placedVisuals/walnutPiecesData";
import { LAMB_GLYPH_DIAMETER_RATIO, LAMB_ROTATION_RANGE_DEGREES } from "./placedVisuals/lambSlicesData";
import { SWEET_POTATO_GLYPH_DIAMETER_RATIO, SWEET_POTATO_ROTATION_RANGE_DEGREES } from "./placedVisuals/sweetPotatoChunksData";
import { BURRATA_GLYPH_DIAMETER_RATIO, burrataPlacementRotation } from "./placedVisuals/burrataTornData";
import { SHISO_GLYPH_DIAMETER_RATIO, SHISO_ROTATION_RANGE_DEGREES } from "./placedVisuals/shisoLeafData";
import { APPLE_GLYPH_DIAMETER_RATIO, APPLE_ROTATION_RANGE_DEGREES } from "./placedVisuals/appleSlicesData";
import { GOAT_CHEESE_GLYPH_DIAMETER_RATIO, goatCheesePlacementRotation } from "./placedVisuals/goatCheeseCrumblesData";
import { SWISS_CHEESE_GLYPH_DIAMETER_RATIO, swissCheesePlacementRotation } from "./placedVisuals/swissCheeseSlicesData";
import { pizzaIngredientListItems } from "./pizzaIngredientList";
import { UiIcon } from "./UiIcon";

/** Screen-space finger/mouse movement (px) before a press becomes a drag instead of a tap. */
// Scale the placed SVG box with the pizza in PREPARE, CUT and RESULT.
const DOUGH_SCALED_GLYPHS: ReadonlyMap<string, number> = new Map([
  ["egg", EGG_GLYPH_DIAMETER_RATIO], // The white spans about 85% of the viewBox with its outline, so it covers about 29% of the pizza.
  ["basil", 0.26], // Leaf tip-to-base lengths occupy about 60–74% of the glyph box.
  ["bacon", BACON_GLYPH_DIAMETER_RATIO],
  ["mushroom", MUSHROOM_GLYPH_DIAMETER_RATIO],
  ["pepperoni", PEPPERONI_GLYPH_DIAMETER_RATIO],
  ["garlic", GARLIC_GLYPH_DIAMETER_RATIO],
  ["onion", ONION_GLYPH_DIAMETER_RATIO],
  ["sausage", SAUSAGE_GLYPH_DIAMETER_RATIO],
  ["oregano", OREGANO_GLYPH_DIAMETER_RATIO],
  ["rosemary", ROSEMARY_GLYPH_DIAMETER_RATIO],
  ["ham", HAM_GLYPH_DIAMETER_RATIO],
  ["corn", CORN_GLYPH_DIAMETER_RATIO],
  ["anchovy", ANCHOVY_GLYPH_DIAMETER_RATIO],
  ["cherry-tomato", CHERRY_TOMATO_GLYPH_DIAMETER_RATIO],
  ["fresh-tomato", FRESH_TOMATO_GLYPH_DIAMETER_RATIO],
  ["tuna", TUNA_GLYPH_DIAMETER_RATIO],
  ["black-olive", BLACK_OLIVE_GLYPH_DIAMETER_RATIO],
  ["gorgonzola", GORGONZOLA_GLYPH_DIAMETER_RATIO],
  ["fontina", FONTINA_GLYPH_DIAMETER_RATIO],
  ["cream-cheese", CREAM_CHEESE_GLYPH_DIAMETER_RATIO],
  ["burrata", BURRATA_GLYPH_DIAMETER_RATIO], // One torn-open, slumped burrata with its stracciatella running out (~8 cm on a 30 cm pizza).
  ["goat-cheese", GOAT_CHEESE_GLYPH_DIAMETER_RATIO], // A loose hand-crumbled pile of chevre lumps (~7 cm on a 30 cm pizza).
  ["swiss-cheese", SWISS_CHEESE_GLYPH_DIAMETER_RATIO], // A pair of thin Emmental-eyed slices (~7.8 cm on a 30 cm pizza).
  ["spinach", SPINACH_GLYPH_DIAMETER_RATIO],
  ["artichoke", ARTICHOKE_GLYPH_DIAMETER_RATIO],
  ["baked-beans", BAKED_BEANS_GLYPH_DIAMETER_RATIO],
  ["shrimp", SHRIMP_GLYPH_DIAMETER_RATIO],
  ["clam", CLAM_GLYPH_DIAMETER_RATIO],
  ["mussel", MUSSEL_GLYPH_DIAMETER_RATIO],
  ["parsley", PARSLEY_GLYPH_DIAMETER_RATIO],
  ["zucchini", ZUCCHINI_GLYPH_DIAMETER_RATIO],
  ["bell-pepper", BELL_PEPPER_GLYPH_DIAMETER_RATIO],
  ["eggplant", EGGPLANT_GLYPH_DIAMETER_RATIO], // The front slice (with its edge) spans about 42.5 viewBox units, so it stays about 20% of the pizza.
  ["avocado", GREENS_DIAMETER_RATIO],
  ["arugula", GREENS_DIAMETER_RATIO],
  ["prosciutto-crudo", PROSCIUTTO_GLYPH_DIAMETER_RATIO], // One folded slice, about 8.5 x 5 cm on a 30 cm pizza.
  ["green-pepper", GREEN_PEPPER_GLYPH_DIAMETER_RATIO], // Three thin rings, each about 4.2-4.6 cm across on a 30 cm pizza.
  ["chicken", CHICKEN_GLYPH_DIAMETER_RATIO], // Three boneless cut pieces, each about 2.4-3.2 cm across on a 30 cm pizza.
  ["capers", CAPERS_GLYPH_DIAMETER_RATIO], // Seven scattered pickled caper buds, each ~10.5-12.5 mm on a 30 cm pizza.
  ["green-onion", GREEN_ONION_GLYPH_DIAMETER_RATIO], // A pinch of eighteen thin hollow slices, each about 6-9 mm across on a 30 cm pizza.
  ["pork", PORK_GLYPH_DIAMETER_RATIO], // Three roast pork slices, each about 4 x 2.7 cm on a 30 cm pizza.
  ["lemon", LEMON_GLYPH_DIAMETER_RATIO], // A whole lemon wheel (~4.8 cm) and a half wheel (~4.2 cm) on a 30 cm pizza.
  ["squid", SQUID_GLYPH_DIAMETER_RATIO], // Two overlapping plump squid rings (~4.2 cm and ~3.9 cm) on a 30 cm pizza.
  ["porcini", PORCINI_GLYPH_DIAMETER_RATIO],
  ["cucumber", CUCUMBER_GLYPH_DIAMETER_RATIO], // Two overlapping thin cucumber slices (~3.8-4.5 cm on a 30 cm pizza).
  ["peking-duck", PEKING_DUCK_GLYPH_DIAMETER_RATIO], // Three carved Peking duck slices (~4.0-4.5 x 2.3-2.6 cm on a 30 cm pizza).
  ["shiso", SHISO_GLYPH_DIAMETER_RATIO], // One whole flat-lying serrated shiso leaf (~6 cm long on a 30 cm pizza).
  ["cilantro", CILANTRO_GLYPH_DIAMETER_RATIO], // A loose pinch of seven fresh torn cilantro leaflets around a tender sprig tip (~1.7-2.6 cm per leaflet on a 30 cm pizza).
  ["spicy-salami", SPICY_SALAMI_GLYPH_DIAMETER_RATIO], // Two overlapping thin Italian spicy salami slices (~5.1-5.3 x 4.4-4.6 cm on a 30 cm pizza).
  ["apple", APPLE_GLYPH_DIAMETER_RATIO], // Two thin crescent apple slices (~4.5 cm across the arc on a 30 cm pizza).
  ["beef", BEEF_GLYPH_DIAMETER_RATIO], // Three bite-sized knife-cut beef chunks (~2.4-3.6 x 1.8-2.6 cm on a 30 cm pizza).
  ["lamb", LAMB_GLYPH_DIAMETER_RATIO], // Three roast-lamb medallions, each about 3.4 x 2.8 cm on a 30 cm pizza.
  ["sweet-potato", SWEET_POTATO_GLYPH_DIAMETER_RATIO], // Four roasted chunks, each about 2.2 cm across on a 30 cm pizza.
  ["walnut", WALNUT_GLYPH_DIAMETER_RATIO], // A loose pinch of three hand-broken walnut pieces: half / quarter / chunk (~3.1 / 1.8 / 1.2 cm on a 30 cm pizza).
  ["paprika-powder", PAPRIKA_POWDER_GLYPH_DIAMETER_RATIO], // Subtle dispersed dusting wisps and feathered pinch of 84 fine Hungarian paprika grains (~8-9 cm span on a 30 cm pizza).
]);

/** Post-bake (FINISH) ingredients whose placed drawing is sized against the dough, like `DOUGH_SCALED_GLYPHS` does for the pre-bake ones. */
const POST_BAKE_DOUGH_SCALED: ReadonlySet<string> = new Set(["shiso"]);

function doughScaledGlyph(ingredientId: string, resultCompact: boolean): number | undefined {
  const scale = DOUGH_SCALED_GLYPHS.get(ingredientId);
  // Use the real-size basil at the production RESULT setting, while retaining Preview comparisons.
  return ingredientId === "basil" && resultCompact && scale !== undefined
    ? scale * (toppingPhaseScale(ingredientId, true) / RESULT_TOPPING_SCALE)
    : scale;
}

const DRAG_THRESHOLD_PX = 10;
/** How far (CSS px) each piece of a cut pizza is nudged away from the centre -- a hair, not an explosion. */
const PIECE_SEPARATION_PX = 1.5;

/** The dough's CSS border (`--dough-border-width`, px): toppings are placed inside it, the pan's edge is measured from outside it. */
const SQUARE_DOUGH_BORDER_PX = 10;

/** CSS clip-path for one side polygon of a cut (dough-percent points; even-odd like the geometry). */
function polygonClip(points: readonly { x: number; y: number }[]): string {
  return `polygon(evenodd, ${points.map((p) => `${p.x.toFixed(2)}% ${p.y.toFixed(2)}%`).join(", ")})`;
}
/** How long the freehand paint trail lingers before fading, roughly matching the sauce-spread
 * animation's own duration so the trail reads as "becoming" the sauce rather than vanishing. */
const TRAIL_FADE_MS = 260;
interface PizzaStageProps {
  pizza: PizzaState;
  recipe: Recipe;
  interactive: boolean;
  /** Currently selected ingredient in the tray; drives whether drag paints a trail (sauce) or
   * stays tap-only (toppings, which never got drag placement in this phase). */
  activeIngredient: Ingredient | null;
  freeCookSelectionHints?: boolean;
  bakeProgress: number | null;
  placement: PlacementFeedback | null;
  /** True while RESULT is showing the finished pizza; gates the one-shot perfect glow. */
  resultRevealed: boolean;
  /** True only for the FREE Margherita Reference UI. App.tsx still folds an open Reference
   *  popover into `interactive`, so opening it aborts an active gesture. */
  referenceModeEnabled: boolean;
  /** Canonical pizza reset generation, shared with IngredientTray. A change permanently
   * invalidates every gesture that started against the pre-reset pizza, including buffered
   * Sauce deposits that have not reached canonical state yet. */
  resetToken: number;
  /** Issue #32 Phase 2: bumped by the reducer's own CONFIRM_MAKING_STEP/RESET_PIZZA (see
   *  GameState.makingStepToken, src/state/gameReducer.ts). A step confirmation changes only
   *  `state.makingStep` -- none of `interactive`/`activeIngredient`/`resetToken` moves when it
   *  fires -- so without this, a dispense (or topping-drag) gesture in flight when the player
   *  confirms SAUCE/CHEESE could still commit into the step that follows it. Mirrors
   *  `resetToken`'s own abort effect below exactly. */
  makingStepToken: number;
  /** Issue #33 D1: the reducer's current making step -- gates the DOUGH radial-stretch
   *  gesture branch below (active only while `makingStep === "DOUGH"`), mirroring how
   *  `isPaintMode`/`activeIngredient?.placement` already gate the sauce/topping gesture
   *  families. */
  makingStep: MakingStep;
  /** True once the round has actually entered PREPARE (or later) -- the dough boundary only
   *  starts rendering/clipping `.pizza-dough` from that point on, so ORDER's pre-existing
   *  plain-circle dough preview (Lunch Rush's own order screen) is untouched. */
  showDoughShape: boolean;
  /** Fired with the current in-progress (uncommitted) shape on every DOUGH gesture update,
   *  and with `null` the instant that gesture ends for any reason (commit or discard) --
   *  mirrors `onDispenseProgress`'s own live-preview contract exactly, letting the CTA's
   *  size-completion gate (GameScreen) react in real time without canonical game state ever
   *  seeing an uncommitted gesture. */
  onDoughStretchProgress: (shape: DoughShape | null) => void;
  /** Fired exactly once, at a successful pointerup, with the gesture's final shape. Never
   *  fired for a cancelled/discarded gesture (pointercancel, lost capture, blur/hidden, a
   *  reset or step change mid-hold, or unmount) -- those all discard locally instead. */
  onDoughStretchCommit: (shape: DoughShape) => void;
  onDoughElementChange?: (element: HTMLDivElement | null) => void;
  /** Square-Pan Dough B2 (#535): present only for a square-pan round. While it is DOUGH the square layer replaces the round
   *  stretch gesture (its pointer events stop in the layer); absent, nothing below changes. */
  squareDough?: { dough: SquareDough; onCommit: (dough: SquareDough) => void };
  onTap: (xPercent: number, yPercent: number) => void;
  /** Expansion Batch 13 (#708, "案A"): fired once, at a successful pointerup, with the stroke (dough percent, already capped at 60% of the dough's
   *  diameter) of a squeezable topping (mayo) in the TOPPING step -- one stroke = one piece. A tap still goes to `onTap` (the single droplet). */
  onPlaceTrail?: (points: readonly TrailPoint[]) => void;
  /** Whether one more piece of the selected ingredient may be placed (the Stock Gate). `false` makes a squeeze press an ordinary tap, so the
   *  reducer's refusal mark shows at once instead of a line being drawn and then vanishing on release. Default true. */
  activeIngredientPlaceable?: boolean;
  /** Phase 4A-1A (Post-Codex-Fix): fired with the *entire* accumulated-so-far deposit array
   *  for the in-progress dispense session on every tick, and with `[]` the instant that
   *  session ends for any reason (commit or discard) -- lets the Prototype Metrics panel
   *  (App.tsx) show live numbers during the hold without canonical game state ever seeing an
   *  uncommitted gesture (MUST FIX 7 -- Cancel Transaction). */
  onDispenseProgress: (deposits: readonly SauceDeposit[]) => void;
  /** Phase 4A-1A (Post-Codex-Fix): fired exactly once, at a *successful* pointerup, with the
   *  complete dispense session's deposits. Never fired for a cancelled/discarded session
   *  (pointercancel, lost capture, blur/visibilitychange, an ingredient change or Reference
   *  overlay open mid-hold, a BAKE abort, or unmount) -- those all discard locally instead.
   *  App.tsx dispatches this as one atomic COMMIT_SAUCE_DISPENSE action. */
  onDispenseCommit: (ingredientId: string, deposits: SauceDeposit[]) => void;
  /** Pizza Cutting 1.0 Phase 2 (docs/design/TETO_PIZZA-CUTTING_1.0.md §2.2/§11): the CUT step's
   *  own transient state (committed lines + config), read-only here -- rendering and the cut
   *  limit/guide-line-count gates below, never mutated directly (PizzaStage only ever calls
   *  `onAddCutLine`, mirroring every other gesture family's "gesture layer buffers locally,
   *  dispatches once at a successful commit" contract). */
  cutState: CutState;
  /** Fired exactly once, at a successful pointerup, with one complete rim-to-rim `CutLine`
   *  (already constructed by `buildRimToRimCutLine` below). Never fired for a cancelled/
   *  discarded gesture or a tap with no real drag. */
  onAddCutLine: (line: CutLine) => void;
  /** Visual Polish 2.0A (Finding P1-1): purely presentational sizing hint for the outer
   *  `.pizza-stage` wrapper -- never touches gesture math (pointer coordinates stay
   *  percent-of-rendered-box via `clientPointToDoughPercent`, see pizzaCoordinates.ts, so
   *  they track whatever size CSS actually renders regardless of this flag). `true` for
   *  BAKE/CUT (App.css's `.pizza-stage--roomy`, a larger static cap on `.pizza-dough`) --
   *  Gameplay UX Phase 1 removed PREPARE from this set (see GameScreen.tsx's `roomyStage`
   *  comment) once the Fresh Audit traced it as the biggest single contributor to PREPARE
   *  overflowing 390x844/360x800 with more than one owned ingredient per category. `false`
   *  (the default) keeps ORDER's small preview at the exact pre-2.0A size; RESULT's own hero
   *  is Finding P1-5, addressed by `resultCompact` below (Gameplay UX PR-D). */
  roomy?: boolean;
  /** Gameplay UX Phase 1: PREPARE-only, a few percent smaller than the shared `.pizza-dough`
   *  default ORDER also uses (`.pizza-stage--compact`, App.css) -- purely a real-device safety
   *  margin on top of `roomy=false` already reverting PREPARE's stage size. The Fresh Audit's
   *  own 複数材料 regression fixture (quattro-formaggi, SAUCE step) measured exactly 0px of
   *  headroom left at 360x800 in headless Chromium once every other trim in this pass was
   *  applied -- real Safari's font metrics can easily differ by a few px, so this buys back
   *  slack without touching ORDER (a phase with no scroll problem at all, out of this pass's
   *  scope) by scoping the smaller size to a separate modifier class instead of changing the
   *  shared default. Never combined with `roomy` (GameScreen.tsx only ever sets one). */
  compact?: boolean;
  /** Gameplay UX PR-D (RESULT 1-Screen 2.0, Fresh Audit §6 Finding P1-5): RESULT-only, a
   *  further reduction below the shared `.pizza-dough` default (`.pizza-stage--result`,
   *  App.css) -- real Chromium measurement (see the Result Report) found the still-default-size
   *  hero was, on its own, ~35% of the height standing between the primary CTA and the fold once
   *  CUT applies to every recipe. The player's completed pizza stays the visual anchor (still
   *  rendered above every RESULT panel section, still the same shared `PizzaStage` instance,
   *  same CUT-line/topping-placement fidelity, just smaller) -- shrunk by real-device
   *  measurement to the smallest size that keeps CUT lines and topping placement legible, not a
   *  blind percentage. Never combined with `roomy`/`compact` (GameScreen.tsx only ever sets one
   *  of the three, gated on FREE's own `isFreeResultScreen`). */
  resultCompact?: boolean;
  /** Cooking Prep Phase 1 PR-B: ingredient ids the player prepped this round (`GameState.preparedIngredientIds`). Placed pieces of those draw their prepped
   *  look (colour only; ../logic/prep/beefDoneness.ts). Absent = today's drawing, byte for byte. */
  preparedIngredientIds?: readonly string[];
  /** Cooking Prep Phase 1B: how far into the pan time each prepped ingredient was taken out (`GameState.preparedLook`); picks the piece colour. */
  preparedLook?: Readonly<Record<string, number>>;
  /** Cooking Prep Phase 1 PR-B: an element rendered inside the stage after the dough (the "炒める" pill / pan screen, ./CookingPrepLayer.tsx). */
  overlay?: ReactNode;
  /** Cooking Sear Phase 1 (#724): how far each long-press-seared ingredient was seared (`GameState.searedLook`); picks the piece colour. Absent = today's drawing. */
  searedLook?: Readonly<Record<string, number>>;
  /** Cooking Sear Phase 1 (#724): an element rendered inside the stage after `overlay` (the "炙る" pill / sear screen, ./SearLayer.tsx). */
  searOverlay?: ReactNode;
  /** Share images PR-2: the RESULT's 「シェア」 pill (./SharePictureSheet.tsx's ShareEntryButton), rendered last inside the stage. */
  resultAction?: ReactNode;
  /** Issue #1437 (Item 2): live pizza state name pill overlaid inside the stage (e.g. 「もちもち生地」). */
  stateLabelJa?: string | null;
}

interface GestureState {
  pointerId: number | null;
  rect: DOMRect | null;
  startClientX: number;
  startClientY: number;
  startDough: DoughPoint;
  dragging: boolean;
  pathD: string;
  lastInsideDough: DoughPoint | null;
  /** Issue #418: where the CUT drag began (dough-percent; may be outside the pizza). Fixed for the whole drag. */
  cutStart: DoughPoint | null;
  /** Issue #418: the straight cut currently shown -- exactly what release commits. */
  cutPath: readonly [DoughPoint, DoughPoint] | null;
  /** Expansion Batch 13 (#708): the squeeze stroke so far (dough percent) and whether it already reached the length cap. */
  squeezePoints: TrailPoint[];
  squeezeFull: boolean;
}

function createGestureState(): GestureState {
  return {
    pointerId: null,
    rect: null,
    startClientX: 0,
    startClientY: 0,
    startDough: { x: 0, y: 0 },
    dragging: false,
    pathD: "",
    lastInsideDough: null,
    cutStart: null,
    cutPath: null,
    squeezePoints: [],
    squeezeFull: false,
  };
}

/** Phase 4A-1A (Post-Codex-Fix) MUST FIX 1 -- Gesture Session Safety: an immutable snapshot
 *  taken once, at pointerdown, of everything the rest of a dispense gesture's lifetime needs
 *  to behave consistently. Every subsequent pointermove/up/cancel/lostpointercapture (and
 *  every abort trigger: ingredient change, Reference overlay open, BAKE, blur/hidden,
 *  unmount) is driven by comparing against *this* snapshot -- never by re-reading whatever
 *  `activeIngredient`/`referenceModeEnabled` happen to be by the time that later event fires.
 *  `token` additionally invalidates any in-flight `requestAnimationFrame` callback that
 *  somehow outlives `cancelAnimationFrame` (belt-and-suspenders: it shouldn't, but a stale
 *  frame checking the token can never call back into a stopped or superseded session). */
interface DispenseSession {
  token: number;
  pointerId: number;
  ingredientId: string;
}

export function PizzaStage({
  pizza,
  recipe,
  interactive,
  activeIngredient,
  freeCookSelectionHints = false,
  bakeProgress,
  placement,
  resultRevealed,
  referenceModeEnabled,
  resetToken,
  makingStepToken,
  makingStep,
  showDoughShape,
  onDoughStretchProgress,
  onDoughStretchCommit,
  onDoughElementChange,
  squareDough,
  onTap,
  onPlaceTrail,
  activeIngredientPlaceable = true,
  onDispenseProgress,
  onDispenseCommit,
  cutState,
  onAddCutLine,
  roomy = false,
  compact = false,
  resultCompact = false,
  preparedIngredientIds,
  preparedLook: preparedLookByIngredient,
  overlay,
  searedLook: searedLookByIngredient,
  searOverlay,
  resultAction,
  stateLabelJa,
}: PizzaStageProps) {
  const circleRef = useRef<HTMLDivElement>(null);
  // Square-Pan Dough D2-a2 (#537): the pan this round is cooked on, for every step DOUGH..RESULT -- the Preview / DEV override or the recipe's own pan,
  // else the player's explicit tray (F4-a `effectivePanShape`); round for every shipped pizza. For "round" every pointer test, sauce mask, guide and
  // surface below is the round pizza's own, unchanged: `contains` / `clamp` ARE `isInsideDough` / `clampToDough` (panGeometry.test.ts pins the identity).
  const panShape: PanShape = effectivePanShape(recipe, pizza);
  // The sauce canvases take `pan` only on a square pan: for a round pizza they get exactly the props they always had.
  const panProp = panShape === "square" ? ({ pan: panShape } as const) : {};
  const pan = getPanGeometry(panShape);
  const squarePan = panShape === "square";
  // Pinsa Romana (#577): the dough kind's outline. An oval is the same circular dough-percent space drawn in a wider-than-tall box (../logic/dough/doughOutline.ts), so every
  // rule below -- hit test, clamp, sauce, placement, scoring -- is the round pizza's own; only the box (CSS `.pizza-dough--oval`) and the viewBox-based overlays differ. A
  // square tray stays square. `preserveAspectRatio="none"` makes those overlays follow the box (a no-op in a square box, so it is only passed for an oval).
  const oval = !squarePan && doughOutlineOf(pizza, recipe) === "oval";
  const ovalSvgProps = oval ? ({ preserveAspectRatio: "none" } as const) : {};
  const pathRef = useRef<SVGPathElement>(null);
  const gestureRef = useRef<GestureState>(createGestureState());
  const fadeTimeoutRef = useRef<number | null>(null);
  /** Pizza Cutting 1.0 Phase 2: imperative refs for the in-progress drag preview -- mirrors
   *  `pathRef`'s own "ref + direct SVG attribute writes while dragging" pattern exactly, never
   *  triggering a React re-render per pointermove. */
  const cutPreviewLineRef = useRef<SVGPolylineElement>(null);
  const cutCutterIconRef = useRef<HTMLSpanElement>(null);
  /** The angle-guide `<g>`'s own opacity is driven by a self-contained requestAnimationFrame
   *  loop (see the effect below), independent of React state, matching every other purely
   *  visual per-frame update in this component. */
  const cutGuideGroupRef = useRef<SVGGElement>(null);
  const cutGuideRafRef = useRef<number | null>(null);
  const doughClipId = useId();
  const reliefFilterId = useId();
  const ingredientListId = useId();
  const resultIngredientItems = useMemo(
    () => pizzaIngredientListItems(pizza.toppings),
    [pizza.toppings],
  );

  // Issue #33 D1: gates the DOUGH radial-stretch gesture branch below, mirroring isPaintMode's
  // own role for sauce -- mutually exclusive with it in practice (IngredientTray/activeIngredient
  // are never set during DOUGH, see GameScreen), but each branch below checks its own gate
  // independently rather than assuming that.
  const isDoughStep = makingStep === "DOUGH";
  // Dough Shaping 2.0 (docs/design/TETO_DOUGH-SHAPING-2.0_DESIGN.md): the shop model's DOUGH step is the press / spread / gather dough
  // (./dough2/useDough2Shaping.ts), round and square alike (Q1). 
  const dough2Enabled = isDoughStep && showDoughShape && (!squarePan || squareDough !== undefined);
  const dough2 = useDough2Shaping({
    enabled: dough2Enabled,
    walls: squarePan ? "square" : "round",
    interactive,
    committedRound: pizza.doughShape,
    committedSquare: squareDough?.dough,
    onCommitRound: onDoughStretchCommit,
    onProgressRound: onDoughStretchProgress,
    onCommitSquare: squareDough?.onCommit,
    resetToken: makingStepToken + resetToken,
  });
  const isPaintMode = activeIngredient?.placement === "spread";
  // Expansion Batch 13 (#708, "案A"): a squeezable topping (mayo) selected in the TOPPING step -- one stroke across the dough places ONE piece.
  const isSqueezeMode =
    interactive && makingStep === "TOPPING" && !!onPlaceTrail && activeIngredientPlaceable && isSqueezeIngredientId(activeIngredient?.id);
  // Pizza Cutting 1.0 Phase 2 (design doc §2.2): gates the CUT edge-to-edge drag gesture branch
  // below, mirroring isDoughStep's own role -- mutually exclusive with sauce/dough gestures in
  // practice (CUT only ever becomes the active `makingStep` during POST_BAKE, after PREPARE/BAKE
  // have both already ended), but each branch below checks its own gate independently. Declared
  // this early (ahead of every other gesture helper) because the guide-fade effect below already
  // needs it in its own dependency array.
  const isCutStep = makingStep === "CUT";
  const cutRequiredCount = requiredCutCount(resolveRequestedSliceCount(cutState.config));
  // Issue #418: `requiredCutCount + 2` is now only a runaway guard (cuts can't be undone, so a
  // missed cut stays and the player may add a little slack) -- not an Undo allowance.
  const cutLimit = cutRequiredCount + 2;

  // Phase 4A-1A (Post-Codex-Fix) dispense session bookkeeping. `forceRender` is the escape
  // hatch that lets `activeSessionRef`/`pendingDepositsRef` (necessarily refs -- they're
  // mutated from a requestAnimationFrame loop and from event handlers alike, synchronously,
  // for correct cap math) still drive a re-render for the heatmap/opacity visuals below;
  // every mutation site pairs a ref write with a `forceRender()` call. `pendingVersion`
  // (the counter itself) doubles as a stable memoization key for `effectiveDeposits` below,
  // so that derived array is only ever rebuilt when a session mutation actually happened --
  // never on every unrelated re-render (e.g. a BAKE-overlay tick elsewhere on the page).
  const [pendingVersion, forceRender] = useReactReducer((c: number) => c + 1, 0);
  const [selectionHintStep, setSelectionHintStep] = useState<"SAUCE" | "CHEESE" | "TOPPING" | null>(null);
  const unselectedStep = activeIngredient === null &&
    (makingStep === "SAUCE" || makingStep === "CHEESE" || makingStep === "TOPPING")
    ? makingStep
    : null;
  const sessionTokenCounterRef = useRef(0);
  const activeSessionRef = useRef<DispenseSession | null>(null);
  const dispenseControllerRef = useRef<SauceDispenseController | null>(null);
  const dispenseRafRef = useRef<number | null>(null);
  /** MUST FIX 7 -- Cancel Transaction: every tick of the *current, not-yet-committed*
   *  session, held here only -- never dispatched to canonical game state until a successful
   *  pointerup calls `onDispenseCommit`. Discarded (never sent anywhere) on cancel/lost
   *  capture/blur/hidden/ingredient-change/overlay-open/BAKE/unmount. */
  const pendingDepositsRef = useRef<SauceDeposit[]>([]);
  const pendingTotalRef = useRef(0);
  /** The latest canonical pizza, for the dispenser's cap (it reads at tick time, outside render). The cap is the per-kind
   *  (100%) + total (provisional 200%) headroom from the sauce ledger (../state/sauceLedger.ts), combined with
   *  `pendingTotalRef` for the stroke in progress -- the same single source the remaining gauge will read (B3). */
  const pizzaRef = useRef(pizza);
  const activeIngredientIdRef = useRef<string | null>(activeIngredient?.id ?? null);

  useEffect(() => {
    setSelectionHintStep(null);
  }, [activeIngredient, makingStep, resetToken, makingStepToken]);
  /** Timestamp-preservation follow-up: one instance per active dispense session, built at
   *  pointerdown from that event's own `timeStamp` + a single `performance.now()` sample
   *  (see PointerTimestampNormalizer's doc comment) -- never re-created per pointermove
   *  sample. `null` whenever no reference-dispense session is active. */
  const timestampNormalizerRef = useRef<PointerTimestampNormalizer | null>(null);

  /** the rendered dough width (CSS px), for the Canvas mozzarella's cut reach (#421) and every topping's cut footprint (#479 S3); 0 until measured.
   *  Read again whenever the stage becomes / stops being the RESULT's (`resultCompact`: the dough's width class changes, 196px there), not only on the
   *  ResizeObserver: a read that stayed at the CUT width made the footprint far too small on the RESULT (#514, WebKit 360x800). */
  const [doughPx, setDoughPx] = useState(0);
  const [doughEl, setDoughEl] = useState<HTMLDivElement | null>(null);
  useLayoutEffect(() => {
    if (!doughEl) return;
    const read = () => setDoughPx(Math.round(doughEl.getBoundingClientRect().width));
    read();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(read);
    observer.observe(doughEl);
    return () => observer.disconnect();
  }, [doughEl, resultCompact]);

  const setDoughElement = useCallback((element: HTMLDivElement | null) => {
    circleRef.current = element;
    setDoughEl(element);
    onDoughElementChange?.(element);
  }, [onDoughElementChange]);

  const onDispenseCommitRef = useRef(onDispenseCommit);
  const onDispenseProgressRef = useRef(onDispenseProgress);
  useEffect(() => {
    onDispenseCommitRef.current = onDispenseCommit;
    onDispenseProgressRef.current = onDispenseProgress;
  });

  useEffect(() => {
    pizzaRef.current = pizza;
  }, [pizza]);

  function resetSessionBuffers() {
    pendingDepositsRef.current = [];
    pendingTotalRef.current = 0;
  }

  function appendPendingDeposit(deposit: SauceDeposit) {
    pendingDepositsRef.current = [...pendingDepositsRef.current, deposit];
    pendingTotalRef.current += deposit.amount;
    onDispenseProgressRef.current(pendingDepositsRef.current);
    forceRender();
  }

  /** Ends the active session (if any), either committing its buffered deposits as one
   *  atomic action (`commit: true`, only ever called from a successful pointerup) or
   *  discarding them entirely (every abort path). Safe to call with no active session. */
  function endDispenseSession(commit: boolean) {
    if (dispenseRafRef.current !== null) {
      cancelAnimationFrame(dispenseRafRef.current);
      dispenseRafRef.current = null;
    }
    dispenseControllerRef.current?.stop();
    dispenseControllerRef.current = null;

    const session = activeSessionRef.current;
    activeSessionRef.current = null;
    timestampNormalizerRef.current = null;
    if (commit && session && pendingDepositsRef.current.length > 0) {
      onDispenseCommitRef.current(session.ingredientId, pendingDepositsRef.current);
    }
    resetSessionBuffers();
    onDispenseProgressRef.current([]);
    forceRender();
  }

  /** Pizza Cutting 1.0 Phase 2: hides the in-progress CUT preview line/cutter icon -- called on
   *  every commit and every abort trigger, mirroring `clearTrail`'s own role for the sauce
   *  paint trail. Safe to call with no active CUT gesture (a no-op opacity write). */
  function clearCutPreviewLine() {
    if (cutPreviewLineRef.current) cutPreviewLineRef.current.style.opacity = "0";
    if (cutCutterIconRef.current) cutCutterIconRef.current.style.opacity = "0";
  }

  /** Issue #418: draws the straight cut that release will commit (the drag's start fixed, its end at
   *  the finger, clipped to the pizza) plus the knife, whose blade tip is exactly the cut's end
   *  (the clipped end when the finger is past the rim; the finger itself while the drag misses the
   *  pizza). `path` is hidden while the drag misses the pizza. */
  function updateCutPreviewLine(path: readonly [DoughPoint, DoughPoint] | null, finger: DoughPoint) {
    const previewEl = cutPreviewLineRef.current;
    if (previewEl) {
      if (path) {
        previewEl.setAttribute("points", path.map((p) => `${p.x.toFixed(2)},${p.y.toFixed(2)}`).join(" "));
        previewEl.style.opacity = "1";
      } else {
        previewEl.style.opacity = "0";
      }
    }
    const cutterEl = cutCutterIconRef.current;
    if (cutterEl) {
      const tip = path ? path[1] : finger;
      cutterEl.style.left = `${tip.x}%`;
      cutterEl.style.top = `${tip.y}%`;
      cutterEl.style.opacity = "1";
    }
  }

  /** Shared cleanup for every abort trigger (ingredient change, Reference overlay open via
   *  `interactive`, BAKE via `interactive`, blur/hidden, window-level fallback): discards
   *  any active session, releases pointer capture if still held, and resets the gesture. */
  function abortActiveGesture() {
    const pointerId = gestureRef.current.pointerId;
    if (activeSessionRef.current) endDispenseSession(false);
    clearCutPreviewLine();
    if (pointerId !== null) {
      try {
        circleRef.current?.releasePointerCapture(pointerId);
      } catch {
        // Already released.
      }
    }
    clearTrail();
    gestureRef.current = createGestureState();
  }

  useEffect(() => {
    return () => {
      if (fadeTimeoutRef.current !== null) window.clearTimeout(fadeTimeoutRef.current);
      if (activeSessionRef.current) endDispenseSession(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- unmount-only cleanup.
  }, []);

  // If interaction is disabled mid-gesture -- BAKE starting via a second pointer while the
  // first is still down on the dough, or App.tsx setting `interactive` false while the
  // Reference popover is open -- abort immediately rather than letting a since-stale
  // pointerup still commit into a later phase or overlay-hidden state. This is the fix for
  // the Phase 3A BAKE race, generalized (Codex Broad Review MUST FIX 1) to every trigger
  // that can end a gesture out from under its own pointer events.
  useEffect(() => {
    if (interactive) return;
    abortActiveGesture();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [interactive]);

  // RESET_PIZZA changes canonical pizza state without changing `interactive` or the selected
  // ingredient, so neither lifecycle guard above can observe it. Reuse GameScreen's existing
  // reset generation (already consumed by IngredientTray) to invalidate the complete local
  // gesture transaction: controller/RAF, pending deposits, pointer capture, trail and gesture
  // refs. A later pointerup/cancel/lost-capture from the pre-reset pointer then sees no matching
  // gesture/session and cannot dispatch COMMIT_SAUCE_DISPENSE. The next pointerdown starts a
  // fresh session normally against the reset pizza.
  useEffect(() => {
    if (activeSessionRef.current || gestureRef.current.pointerId !== null) {
      abortActiveGesture();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- fires purely off the reset generation.
  }, [resetToken]);

  // Issue #32 Phase 2: a making-step confirmation (SAUCE -> CHEESE, CHEESE -> TOPPING) must
  // invalidate an in-flight gesture exactly like a whole-pizza RESET_PIZZA already does above
  // -- otherwise a slow drag started while SAUCE was still open could still commit its
  // COMMIT_SAUCE_DISPENSE after the player has already confirmed CHEESE. The reducer's own
  // `state.makingStep` gate (src/state/gameReducer.ts) is the final backstop either way; this
  // is what stops the gesture from surviving long enough to reach it.
  useEffect(() => {
    if (activeSessionRef.current || gestureRef.current.pointerId !== null) {
      abortActiveGesture();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- fires purely off the token bump.
  }, [makingStepToken]);

  // Pizza Cutting 1.0 Phase 2 (design doc §8.2.1): the angle-guide's own fade curve, reusing
  // BakeOverlay's already-shipped `computeGuideOpacity` unchanged -- full opacity for the first
  // few seconds of *this* CUT attempt (teaches the ideal spacing every time, never gated behind
  // a persisted first-time-only flag), fading to 0 afterward while the low-opacity center marker
  // (rendered separately, never fading) remains for the whole step. Keyed on `makingStepToken` so
  // entering CUT always restarts the fade at full opacity, matching every other per-step-entry
  // reset in this component (resetToken/makingStepToken gesture-abort effects above).
  useEffect(() => {
    if (!isCutStep || !interactive) return;
    const startTime = performance.now();
    function loop(now: number) {
      const elapsedSeconds = (now - startTime) / 1000;
      const opacity = computeGuideOpacity(elapsedSeconds);
      if (cutGuideGroupRef.current) cutGuideGroupRef.current.style.opacity = String(opacity);
      cutGuideRafRef.current = opacity > 0 ? requestAnimationFrame(loop) : null;
    }
    cutGuideRafRef.current = requestAnimationFrame(loop);
    return () => {
      if (cutGuideRafRef.current !== null) cancelAnimationFrame(cutGuideRafRef.current);
      cutGuideRafRef.current = null;
    };
  }, [isCutStep, interactive, makingStepToken]);

  // Codex Broad Review MUST FIX 1: an ingredient switch mid-hold (a second finger tapping a
  // different tray item while the first is still dispensing) must abort the session using
  // the ingredient it was *started* with, never silently continue under a stale
  // `isTomatoSauceReference` re-check against the *new* selection.
  useEffect(() => {
    const newId = activeIngredient?.id ?? null;
    if (activeIngredientIdRef.current === newId) return;
    activeIngredientIdRef.current = newId;
    // a squeeze stroke in progress belongs to the ingredient it started with: switching away discards it (nothing is placed)
    if (activeSessionRef.current || gestureRef.current.squeezePoints.length > 0) abortActiveGesture();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeIngredient]);

  // Codex Broad Review MUST FIX 3 / MUST FIX 9: a backgrounded tab or an app-switch on
  // mobile must never leave a dispense session (and its requestAnimationFrame loop) running
  // -- `visibilitychange`/`blur` abort it outright, independent of and in addition to
  // MAX_TICKS_PER_STEP's own defense against a stale session's next `step()` depositing a
  // huge backlog burst if this ever somehow failed to fire.
  useEffect(() => {
    function abortForBackgrounding() {
      // Issue #33 D1: this used to only check activeSessionRef (the sauce dispense session),
      // silently missing an in-progress DOUGH gesture (which never sets that ref) -- widened
      // to the same general "is any gesture live" check the resetToken/makingStepToken abort
      // effects already use, so backgrounding the tab mid-stretch discards it too.
      if (activeSessionRef.current || gestureRef.current.pointerId !== null) abortActiveGesture();
    }
    function handleVisibilityChange() {
      if (document.hidden) abortForBackgrounding();
    }
    window.addEventListener("blur", abortForBackgrounding);
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      window.removeEventListener("blur", abortForBackgrounding);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Codex Broad Review MUST FIX 9 -- window-level pointerup/pointercancel fallback: if
  // setPointerCapture ever fails (some browsers can refuse it) and the finger lifts off
  // after leaving the dough element, the native pointerup fires on whatever element is now
  // under it, never bubbling through this component's own onPointerUp/onPointerCancel at
  // all. This window listener is the backstop -- a no-op whenever the element-level handler
  // already handled the same event (see below), so it never double-processes the normal,
  // captured case.
  useEffect(() => {
    function handleWindowPointerEnd(event: PointerEvent) {
      const g = gestureRef.current;
      if (g.pointerId !== event.pointerId) return; // already handled by the element itself.
      if (activeSessionRef.current?.pointerId === event.pointerId) {
        endDispenseSession(event.type === "pointerup");
      }
      clearCutPreviewLine();
      clearTrail();
      gestureRef.current = createGestureState();
    }
    window.addEventListener("pointerup", handleWindowPointerEnd);
    window.addEventListener("pointercancel", handleWindowPointerEnd);
    return () => {
      window.removeEventListener("pointerup", handleWindowPointerEnd);
      window.removeEventListener("pointercancel", handleWindowPointerEnd);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function clearTrail() {
    if (fadeTimeoutRef.current !== null) {
      window.clearTimeout(fadeTimeoutRef.current);
      fadeTimeoutRef.current = null;
    }
    const path = pathRef.current;
    if (path) {
      path.setAttribute("d", "");
      path.classList.remove("pizza-paint-trail__stroke--fade");
    }
  }

  /** Expansion Batch 13 (#708): extends the squeeze stroke with one point; points off the dough are ignored and the stroke stops growing at the length cap. */
  function appendSqueezePoint(point: DoughPoint) {
    const g = gestureRef.current;
    if (g.squeezeFull || !pan.contains(point.x, point.y)) return;
    const last = g.squeezePoints[g.squeezePoints.length - 1];
    if (last && Math.hypot(point.x - last.x, point.y - last.y) < SQUEEZE_MIN_STEP / 3) return;
    const next = [...g.squeezePoints, { x: point.x, y: point.y }];
    const capped = capTrailLength(next);
    g.squeezePoints = capped;
    if (trailLength(next) > SQUEEZE_MAX_LENGTH) g.squeezeFull = true;
    pathRef.current?.setAttribute("d", trailPathD(capped));
  }

  function appendTrailPoint(x: number, y: number) {
    const g = gestureRef.current;
    g.pathD += g.pathD ? ` L ${x.toFixed(2)} ${y.toFixed(2)}` : `M ${x.toFixed(2)} ${y.toFixed(2)}`;
    pathRef.current?.setAttribute("d", g.pathD);
  }

  // PR #26 Final P2 Follow-up #2 (discussion_r4021268603): SPREAD ingredients have no working
  // keyboard activation (see handleKeyDown below), so the dough must not advertise one via
  // tabIndex/aria-label while one is selected -- misleading assistive tech about a control that
  // silently does nothing useful is worse than temporarily dropping it from the tab order.
  // Scatter (TAP_PLACE) toppings are completely unaffected.
  // Issue #33 D1: DOUGH has no keyboard equivalent yet either (same gap as sauce painting,
  // tracked under Issue #27 -- not reinvented here per the D0 audit's own scope note), so it
  // must not advertise a "place material" tab stop/aria-label a keypress can't actually do
  // anything useful with.
  const isKeyboardPlaceable = interactive && !isPaintMode && !isDoughStep && !isCutStep;

  /** Starts a Phase 4A-1A dispense session for `pointerId` at `dough`, snapshotting the
   *  ingredient it's for, and drives it from a requestAnimationFrame loop keyed on real
   *  timestamps (never on how many pointermove events fire) -- see
   *  SauceDispenseController's own doc comment for why. `startTimestamp` is the single
   *  `performance.now()` sample taken at pointerdown, shared with the
   *  `PointerTimestampNormalizer` constructed alongside it so both agree on "now" at the
   *  exact same instant. */
  function startDispenseSession(
    pointerId: number,
    ingredientId: string,
    dough: DoughPoint,
    startTimestamp: number,
  ) {
    sessionTokenCounterRef.current += 1;
    const token = sessionTokenCounterRef.current;
    activeSessionRef.current = { token, pointerId, ingredientId };
    resetSessionBuffers();

    const controller = new SauceDispenseController({
      onDeposit: (deposit) => appendPendingDeposit(deposit),
      getTotalDispensed: () => sauceUsedTotal(pizzaRef.current) + pendingTotalRef.current,
      getHeadroom: () => sauceHeadroom(pizzaRef.current, ingredientId, pendingTotalRef.current),
    });
    dispenseControllerRef.current = controller;
    controller.start(startTimestamp, dough);

    const loop = (now: number) => {
      if (activeSessionRef.current?.token !== token) return; // superseded/stopped -- self-halt.
      controller.step(now);
      dispenseRafRef.current =
        controller.isActive && activeSessionRef.current?.token === token
          ? requestAnimationFrame(loop)
          : null;
    };
    dispenseRafRef.current = requestAnimationFrame(loop);
  }

  function handlePointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    if (dough2.handlers.onPointerDown(event)) return;
    if (!interactive || !circleRef.current) return;
    if (gestureRef.current.pointerId !== null) return; // ignore multi-touch: first finger wins

    const rect = circleRef.current.getBoundingClientRect();
    const dough = clientPointToDoughPercent(event.clientX, event.clientY, rect);
    // Issues #418/#891: CUT and PAINT strokes may start outside the pizza (the capture zone
    // extends past it) and become active where the finger crosses the rim. For PAINT this only
    // arms the gesture; the timed session starts below for an inside press, or in
    // processMovePoint for the first inside sample. Other gestures still need an inside press.
    if (!isCutStep && !isPaintMode && !pan.contains(dough.x, dough.y)) return;
    // design doc §8.4: once the cut limit is reached, a new press simply starts no gesture at
    // all (mirrors every other "reject at the source" gate in this component) -- ADD_CUT_LINE's
    // own reducer-level guard is the real backstop, this is purely to avoid a confusing
    // "nothing happens on release" interaction.
    if (isCutStep && cutState.lines.length >= cutLimit) return;

    clearTrail();
    gestureRef.current = {
      pointerId: event.pointerId,
      rect,
      startClientX: event.clientX,
      startClientY: event.clientY,
      startDough: dough,
      dragging: false,
      pathD: "",
      lastInsideDough: dough,
      cutStart: isCutStep ? dough : null,
      cutPath: null,
      squeezePoints: isSqueezeMode ? [dough] : [],
      squeezeFull: false,
    };

    // MUST FIX 9: prevents this press from also producing a compatibility mouse event, a
    // text-selection drag, or (combined with the CSS below) a long-press context menu/
    // callout competing with the dispenser's own long-press gesture.
    event.preventDefault();

    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Some browsers can refuse capture; the window-level fallback above covers release.
    }

    // Issue #32 sauce parity fix: every spread (sauce) ingredient uses this same incremental
    // dispense/heatmap session, whether or not it's the current recipe's own required sauce --
    // see COMMIT_SAUCE_DISPENSE's own comment (src/state/gameReducer.ts) for why a mismatched
    // sauce no longer needs (or gets) a different gesture contract.
    const wantsDispenseSession = isPaintMode;
    if (wantsDispenseSession && activeIngredient) {
      // Human Feel Fix 2: no trail point here (unlike the legacy paint-drag path below) --
      // a dispense session's visual is the sauce heatmap alone (see showSauceHeatmap/the
      // canvas draw effect further down), which already re-renders every tick. A raw
      // pointer-path stroke drawn on top of it is what iPhone retesting flagged
      // as "looks like a thick red line", not "sauce spreading" -- see
      // docs/reports/PIZZA_GAME_Phase4A-1B_iPhone-HumanFeel-Fix2_Result.md.
      // Timestamp-preservation follow-up: one performance.now() sample here seeds the
      // normalizer even when an outside press only arms the gesture. An inside press shares it
      // with controller.start(); an outside press uses the first inside move's normalized time
      // as controller.start(), so time outside the dough never dispenses sauce.
      const startTimestamp = performance.now();
      timestampNormalizerRef.current = new PointerTimestampNormalizer(
        event.nativeEvent.timeStamp,
        startTimestamp,
      );
      if (pan.contains(dough.x, dough.y)) {
        startDispenseSession(event.pointerId, activeIngredient.id, dough, startTimestamp);
      }
    }
  }

  function processMovePoint(
    clientX: number,
    clientY: number,
    pointerId: number,
    rawEventTimestamp: number,
  ) {
    const g = gestureRef.current;
    if (!g.rect) return;

    const dough = clientPointToDoughPercent(clientX, clientY, g.rect);
    const session = activeSessionRef.current;

    // Issue #891: an outside PAINT press is an armed gesture, not a dispense session. Start
    // the unchanged 50ms time-based controller at the first inside sample so an outside-only
    // tap remains a no-op while an outside-to-inside stroke paints normally from entry onward.
    if (
      !session &&
      isPaintMode &&
      activeIngredient &&
      pointerId === g.pointerId &&
      pan.contains(dough.x, dough.y)
    ) {
      g.lastInsideDough = dough;
      const normalizedTimestamp =
        timestampNormalizerRef.current?.normalize(rawEventTimestamp) ?? performance.now();
      startDispenseSession(pointerId, activeIngredient.id, dough, normalizedTimestamp);
      return;
    }

    if (session && session.pointerId === pointerId) {
      // Reference dispense mode: quantity comes from the timer loop started in
      // startDispenseSession() above, or -- for a swipe faster than that clock -- from the
      // length of the finger's own path (SauceDispenseController: max(time ticks, trail
      // ticks), never their sum). A move records the finger's timestamped path; it only ever
      // deposits by distance travelled, never per event, so a drag firing many pointermove
      // events dispenses exactly as much as the same drag reported in a few.
      //
      // Timestamp-preservation follow-up: `rawEventTimestamp` is *this specific sample's*
      // own event.timeStamp (the main event's, or one coalesced sample's -- see
      // handlePointerMove) normalized through this gesture's one PointerTimestampNormalizer,
      // never a freshly-read performance.now(). Re-stamping every sample with "now" at the
      // moment this loop runs is exactly the bug this fixes: on a slow/coalesced frame,
      // several samples processed in the same synchronous loop would otherwise all collapse
      // to nearly the same instant, destroying the finger's real movement-over-time history
      // that SauceDispenseController's tick interpolation depends on. Human Feel Fix 2: no
      // appendTrailPoint here -- see the matching comment in handlePointerDown above.
      if (pan.contains(dough.x, dough.y)) g.lastInsideDough = dough;
      const normalizedTimestamp =
        timestampNormalizerRef.current?.normalize(rawEventTimestamp) ?? performance.now();
      dispenseControllerRef.current?.move(dough, normalizedTimestamp);
      return;
    }

    // Issue #418: CUT is a straight drag. The start (where the finger went down) never moves; only the
    // end follows the finger, and the line shown is the line release commits. No drag threshold: the
    // line appears as soon as it has TRACE_MIN_LENGTH of pizza under it.
    if (isCutStep) {
      if (!g.cutStart) return;
      g.cutPath = buildDragCutPath(g.cutStart, dough);
      g.dragging = g.cutPath !== null;
      updateCutPreviewLine(g.cutPath, dough);
      return;
    }

    if (!g.dragging) {
      const dx = clientX - g.startClientX;
      const dy = clientY - g.startClientY;
      if (Math.hypot(dx, dy) < DRAG_THRESHOLD_PX) return;
      g.dragging = true;
      if (unselectedStep === "SAUCE" || (freeCookSelectionHints && unselectedStep)) {
        setSelectionHintStep(unselectedStep);
      }
      if (isPaintMode) appendTrailPoint(g.startDough.x, g.startDough.y);
    }

    if (pan.contains(dough.x, dough.y)) g.lastInsideDough = dough;
    if (isPaintMode) appendTrailPoint(dough.x, dough.y);
    if (isSqueezeMode) appendSqueezePoint(dough);
  }

  function handlePointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    if (dough2.handlers.onPointerMove(event)) return;
    const g = gestureRef.current;
    if (g.pointerId !== event.pointerId || !g.rect) return;

    // Coalesced events give the finer-grained samples the browser batched between frames,
    // so a fast drag still produces a continuous trail instead of a few widely-spaced dots.
    // Timestamp-preservation follow-up: each sample's *own* event.timeStamp travels with it
    // all the way to processMovePoint/the dispense controller now -- getCoalescedEvents()'s
    // whole value is recovering the finger's real sub-frame movement *and timing* history on
    // a slow/coalesced frame, which re-stamping every sample with a fresh performance.now()
    // (the pre-fix behavior) silently threw away. When it returns entries, they fully
    // replace the single main-event entry below (never concatenated) -- per spec the target
    // event's own sample is itself the last entry in that list, so this never double-
    // registers it alongside the array.
    let events: Array<{ clientX: number; clientY: number; timeStamp: number }> = [
      event.nativeEvent,
    ];
    try {
      const coalesced = event.nativeEvent.getCoalescedEvents?.();
      if (coalesced && coalesced.length > 0) events = coalesced;
    } catch {
      // Fall back to the single event above.
    }

    for (const point of events) {
      processMovePoint(point.clientX, point.clientY, event.pointerId, point.timeStamp);
    }
  }

  function releaseCapture(event: ReactPointerEvent<HTMLDivElement>) {
    try {
      event.currentTarget.releasePointerCapture(event.pointerId);
    } catch {
      // Already released (browser auto-releases on up/cancel in most cases).
    }
  }

  function handlePointerUp(event: ReactPointerEvent<HTMLDivElement>) {
    if (dough2.handlers.onPointerUp(event)) return;
    const g = gestureRef.current;
    if (g.pointerId !== event.pointerId) return;
    releaseCapture(event);

    const session = activeSessionRef.current;
    if (session && session.pointerId === event.pointerId) {
      // MUST FIX 7: the *only* place a dispense session's buffered deposits are ever
      // committed to canonical state -- a successful, in-element pointerup.
      endDispenseSession(true);
      pathRef.current?.classList.add("pizza-paint-trail__stroke--fade");
      fadeTimeoutRef.current = window.setTimeout(clearTrail, TRAIL_FADE_MS);
      gestureRef.current = createGestureState();
      return;
    }

    const rect = g.rect;
    if (!rect) {
      gestureRef.current = createGestureState();
      return;
    }

    // Issue #418: CUT has no "tap" outcome -- a press with no real drag (or a line shorter than
    // TRACE_MIN_LENGTH on the pizza) is discarded. The drag's straight line commits at once as
    // shown, ahead of every other branch since CUT is mutually exclusive with sauce paint/topping
    // drag by construction (`makingStep` gate).
    if (isCutStep) {
      clearCutPreviewLine();
      if (g.dragging && g.cutPath) {
        // Commit exactly the line that was shown. The release coordinates are deliberately not used:
        // if the finger's last position differs from the last pointermove the player saw, committing
        // it would make the cut jump away from the displayed line.
        const line = buildTracedCutLine(g.cutPath);
        if (line) onAddCutLine(line);
      }
      gestureRef.current = createGestureState();
      return;
    }

    // Issue #891: releasing an outside-only armed PAINT gesture must preserve the old no-op
    // contract and must not fall through to the legacy onTap sauce path.
    if (isPaintMode) {
      gestureRef.current = createGestureState();
      return;
    }

    if (unselectedStep && (unselectedStep === "CHEESE" || unselectedStep === "TOPPING" || freeCookSelectionHints)) {
      setSelectionHintStep(unselectedStep);
    }

    if (unselectedStep && (freeCookSelectionHints || (unselectedStep === "SAUCE" && g.dragging))) {
      gestureRef.current = createGestureState();
      return;
    }

    if (!g.dragging) {
      // Tap: unchanged Phase 2C one-tap behavior.
      onTap(g.startDough.x, g.startDough.y);
      gestureRef.current = createGestureState();
      return;
    }

    if (isSqueezeMode) {
      // Expansion Batch 13 (#708, "案A"): a stroke places ONE piece along the path (capped at 60% of the dough's diameter); one that never really moved is a tap.
      const points = g.squeezePoints;
      if (points.length >= 2 && trailLength(points) >= SQUEEZE_MIN_LENGTH) {
        onPlaceTrail?.(points);
      } else {
        const anchor = points.length > 0 ? trailAnchor(points) : g.startDough;
        if (pan.contains(anchor.x, anchor.y)) onTap(anchor.x, anchor.y);
      }
      clearTrail();
      gestureRef.current = createGestureState();
      return;
    }

    if (!isPaintMode) {
      // Topping drag is out of scope for this phase: commit a single point at release,
      // matching the previous click-based placement exactly (no multi-drop from a drag).
      const dough = clientPointToDoughPercent(event.clientX, event.clientY, rect);
      if (pan.contains(dough.x, dough.y)) onTap(dough.x, dough.y);
      gestureRef.current = createGestureState();
      return;
    }

    // Sauce paint (legacy, non-Reference path): commit wherever the stroke last touched the
    // dough, clamped onto it so releasing just past the rim still lands cleanly instead of
    // doing nothing.
    const commitPoint = g.lastInsideDough ?? g.startDough;
    const clamped = pan.clamp(commitPoint.x, commitPoint.y);
    onTap(clamped.x, clamped.y);

    // Let the freehand trail sit for a beat, then fade it as the real sauce layer spreads in
    // (Phase 2C's sauce-spread keyframes), so painting reads as "this became the sauce".
    pathRef.current?.classList.add("pizza-paint-trail__stroke--fade");
    fadeTimeoutRef.current = window.setTimeout(clearTrail, TRAIL_FADE_MS);

    gestureRef.current = createGestureState();
  }

  function handlePointerCancel(event: ReactPointerEvent<HTMLDivElement>) {
    if (dough2.handlers.onPointerCancel(event)) return;
    const g = gestureRef.current;
    if (g.pointerId !== event.pointerId) return;
    releaseCapture(event);
    if (activeSessionRef.current?.pointerId === event.pointerId) endDispenseSession(false);
    clearCutPreviewLine();
    clearTrail();
    gestureRef.current = createGestureState();
  }

  function handleLostPointerCapture(event: ReactPointerEvent<HTMLDivElement>) {
    if (dough2.handlers.onPointerCancel(event)) return;
    // A browser can revoke pointer capture without ever firing pointercancel (e.g. a system
    // gesture stealing it) -- treat that exactly like pointercancel so a dispense session
    // (or an in-progress topping/sauce/dough/CUT gesture) can never keep running with nothing
    // left able to stop it. Safe even when this pointerId was never the active gesture.
    const g = gestureRef.current;
    if (g.pointerId !== event.pointerId) return;
    if (activeSessionRef.current?.pointerId === event.pointerId) endDispenseSession(false);
    clearCutPreviewLine();
    clearTrail();
    gestureRef.current = createGestureState();
  }

  function handleContextMenu(event: ReactMouseEvent<HTMLDivElement>) {
    // MUST FIX 9: a long-press dispense hold must never surface the browser's own
    // long-press context menu / callout mid-gesture.
    if (gestureRef.current.pointerId !== null) event.preventDefault();
  }

  function handleKeyDown(event: ReactKeyboardEvent<HTMLDivElement>) {
    if (!interactive || (event.key !== "Enter" && event.key !== " ")) return;
    event.preventDefault();
    // PR #26 Final P2 Follow-up #2 (discussion_r4021268603): a SPREAD ingredient (tomato-sauce's
    // Reference dispense path) has no real keyboard interaction yet -- the generic center-point
    // onTap silently dispatches APPLY_SAUCE without ever populating sauceDeposits, so Reference
    // Sauce rendering (which only draws from deposits) and Sauce Metrics both stay blank/zero
    // while pizza state has actually changed. Rather than invent a keyboard Sauce painter in
    // this PR, don't expose a "placement" for SPREAD at all; scatter (TAP_PLACE) toppings are
    // unaffected and keep the exact behavior below. isKeyboardPlaceable (tabIndex/aria-label
    // below) already keeps the dough out of the tab order in this state, but this guard is the
    // one that actually matters -- a click can still focus a tabIndex={-1} element.
    if (isPaintMode) return;
    // discussion_r4021268607: holding Enter/Space auto-repeats keydown, and each event used to
    // call onTap again -- one physical key press must place at most one piece.
    if (event.repeat) return;
    onTap(50, 50);
  }

  const sauceId = currentSauceId(pizza) ?? undefined;
  const sauceIngredient = sauceId ? getIngredient(sauceId) : undefined;
  const isOilSauce = sauceIngredient?.id === "olive-oil";
  const isLightSauce = isLightSauceId(sauceIngredient?.id ?? (activeIngredient?.category === "sauce" ? activeIngredient.id : undefined));
  const bakeState = bakeProgress !== null ? classifyBake(bakeProgress, recipe.bakeTarget) : null;
  // M3A Bake Judgment: `bakeHeat` (see ../logic/bakeVisual.ts's own file header) is the
  // continuous doneness scalar every visual below reads instead of `bakeState` -- `bakeState`
  // itself is kept only for the one thing that still legitimately wants a hard reveal, the
  // RESULT-screen perfect glow further down (gated on `resultRevealed`, i.e. after the
  // player has already committed their CONFIRM_BAKE tap, not a BAKE-time "tell").
  const bakeHeat = bakeProgress === null ? 0 : computeBakeHeat(bakeProgress, recipe.bakeTarget);
  const doughColors = bakeProgress === null ? null : doughVisualColors(bakeHeat);
  const doughShapeStyle: CSSProperties | undefined = doughColors
    ? {
        background: `radial-gradient(circle at 40% 35%, ${doughColors.colorA}, ${doughColors.colorB} 85%)`,
      }
    : undefined;
  // Issue #1026 (finding A): the crust / sauce tint the classes below used to switch at the window edges, now continuous.
  const bakeTintStyle = bakeProgress === null ? undefined : (bakeTintVars(bakeHeat) as CSSProperties);
  const cheeseFrame = bakeProgress === null ? null : cheeseVisualFrame(bakeHeat);
  const cheeseStyle: CSSProperties | undefined = cheeseFrame
    ? ({
        "--bake-melt-scale": cheeseFrame.scale,
        filter: `brightness(${cheeseFrame.brightness.toFixed(3)}) saturate(${cheeseFrame.saturate.toFixed(3)}) sepia(${cheeseFrame.sepia.toFixed(3)})`,
      } as CSSProperties)
    : undefined;
  const cheesePieceStyle = (ingredient: Ingredient): CSSProperties | undefined => {
    const glyphScale = doughScaledGlyph(ingredient.id, resultCompact);
    if (glyphScale && doughPx > 0) {
      return {
        ...cheeseStyle,
        "--cheese-glyph-size": `${doughPx * glyphScale}px`,
        "--piece-rank-scale": 1,
        "--piece-phase-scale": 1,
      } as CSSProperties;
    }
    return cheeseStyle;
  };
  // Gameplay UX PR-E (Finished Pizza Visual 2.0): a non-cheese topping's own dedicated,
  // continuous roast curve (../logic/bakeVisual.ts's own file comment on `toppingVisualFrame`
  // explains why this replaces reusing `cheeseStyle` for every topping) -- keyed per-ingredient
  // so a green herb (`bakeRoastResistant`) gets the far-gentler curve. The emoji's own baseline
  // `drop-shadow` is re-composed into the same `filter` value explicitly (a CSS `filter` is
  // never additive across a class + inline style on the same element -- the inline value used
  // to silently drop it) so toppings keep their visual "pop" through every bake stage.
  const toppingPieceStyle = (ingredient: Ingredient): CSSProperties | undefined => {
    const glyphScale = doughScaledGlyph(ingredient.id, resultCompact);
    const size = glyphScale && doughPx > 0 ? { fontSize: doughPx * glyphScale } : undefined;
    if (bakeProgress === null || ingredient.id === "egg") return size;
    const frame = toppingVisualFrame(bakeHeat, ingredient.bakeRoastResistant === true);
    return {
      ...size,
      filter: `brightness(${frame.brightness.toFixed(3)}) saturate(${frame.saturate.toFixed(3)}) sepia(${frame.sepia.toFixed(3)}) drop-shadow(0 2px 2px rgba(0, 0, 0, 0.3))`,
    } as CSSProperties;
  };
  const bakeCharIntensity = bakeProgress === null ? 0 : charIntensity(bakeHeat);
  const bakeRawSheenIntensity = bakeProgress === null ? 0 : rawSheenIntensity(bakeHeat);
  // sauceOrigin.x/y are dough-local percent, but the clip-path "at X% Y%" on .pizza-sauce-layer
  // resolves against that layer's own box, which is inset 6% from the dough. Re-project into
  // the sauce layer's coordinate space so the spread starts under the tap/paint point.
  const sauceOrigin = pizza.sauceOrigin ?? { x: 50, y: 50 };
  const sauceOriginStyle = {
    "--sauce-origin-x": `${toSauceLayerPercent(sauceOrigin.x)}%`,
    "--sauce-origin-y": `${toSauceLayerPercent(sauceOrigin.y)}%`,
  } as CSSProperties;
  const trailStrokeStyle = { stroke: activeIngredient?.color ?? "#c73b2e" } as CSSProperties;

  // Pizza Cutting 1.0 Phase 2 (design doc §8.2): `cutRequiredCount` evenly-spaced full diameters
  // through the dough's exact center -- the "aim for these" guide, faded by the effect above.
  const cutGuideLines = useMemo(() => {
    if (!isCutStep) return [];
    const lines: { x1: number; y1: number; x2: number; y2: number }[] = [];
    for (let i = 0; i < cutRequiredCount; i += 1) {
      const angle = (Math.PI * i) / cutRequiredCount;
      const dx = Math.cos(angle) * DOUGH_RADIUS;
      const dy = Math.sin(angle) * DOUGH_RADIUS;
      lines.push({
        x1: DOUGH_CENTER - dx,
        y1: DOUGH_CENTER - dy,
        x2: DOUGH_CENTER + dx,
        y2: DOUGH_CENTER + dy,
      });
    }
    return lines;
  }, [isCutStep, cutRequiredCount]);

  // The shape drawn is always the canonical committed `pizza.doughShape`: the shop model's DOUGH step shapes the dough in its own
  // layer (./dough2/useDough2Shaping.ts) and commits through `onDoughStretchCommit`.
  const displayDoughShape: DoughShape = pizza.doughShape;
  // objectBoundingBox clipPath units (0-1 fractions) so the clip stays correct regardless of
  // .pizza-dough's own responsive rendered pixel size (min(78vw, 300px)) -- see the CSS's own
  // comment on .pizza-dough-shape for why clip-path targets the dedicated inner layer rather
  // than .pizza-dough itself.
  // Dough Shaping 2.0 (finding a): a dough shaped in the shop model's DOUGH step is drawn with its own full outline in every later step
  // (../logic/dough2/dough2Session.ts `dough2OutlineFor`); any other shape -- legacy, a restored round -- from its 8 points as before.
  const dough2Outline = dough2OutlineFor(displayDoughShape);
  const doughClipPathD = useMemo(
    () => (dough2Outline ? outlinePath(dough2Outline, 0.01) : smoothDoughShapeForDisplay(displayDoughShape, 0.01)),
    [displayDoughShape, dough2Outline],
  );

  // Sauce parity keeps the Phase 4A-1A visual-truth contract for every recipe: the sauce is
  // represented only by the field-derived heatmap while a gesture is pending and after it
  // commits. A flat, full-circle fill would misrepresent low coverage as sauce everywhere.
  // Issue #32 sauce parity fix: this used to require the *committed* sauce to match
  // `sauceInteractionProfile.ingredientId` -- that made a committed off-recipe sauce fall
  // back to the flat legacy layer below even though COMMIT_SAUCE_DISPENSE (the only action
  // that ever populates `sauceDeposits`) now accepts every sauce ingredient. Checking
  // `sauceDeposits.length` instead keys off which *path* actually produced this pizza's
  // committed sauce -- the legacy one-shot `APPLY_SAUCE` always resets deposits to `[]`
  // (gameReducer.ts), so any non-empty deposit log can only have come from the dispense
  // pipeline, whatever ingredient it's for.
  const hasCommittedFieldDeposits = pizza.sauceDeposits.length > 0;
  const hasActiveDispenseSession = activeSessionRef.current !== null;
  const isFieldSauceContext = hasCommittedFieldDeposits || hasActiveDispenseSession;
  const effectiveDeposits = useMemo<readonly SauceDeposit[]>(() => {
    if (!isFieldSauceContext || pendingDepositsRef.current.length === 0) {
      return pizza.sauceDeposits;
    }
    return [...pizza.sauceDeposits, ...pendingDepositsRef.current];
    // pendingVersion is the reactive proxy for pendingDepositsRef.current -- see its own
    // declaration above.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isFieldSauceContext, pizza.sauceDeposits, pendingVersion]);
  const showSauceHeatmap = isFieldSauceContext && effectiveDeposits.length > 0;
  const fieldSauceColor = sauceIngredient?.color ?? activeIngredient?.color ?? "#c73b2e";
  // Issue #489 B3: remaining-sauce gauge, SAUCE step only. It reads the SAME ledger headroom the dispenser caps on
  // (`sauceHeadroom`: the active kind's own 100% and the pizza-wide total, whichever binds), so gauge and cap cannot
  // disagree. Per kind: switching to a kind not yet used shows that kind's own bottle; the pizza-wide cap can still drain it.
  // pendingTotalRef is re-read on every pendingVersion bump, like pendingDepositsRef above.
  // #885 P6: before a sauce is selected there is no resource to identify. Hiding the gauge in
  // that state avoids presenting its old red fallback as an unexplained bar at the screen edge.
  const showSauceGauge = makingStep === "SAUCE" && interactive && !resultCompact && activeIngredient?.category === "sauce";
  const sauceGaugeCommitted = sauceGaugeUsed(pizza, activeIngredient?.id ?? sauceId ?? "");
  // Sauce B2 (layered painting): with two or more sauce kinds on the pizza (committed, or one in progress over another) each
  // kind is drawn as its own layer, the first laid at the bottom. `null` (fewer than two kinds) keeps the single heatmap below
  // exactly as it has always been drawn, so a one-sauce pizza never takes the layered path.
  // Owner Decision on PR #494: layers are chronological runs (later paint over earlier, whatever the kind). The committed runs are
  // memoized on the deposit log, so a tick of the stroke in progress rebuilds only the top run and no earlier canvas is redrawn.
  // Each commit hands the previous runs back in, so only the run it extended or added is a new object (no earlier canvas repaints).
  const previousSauceRunsRef = useRef<SauceLayer[]>([]);
  const committedSauceRuns = useMemo(() => {
    const runs = sauceRunsOf(pizza, previousSauceRunsRef.current);
    previousSauceRunsRef.current = runs;
    return runs;
  }, [pizza.sauceIds, pizza.sauceDeposits]); // eslint-disable-line react-hooks/exhaustive-deps
  const sauceLayers = useMemo(
    () =>
      isFieldSauceContext
        ? layersWithPending(committedSauceRuns, pendingDepositsRef.current, activeSessionRef.current?.ingredientId ?? null)
        : null,
    // pendingVersion is the reactive proxy for pendingDepositsRef.current -- see its own declaration above.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [isFieldSauceContext, committedSauceRuns, pendingVersion],
  );

  // Issue #167 PR-B (Reference Truth): the field-rasterization pipeline lives in
  // `SauceHeatmapCanvas`, and the overflow markers in `OverflowMarkerCanvas` (Issue #418) -- both
  // pure functions of their props, so a cut pizza can render one copy per piece.

  // Issue #418: the pizza "body" (dough silhouette + sauce + toppings + bake look) is rendered by
  // these two functions so a cut pizza can draw one copy per piece. Uncut, `PizzaStage` renders them
  // once exactly as before. The silhouette's <clipPath> is defined once, outside the body.
  /** Class list of one sauce layer's canvases: the same tokens the single heatmap carries (the olive-oil treatment, the bake
   *  tint), plus the kind so tests and the browser checks can tell the layers apart. */
  /** D2-a2: a square pan's heatmap canvases are also clipped to the pan after their blur (the square rasterizer already masks the pixels). */
  const panCanvasClass = squarePan ? " square-sauce-canvas" : "";
  const sauceLayerClassName = (ingredientId: string, bake: typeof bakeState) =>
    `pizza-sauce-heatmap ${ingredientId === "olive-oil" ? "pizza-sauce-heatmap--oil" : ""}${
      isLightSauceId(ingredientId) ? " pizza-sauce-heatmap--light" : ""
    } ${
      bake ? `pizza-sauce-heatmap--${bake}` : ""
    } pizza-sauce-heatmap--kind-${ingredientId}`;

  // D2-a2: on a square pan the dough is the pan's sheet, never the round silhouette (which would show under the tray). While the square dough layer is
  // up (DOUGH) it paints the sheet itself; after 「次へ」 this flat plate carries the same bake colour as the round `.pizza-dough-shape`.
  // Finding a: the square pan's plate follows the sheet the player spread in the DOUGH step (its outline), else the full pan as before.
  const squareOutline = squarePan ? dough2OutlineFor(squareDough?.dough ?? pizza.squareDough) : null;
  const renderShapeLayer = () =>
    dough2Enabled ? null : squarePan ? (
      <div
        className="pizza-dough-square"
        aria-hidden="true"
        data-dough2-outline={squareOutline ? "true" : undefined}
        style={squareOutline ? { ...doughShapeStyle, clipPath: outlinePolygonCss(squareOutline) } : doughShapeStyle}
      />
    ) : showDoughShape ? (
      <div
        className="pizza-dough-shape"
        aria-hidden="true"
        style={{ clipPath: `url(#${doughClipId})`, ...doughShapeStyle }}
      />
    ) : null;

  const pieceLayout = useMemo(
    () => computePieceLayout(cutState.lines, pizza.doughShape),
    [cutState.lines, pizza.doughShape],
  );
  // #951: every piece is drawn through a clip chain of a FIXED depth (PIECE_CLIP_DEPTH, or more should there ever be more cuts): one clip per
  // cut, the rest of the chain plain wrappers. A new cut then only fills the next link of the chain instead of deepening every piece's tree,
  // so React keeps the pieces already drawn -- their sauce / cheese canvases are not built again on every cut (Android ran short of canvas
  // memory with every piece's canvases rebuilt per cut). The clips themselves are exactly the ones drawn before.
  const pieceClips = useMemo(() => {
    if (!pieceLayout) return [];
    const depth = Math.max(PIECE_CLIP_DEPTH, pieceLayout.cuts.length);
    return pieceLayout.pieces.map((piece) =>
      Array.from({ length: depth }, (_, i) => (i < pieceLayout.cuts.length ? polygonClip(piece.sides[i] ? pieceLayout.cuts[i].sideA : pieceLayout.cuts[i].sideB) : undefined)),
    );
  }, [pieceLayout]);
  const toppingPlacements = useMemo(() => {
    if (!pieceLayout) return null;
    return new Map(
      pizza.toppings.map((t) => {
        // the Canvas mozzarella is drawn wider than a topping's usual reach once melted: reach as far as the pool really extends (#421).
        // Every other topping reaches as far as its own drawing (its size class x the dough's measured width, #479 S3): the circle round it is intersected with each piece's outline
        const glyphScale = doughScaledGlyph(t.ingredientId, resultCompact);
        // the baked white extends past the egg SVG's viewBox; reserve enough reach on both sides of a cut.
        const footprintScale = t.ingredientId === "egg" && !usesBoiledEggSlices(recipe.id) ? 1.34 : 1;
        const reach =
          t.ingredientId === "mozzarella" && CHEESE_RENDER_MODE.kind === "canvas"
            ? Math.max(TOPPING_REACH, cheesePoolReachPercent(Math.round(CHEESE_RENDER_MODE.sizePx * activeToppingRankScale(t.ingredientId)), doughPx))
            : glyphScale !== undefined
              ? toppingFootprintRadiusPercent((doughPx * glyphScale * footprintScale) / TOPPING_BOX_PX, doughPx)
              : toppingFootprintRadiusPercent(activeToppingRankScale(t.ingredientId) * toppingPhaseScale(t.ingredientId, resultCompact), doughPx);
        const own = placeTopping(pieceLayout, t.x, t.y, reach);
        if (!t.trail || t.trail.length < 2) return [t.id, own] as const;
        // A squeezed stroke is long: it belongs to EVERY piece it crosses (not only the ones round its anchor), and each piece draws it through its own clip.
        const crossed = new Set<number>(own.halves);
        for (const point of densifyTrail(t.trail)) {
          const here = placeTopping(pieceLayout, point.x, point.y, reach);
          crossed.add(here.home);
          for (const half of here.halves) crossed.add(half);
        }
        crossed.delete(own.home);
        return [t.id, { home: own.home, halves: [...crossed] }] as const;
      }),
    );
  }, [pieceLayout, pizza.toppings, doughPx, resultCompact, recipe.id]);
  /** Toppings drawn in one piece: those whose centre is in it whole, plus the sliced part of any
   *  topping that straddles into it. With no `piece` (uncut pizza) every topping, whole. */
  // FINISH D2-1: pieces placed after the bake (`stage === "post"`) are drawn by `PostBakePiece`, apart from the pre-bake
  // path below; with none placed (every Production round today) `preBakeToppings` is `pizza.toppings` itself.
  const { preBake: preBakeToppings, postBake: postBakeToppings } = useMemo(
    () => partitionPiecesByBakeClass(pizza.toppings),
    [pizza.toppings],
  );
  const piecesIn = (list: typeof pizza.toppings, piece?: number) =>
    list.flatMap((t) => {
      const placement = piece === undefined ? null : toppingPlacements?.get(t.id);
      if (!placement) return [{ t, half: false }];
      if (placement.home === piece) return [{ t, half: false }];
      return piece !== undefined && placement.halves.includes(piece) ? [{ t, half: true }] : [];
    });
  const toppingsFor = (piece?: number) => piecesIn(preBakeToppings, piece);
  const postToppingsFor = (piece?: number) => piecesIn(postBakeToppings, piece);
  // FINISH D2-2a / F-2 (Issues #518, #594): post-bake pieces are always drawn in `.pizza-post-layer`, a sibling of `.pizza-dough` --
  // the bake `filter` sits on `.pizza-dough` itself, so nothing inside it can escape it. Uncut: the pieces sit in one frame. Cut:
  // the layer holds its own copy of the cut geometry (the same clip chain and `PIECE_SEPARATION_PX` offset as `.pizza-pieces`) with
  // only the post-bake pieces in it, and no filter at all (neither the bake colour nor the cut-face relief lighting reaches them).
  const separatePostLayer = postBakeToppings.length > 0;

  // Animated bake effects (smoke, the perfect glow) are not part of the pizza body: with the pizza in
  // pieces they are drawn once, outside the filtered pieces, so they never force the relief filter
  // to re-render every frame.
  const renderBakeEffects = () => (
    <>
      {bakeProgress !== null && (
        <>
          {/* `smoke-rise`'s own keyframes (App.css) already drive this span's opacity each
              cycle -- a CSS animation always wins the cascade over an inline style on the
              same property, so `bakeCharIntensity` fades a wrapping element instead. */}
          <span
            aria-hidden="true"
            className="pizza-smoke-wrap"
            style={{ left: "32%", top: "18%", opacity: bakeCharIntensity }}
          >
            <span className="pizza-smoke"><UiIcon name="smoke" size="text" /></span>
          </span>
          <span
            aria-hidden="true"
            className="pizza-smoke-wrap"
            style={{ left: "62%", top: "24%", opacity: bakeCharIntensity }}
          >
            <span className="pizza-smoke pizza-smoke--delay"><UiIcon name="smoke" size="text" /></span>
          </span>
        </>
      )}
      {resultRevealed && bakeState === "perfect" && (
        <div key="perfect-glow" className="pizza-perfect-glow" />
      )}
    </>
  );

  // Topping Visuals 2.0 (Cycle 54): the one post-bake ingredient drawn dough-relative (the shiso leaf, ~6 cm); every other post piece keeps its size class.
  const postBakeGlyphPx = (ingredientId: string): number | undefined => {
    if (!POST_BAKE_DOUGH_SCALED.has(ingredientId) || doughPx <= 0) return undefined;
    const ratio = doughScaledGlyph(ingredientId, resultCompact);
    return ratio ? doughPx * ratio : undefined;
  };
  const renderPostPieces = (piece?: number) =>
    postToppingsFor(piece).map(({ t, half }) => (
      <PostBakePiece
        key={t.id}
        topping={t}
        half={half}
        rankScale={activeToppingRankScale(t.ingredientId)}
        phaseScale={toppingPhaseScale(t.ingredientId, resultCompact)}
        glyphPx={postBakeGlyphPx(t.ingredientId)}
      />
    ));

  // #951 round 2: a cut piece (`piece` set) draws its sauce / cheese layers as shared pictures (<img>), not as live canvases of its own -- see
  // ./layerSnapshot.tsx. The uncut pizza keeps its live canvases.
  const renderBodyLayers = (piece?: number) => (
    <>
      {sauceIngredient && !isFieldSauceContext && (
        <div
          key={pizza.sauceToken}
          className={`pizza-sauce-layer ${isOilSauce ? "pizza-sauce-layer--oil" : ""}${isLightSauce ? " pizza-sauce-layer--light" : ""}`}
          style={{
            ...(isOilSauce ? {} : { backgroundColor: sauceIngredient.color, opacity: 0.85 }),
            ...sauceOriginStyle,
          }}
        />
      )}
      {showSauceHeatmap && sauceLayers && (() => {
        // Sauce B2: chronological runs (the earliest at the bottom, later runs painted over it), each with ONLY its deposits and ITS colour; the overflow
        // markers follow all of them so they always sit on top. The newest runs keep a canvas pair of their own; the older ones are flattened, in
        // order, into a few shared canvases (Codex P2: a pizza never carries more than a fixed number of sauce canvases, whatever its history).
        // a cut piece draws its own copy of the sauce: it gets the (much smaller) per-piece budget so the whole cut pizza stays bounded
        const plan = planSauceLayers(sauceLayers, piece === undefined ? SAUCE_PIZZA_BUDGET : sauceBudgetForPieces(pieceLayout?.pieces.length ?? 1));
        const colorOf = (ingredientId: string) => getIngredient(ingredientId)?.color ?? fieldSauceColor;
        const mergedClassName = (oil: boolean) =>
          `pizza-sauce-heatmap ${oil ? "pizza-sauce-heatmap--oil" : ""} ${bakeState ? `pizza-sauce-heatmap--${bakeState}` : ""} pizza-sauce-heatmap--merged`;
        // if anything in the layers throws while rendering, the sauce is still shown (as dots) and the app stays up
        const fallback = (
          <SauceDotsFallback
            runs={layeredFallbackRuns(sauceLayers, colorOf)}
            className={mergedClassName(false)}
          />
        );
        return (
          <SauceLayersBoundary fallback={fallback}>
            {plan.merged.map((group) => (
              <SauceMergedHeatmapCanvas
                key={`mheat-${group.firstIndex}`}
                runs={group.runs}
                doughShape={pizza.doughShape}
                {...panProp}
                {...(piece !== undefined ? { snapshot: true } : {})}
                colorOf={colorOf}
                bakedOil={group.bakedOil}
                className={mergedClassName(group.oil) + panCanvasClass}
              />
            ))}
            {plan.own.map((layer, i) => (
              <SauceHeatmapCanvas
                key={`heat-${plan.firstOwnIndex + i}-${layer.ingredientId}`}
                deposits={layer.deposits}
                underDeposits={layer.under}
                ingredientId={layer.ingredientId}
                doughShape={pizza.doughShape}
                {...panProp}
                {...(piece !== undefined ? { snapshot: true } : {})}
                color={colorOf(layer.ingredientId)}
                className={sauceLayerClassName(layer.ingredientId, bakeState) + panCanvasClass}
              />
            ))}
            {plan.merged.map((group) => (
              <SauceMergedOverflowCanvas
                key={`moverflow-${group.firstIndex}`}
                runs={group.runs}
                doughShape={pizza.doughShape}
                {...panProp}
                {...(piece !== undefined ? { snapshot: true } : {})}
                colorOf={colorOf}
                bakedOil={group.bakedOil}
                className={mergedClassName(group.oil)}
              />
            ))}
            {plan.own.map((layer, i) => (
              <OverflowMarkerCanvas
                key={`overflow-${plan.firstOwnIndex + i}-${layer.ingredientId}`}
                deposits={layer.deposits}
                doughShape={pizza.doughShape}
                {...panProp}
                {...(piece !== undefined ? { snapshot: true } : {})}
                color={colorOf(layer.ingredientId)}
                className={sauceLayerClassName(layer.ingredientId, bakeState)}
              />
            ))}
            {/* No full-pizza oil sheen here: it is not masked by the oil deposits and would "oil" the other sauces' areas. The oil layer keeps its own class treatment. */}
          </SauceLayersBoundary>
        );
      })()}
      {showSauceHeatmap && !sauceLayers && (
        <SauceHeatmapCanvas
          {...((sauceIngredient ?? activeIngredient)?.id === "yuzu-kosho" ? { ingredientId: "yuzu-kosho" } : {})}
          deposits={effectiveDeposits}
          doughShape={pizza.doughShape}
          {...panProp}
                {...(piece !== undefined ? { snapshot: true } : {})}
          color={fieldSauceColor}
          className={`pizza-sauce-heatmap ${isOilSauce ? "pizza-sauce-heatmap--oil" : ""}${isLightSauce ? " pizza-sauce-heatmap--light" : ""} ${
            bakeState ? `pizza-sauce-heatmap--${bakeState}` : ""
          }${panCanvasClass}`}
        />
      )}
      {/* Issue #167 PR-B (Reference Truth): overflow markers (see the effect above) live in
          their own overlaid canvas now that the base sauce pixels render via the shared
          SauceHeatmapCanvas -- same box/filter classes (so the markers keep the exact same
          blur/bake-state tint the pre-extraction single-canvas version applied to them),
          drawn after it in DOM order so the markers sit on top. */}
      {showSauceHeatmap && !sauceLayers && (
        <OverflowMarkerCanvas
          deposits={effectiveDeposits}
          doughShape={pizza.doughShape}
          {...panProp}
                {...(piece !== undefined ? { snapshot: true } : {})}
          color={fieldSauceColor}
          className={`pizza-sauce-heatmap ${isOilSauce ? "pizza-sauce-heatmap--oil" : ""}${isLightSauce ? " pizza-sauce-heatmap--light" : ""} ${
            bakeState ? `pizza-sauce-heatmap--${bakeState}` : ""
          }`}
        />
      )}
      {/* Issue #159 P1 (olive oil visibility): olive oil's own paint color (#e9d9a0,
          ingredients.ts) is a near-match for the dough's own warm pale gold background, so
          even with the existing saturate/contrast/drop-shadow filter (Issue #32 Finding 2-A/
          2-B, above) a real-device Fresh Audit (2026-09-21) still found it hard to read at a
          glance. This adds a distinct glossy highlight sweep + a soft ring tracing the dough's
          own edge -- rendering-only (a `pointer-events: none` decorative layer keyed off the
          same `isOilSauce`/`showSauceHeatmap`/`!isFieldSauceContext` conditions the sauce
          visuals above already use), never reads or writes
          `sauceDeposits`/`sauceIds`/anything Scoring 2.0 sees. */}
      {isOilSauce && !sauceLayers && (showSauceHeatmap || !isFieldSauceContext) && (
        <div className="pizza-sauce-oil-sheen" aria-hidden="true" />
      )}
      {toppingsFor(piece).map(({ t, half }) => {
        const ingredient = getIngredient(t.ingredientId);
        if (!ingredient) return null;
        // #479 S2a / S2b-1: the size-class multiplier (1 for every class in production; ?toppingScale=a|b in Preview / DEV) -- on this span so the whole / half / M1 / SVG pieces all read the same value
        const rankScale = activeToppingRankScale(t.ingredientId);
        // #514: the RESULT-only multiplier (production 0.75; 1 off the RESULT and for the exempt mozzarella: the var is then not set at all)
        const phaseScale = toppingPhaseScale(t.ingredientId, resultCompact);
        return (
          <Fragment key={t.id}>
          {t.trail && t.trail.length >= 2 && (
            // Expansion Batch 13 (#708, "案A"): a squeezed stroke is ONE piece drawn as a line, in the same percent frame as the pieces (the dough's padding box).
            <svg className="pizza-squeeze-trail" viewBox="0 0 100 100" {...ovalSvgProps} aria-hidden="true" data-squeeze-trail-for={t.id}>
              <path className="pizza-squeeze-trail__outline" d={trailPathD(t.trail)} />
              <path className="pizza-squeeze-trail__body" d={trailPathD(t.trail)} />
            </svg>
          )}
          <span
            aria-hidden="true"
            className={half ? "pizza-topping-half" : `pizza-topping pizza-topping--${ingredient.id}${t.trail ? " pizza-topping--trail" : ""}`}
            data-topping-id={t.id}
            style={{
              left: `${t.x}%`,
              top: `${t.y}%`,
              "--piece-rotation": `${stablePieceRotation(t.ingredientId, t.x, t.y)}deg`,
              ...(ingredient.id === "onion" ? {
                "--onion-rotation": `${stablePieceRotation(t.ingredientId, t.x, t.y, ONION_ROTATION_RANGE_DEGREES)}deg`,
              } : {}),
              ...(ingredient.id === "anchovy" ? {
                "--anchovy-rotation": `${stablePieceRotation(t.ingredientId, t.x, t.y, ANCHOVY_ROTATION_RANGE_DEGREES)}deg`,
              } : {}),
              ...(ingredient.id === "bacon" ? {
                "--bacon-rotation": `${stablePieceRotation(t.ingredientId, t.x, t.y, BACON_ROTATION_RANGE_DEGREES)}deg`,
              } : {}),
              ...(ingredient.id === "cherry-tomato" ? {
                "--cherry-tomato-rotation": `${stablePieceRotation(t.ingredientId, t.x, t.y, CHERRY_TOMATO_ROTATION_RANGE_DEGREES)}deg`,
              } : {}),
              ...(ingredient.id === "tuna" ? {
                "--tuna-rotation": `${stablePieceRotation(t.ingredientId, t.x, t.y, TUNA_ROTATION_RANGE_DEGREES)}deg`,
              } : {}),
              ...(ingredient.id === "garlic" ? {
                "--garlic-rotation": `${garlicPlacementRotation(t.x, t.y)}deg`,
              } : {}),
              ...(ingredient.id === "gorgonzola" ? {
                "--gorgonzola-rotation": `${gorgonzolaPlacementRotation(t.x, t.y)}deg`,
              } : {}),
              ...(ingredient.id === "fontina" ? {
                "--fontina-rotation": `${fontinaPlacementRotation(t.x, t.y)}deg`,
              } : {}),
              ...(ingredient.id === "sausage" ? {
                "--sausage-rotation": `${stablePieceRotation(t.ingredientId, t.x, t.y, SAUSAGE_ROTATION_RANGE_DEGREES)}deg`,
              } : {}),
              ...(ingredient.id === "rosemary" ? {
                "--rosemary-rotation": `${rosemaryPlacementRotation(t.x, t.y)}deg`,
              } : {}),
              ...(ingredient.id === "baked-beans" ? {
                "--baked-beans-rotation": `${stablePieceRotation(t.ingredientId, t.x, t.y, BAKED_BEANS_ROTATION_RANGE_DEGREES)}deg`,
              } : {}),
              ...(ingredient.id === "shrimp" ? {
                "--shrimp-rotation": `${stablePieceRotation(t.ingredientId, t.x, t.y, SHRIMP_ROTATION_RANGE_DEGREES)}deg`,
              } : {}),
              ...(ingredient.id === "clam" ? {
                "--clam-rotation": `${stablePieceRotation(t.ingredientId, t.x, t.y, CLAM_ROTATION_RANGE_DEGREES)}deg`,
              } : {}),
              ...(ingredient.id === "mussel" ? {
                "--mussel-rotation": `${stablePieceRotation(t.ingredientId, t.x, t.y, MUSSEL_ROTATION_RANGE_DEGREES)}deg`,
              } : {}),
              ...(ingredient.id === "parsley" ? {
                "--parsley-rotation": `${stablePieceRotation(t.ingredientId, t.x, t.y, PARSLEY_ROTATION_RANGE_DEGREES)}deg`,
              } : {}),
              ...(ingredient.id === "zucchini" ? {
                "--zucchini-rotation": `${stablePieceRotation(t.ingredientId, t.x, t.y, ZUCCHINI_ROTATION_RANGE_DEGREES)}deg`,
              } : {}),
              ...(ingredient.id === "bell-pepper" ? {
                "--bell-pepper-rotation": `${stablePieceRotation(t.ingredientId, t.x, t.y, BELL_PEPPER_ROTATION_RANGE_DEGREES)}deg`,
              } : {}),
              ...(ingredient.id === "eggplant" ? {
                "--eggplant-rotation": `${stablePieceRotation(t.ingredientId, t.x, t.y, EGGPLANT_ROTATION_RANGE_DEGREES)}deg`,
              } : {}),
              ...(ingredient.id === "avocado" || ingredient.id === "arugula" ? {
                "--greens-rotation": `${stablePieceRotation(t.ingredientId, t.x, t.y, GREENS_ROTATION_RANGE)}deg`,
              } : {}),
              ...(ingredient.id === "prosciutto-crudo" ? {
                "--prosciutto-rotation": `${stablePieceRotation(t.ingredientId, t.x, t.y, PROSCIUTTO_ROTATION_RANGE_DEGREES)}deg`,
              } : {}),
              ...(ingredient.id === "green-pepper" ? {
                "--green-pepper-rotation": `${stablePieceRotation(t.ingredientId, t.x, t.y, GREEN_PEPPER_ROTATION_RANGE_DEGREES)}deg`,
              } : {}),
              ...(ingredient.id === "chicken" ? {
                "--chicken-rotation": `${stablePieceRotation(t.ingredientId, t.x, t.y, CHICKEN_ROTATION_RANGE_DEGREES)}deg`,
              } : {}),
              ...(ingredient.id === "oregano" ? {
                "--oregano-rotation": `${stablePieceRotation(t.ingredientId, t.x, t.y, OREGANO_ROTATION_RANGE_DEGREES)}deg`,
              } : {}),
              ...(ingredient.id === "fresh-tomato" ? {
                "--fresh-tomato-rotation": `${freshTomatoPlacementRotation(t.x, t.y)}deg`,
              } : {}),
              ...(ingredient.id === "cream-cheese" ? {
                "--cream-cheese-rotation": `${creamCheesePlacementRotation(t.x, t.y)}deg`,
              } : {}),
              ...(ingredient.id === "burrata" ? {
                "--burrata-rotation": `${burrataPlacementRotation(t.x, t.y)}deg`,
              } : {}),
              ...(ingredient.id === "goat-cheese" ? {
                "--goat-cheese-rotation": `${goatCheesePlacementRotation(t.x, t.y)}deg`,
              } : {}),
              ...(ingredient.id === "swiss-cheese" ? {
                "--swiss-cheese-rotation": `${swissCheesePlacementRotation(t.x, t.y)}deg`,
              } : {}),
              ...(ingredient.id === "spinach" ? {
                "--spinach-rotation": `${spinachPlacementRotation(t.x, t.y)}deg`,
              } : {}),
              ...(ingredient.id === "artichoke" ? {
                "--artichoke-rotation": `${artichokePlacementRotation(t.x, t.y)}deg`,
              } : {}),
              ...(ingredient.id === "capers" ? {
                "--capers-rotation": `${capersPlacementRotation(t.x, t.y)}deg`,
              } : {}),
              ...(ingredient.id === "green-onion" ? {
                "--green-onion-rotation": `${stablePieceRotation(t.ingredientId, t.x, t.y, GREEN_ONION_ROTATION_RANGE_DEGREES)}deg`,
              } : {}),
              ...(ingredient.id === "pork" ? {
                "--pork-rotation": `${stablePieceRotation(t.ingredientId, t.x, t.y, PORK_ROTATION_RANGE_DEGREES)}deg`,
              } : {}),
              ...(ingredient.id === "lemon" ? {
                "--lemon-rotation": `${stablePieceRotation(t.ingredientId, t.x, t.y, LEMON_ROTATION_RANGE_DEGREES)}deg`,
              } : {}),
              ...(ingredient.id === "squid" ? {
                "--squid-rotation": `${stablePieceRotation(t.ingredientId, t.x, t.y, SQUID_ROTATION_RANGE_DEGREES)}deg`,
              } : {}),
              ...(ingredient.id === "porcini" ? {
                "--porcini-rotation": `${stablePieceRotation(t.ingredientId, t.x, t.y, PORCINI_ROTATION_RANGE_DEGREES)}deg`,
              } : {}),
              ...(ingredient.id === "cucumber" ? {
                "--cucumber-rotation": `${stablePieceRotation(t.ingredientId, t.x, t.y, CUCUMBER_ROTATION_RANGE_DEGREES)}deg`,
              } : {}),
              ...(ingredient.id === "peking-duck" ? {
                "--peking-duck-rotation": `${stablePieceRotation(t.ingredientId, t.x, t.y, PEKING_DUCK_ROTATION_RANGE_DEGREES)}deg`,
              } : {}),
              ...(ingredient.id === "shiso" ? {
                "--shiso-rotation": `${stablePieceRotation(t.ingredientId, t.x, t.y, SHISO_ROTATION_RANGE_DEGREES)}deg`,
              } : {}),
              ...(ingredient.id === "cilantro" ? {
                "--cilantro-rotation": `${stablePieceRotation(t.ingredientId, t.x, t.y, CILANTRO_ROTATION_RANGE_DEGREES)}deg`,
              } : {}),
              ...(ingredient.id === "spicy-salami" ? {
                "--spicy-salami-rotation": `${stablePieceRotation(t.ingredientId, t.x, t.y, SPICY_SALAMI_ROTATION_RANGE_DEGREES)}deg`,
              } : {}),
              ...(ingredient.id === "apple" ? {
                "--apple-rotation": `${stablePieceRotation(t.ingredientId, t.x, t.y, APPLE_ROTATION_RANGE_DEGREES)}deg`,
              } : {}),
              ...(ingredient.id === "beef" ? {
                "--beef-rotation": `${stablePieceRotation(t.ingredientId, t.x, t.y, BEEF_ROTATION_RANGE_DEGREES)}deg`,
              } : {}),
              ...(ingredient.id === "lamb" ? {
                "--lamb-rotation": `${stablePieceRotation(t.ingredientId, t.x, t.y, LAMB_ROTATION_RANGE_DEGREES)}deg`,
              } : {}),
              ...(ingredient.id === "sweet-potato" ? {
                "--sweet-potato-rotation": `${stablePieceRotation(t.ingredientId, t.x, t.y, SWEET_POTATO_ROTATION_RANGE_DEGREES)}deg`,
              } : {}),
              ...(ingredient.id === "walnut" ? {
                "--walnut-rotation": `${stablePieceRotation(t.ingredientId, t.x, t.y, WALNUT_ROTATION_RANGE_DEGREES)}deg`,
              } : {}),
              ...(ingredient.id === "paprika-powder" ? {
                "--paprika-powder-rotation": `${stablePieceRotation(t.ingredientId, t.x, t.y, PAPRIKA_POWDER_ROTATION_RANGE_DEGREES)}deg`,
              } : {}),
              "--piece-rank-scale": rankScale,
              ...(phaseScale === 1 ? {} : { "--piece-phase-scale": phaseScale }),
            } as CSSProperties}
          >
            {/* Issue #167 PR-B (Reference Truth): unified with every Reference view's own
                piece rendering (renderPizzaVisualPieces, ../components/PizzaVisualPieces.tsx)
                -- both branches now always go through IngredientPieceVisual, instead of a
                locally hand-rolled `.pizza-topping__emoji` span bypassing it for non-cheese
                ingredients. Gameplay UX PR-E: the cheese branch keeps `cheeseStyle` (bake
                melt/spread/toast/char); every other ingredient gets its own dedicated
                `toppingPieceStyle` curve instead of `cheeseStyle` reused as-is -- see that
                variable's own comment above for why. */}
            {t.trail ? null : (() => {
              const preparedLook = preparedIngredientIds?.includes(ingredient.id) ? preparedPieceVisual(ingredient.id, preparedLookByIngredient?.[ingredient.id]) : null;
              const searLook = searedPieceVisual(ingredient.id, searedLookByIngredient?.[ingredient.id]);
              const m1Piece = (
                <IngredientPieceVisual
                  ingredient={ingredient}
                  recipeId={recipe.id}
                  bakeHeat={
                    ingredient.id === "egg" ||
                    ingredient.id === "bacon" ||
                    ingredient.id === "pepperoni" ||
                    ingredient.id === "garlic" ||
                    ingredient.id === "onion" ||
                    ingredient.id === "sausage" ||
                    ingredient.id === "ham" ||
                    ingredient.id === "corn" ||
                    ingredient.id === "anchovy" ||
                    ingredient.id === "cherry-tomato" ||
                    ingredient.id === "fresh-tomato" ||
                    ingredient.id === "tuna" ||
                    ingredient.id === "rosemary" ||
                    ingredient.id === "gorgonzola" ||
                    ingredient.id === "fontina" ||
                    ingredient.id === "cream-cheese" ||
                    ingredient.id === "burrata" ||
                    ingredient.id === "swiss-cheese" ||
                    ingredient.id === "goat-cheese" ||
                    ingredient.id === "spinach" ||
                    ingredient.id === "artichoke" ||
                    ingredient.id === "baked-beans" ||
                    ingredient.id === "shrimp" ||
                    ingredient.id === "clam" ||
                    ingredient.id === "mussel" ||
                    ingredient.id === "parsley" ||
                    ingredient.id === "zucchini" ||
                    ingredient.id === "bell-pepper" ||
                    ingredient.id === "eggplant" ||
                    ingredient.id === "avocado" ||
                    ingredient.id === "arugula" ||
                    ingredient.id === "prosciutto-crudo" ||
                    ingredient.id === "green-pepper" ||
                    ingredient.id === "chicken" ||
                    ingredient.id === "capers" ||
                    ingredient.id === "green-onion" ||
                    ingredient.id === "pork" ||
                    ingredient.id === "lemon" ||
                    ingredient.id === "squid" ||
                    ingredient.id === "porcini" ||
                    ingredient.id === "cucumber" ||
                    ingredient.id === "peking-duck" ||
                    ingredient.id === "cilantro" ||
                    ingredient.id === "shiso" ||
                    ingredient.id === "spicy-salami" ||
                    ingredient.id === "beef" ||
                    ingredient.id === "apple" ||
                    ingredient.id === "paprika-powder" ||
                    ingredient.id === "walnut" ||
                    ingredient.id === "lamb" ||
                    ingredient.id === "sweet-potato" ||
                    ingredient.id === "oregano"
                      ? bakeHeat
                      : undefined
                  }
                  className={preparedLook?.className ?? searLook?.className}
                  style={
                    ingredient.category === "cheese"
                      ? cheesePieceStyle(ingredient)
                      : preparedLook
                        ? { ...toppingPieceStyle(ingredient), ...preparedLook.style }
                        : searLook
                          ? { ...toppingPieceStyle(ingredient), ...searLook.style }
                          : toppingPieceStyle(ingredient)
                  }
                />
              );
              if (!(ingredient.id === "mozzarella" && CHEESE_RENDER_MODE.kind === "canvas")) return m1Piece;
              /* #421 / #486: the Canvas mozzarella, only when the Preview / DEV `?cheese=` switch or the production opt-in (off by default) asks for it; M1 whenever the canvas cannot be shown. */
              const poolSizePx = Math.round(CHEESE_RENDER_MODE.sizePx * rankScale);
              const pool = (
                <CheesePoolCanvas
                  // #951 round 2: a cut piece's copy is the pool's shared picture, not a live canvas of its own
                  {...(piece !== undefined ? { snapshot: true } : {})}
                  seed={t.id}
                  {...cheesePoolBakeParams(bakeProgress === null ? null : bakeHeat)}
                  grid={CHEESE_RENDER_MODE.grid}
                  sizePx={poolSizePx}
                  fallback={m1Piece}
                />
              );
              if (!squarePan) return pool;
              // D2-a2: a pool near the pan's edge keeps its melt up to the edge and loses what would hang over it (clipped on a box that is not scaled by the spread).
              // A topping is drawn at x% of the dough's padding box (inside its 10px border); the pan's 6%..94% is of the border box: convert the piece to border-box percent first.
              const innerPx = Math.max(160, doughPx - 2 * SQUARE_DOUGH_BORDER_PX);
              const boxPx = innerPx + 2 * SQUARE_DOUGH_BORDER_PX;
              const reach = cheesePoolReachPercent(poolSizePx, doughPx);
              const clipPath = squareCheesePoolClipPath(
                ((SQUARE_DOUGH_BORDER_PX + (t.x / 100) * innerPx) / boxPx) * 100,
                ((SQUARE_DOUGH_BORDER_PX + (t.y / 100) * innerPx) / boxPx) * 100,
                (reach * innerPx) / boxPx,
              );
              if (clipPath === null) return pool;
              const sidePx = (2 * reach * innerPx) / 100;
              return (
                <span className="pizza-cheese-pool-clip" style={{ width: sidePx, height: sidePx, clipPath }}>
                  {pool}
                </span>
              );
            })()}
          </span>
          </Fragment>
        );
      })}
      {piece === undefined && placement?.status === "rejected" && (
        <span
          key={placement.token}
          className="pizza-reject-mark"
          style={{ left: `${placement.x}%`, top: `${placement.y}%` }}
          aria-hidden="true"
        >
          <UiIcon name="cross" size="button" />
        </span>
      )}
      {/* M3A Bake Judgment: the old `pizza-bake-overlay--raw/--perfect/--burnt` swapped
          `background` (a radial-gradient) per discrete `bakeState` -- the same un-animatable
          snap `../logic/bakeVisual.ts`'s file header documents for the dough color. Split
          into two always-mounted layers whose only per-frame change is `opacity` (which
          *does* transition/interpolate natively), each driven by a continuous intensity, so
          neither can pop in or swap look at a fixed instant. */}
      {bakeProgress !== null && (
        <>
          <div className="pizza-bake-overlay pizza-bake-overlay--sheen" style={{ opacity: bakeRawSheenIntensity * 0.5 }} />
          <div className="pizza-bake-overlay pizza-bake-overlay--char" style={{ opacity: bakeCharIntensity * 0.85 }} />
        </>
      )}
      {bakeProgress !== null && <div className="pizza-char-spots" style={{ opacity: bakeCharIntensity }} />}
      {/* FINISH D2-1: after the bake overlays and char spots (siblings, no z-index: later paints on top), so their translucent
          raw / burnt tint never covers a piece that went on after the oven. */}
      {piece === undefined && renderBakeEffects()}

    </>
  );

  // FINISH D2-2c F-3 (#597): the CUT drawing (guide / centre marker / drag preview / committed cuts / flash, and the knife) is built once and
  // placed in one of two spots. Without post-bake pieces it stays inside `.pizza-dough` as always; with them it moves into
  // `.pizza-post-layer`, after the post pieces, so it paints in front of them (a post piece is outside the dough and would cover it).
  /* Pizza Cutting 1.0 Phase 2 (design doc §8): angle guide (fades, §8.2.1) + persistent
      center marker + the in-progress drag preview -- CUT only -- plus the committed cuts,
      which stay on the pizza after CUT (RESULT) as well. All in the same 0-100 dough-percent
      coordinate space every other overlay already uses. */
  const cutLayer =
    (isCutStep || cutState.lines.length > 0) && (
      <svg
        className="pizza-cut-layer"
        viewBox="0 0 100 100"
        // Pointer math scales x and y independently (percent of the box); the default
        // "meet" would letterbox a not-quite-square box and offset every drawn point by a px or two.
        preserveAspectRatio="none"
        aria-hidden="true"
        style={showDoughShape ? { clipPath: `url(#${doughClipId})` } : undefined}
      >
        {isCutStep && (
          <>
            {/* Issue #418: the angle guide only helps choose the first cut; once a cut has
                parted the pizza it would just be dashed lines across the pieces. */}
            {!pieceLayout && (
              <g ref={cutGuideGroupRef} className="pizza-cut-guide-lines">
                {cutGuideLines.map((line, index) => (
                  <line key={index} x1={line.x1} y1={line.y1} x2={line.x2} y2={line.y2} />
                ))}
              </g>
            )}
            <circle className="pizza-cut-guide-center" cx={DOUGH_CENTER} cy={DOUGH_CENTER} r={1.4} />
          </>
        )}
        {cutState.lines.map((line, index) => {
          // Issue #418: a cut that ran rim to rim has split the pizza into pieces (see
          // `pieceLayout`), so its mark is only the shadow in the seam between them. A stroke
          // that stopped inside is just a score in the surface: a dark groove with a faint lit
          // lip, drawn exactly to where it stopped. In CUT the newest cut also flashes once
          // (CSS animation, ~300ms) along its path.
          const visual = buildCutVisual(line, pizza.doughShape);
          const through = pieceLayout !== null && visual.through;
          const pts = visual.points.map((p) => `${p.x.toFixed(2)},${p.y.toFixed(2)}`).join(" ");
          const trace = line.path ? line.path.map((p) => `${p.x},${p.y}`).join(" ") : undefined;
          const flash = isCutStep && index === cutState.lines.length - 1;
          if (through) {
            // The pieces themselves are the cut (gap + shade + side); nothing is drawn on top
            // of the seam but the one-shot flash. The mark still carries the trace.
            return (
              <g key={index} className="pizza-cut-mark pizza-cut-mark--through" data-trace={trace}>
                {flash && <polyline className="pizza-cut-flash" points={pts} />}
              </g>
            );
          }
          const dx = line.end.x - line.start.x;
          const dy = line.end.y - line.start.y;
          const len = Math.hypot(dx, dy) || 1;
          // Unit normal pointing to the lower-right (light from the upper-left).
          let nx = -dy / len;
          let ny = dx / len;
          if (nx + ny < 0) {
            nx = -nx;
            ny = -ny;
          }
          return (
            <g key={index} className="pizza-cut-mark pizza-cut-mark--partial" data-trace={trace}>
              <polyline
                className="pizza-cut-edge pizza-cut-edge--lit"
                points={pts}
                transform={`translate(${(nx * 0.75).toFixed(3)} ${(ny * 0.75).toFixed(3)})`}
              />
              <polyline className="pizza-cut-line" points={pts} />
              {flash && <polyline className="pizza-cut-flash" points={pts} />}
            </g>
          );
        })}
        {isCutStep && (
          <polyline
            ref={cutPreviewLineRef}
            className="pizza-cut-preview-line"
            points=""
            style={{ opacity: 0 }}
          />
        )}
      </svg>
    );

  const cutToolLayer =
    isCutStep && (
      // Same border-box box as the cut layer / pointer math, so a left/top percentage here is the
      // same dough-percent the cut is drawn at. The knife's blade tip is the element's origin.
      <div className="pizza-cut-tool-layer" aria-hidden="true">
        <span ref={cutCutterIconRef} className="pizza-cut-cutter-icon" style={{ opacity: 0 }}>
          <svg className="pizza-cut-knife" viewBox="0 0 36 36" width="36" height="36">
            <path className="pizza-cut-knife__blade" d="M0 36 L18 9 L26 14.5 Z" />
            <path className="pizza-cut-knife__handle" d="M18 9 L26 14.5 L33.5 3 L25.5 -2.5 Z" />
          </svg>
        </span>
      </div>
    );

  const stageClassName = `pizza-stage ${roomy ? "pizza-stage--roomy" : ""} ${compact ? "pizza-stage--compact" : ""} ${resultCompact ? "pizza-stage--result" : ""}${separatePostLayer ? " pizza-stage--post-layer" : ""}${showSauceGauge ? " pizza-stage--sauce-gauge" : ""}`;

  return (
    <div className={stageClassName}>
      {resultRevealed && resultIngredientItems.length > 0 && (
        <ul id={ingredientListId} className="sr-only" aria-label="ピザの材料">
          {resultIngredientItems.map((item) => (
            <li key={item.ingredientId} data-ingredient-id={item.ingredientId}>
              <span aria-hidden="true">
                <IngredientGlyph ingredient={item.ingredient} />
              </span>
              {item.nameJa} ×{item.count}
            </li>
          ))}
        </ul>
      )}
      <div
        ref={setDoughElement}
        data-pizza-drop-target="true"
        role="button"
        tabIndex={isKeyboardPlaceable ? 0 : -1}
        aria-label={isKeyboardPlaceable ? "ピザ。選択中の素材を置くにはEnterまたはスペース" : "ピザ"}
        aria-describedby={resultRevealed && resultIngredientItems.length > 0 ? ingredientListId : undefined}
        style={bakeTintStyle}
        className={`pizza-dough ${interactive ? "pizza-dough--interactive" : ""} ${
          bakeState ? `pizza-dough--${bakeState}` : ""
        } ${showDoughShape && !squarePan ? "pizza-dough--has-shape-layer" : ""}${squarePan ? " pizza-dough--square-pan" : ""}${oval ? " pizza-dough--oval" : ""}${dough2Enabled ? " pizza-dough--shaping" : ""}${dough2Outline && !squarePan && !dough2Enabled ? " pizza-dough--own-outline" : ""}`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerCancel}
        onLostPointerCapture={handleLostPointerCapture}
        onContextMenu={handleContextMenu}
        onKeyDown={handleKeyDown}
      >
        {showDoughShape && (
          <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden="true">
            <defs>
              <clipPath id={doughClipId} clipPathUnits="objectBoundingBox">
                <path d={doughClipPathD} />
              </clipPath>
            </defs>
          </svg>
        )}
        {pieceLayout ? (
          <>
          <PieceReliefFilter id={reliefFilterId} scale={resultCompact ? RESULT_RELIEF_SCALE : 1} />
          <div
            className="pizza-pieces"
            data-piece-count={pieceLayout.pieces.length}
            style={{ filter: pieceReliefFilterCss(reliefFilterId, resultCompact ? RESULT_RELIEF_SCALE : 1) }}
          >
            {pieceLayout.pieces.map((piece, pieceIndex) => {
              let node = (
                <div className="pizza-piece-body">
                  {renderShapeLayer()}
                  {renderBodyLayers(pieceIndex)}
                </div>
              );
              const clips = pieceClips[pieceIndex] ?? [];
              for (let c = clips.length - 1; c >= 0; c -= 1) {
                node = (
                  <div className="pizza-piece-clip" style={clips[c] ? { clipPath: clips[c] } : undefined}>
                    {node}
                  </div>
                );
              }
              const dx = (piece.outward.x * PIECE_SEPARATION_PX).toFixed(2);
              const dy = (piece.outward.y * PIECE_SEPARATION_PX).toFixed(2);
              return (
                <div
                  key={pieceIndex}
                  className="pizza-piece"
                  data-piece={pieceIndex}
                  style={{ transform: `translate(${dx}px, ${dy}px)` }}
                >
                  {node}
                </div>
              );
            })}
          </div>
          {renderBakeEffects()}
          </>
        ) : (
          <>
            {renderShapeLayer()}
        {/* Issue #33 D1: a faint dashed ring at the full DOUGH_RADIUS target -- the same
            "paint/stretch up to here" guide convention as Human Feel Fix 2's own
            sauce-target-guide below, so a first-time player always has a visible target to
            pull the dough out toward even while it's still small. Shown only during the
            DOUGH step's own interaction, never once it's confirmed. */}
        {dough2Enabled && <Dough2Layer canvasRef={dough2.canvasRef} marksRef={dough2.marksRef} square={squarePan} svgProps={ovalSvgProps} />}
        {/* Human Feel Fix 2 (Target Area Guide): a very faint, dashed "paint up to here"
            ring at SAUCE_TARGET_RADIUS -- the exact same constant edgeAmount/edgeRatio
            (../logic/sauceField.ts) score against, so this can never show a different area
            than what actually counts as "the ear" (brief section 5). First child, no
            z-index, so it sits below the sauce/heatmap/toppings that follow it by DOM order
            alone -- same convention the heatmap itself already uses. Shown only while the
            player can actually paint (referenceModeEnabled + interactive), never during
            BAKE/RESULT or behind the Reference popover. */}
        {referenceModeEnabled && interactive && !squarePan && !dough2Enabled && (
          <svg className="sauce-target-guide" viewBox="0 0 100 100" {...ovalSvgProps} aria-hidden="true">
            <circle cx="50" cy="50" r={SAUCE_TARGET_RADIUS} />
          </svg>
        )}
        {referenceModeEnabled && interactive && squarePan && !dough2Enabled && <SquareTargetGuide />}
            {renderBodyLayers()}
          </>
        )}
        {!separatePostLayer && cutLayer}
        {/* Issue #418: CUT's capture zone reaches past the pizza so a stroke can start outside it. */}
        {isCutStep && interactive && <div className="pizza-cut-hit-zone" aria-hidden="true" />}
        {!separatePostLayer && cutToolLayer}
        <svg className="pizza-paint-trail" viewBox="0 0 100 100" {...ovalSvgProps} aria-hidden="true">
          <path ref={pathRef} className={isSqueezeMode ? "pizza-paint-trail__stroke pizza-paint-trail__stroke--squeeze" : "pizza-paint-trail__stroke"} style={trailStrokeStyle} />
        </svg>
      </div>
      {separatePostLayer && (
        // Same box as `.pizza-dough` (see App.css `.pizza-stage--post-layer`); the inner frame is the dough's padding
        // box, the box every piece's left / top percentage is measured against. No filter, no pointer events.
        <div className="pizza-post-layer" data-testid="pizza-post-layer" aria-hidden="true">
          {pieceLayout ? (
            <div className="pizza-post-layer__pieces" data-piece-count={pieceLayout.pieces.length}>
              {pieceLayout.pieces.map((piece, pieceIndex) => {
                const here = postToppingsFor(pieceIndex);
                if (here.length === 0) return null;
                let node = <div className="pizza-piece-body">{renderPostPieces(pieceIndex)}</div>;
                const clips = pieceClips[pieceIndex] ?? [];
                for (let c = clips.length - 1; c >= 0; c -= 1) {
                  node = (
                    <div className="pizza-piece-clip" style={clips[c] ? { clipPath: clips[c] } : undefined}>
                      {node}
                    </div>
                  );
                }
                const dx = (piece.outward.x * PIECE_SEPARATION_PX).toFixed(2);
                const dy = (piece.outward.y * PIECE_SEPARATION_PX).toFixed(2);
                return (
                  <div key={pieceIndex} className="pizza-piece" data-piece={pieceIndex} style={{ transform: `translate(${dx}px, ${dy}px)` }}>
                    {node}
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="pizza-post-layer__frame">{renderPostPieces()}</div>
          )}
          {cutLayer}
          {cutToolLayer}
        </div>
      )}
      {showSauceGauge && (
        <div className="pizza-stage__sauce-gauge">
          <SauceRemainingGauge
            committedTotal={sauceGaugeCommitted}
            pendingTotal={pendingTotalRef.current}
            color={activeIngredient?.color}
            scoredQuantity={computeSauceMetrics(effectiveDeposits).quantity}
            capBlocked={sauceGaugeDetail(pizza, activeIngredient?.id ?? sauceId ?? "", pendingTotalRef.current).capBlocked}
          />
        </div>
      )}
      {interactive && selectionHintStep && selectionHintStep === unselectedStep && (
        <p className="pizza-stage__interaction-hint" role="status">
          {
            { SAUCE: "まずソースを選んでね", CHEESE: "まずチーズを選んでね", TOPPING: "まず具材を選んでね" }[selectionHintStep]
          }
        </p>
      )}
      {stateLabelJa && (
        <div className="pizza-stage__state-badge" data-testid="pizza-state-badge" role="status" aria-live="polite">
          {stateLabelJa}
        </div>
      )}
      {overlay}
      {searOverlay}
      {resultAction}
    </div>
  );
}
