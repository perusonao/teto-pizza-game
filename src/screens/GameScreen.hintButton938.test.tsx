import { useReducer, type ComponentProps } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { GameScreen, HINT_NO_NEW_JA } from "./GameScreen";
import { gameReducer, type GameAction, type GameState, type MakingStep } from "../state/gameReducer";
import { createGuidedInitialState } from "../state/testSupport/guidedRound";
import { atBake } from "../state/testSupport/confirmBakeMatrix";
import { FINISH_FIXTURE_RECIPE as FX, piece, preBakePizza } from "../state/testSupport/finishFixture";
import { INITIAL_MISSION_STATE } from "../mission/lunchRush";
import { emptySauceMetrics } from "../logic/sauceField";
import type { CookingProfile } from "../data/cookingProfiles";
import { getRecipe, type RecipeId } from "../data/recipes";
import { buildHintLine } from "../data/hints";

/**
 * Issue #938: 「ヒント」 in an order / practice round only swaps the order card's line for its explicit wording, so in many
 * states (CHEESE / TOPPING / ready, or after it was pressed once) a press changed nothing on screen. A pressable 「ヒント」 must
 * always do something visible: it is enabled exactly while SHOW_HINT changes what the card says, and disabled otherwise.
 * Free Cooking (メニュー開発) keeps it always enabled (it opens the hint sheet); FINISH follows the same rule as PREPARE.
 */

