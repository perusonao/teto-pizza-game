import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { GameScreen } from "./GameScreen";
import { createInitialGameState, gameReducer, type GameState } from "../state/gameReducer";
import { createGuidedInitialState } from "../state/testSupport/guidedRound";
import { INITIAL_MISSION_STATE } from "../mission/lunchRush";
import { emptySauceMetrics } from "../logic/sauceField";
import { DINNER_MISSIONS } from "../mission/dinner/dinnerMission";
import { RECIPES } from "../data/recipes";
import { INGREDIENTS } from "../data/ingredients";
import { recipeMaterials } from "../data/recipeMaterials";
import { shopAt } from "../logic/testSupport/shopReach";
import { DEFAULT_SHOP_GROWTH_SAVE } from "../state/save/shopGrowthSave";
import { applyStarterInitialGrant } from "../state/starterPantry";

function margheritaAtSauce(): GameState {
  const base = createGuidedInitialState("margherita");
  let state = gameReducer(base, { type: "SELECT_RECIPE", recipeId: "margherita" });
  state = gameReducer(state, { type: "BEGIN_PREPARE" });
  state = { ...state, roundKind: "GUIDED", makingStep: "SAUCE" };
  return state;
}

function dinnerAtSauce(): GameState {
  const mission = DINNER_MISSIONS[0];
  const dex = [...mission.targetRecipeIds, "marinara"].map((recipeId) => ({
    recipeId,
    discovered: true,
    bestScore: 80,
    bestStars: 3 as const,
    timesMade: 1,
  }));
  const allIds = INGREDIENTS.map((i) => i.id);
  const finiteIds = INGREDIENTS.filter((i) => i.unlockCondition).map((i) => i.id);
  const inventory: Record<string, number> = Object.fromEntries(finiteIds.map((id) => [id, 99]));
  const fullGrowth = applyStarterInitialGrant(DEFAULT_SHOP_GROWTH_SAVE, 1_000_000).shopGrowth;
  const base = createInitialGameState(
    dex,
    allIds,
    1000,
    inventory,
    [],
    finiteIds,
    {},
    {},
    undefined,
    [],
    {},
    shopAt(340),
    null,
    fullGrowth,
  );
  let state = gameReducer(base, {
    type: "DINNER_START",
    missionId: mission.missionId,
    now: 1_000_000,
    durationMs: 180_000,
    minimumStars: 3,
  });
  if (state.dinner === null) throw new Error("Dinner did not start");
  state = { ...state, makingStep: "SAUCE" };
  return state;
}

function renderGameScreen(
  state: GameState,
  opts: { selectedIngredientId?: string | null; onConfirmMakingStep?: () => void } = {},
) {
  const onConfirmMakingStep = opts.onConfirmMakingStep ?? vi.fn();
  render(
    <GameScreen
      state={state}
      mission={INITIAL_MISSION_STATE}
      missionNow={0}
      missionDurationSeconds={180}
      missionBestAtStartOfRun={0}
      activeCategory="sauce"
      selectedIngredientId={opts.selectedIngredientId ?? null}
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
      onConfirmMakingStep={onConfirmMakingStep}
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
  return { onConfirmMakingStep };
}

afterEach(() => {
  cleanup();
});

describe("Issue #1432: missing/unapplied sauce confirmation dialog on SAUCE -> next step", () => {
  it("GUIDED: shows confirmation when sauce is selected in tray but not painted yet, and advances only after confirming", () => {
    const state = margheritaAtSauce();
    const { onConfirmMakingStep } = renderGameScreen(state, { selectedIngredientId: "tomato-sauce" });

    fireEvent.click(screen.getByRole("button", { name: /次へ/ }));
    expect(onConfirmMakingStep).not.toHaveBeenCalled();
    expect(screen.getByRole("alertdialog")).toHaveTextContent("ソースが塗られていません");
    expect(screen.getByRole("button", { name: "ソースを塗る" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "ソースを塗る" }));
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(onConfirmMakingStep).not.toHaveBeenCalled();

    // Tapping the next step tab in MakingStepTabs also shows the confirmation dialog.
    fireEvent.click(screen.getByRole("tab", { name: "チーズ" }));
    expect(onConfirmMakingStep).not.toHaveBeenCalled();
    expect(screen.getByRole("alertdialog")).toHaveTextContent("ソースが塗られていません");

    fireEvent.click(screen.getByRole("button", { name: "ソースなしで進む" }));
    expect(onConfirmMakingStep).toHaveBeenCalledTimes(1);
  });

  it("DINNER: shows confirmation when all remaining targets need sauce and none is applied", () => {
    const state = dinnerAtSauce();
    const { onConfirmMakingStep } = renderGameScreen(state, { selectedIngredientId: null });

    fireEvent.click(screen.getByRole("button", { name: /次へ/ }));
    expect(onConfirmMakingStep).not.toHaveBeenCalled();
    expect(screen.getByRole("alertdialog")).toHaveTextContent("ソースが選ばれていません");
    expect(screen.getByRole("button", { name: "ソースを選ぶ" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "ソースなしで進む" }));
    expect(onConfirmMakingStep).toHaveBeenCalledTimes(1);
  });

  it("sauce-less recipe: advances without confirmation dialog", () => {
    const sauceLess = RECIPES.find((r) => !recipeMaterials(r).some((m) => m.category === "sauce" && m.phase === "PRE_BAKE"));
    if (!sauceLess) return;
    const state: GameState = { ...margheritaAtSauce(), recipe: sauceLess };
    const { onConfirmMakingStep } = renderGameScreen(state, { selectedIngredientId: null });

    fireEvent.click(screen.getByRole("button", { name: /次へ/ }));
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(onConfirmMakingStep).toHaveBeenCalledTimes(1);
  });
});
