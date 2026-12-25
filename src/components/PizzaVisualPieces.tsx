import type { CSSProperties, ReactNode } from "react";
import { getIngredient } from "../data/ingredients";
import { IngredientPieceVisual } from "./IngredientPieceVisual";
import { stablePieceRotation } from "../logic/pieceDrag";
import { activeToppingRankScale } from "../preview/toppingScalePreview";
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
import { BURRATA_GLYPH_DIAMETER_RATIO, burrataPlacementRotation } from "./placedVisuals/burrataTornData";
import { SHISO_GLYPH_DIAMETER_RATIO, SHISO_ROTATION_RANGE_DEGREES } from "./placedVisuals/shisoLeafData";
import { GOAT_CHEESE_GLYPH_DIAMETER_RATIO, goatCheesePlacementRotation } from "./placedVisuals/goatCheeseCrumblesData";
import { SWISS_CHEESE_GLYPH_DIAMETER_RATIO, swissCheesePlacementRotation } from "./placedVisuals/swissCheeseSlicesData";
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
import { APPLE_GLYPH_DIAMETER_RATIO, APPLE_ROTATION_RANGE_DEGREES } from "./placedVisuals/appleSlicesData";
import { PAPRIKA_POWDER_GLYPH_DIAMETER_RATIO, PAPRIKA_POWDER_ROTATION_RANGE_DEGREES } from "./placedVisuals/paprikaPowderScatterData";
import { WALNUT_GLYPH_DIAMETER_RATIO, WALNUT_ROTATION_RANGE_DEGREES } from "./placedVisuals/walnutPiecesData";
import { LAMB_GLYPH_DIAMETER_RATIO, LAMB_ROTATION_RANGE_DEGREES } from "./placedVisuals/lambSlicesData";
import { SWEET_POTATO_GLYPH_DIAMETER_RATIO, SWEET_POTATO_ROTATION_RANGE_DEGREES } from "./placedVisuals/sweetPotatoChunksData";
import { t } from "../i18n";

export interface PizzaVisualPieceGroup {
  ingredientId: string;
  positions: readonly { x: number; y: number }[];
}

export interface RenderPizzaVisualPiecesOptions {
  recipeId?: string;
  pieceGroups: readonly PizzaVisualPieceGroup[];
  /** className for each piece's own positioning wrapper span, given its ingredient id --
   *  lets each Reference context (ReferenceThumbnail/ReferencePreview/PlayerReferencePreview)
   *  keep its own existing class taxonomy (tests and CSS depend on these exact names, see
   *  Issue #167 PR-B's own Result Report §2) while sharing this one rendering implementation. */
  wrapperClassName: (ingredientId: string) => string;
}

/** Dough percent: a topping piece this close to a mozzarella piece hides it (テストプレイ88回目「モッツァレラが見えない」). */
export const MOZZARELLA_COVER_DISTANCE = 8;

/** Whether a topping drawn after the mozzarella would hide the piece at `position`. Such a piece is drawn on top in the 見本:
 *  display only, so the Reference positions Scoring measures against stay as they are. */
export function isMozzarellaCovered(
  position: { x: number; y: number },
  pieceGroups: readonly PizzaVisualPieceGroup[],
): boolean {
  return pieceGroups.some(
    (group) =>
      getIngredient(group.ingredientId)?.category === "topping" &&
      group.positions.some((p) => Math.hypot(p.x - position.x, p.y - position.y) < MOZZARELLA_COVER_DISTANCE),
  );
}

/**
 * Issue #167 PR-B: the "モッツァレラ3個とバジル2個" caption-text builder -- byte-identical logic
 * previously duplicated in ReferencePreview.tsx and PlayerReferencePreview.tsx (the same
 * `.map(...).filter(...).join(...)` chain, only the join separator differed). Callers still pick
 * their own separator/suffix -- this only removes the duplicated map/filter step.
 */
export function buildPieceCountLabels(pieceGroups: readonly PizzaVisualPieceGroup[]): string[] {
  return pieceGroups
    .map((group) => {
      const ingredient = getIngredient(group.ingredientId);
      return ingredient ? t("referencePreview.pieceCount", { name: ingredient.nameJa, n: group.positions.length }) : null;
    })
    .filter((text): text is string => text !== null);
}

