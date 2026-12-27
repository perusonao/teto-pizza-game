import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { GameScreen } from "./GameScreen";
import { gameReducer, createInitialGameState, type GameState, type MakingStep } from "../state/gameReducer";
import { INITIAL_MISSION_STATE } from "../mission/lunchRush";
import { emptySauceMetrics } from "../logic/sauceField";
import { INGREDIENTS, type IngredientCategory } from "../data/ingredients";
import { RECIPES } from "../data/recipes";
import { EMPTY_DEX } from "../state/dex";
import { referencePizzaFor } from "../state/testSupport/confirmBakeMatrix";
import { discoveredDex } from "../state/testSupport/guidedRound";

/** The oven glow on 焼く！: lit only while the pizza on the stage would discover a recipe, and never naming it. */
const ALL_IDS = INGREDIENTS.map((i) => i.id);
const STOCK = Object.fromEntries(INGREDIENTS.filter((i) => i.unlockCondition).map((i) => [i.id, 99]));

function round(dex = EMPTY_DEX, makingStep: MakingStep = "TOPPING"): GameState {
  const started = gameReducer(createInitialGameState(dex, ALL_IDS, 0, STOCK), { type: "START_FREE_COOK" });
  return { ...started, pizza: referencePizzaFor("margherita"), makingStep };
}
const CATEGORY_FOR_STEP: Record<string, IngredientCategory> = { DOUGH: "sauce", SAUCE: "sauce", CHEESE: "cheese", TOPPING: "topping" };
function renderAt(state: GameState) {
  return render(
    <GameScreen
      state={state}
      mission={INITIAL_MISSION_STATE}
      missionNow={0}
      missionDurationSeconds={180}
      missionBestAtStartOfRun={0}
      activeCategory={CATEGORY_FOR_STEP[state.makingStep] ?? "topping"}
      selectedIngredientId={null}
      bakeProgress={null}
      referenceModeEnabled
      referencePizza={null}
      isReferencePopoverOpen={false}
      isGlobalOverlayOpen={false}
      sauceMetrics={emptySauceMetrics()}
      sauceShadowScore={{ quantitySimilarity: 0, coverageSimilarity: 0, overall: 0 }}
      isDispensingSauce={false}
      pieceShadowMetrics={[]}
      showDoughShape
      doughShapeComplete
      onGoHome={() => {}}
      onBeginPrepare={() => {}}
      onResetPizza={() => {}}
      onUndoPlacement={() => {}}
      onConfirmMakingStep={() => {}}
      onStartBake={() => {}}
      onShowHint={() => {}}
      onChangeCategory={() => {}}
      onSelectIngredient={() => {}}
      onTapPizza={() => {}}
      onBakeTick={() => {}}
      onConfirmBake={() => {}}
      onRetrySameRecipe={() => {}}
      onBackToPizzaSelect={() => {}}
      onMissionServeNext={() => {}}
      onMissionSkipOrder={() => {}}
      onMissionStart={() => {}}
      onMissionExitToFree={() => {}}
      onMissionCloseIntro={() => {}}
      onShowRanking={() => {}}
      onReferencePopoverChange={() => {}}
      onDispenseProgress={() => {}}
      onDispenseCommit={() => {}}
      onDoughStretchProgress={() => {}}
      onDoughStretchCommit={() => {}}
      onAddCutLine={() => {}}
      onDoughElementChange={() => {}}
      resolvePhysicalDrop={() => null}
      onPhysicalDrop={() => {}}
    />,
  );
}

afterEach(cleanup);

const bake = () => screen.getByRole("button", { name: /焼く/ });

describe("GameScreen oven glow", () => {
  it("lights 焼く！ for an undiscovered match, with a description that names no recipe", () => {
    const { container } = renderAt(round());
    expect(bake().className).toContain("cta-button--oven-glow");
    expect(bake().getAttribute("aria-describedby")).toBe("oven-glow-note");
    const note = container.querySelector("#oven-glow-note")?.textContent ?? "";
    expect(note).toBe("釜が光っています");
    for (const recipe of RECIPES) expect(container.textContent).not.toContain(recipe.nameJa);
  });

  it("does not light it once the recipe is discovered", () => {
    const { container } = renderAt(round(discoveredDex(["margherita"])));
    expect(bake().className).not.toContain("cta-button--oven-glow");
    expect(bake().hasAttribute("aria-describedby")).toBe(false);
    expect(container.querySelector("#oven-glow-note")).toBeNull();
  });

  it("shows no glow on the steps before 焼く！ is offered", () => {
    const { container } = renderAt(round(EMPTY_DEX, "CHEESE"));
    expect(container.querySelector(".cta-button--oven-glow")).toBeNull();
    expect(container.querySelector("#oven-glow-note")).toBeNull();
  });
});
