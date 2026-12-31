import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { GameScreen } from "./GameScreen";
import { gameReducer, type GameState } from "../state/gameReducer";
import { createGuidedInitialState } from "../state/testSupport/guidedRound";
import { INITIAL_MISSION_STATE } from "../mission/lunchRush";
import { emptySauceMetrics } from "../logic/sauceField";

function roundAtStep(recipeId: "chilean-napolitana" | "marinara", makingStep: "CHEESE" | "TOPPING"): GameState {
  const base = createGuidedInitialState(recipeId);
  const funded: GameState = {
    ...base,
    ownedIngredientIds: [...new Set([...base.ownedIngredientIds, "tomato-sauce", "mozzarella", "fresh-tomato", "oregano", "garlic"])],
    inventory: { ...base.inventory, "fresh-tomato": 99, oregano: 99, garlic: 99 },
  };
  let state = gameReducer(funded, { type: "SELECT_RECIPE", recipeId });
  state = gameReducer(state, { type: "BEGIN_PREPARE" });
  return { ...state, phase: "PREPARE", roundKind: "GUIDED", makingStep };
}

function renderGameScreen(
  state: GameState,
  opts: {
    selectedIngredientId?: string | null;
    onConfirmMakingStep?: () => void;
    onStartBake?: () => void;
  } = {},
) {
  const onConfirmMakingStep = opts.onConfirmMakingStep ?? vi.fn();
  const onStartBake = opts.onStartBake ?? vi.fn();
  render(
    <GameScreen
      state={state}
      mission={INITIAL_MISSION_STATE}
      missionNow={0}
      missionDurationSeconds={180}
      missionBestAtStartOfRun={0}
      activeCategory={state.makingStep === "CHEESE" ? "cheese" : "topping"}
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
      onStartBake={onStartBake}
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
  return { onConfirmMakingStep, onStartBake };
}

afterEach(() => {
  cleanup();
});

describe("Issue #1446: zero-cheese pre-warning dialogs on CHEESE -> next and BAKE", () => {
  it("warns when leaving CHEESE with 0 cheese placed, and advances only after confirming", () => {
    const state = roundAtStep("chilean-napolitana", "CHEESE");
    const { onConfirmMakingStep } = renderGameScreen(state, { selectedIngredientId: "mozzarella" });

    fireEvent.click(screen.getByRole("button", { name: /次へ/ }));
    expect(onConfirmMakingStep).not.toHaveBeenCalled();
    expect(screen.getByRole("alertdialog")).toHaveTextContent("チーズがのっていません");
    expect(screen.getByRole("button", { name: "チーズをのせる" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "チーズをのせる" }));
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(onConfirmMakingStep).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: /次へ/ }));
    fireEvent.click(screen.getByRole("button", { name: "チーズなしで進む" }));
    expect(onConfirmMakingStep).toHaveBeenCalledTimes(1);
  });

  it("warns before baking when 0 cheese is placed on a cheese-requiring recipe, and bakes only after confirming", () => {
    const state = roundAtStep("chilean-napolitana", "TOPPING");
    const { onStartBake } = renderGameScreen(state, { selectedIngredientId: "fresh-tomato" });

    fireEvent.click(screen.getByRole("button", { name: /焼く/ }));
    expect(onStartBake).not.toHaveBeenCalled();
    expect(screen.getByRole("alertdialog")).toHaveTextContent("チーズをのせずに焼きますか？");

    fireEvent.click(screen.getByRole("button", { name: "調理に戻る" }));
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(onStartBake).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: /焼く/ }));
    fireEvent.click(screen.getByRole("button", { name: "チーズなしで焼く" }));
    expect(onStartBake).toHaveBeenCalledTimes(1);
  });

  it("does not warn before baking once cheese is placed or on a cheese-less recipe like marinara", () => {
    const base = roundAtStep("chilean-napolitana", "TOPPING");
    const withCheese: GameState = {
      ...base,
      pizza: {
        ...base.pizza,
        toppings: [{ id: "m1", ingredientId: "mozzarella", x: 50, y: 50 }],
      },
    };
    const { onStartBake } = renderGameScreen(withCheese, { selectedIngredientId: "fresh-tomato" });
    fireEvent.click(screen.getByRole("button", { name: /焼く/ }));
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(onStartBake).toHaveBeenCalledTimes(1);

    cleanup();
    const marinara = roundAtStep("marinara", "TOPPING");
    const { onStartBake: onBakeMarinara } = renderGameScreen(marinara);
    fireEvent.click(screen.getByRole("button", { name: /焼く/ }));
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(onBakeMarinara).toHaveBeenCalledTimes(1);
  });
});