/**
 * Issue #167 PR-B (Reference Truth): the one piece-layout algorithm every static Reference view
 * shares -- position each piece at its target `{x, y}` (dough-percent, same space PizzaStage's
 * own live toppings use), rotate it by the same deterministic `stablePieceRotation` every
 * renderer already called independently, and draw it via `IngredientPieceVisual` (the physical
 * `.pizza-cheese` shape for cheese, the shared emoji glyph otherwise) -- never a per-file
 * standalone emoji span or a separately hand-rolled scale variable. Previously this exact
 * `.flatMap` loop was written three times (ReferenceThumbnail/ReferencePreview/
 * PlayerReferencePreview), each with its own small drift (only two of the three even routed a
 * non-cheese ingredient through `IngredientPieceVisual` at all -- see the Result Report for the
 * full before/after). PizzaStage's own live topping loop is deliberately NOT routed through
 * this helper: its pieces need per-ingredient landing animations (mozzarella/basil `@keyframes`,
 * App.css) this static, unanimated positioning would fight with -- see PizzaStage.tsx's own
 * topping render for why it still calls `IngredientPieceVisual` directly instead.
 */
export function renderPizzaVisualPieces({
  pieceGroups,
  wrapperClassName,
  recipeId,
}: RenderPizzaVisualPiecesOptions): ReactNode[] {
  return pieceGroups.flatMap((group) => {
    const ingredient = getIngredient(group.ingredientId);
    if (!ingredient) return [];
    const doughScaledCheeseStyle: CSSProperties | undefined =
      ingredient.id === "gorgonzola" || ingredient.id === "fontina" || ingredient.id === "cream-cheese" || ingredient.id === "burrata" || ingredient.id === "swiss-cheese" || ingredient.id === "goat-cheese"
        ? { width: "100%", height: "auto", aspectRatio: "1 / 1" }
        : undefined;
    return group.positions.map((position, index) => {
      const rotationDeg =
        ingredient.id === "garlic"
          ? garlicPlacementRotation(position.x, position.y)
          : ingredient.id === "rosemary"
            ? rosemaryPlacementRotation(position.x, position.y)
            : ingredient.id === "gorgonzola"
              ? gorgonzolaPlacementRotation(position.x, position.y)
              : ingredient.id === "fontina"
                ? fontinaPlacementRotation(position.x, position.y)
                : ingredient.id === "fresh-tomato"
                  ? freshTomatoPlacementRotation(position.x, position.y)
                  : ingredient.id === "cream-cheese"
                  ? creamCheesePlacementRotation(position.x, position.y)
                  : ingredient.id === "burrata"
                  ? burrataPlacementRotation(position.x, position.y)
                  : ingredient.id === "goat-cheese"
                  ? goatCheesePlacementRotation(position.x, position.y)
                  : ingredient.id === "swiss-cheese"
                  ? swissCheesePlacementRotation(position.x, position.y)
                  : ingredient.id === "spinach"
                  ? spinachPlacementRotation(position.x, position.y)
                  : ingredient.id === "artichoke"
                  ? artichokePlacementRotation(position.x, position.y)
                  : ingredient.id === "capers"
                  ? capersPlacementRotation(position.x, position.y)
                  : stablePieceRotation(
                      group.ingredientId, position.x, position.y,
                      ingredient.id === "onion"
                        ? ONION_ROTATION_RANGE_DEGREES
                        : ingredient.id === "anchovy"
                          ? ANCHOVY_ROTATION_RANGE_DEGREES
                          : ingredient.id === "bacon"
                            ? BACON_ROTATION_RANGE_DEGREES
                            : ingredient.id === "cherry-tomato"
                              ? CHERRY_TOMATO_ROTATION_RANGE_DEGREES
                              : ingredient.id === "tuna"
                                ? TUNA_ROTATION_RANGE_DEGREES
                                : ingredient.id === "sausage"
                                  ? SAUSAGE_ROTATION_RANGE_DEGREES
                                  : ingredient.id === "baked-beans"
                                    ? BAKED_BEANS_ROTATION_RANGE_DEGREES
                                    : ingredient.id === "shrimp"
                                      ? SHRIMP_ROTATION_RANGE_DEGREES
                                      : ingredient.id === "clam"
                                        ? CLAM_ROTATION_RANGE_DEGREES
                                      : ingredient.id === "mussel"
                                        ? MUSSEL_ROTATION_RANGE_DEGREES
                                        : ingredient.id === "parsley"
                                          ? PARSLEY_ROTATION_RANGE_DEGREES
                                          : ingredient.id === "oregano"
                                            ? OREGANO_ROTATION_RANGE_DEGREES
                                            : ingredient.id === "zucchini"
                                              ? ZUCCHINI_ROTATION_RANGE_DEGREES
                                              : ingredient.id === "bell-pepper"
                                                ? BELL_PEPPER_ROTATION_RANGE_DEGREES
                                                : ingredient.id === "eggplant"
                                                  ? EGGPLANT_ROTATION_RANGE_DEGREES
                                                  : ingredient.id === "prosciutto-crudo"
                                                    ? PROSCIUTTO_ROTATION_RANGE_DEGREES
                                                    : ingredient.id === "green-pepper"
                                                      ? GREEN_PEPPER_ROTATION_RANGE_DEGREES
                                                      : ingredient.id === "green-onion"
                                                        ? GREEN_ONION_ROTATION_RANGE_DEGREES
                                                        : ingredient.id === "avocado" || ingredient.id === "arugula"
                                                          ? GREENS_ROTATION_RANGE
                                                          : ingredient.id === "pork"
                                                            ? PORK_ROTATION_RANGE_DEGREES
                                                            : ingredient.id === "lemon"
                                                              ? LEMON_ROTATION_RANGE_DEGREES
                                                              : ingredient.id === "chicken"
                                                                ? CHICKEN_ROTATION_RANGE_DEGREES
                                                                : ingredient.id === "squid"
                                                                  ? SQUID_ROTATION_RANGE_DEGREES
                                                                  : ingredient.id === "porcini"
                                                                    ? PORCINI_ROTATION_RANGE_DEGREES
                                                                  : ingredient.id === "cucumber"
                                                                    ? CUCUMBER_ROTATION_RANGE_DEGREES
                                                                    : ingredient.id === "peking-duck"
                                                                      ? PEKING_DUCK_ROTATION_RANGE_DEGREES
                                                                      : ingredient.id === "shiso"
                                                                        ? SHISO_ROTATION_RANGE_DEGREES
                                                                      : ingredient.id === "cilantro"
                                                                        ? CILANTRO_ROTATION_RANGE_DEGREES
                                                                        : ingredient.id === "spicy-salami"
                                                                          ? SPICY_SALAMI_ROTATION_RANGE_DEGREES
                                                                          : ingredient.id === "apple"
                                                                            ? APPLE_ROTATION_RANGE_DEGREES
                                                                          : ingredient.id === "beef"
                                                                            ? BEEF_ROTATION_RANGE_DEGREES
                                                                            : ingredient.id === "paprika-powder"
                                                                              ? PAPRIKA_POWDER_ROTATION_RANGE_DEGREES
                                                                              : ingredient.id === "walnut"
                                                                                ? WALNUT_ROTATION_RANGE_DEGREES
                                                                                : ingredient.id === "lamb"
                                                                                  ? LAMB_ROTATION_RANGE_DEGREES
                                                                                  : ingredient.id === "sweet-potato"
                                                                                    ? SWEET_POTATO_ROTATION_RANGE_DEGREES
                                                                                    : undefined,
                    );
      return (
        <span
          key={`${group.ingredientId}-${index}`}
          className={wrapperClassName(group.ingredientId)}
          style={
            {
              left: `${position.x}%`,
              top: `${position.y}%`,
              transform: `translate(-50%, -50%) rotate(${rotationDeg}deg)`,
              "--piece-rank-scale": activeToppingRankScale(group.ingredientId),
              ...(ingredient.id === "mozzarella" && isMozzarellaCovered(position, pieceGroups) ? { zIndex: 1 } : {}),
              // Reference positions and sizes share the same percentage coordinate system.
              ...(ingredient.id === "gorgonzola" ? {
                width: `${GORGONZOLA_GLYPH_DIAMETER_RATIO * 100}%`,
                "--gorgonzola-glyph-width": "100%",
                "--piece-scale": 1,
                "--piece-rank-scale": 1,
              } : {}),
              ...(ingredient.id === "fontina" ? {
                width: `${FONTINA_GLYPH_DIAMETER_RATIO * 100}%`,
                "--fontina-glyph-width": "100%",
                "--piece-scale": 1,
                "--piece-rank-scale": 1,
              } : {}),
              ...(ingredient.id === "bacon" ? {
                width: `${BACON_GLYPH_DIAMETER_RATIO * 100}%`,
                "--bacon-glyph-width": "100%",
              } : {}),
              ...(ingredient.id === "mushroom" ? {
                width: `${MUSHROOM_GLYPH_DIAMETER_RATIO * 100}%`,
                "--mushroom-glyph-width": "100%",
              } : {}),
              ...(ingredient.id === "pepperoni" ? {
                width: `${PEPPERONI_GLYPH_DIAMETER_RATIO * 100}%`,
                "--pepperoni-glyph-width": "100%",
              } : {}),
              ...(ingredient.id === "garlic" ? {
                width: `${GARLIC_GLYPH_DIAMETER_RATIO * 100}%`,
                "--garlic-glyph-width": "100%",
              } : {}),
              ...(ingredient.id === "onion" ? {
                width: `${ONION_GLYPH_DIAMETER_RATIO * 100}%`,
                "--onion-glyph-width": "100%",
              } : {}),
              ...(ingredient.id === "sausage" ? {
                width: `${SAUSAGE_GLYPH_DIAMETER_RATIO * 100}%`,
                "--sausage-glyph-width": "100%",
              } : {}),
              ...(ingredient.id === "oregano" ? {
                width: `${OREGANO_GLYPH_DIAMETER_RATIO * 100}%`,
                "--oregano-glyph-width": "100%",
              } : {}),
              ...(ingredient.id === "rosemary" ? {
                width: `${ROSEMARY_GLYPH_DIAMETER_RATIO * 100}%`,
                "--rosemary-glyph-width": "100%",
              } : {}),
              ...(ingredient.id === "ham" ? {
                width: `${HAM_GLYPH_DIAMETER_RATIO * 100}%`,
                "--ham-glyph-width": "100%",
              } : {}),
              ...(ingredient.id === "corn" ? {
                width: `${CORN_GLYPH_DIAMETER_RATIO * 100}%`,
                "--corn-glyph-width": "100%",
              } : {}),
              ...(ingredient.id === "anchovy" ? {
                width: `${ANCHOVY_GLYPH_DIAMETER_RATIO * 100}%`,
                "--anchovy-glyph-width": "100%",
              } : {}),
              ...(ingredient.id === "cherry-tomato" ? {
                width: `${CHERRY_TOMATO_GLYPH_DIAMETER_RATIO * 100}%`,
                "--cherry-tomato-glyph-width": "100%",
              } : {}),
              ...(ingredient.id === "fresh-tomato" ? {
                width: `${Number((FRESH_TOMATO_GLYPH_DIAMETER_RATIO * 100).toFixed(2))}%`,
                "--fresh-tomato-glyph-width": "100%",
              } : {}),
              ...(ingredient.id === "cream-cheese" ? {
                width: `${CREAM_CHEESE_GLYPH_DIAMETER_RATIO * 100}%`,
                "--cream-cheese-glyph-width": "100%",
                "--piece-scale": 1,
                "--piece-rank-scale": 1,
              } : {}),
              ...(ingredient.id === "burrata" ? {
                width: `${Number((BURRATA_GLYPH_DIAMETER_RATIO * 100).toFixed(2))}%`,
                "--burrata-glyph-width": "100%",
                "--piece-scale": 1,
                "--piece-rank-scale": 1,
              } : {}),
              ...(ingredient.id === "goat-cheese" ? {
                width: `${Number((GOAT_CHEESE_GLYPH_DIAMETER_RATIO * 100).toFixed(2))}%`,
                "--goat-cheese-glyph-width": "100%",
                "--piece-scale": 1,
                "--piece-rank-scale": 1,
              } : {}),
              ...(ingredient.id === "swiss-cheese" ? {
                width: `${Number((SWISS_CHEESE_GLYPH_DIAMETER_RATIO * 100).toFixed(2))}%`,
                "--swiss-cheese-glyph-width": "100%",
                "--piece-scale": 1,
                "--piece-rank-scale": 1,
              } : {}),
              ...(ingredient.id === "spinach" ? {
                width: `${SPINACH_GLYPH_DIAMETER_RATIO * 100}%`,
                "--spinach-glyph-width": "100%",
              } : {}),
              ...(ingredient.id === "artichoke" ? {
                width: `${ARTICHOKE_GLYPH_DIAMETER_RATIO * 100}%`,
                "--artichoke-glyph-width": "100%",
              } : {}),
              ...(ingredient.id === "baked-beans" ? {
                width: `${BAKED_BEANS_GLYPH_DIAMETER_RATIO * 100}%`,
                "--baked-beans-glyph-width": "100%",
              } : {}),
              ...(ingredient.id === "shrimp" ? {
                width: `${SHRIMP_GLYPH_DIAMETER_RATIO * 100}%`,
                "--shrimp-glyph-width": "100%",
              } : {}),
              ...(ingredient.id === "clam" ? {
                width: `${CLAM_GLYPH_DIAMETER_RATIO * 100}%`,
                "--clam-glyph-width": "100%",
              } : {}),
              ...(ingredient.id === "mussel" ? {
                width: `${MUSSEL_GLYPH_DIAMETER_RATIO * 100}%`,
                "--mussel-glyph-width": "100%",
              } : {}),
              ...(ingredient.id === "zucchini" ? {
                width: `${ZUCCHINI_GLYPH_DIAMETER_RATIO * 100}%`,
                "--zucchini-glyph-width": "100%",
              } : {}),
              ...(ingredient.id === "bell-pepper" ? {
                width: `${BELL_PEPPER_GLYPH_DIAMETER_RATIO * 100}%`,
                "--bell-pepper-glyph-width": "100%",
              } : {}),
              ...(ingredient.id === "eggplant" ? {
                width: `${EGGPLANT_GLYPH_DIAMETER_RATIO * 100}%`,
                "--eggplant-glyph-width": "100%",
              } : {}),
              ...(ingredient.id === "avocado" || ingredient.id === "arugula" ? {
                width: `${GREENS_DIAMETER_RATIO * 100}%`,
                "--greens-glyph-width": "100%",
              } : {}),
              ...(ingredient.id === "prosciutto-crudo" ? {
                width: `${PROSCIUTTO_GLYPH_DIAMETER_RATIO * 100}%`,
                "--prosciutto-glyph-width": "100%",
              } : {}),
              ...(ingredient.id === "green-pepper" ? {
                width: `${GREEN_PEPPER_GLYPH_DIAMETER_RATIO * 100}%`,
                "--green-pepper-glyph-width": "100%",
              } : {}),
              ...(ingredient.id === "chicken" ? {
                width: `${CHICKEN_GLYPH_DIAMETER_RATIO * 100}%`,
                "--chicken-glyph-width": "100%",
              } : {}),
              ...(ingredient.id === "capers" ? {
                width: `${CAPERS_GLYPH_DIAMETER_RATIO * 100}%`,
                "--capers-glyph-width": "100%",
              } : {}),
              ...(ingredient.id === "green-onion" ? {
                width: `${GREEN_ONION_GLYPH_DIAMETER_RATIO * 100}%`,
                "--green-onion-glyph-width": "100%",
              } : {}),
              ...(ingredient.id === "pork" ? {
                width: `${PORK_GLYPH_DIAMETER_RATIO * 100}%`,
                "--pork-glyph-width": "100%",
              } : {}),
              ...(ingredient.id === "lemon" ? {
                width: `${LEMON_GLYPH_DIAMETER_RATIO * 100}%`,
                "--lemon-glyph-width": "100%",
              } : {}),
              ...(ingredient.id === "squid" ? {
                width: `${Number((SQUID_GLYPH_DIAMETER_RATIO * 100).toFixed(2))}%`,
                "--squid-glyph-width": "100%",
              } : {}),
              ...(ingredient.id === "porcini" ? {
                width: `${PORCINI_GLYPH_DIAMETER_RATIO * 100}%`,
                "--porcini-glyph-width": "100%",
              } : {}),
              ...(ingredient.id === "cucumber" ? {
                width: `${Number((CUCUMBER_GLYPH_DIAMETER_RATIO * 100).toFixed(2))}%`,
                "--cucumber-glyph-width": "100%",
              } : {}),
              ...(ingredient.id === "peking-duck" ? {
                width: `${PEKING_DUCK_GLYPH_DIAMETER_RATIO * 100}%`,
                "--peking-duck-glyph-width": "100%",
              } : {}),
              ...(ingredient.id === "shiso" ? {
                width: `${SHISO_GLYPH_DIAMETER_RATIO * 100}%`,
                "--shiso-glyph-width": "100%",
              } : {}),
              ...(ingredient.id === "cilantro" ? {
                width: `${CILANTRO_GLYPH_DIAMETER_RATIO * 100}%`,
                "--cilantro-glyph-width": "100%",
              } : {}),
              ...(ingredient.id === "spicy-salami" ? {
                width: `${SPICY_SALAMI_GLYPH_DIAMETER_RATIO * 100}%`,
                "--spicy-salami-glyph-width": "100%",
              } : {}),
              ...(ingredient.id === "apple" ? {
                width: `${APPLE_GLYPH_DIAMETER_RATIO * 100}%`,
                "--apple-glyph-width": "100%",
              } : {}),
              ...(ingredient.id === "beef" ? {
                width: `${BEEF_GLYPH_DIAMETER_RATIO * 100}%`,
                "--beef-glyph-width": "100%",
              } : {}),
              ...(ingredient.id === "lamb" ? {
                width: `${LAMB_GLYPH_DIAMETER_RATIO * 100}%`,
                "--lamb-glyph-width": "100%",
              } : {}),
              ...(ingredient.id === "sweet-potato" ? {
                width: `${SWEET_POTATO_GLYPH_DIAMETER_RATIO * 100}%`,
                "--sweet-potato-glyph-width": "100%",
              } : {}),
              ...(ingredient.id === "walnut" ? {
                width: `${WALNUT_GLYPH_DIAMETER_RATIO * 100}%`,
                "--walnut-glyph-width": "100%",
              } : {}),
              ...(ingredient.id === "paprika-powder" ? {
                width: `${PAPRIKA_POWDER_GLYPH_DIAMETER_RATIO * 100}%`,
                "--paprika-powder-glyph-width": "100%",
              } : {}),
              ...(ingredient.id === "parsley" ? {
                width: `${PARSLEY_GLYPH_DIAMETER_RATIO * 100}%`,
                "--parsley-glyph-width": "100%",
              } : {}),
              ...(ingredient.id === "tuna" ? {
                width: `${TUNA_GLYPH_DIAMETER_RATIO * 100}%`,
                "--tuna-glyph-width": "100%",
              } : {}),
              ...(ingredient.id === "black-olive" ? {
                width: `${BLACK_OLIVE_GLYPH_DIAMETER_RATIO * 100}%`,
                "--black-olive-glyph-width": "100%",
              } : {}),
              ...(ingredient.id === "egg" && usesBoiledEggSlices(recipeId) ? {
                width: `${EGG_GLYPH_DIAMETER_RATIO * 100}%`,
                "--boiled-egg-glyph-width": "100%",
              } : {}),
              ...(ingredient.id === "egg" && !usesBoiledEggSlices(recipeId) ? {
                width: `${EGG_GLYPH_DIAMETER_RATIO * 100}%`,
                "--egg-glyph-width": "100%",
              } : {}),
              ...(ingredient.id === "basil" ? { width: "28%", "--basil-glyph-width": "100%" } : {}),
            } as CSSProperties
          }
        >
          <IngredientPieceVisual ingredient={ingredient} recipeId={recipeId} surface="placed" style={doughScaledCheeseStyle} />
        </span>
      );
    });
  });
}
