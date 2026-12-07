import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render } from "@testing-library/react";
import { GameScreen } from "./GameScreen";
import { createInitialGameState, gameReducer, type GameState } from "../state/gameReducer";
import { INITIAL_MISSION_STATE } from "../mission/lunchRush";
import { emptySauceMetrics } from "../logic/sauceField";
import { SHOP_MODEL_ACTIVE } from "../logic/progression/shopStatus";
import { SHORT_HEIGHT_QUERY } from "../logic/prepareDock";

const TOPPINGS = ["mushroom", "egg", "bacon", "pepperoni", "sausage", "ham", "corn", "onion"];

function menuDevToppingState(): GameState {
  let state = createInitialGameState(
    [{ recipeId: "margherita", discovered: true, bestScore: 72, bestStars: 3, timesMade: 1 }],
    ["tomato-sauce", "mozzarella", "basil", ...TOPPINGS],
    500,
    Object.fromEntries(TOPPINGS.map((id) => [id, 10])),
  );
  state = gameReducer(state, { type: "START_FREE_COOK", now: 1 });
  state = { ...state, phase: "PREPARE", makingStep: "TOPPING" };
  return state;
}

function renderMenuDev(state: GameState) {
  return render(
    <GameScreen
      state={state}
      mission={INITIAL_MISSION_STATE}
      missionNow={0}
      missionDurationSeconds={180}
      missionBestAtStartOfRun={0}
      activeCategory="topping"
      selectedIngredientId={null}
      bakeProgress={null}
      referenceModeEnabled={false}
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
      onUnlockHint={() => {}}
      onChangeCategory={() => {}}
      onSelectIngredient={() => {}}
      onTapPizza={() => {}}
      onBakeTick={() => {}}
      onConfirmBake={() => {}}
      onRetrySameRecipe={() => {}}
      onBackToPizzaSelect={() => {}}
      onOpenShop={() => {}}
      onOpenDex={() => {}}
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

describe("Issue #1053 -> Phase 5 Q11 F1 (Owner 2026-12-07): Menu Development keeps the family filter above the tray on short visible heights too", () => {
  const originalMatchMedia = window.matchMedia;

  afterEach(() => {
    cleanup();
    Object.defineProperty(window, "matchMedia", { writable: true, configurable: true, value: originalMatchMedia });
  });

  function stubShortHeightMedia(initialMatches: boolean) {
    let matches = initialMatches;
    const listeners = new Set<() => void>();
    const mql = {
      media: SHORT_HEIGHT_QUERY,
      get matches() {
        return matches;
      },
      addEventListener: (_event: string, fn: () => void) => listeners.add(fn),
      removeEventListener: (_event: string, fn: () => void) => listeners.delete(fn),
    };
    Object.defineProperty(window, "matchMedia", {
      writable: true,
      configurable: true,
      value: vi.fn((query: string) => (query === SHORT_HEIGHT_QUERY ? mql : { ...mql, media: query, matches: false })),
    });
    return {
      setMatches(next: boolean) {
        matches = next;
        for (const fn of listeners) fn();
      },
    };
  }

  it("keeps the family row above the tray on normal heights (iPhone standalone / Android fullscreen)", () => {
    expect(SHOP_MODEL_ACTIVE).toBe(true);
    stubShortHeightMedia(false);
    const { container } = renderMenuDev(menuDevToppingState());
    expect(container.querySelector(".game-screen--menu-development")).not.toBeNull();
    expect(container.querySelector(".tray-family-row")).not.toBeNull();
    expect(container.querySelector(".ingredient-page-nav--with-family")).toBeNull();
    expect(container.querySelector<HTMLElement>(".prepare-dock")!.style.getPropertyValue("--dock-family")).toBe("1");
  });

  it("keeps the family row above the tray on short heights (<= 700px) too: the compressed row is reserved by --dock-family (App.css pays for it)", () => {
    expect(SHOP_MODEL_ACTIVE).toBe(true);
    stubShortHeightMedia(true);
    const { container } = renderMenuDev(menuDevToppingState());
    expect(container.querySelector(".tray-family-row")).not.toBeNull();
    expect(container.querySelector(".ingredient-page-nav--with-family")).toBeNull();
    expect(container.querySelector<HTMLElement>(".prepare-dock")!.style.getPropertyValue("--dock-family")).toBe("1");
  });

  it("keeps the row above when the short-height media changes (Android Chrome address bar showing/hiding)", () => {
    expect(SHOP_MODEL_ACTIVE).toBe(true);
    const media = stubShortHeightMedia(false);
    const { container } = renderMenuDev(menuDevToppingState());
    expect(container.querySelector(".tray-family-row")).not.toBeNull();

    act(() => media.setMatches(true));
    expect(container.querySelector(".tray-family-row")).not.toBeNull();
    expect(container.querySelector(".ingredient-page-nav--with-family")).toBeNull();
    expect(container.querySelector<HTMLElement>(".prepare-dock")!.style.getPropertyValue("--dock-family")).toBe("1");
  });
});
