import { type ComponentProps } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { GameScreen } from "./GameScreen";
import { gameReducer, type GameState } from "../state/gameReducer";
import { createGuidedInitialState } from "../state/testSupport/guidedRound";
import { INITIAL_MISSION_STATE } from "../mission/lunchRush";
import { emptySauceMetrics } from "../logic/sauceField";
import type { AdvancedOrderKind } from "../state/advancedOrdersTuning";
import { BAKE_ADVANCED_MARK_JA, BAKE_TETO_START_JA } from "../state/advancedOrdersView";

/**
 * 上級注文 1.0 PR-4（docs/design/TETO_ADVANCED-ORDERS_1.0_DESIGN_2026-12-11.md §5.1・§9.2）: 焼き上級の焼き画面。
 * 焼き上級の焼き画面: 「目安なし」印・ゾーンのフェード用属性・てっちゃんの一言。
 * 通常の注文・記憶上級の焼き画面は従来どおり。
 */

function screenProps(state: GameState, open: boolean, setOpen: (v: boolean) => void): ComponentProps<typeof GameScreen> {
  return {
    state,
    mission: INITIAL_MISSION_STATE,
    missionNow: 0,
    missionDurationSeconds: 180,
    missionBestAtStartOfRun: 0,
    activeCategory: "topping",
    selectedIngredientId: null,
    bakeProgress: null,
    referenceModeEnabled: true,
    referencePizza: null,
    isReferencePopoverOpen: open,
    isGlobalOverlayOpen: false,
    sauceMetrics: emptySauceMetrics(),
    sauceShadowScore: { quantitySimilarity: 0, coverageSimilarity: 0, overall: 0 },
    isDispensingSauce: false,
    pieceShadowMetrics: [],
    showDoughShape: true,
    doughShapeComplete: true,
    onGoHome: () => {},
    onBeginPrepare: () => {},
    onResetPizza: () => {},
    onUndoPlacement: () => {},
    onConfirmMakingStep: () => {},
    onStartBake: () => {},
    onShowHint: () => {},
    onCloseHint: () => {},
    onChangeCategory: () => {},
    onSelectIngredient: () => {},
    onTapPizza: () => {},
    onBakeTick: () => {},
    onConfirmBake: () => {},
    onRetrySameRecipe: () => {},
    onBackToPizzaSelect: () => {},
    onMissionServeNext: () => {},
    onMissionSkipOrder: () => {},
    onMissionStart: () => {},
    onMissionExitToFree: () => {},
    onMissionCloseIntro: () => {},
    onShowRanking: () => {},
    onReferencePopoverChange: setOpen,
    onDispenseProgress: () => {},
    onDispenseCommit: () => {},
    onDoughStretchProgress: () => {},
    onDoughStretchCommit: () => {},
    onAddCutLine: () => {},
    onDoughElementChange: () => {},
    resolvePhysicalDrop: () => null,
    onPhysicalDrop: () => {},
  };
}

function Harness({ initial }: { initial: GameState }) {
  return <GameScreen {...screenProps(initial, false, () => {})} />;
}

function bakeRound(kind: AdvancedOrderKind | null): GameState {
  const begun = gameReducer(createGuidedInitialState("margherita"), { type: "BEGIN_PREPARE" });
  const baking: GameState = { ...begun, phase: "BAKE" };
  return kind ? { ...baking, activeAdvanced: { orderId: "board-1", kind } } : baking;
}

afterEach(cleanup);

describe("焼き上級の焼き画面（PR-4）", () => {
  it("BAKE advanced: the 目安なし mark, the neutral caption and the Teto line", () => {
    render(<Harness initial={bakeRound("BAKE")} />);
    expect(screen.getByTestId("bake-advanced-mark").textContent).toBe(BAKE_ADVANCED_MARK_JA);
    expect(screen.getByTestId("bake-gauge-zones").getAttribute("data-advanced-bake")).toBe("true");
    expect(document.querySelector(".order-card--bake")!.textContent).toContain(BAKE_TETO_START_JA);
  });

  it("normal and memory rounds: the bake screen is unchanged", () => {
    for (const kind of [null, "MEMORY"] as const) {
      render(<Harness initial={bakeRound(kind)} />);
      expect(screen.queryByTestId("bake-advanced-mark")).toBeNull();
      expect(screen.getByTestId("bake-gauge-zones").getAttribute("data-advanced-bake")).toBeNull();
      expect(document.querySelector(".order-card--bake")!.textContent).not.toContain(BAKE_TETO_START_JA);
      cleanup();
    }
  });
});