function screenProps(state: GameState, dispatch: (action: GameAction) => void): ComponentProps<typeof GameScreen> {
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
    isReferencePopoverOpen: false,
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
    onShowHint: () => dispatch({ type: "SHOW_HINT" }),
    onCloseHint: () => dispatch({ type: "CLOSE_HINT" }),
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
    onReferencePopoverChange: () => {},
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

/** GameScreen driven by the real reducer, so 「ヒント」 dispatches SHOW_HINT exactly as App does. */
function Harness({ initial }: { initial: GameState }) {
  const [state, dispatch] = useReducer(gameReducer, initial);
  return <GameScreen {...screenProps(state, dispatch)} />;
}

const hintButton = () => screen.getByRole("button", { name: "ヒント" });
const cardText = () => screen.getByTestId("order-card-hint").textContent;
/** Issue #1102: the "nothing new" state. The button is faded + aria-disabled but stays pressable (never a native `disabled`). */
const isInert = () => hintButton().getAttribute("aria-disabled") === "true";
function expectInert() {
  expect(hintButton()).toBeEnabled();
  expect(hintButton()).toHaveAttribute("aria-disabled", "true");
}

function orderAt(step: MakingStep, recipeId: RecipeId = "margherita", pizza?: Partial<GameState["pizza"]>): GameState {
  // A margherita order round, with `recipeId` swapped in (some recipes are not orderable from a bare fixture save).
  const begun = gameReducer(createGuidedInitialState("margherita"), { type: "BEGIN_PREPARE" });
  expect(begun.phase).toBe("PREPARE");
  expect(begun.freeCook).toBe(false);
  const state: GameState = { ...begun, recipe: getRecipe(recipeId)!, makingStep: step, pizza: { ...begun.pizza, ...pizza } };
  // The plain line the reducer leaves on the card for this step / pizza (what any placement or step change sets).
  return { ...state, hint: buildHintLine(state.recipe, state.pizza, step, false, state.preDiscoveryFreeCookAttempts) };
}

afterEach(() => {
  cleanup();
});

describe("Issue #938: 「ヒント」 in an order round", () => {
  it("DOUGH: enabled; a press shows the explicit dough line on the card, then the button is disabled", () => {
    render(<Harness initial={orderAt("DOUGH")} />);
    const before = cardText();
    expect(hintButton()).toBeEnabled();
    fireEvent.click(hintButton());
    expect(cardText()).not.toBe(before);
    expectInert();
  });

  it("SAUCE (nothing painted yet): enabled; a press shows the explicit sauce line, then the button is disabled", () => {
    render(<Harness initial={orderAt("SAUCE")} />);
    expect(cardText()).toContain("トマトソースを塗ろう");
    expect(hintButton()).toBeEnabled();
    fireEvent.click(hintButton());
    expect(cardText()).toContain("ふちの近くまで大胆に広げてみて");
    expectInert();
  });

  it("CHEESE (missing mozzarella, even with no sauce): enabled; a press shows the explicit cheese line, then disabled", () => {
    render(<Harness initial={orderAt("CHEESE", "margherita", { sauceIds: [] })} />);
    expect(cardText()).toContain("モッツァレラ");
    expect(cardText()).not.toContain("トマトソース");
    expect(hintButton()).toBeEnabled();
    fireEvent.click(hintButton());
    expect(cardText()).toContain("モッツァレラを選んでピザをタップ");
    expectInert();
  });

  it("TOPPING (missing basil): enabled; a press shows the explicit topping line, then disabled", () => {
    render(<Harness initial={orderAt("TOPPING", "margherita", { sauceIds: ["tomato-sauce"] })} />);
    expect(cardText()).toContain("バジル");
    expect(hintButton()).toBeEnabled();
    fireEvent.click(hintButton());
    expect(cardText()).toContain("バジルを選んでピザをタップ");
    expectInert();
  });

  it("SAUCE/CHEESE/TOPPING once the step's required items are placed: explicit equals plain, so disabled", () => {
    render(<Harness initial={orderAt("SAUCE", "margherita", { sauceIds: ["tomato-sauce"] })} />);
    expect(cardText()).toContain("ソースが塗れたよ");
    expectInert();
    cleanup();

    const threeMozz = [0, 1, 2].map((i) => ({ id: `m${i}`, ingredientId: "mozzarella", x: 35 + i * 10, y: 50 }));
    render(<Harness initial={orderAt("CHEESE", "margherita", { sauceIds: ["tomato-sauce"], toppings: threeMozz })} />);
    expect(cardText()).toContain("チーズがのったよ");
    expectInert();
    cleanup();

    const twoBasil = [0, 1].map((i) => ({ id: `b${i}`, ingredientId: "basil", x: 40 + i * 10, y: 50 }));
    render(<Harness initial={orderAt("TOPPING", "margherita", { sauceIds: ["tomato-sauce"], toppings: [...threeMozz, ...twoBasil] })} />);
    expect(cardText()).toContain("焼く！");
    expectInert();
  });

  it("Dinner rounds still have no 「ヒント」 at all (unchanged)", () => {
    const state = orderAt("DOUGH");
    const { container } = render(<Harness initial={{ ...state, dinner: {} as GameState["dinner"] }} />);
    expect(container.querySelector('[data-testid="hint-button"]')).toBeNull();
  });
});

describe("Issue #1102: pressing 「ヒント」 when there is nothing new is answered on screen, never silent", () => {
  it("PREPARE: a press on the inert button shows the note; the card line is unchanged; a placement clears it", () => {
    const threeMozz = [0, 1, 2].map((i) => ({ id: `m${i}`, ingredientId: "mozzarella", x: 35 + i * 10, y: 50 }));
    render(<Harness initial={orderAt("CHEESE", "margherita", { sauceIds: ["tomato-sauce"], toppings: threeMozz })} />);
    expectInert();
    expect(screen.queryByTestId("hint-no-new-note")).toBeNull();
    const before = cardText();
    fireEvent.click(hintButton());
    expect(screen.getByTestId("hint-no-new-note")).toHaveTextContent(HINT_NO_NEW_JA);
    expect(cardText()).toBe(before);
  });

  it("PREPARE: after the explicit line was shown once, a second press answers with the note", () => {
    render(<Harness initial={orderAt("SAUCE")} />);
    fireEvent.click(hintButton());
    expect(screen.queryByTestId("hint-no-new-note")).toBeNull();
    expectInert();
    fireEvent.click(hintButton());
    expect(screen.getByTestId("hint-no-new-note")).toBeInTheDocument();
  });

  it("an enabled press never shows the note", () => {
    render(<Harness initial={orderAt("DOUGH")} />);
    fireEvent.click(hintButton());
    expect(screen.queryByTestId("hint-no-new-note")).toBeNull();
  });
});

describe("Issue #938 invariant: an enabled 「ヒント」 always changes the card, a disabled one never would", () => {
  const recipes: RecipeId[] = ["margherita", "quattro-formaggi", "grandma-pizza", "marinara"];
  const steps: MakingStep[] = ["DOUGH", "SAUCE", "CHEESE", "TOPPING"];
  const pizzas: Record<string, (recipeId: RecipeId) => Partial<GameState["pizza"]>> = {
    empty: () => ({ sauceIds: [] }),
    firstSauce: (id) => ({ sauceIds: id === "quattro-formaggi" ? ["olive-oil"] : ["tomato-sauce"] }),
    allSauces: (id) => ({ sauceIds: id === "grandma-pizza" ? ["tomato-sauce", "olive-oil"] : id === "quattro-formaggi" ? ["olive-oil"] : ["tomato-sauce"] }),
    allDone: (id) => {
      const recipe = getRecipe(id)!;
      const sauceIds: string[] = [];
      const toppings: GameState["pizza"]["toppings"] = [];
      let n = 0;
      for (const req of recipe.requiredIngredients) {
        if (req.applicationPhase === "POST_BAKE") continue;
        if (req.ingredientId === "tomato-sauce" || req.ingredientId === "olive-oil") {
          sauceIds.push(req.ingredientId);
        } else {
          for (let i = 0; i < req.minCount; i += 1) {
            toppings.push({ id: `p${n++}`, ingredientId: req.ingredientId, x: 30 + (n % 5) * 10, y: 40 + Math.floor(n / 5) * 10 });
          }
        }
      }
      return { sauceIds, toppings };
    },
  };
  for (const recipeId of recipes)
    for (const step of steps)
      for (const [pizzaName, pizza] of Object.entries(pizzas))
        it(`${recipeId} / ${step} / ${pizzaName}`, () => {
          const start = orderAt(step, recipeId, pizza(recipeId));
          render(<Harness initial={start} />);
          const before = cardText();
          const enabled = !isInert();
          if (enabled) {
            fireEvent.click(hintButton());
            expect(cardText()).not.toBe(before);
            // Once shown, a second press would change nothing: disabled.
            expectInert();
          } else {
            cleanup();
            render(<Harness initial={gameReducer(start, { type: "SHOW_HINT" })} />);
            expect(cardText()).toBe(before);
          }
        });
});

describe("Issue #938: Free Cooking (メニュー開発) keeps 「ヒント」 always enabled -- it opens the hint sheet", () => {
  it("enabled, opens the sheet, and is enabled again after closing", () => {
    const free = gameReducer(createGuidedInitialState(), { type: "START_FREE_COOK" } as GameAction);
    expect(free.phase).toBe("PREPARE");
    expect(free.freeCook).toBe(true);
    render(<Harness initial={free} />);
    expect(hintButton()).toBeEnabled();
    fireEvent.click(hintButton());
    const dialog = screen.getByRole("dialog", { name: /ヒント/ });
    fireEvent.click(screen.getAllByRole("button", { name: "閉じる" }).find((b) => dialog.contains(b))!);
    expect(screen.queryByRole("dialog", { name: /ヒント/ })).toBeNull();
    expect(hintButton()).toBeEnabled();
  });
});

describe("Issue #938: FINISH follows the same rule", () => {
  const BBQ_PROFILE: CookingProfile = { steps: ["DOUGH", "SAUCE", "CHEESE", "TOPPING", "FINISH"] };
  function atFinish(): GameState {
    const base = atBake("guided", "margherita");
    const bake = Math.round((FX.bakeTarget.start + FX.bakeTarget.end) / 2);
    const state = gameReducer({ ...base, recipe: FX, cookingProfile: BBQ_PROFILE, pizza: preBakePizza() }, { type: "CONFIRM_BAKE", value: bake, now: 1_000_000 });
    expect(state.makingStep).toBe("FINISH");
    return state;
  }

  it("FINISH: a second hint press explains why there is no new hint", () => {
    render(<Harness initial={atFinish()} />);
    expect(screen.getByTestId("finish-hint")).toHaveTextContent("パセリを仕上げにのせよう！");
    expect(hintButton()).toBeEnabled();
    fireEvent.click(hintButton());
    expect(screen.getByTestId("finish-hint")).toHaveTextContent("パセリをあと2個、仕上げにのせてね。");
    expectInert();
    fireEvent.click(hintButton());
    expect(screen.getByTestId("hint-no-new-note")).toHaveTextContent(HINT_NO_NEW_JA);
    expect(screen.getByTestId("finish-hint")).toHaveTextContent("パセリをあと2個、仕上げにのせてね。");
  });

  it("every late ingredient placed: the explicit line reads the same, so disabled", () => {
    const state = atFinish();
    const placed = { ...state, pizza: { ...state.pizza, toppings: [...state.pizza.toppings, piece("parsley", "post"), piece("parsley", "post")] } };
    render(<Harness initial={placed} />);
    expect(screen.getByTestId("finish-hint")).toHaveTextContent("仕上げはここまで！");
    expectInert();
  });
});
