import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { GameScreen } from "./GameScreen";
import { gameReducer, type GameState } from "../state/gameReducer";
import { createGuidedInitialState } from "../state/testSupport/guidedRound";
import { INITIAL_MISSION_STATE } from "../mission/lunchRush";
import { emptySauceMetrics } from "../logic/sauceField";
import { searBurntHint, searNeededHint, searShallowHint } from "../state/searNotice";

function salsicciaAtTopping(opts: {
  roundKind?: GameState["roundKind"];
  freeCook?: boolean;
  searedAmount?: number;
} = {}): GameState {
  const base = createGuidedInitialState("salsiccia");
  const funded: GameState = {
    ...base,
    ownedIngredientIds: [...new Set([...base.ownedIngredientIds, "tomato-sauce", "mozzarella", "sausage"])],
    inventory: { ...base.inventory, sausage: 99 },
  };
  let state = gameReducer(funded, { type: "SELECT_RECIPE", recipeId: "salsiccia" });
  state = gameReducer(state, { type: "BEGIN_PREPARE" });
  const roundKind = opts.roundKind ?? "GUIDED";
  const freeCook = opts.freeCook ?? roundKind === "FREE_COOK";
  state = {
    ...state,
    phase: "PREPARE",
    roundKind,
    freeCook,
    makingStep: "TOPPING",
    pizza: {
      ...state.pizza,
      sauceIds: ["tomato-sauce"],
      toppings: [
        { id: "m1", ingredientId: "mozzarella", x: 40, y: 50 },
        { id: "m2", ingredientId: "mozzarella", x: 60, y: 50 },
        { id: "s1", ingredientId: "sausage", x: 50, y: 40 },
        { id: "s2", ingredientId: "sausage", x: 45, y: 60 },
        { id: "s3", ingredientId: "sausage", x: 55, y: 60 },
      ],
    },
    searedLook: opts.searedAmount !== undefined ? { sausage: opts.searedAmount } : {},
  };
  return state;
}

function renderGameScreen(state: GameState, onStartBake = vi.fn()) {
  render(
    <GameScreen
      state={state}
      mission={INITIAL_MISSION_STATE}
      missionNow={0}
      missionDurationSeconds={180}
      missionBestAtStartOfRun={0}
      activeCategory="topping"
      selectedIngredientId="sausage"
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
  return { onStartBake };
}

afterEach(() => {
  cleanup();
});

describe("Issue #1375: pre-bake confirmation dialog for unseared / out-of-window salsiccia", () => {
  it("warns before baking when guided salsiccia sausage is unseared, and bakes only after confirming", () => {
    const state = salsicciaAtTopping();
    const { onStartBake } = renderGameScreen(state);

    fireEvent.click(screen.getByRole("button", { name: /焼く/ }));
    expect(onStartBake).not.toHaveBeenCalled();
    const dialog = screen.getByRole("alertdialog");
    expect(dialog).toHaveTextContent("このまま焼きますか？");
    expect(dialog).toHaveTextContent(searNeededHint("ソーセージ"));
    expect(dialog).toHaveTextContent("焼き加減とは別の判定");

    fireEvent.click(screen.getByRole("button", { name: "調理に戻る" }));
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(onStartBake).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: /焼く/ }));
    fireEvent.click(screen.getByRole("button", { name: "このまま焼く" }));
    expect(onStartBake).toHaveBeenCalledTimes(1);
  });

  it("warns with the shallow or burnt copy when sear amount is outside the window", () => {
    const shallow = salsicciaAtTopping({ searedAmount: 0.2 });
    const { onStartBake: onShallowBake } = renderGameScreen(shallow);
    fireEvent.click(screen.getByRole("button", { name: /焼く/ }));
    expect(onShallowBake).not.toHaveBeenCalled();
    expect(screen.getByRole("alertdialog")).toHaveTextContent(searShallowHint("ソーセージ"));

    cleanup();
    const burnt = salsicciaAtTopping({ searedAmount: 0.95 });
    const { onStartBake: onBurntBake } = renderGameScreen(burnt);
    fireEvent.click(screen.getByRole("button", { name: /焼く/ }));
    expect(onBurntBake).not.toHaveBeenCalled();
    expect(screen.getByRole("alertdialog")).toHaveTextContent(searBurntHint("ソーセージ"));
  });

  it("does not warn when sausage is seared in window, or in Free Cooking / Lunch Rush", () => {
    const seared = salsicciaAtTopping({ searedAmount: 0.5 });
    const { onStartBake: onSearedBake } = renderGameScreen(seared);
    fireEvent.click(screen.getByRole("button", { name: /焼く/ }));
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(onSearedBake).toHaveBeenCalledTimes(1);

    cleanup();
    const freeCook = salsicciaAtTopping({ roundKind: "FREE_COOK", freeCook: true });
    const { onStartBake: onFreeBake } = renderGameScreen(freeCook);
    fireEvent.click(screen.getByRole("button", { name: /焼く/ }));
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(onFreeBake).toHaveBeenCalledTimes(1);

    cleanup();
    const lunchRush = salsicciaAtTopping({ roundKind: "LUNCH_RUSH", freeCook: false });
    const { onStartBake: onRushBake } = renderGameScreen(lunchRush);
    fireEvent.click(screen.getByRole("button", { name: /焼く/ }));
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(onRushBake).toHaveBeenCalledTimes(1);
  });
});
