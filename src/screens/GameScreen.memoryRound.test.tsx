import { useReducer, useState, type ComponentProps } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { GameScreen } from "./GameScreen";
import { gameReducer, type GameAction, type GameState } from "../state/gameReducer";
import { createGuidedInitialState } from "../state/testSupport/guidedRound";
import { INITIAL_MISSION_STATE } from "../mission/lunchRush";
import { emptySauceMetrics } from "../logic/sauceField";
import { getRecipe } from "../data/recipes";
import { CHEESE_DONE_HINT, CHEESE_EXCESS_HINT } from "../data/hints";
import type { AdvancedOrderKind } from "../state/advancedOrdersTuning";
import {
  MEMORY_MINI_REFERENCE_TOAST_JA,
  MEMORY_PREVIEW_NOTE_JA,
  MEMORY_PREVIEW_START_JA,
  MEMORY_TETO_START_JA,
} from "../state/advancedOrdersView";

/**
 * 上級注文 1.0 PR-3（docs/design/TETO_ADVANCED-ORDERS_1.0_DESIGN_2026-12-11.md §5.1・§9.2）: 記憶注文の調理画面。
 * 調理開始で見本が自動で開き「覚えたら始める」まで閉じられない／始めたあとは見本・ミニ見本・トレイの `×N` が隠れる。
 * 通常の注文・焼き上級（PR-4）の調理画面は従来どおり。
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

/** App と同じく、見本ポップオーバーの開閉を親（ここでは Harness）が持つ。 */
function Harness({ initial }: { initial: GameState }) {
  const [state] = useReducer((s: GameState, _a: GameAction) => s, initial);
  const [open, setOpen] = useState(false);
  return <GameScreen {...screenProps(state, open, setOpen)} />;
}

function round(kind: AdvancedOrderKind | null): GameState {
  const begun = gameReducer(createGuidedInitialState("margherita"), { type: "BEGIN_PREPARE" });
  expect(begun.phase).toBe("PREPARE");
  // ペパロニは有限在庫の材料（スターターは常備で `×N` が出ない）。トッピングの段階でチップに `×12` が出る注文を作る。
  const finite: GameState = {
    ...begun,
    recipe: getRecipe("pepperoni")!,
    makingStep: "TOPPING",
    ownedIngredientIds: [...begun.ownedIngredientIds, "pepperoni"],
    inventory: { pepperoni: 12 },
  };
  return kind ? { ...finite, activeAdvanced: { orderId: "board-1", kind } } : finite;
}

afterEach(cleanup);

const previewPanel = () => screen.queryByRole("dialog", { name: /見本/ });

describe("記憶注文の調理画面（PR-3）", () => {
  it("opens the sample automatically with 覚えたら始める and no way to dismiss it", () => {
    render(<Harness initial={round("MEMORY")} />);
    expect(previewPanel()).not.toBeNull();
    expect(screen.getByTestId("memorize-note").textContent).toBe(MEMORY_PREVIEW_NOTE_JA);
    expect(screen.getByTestId("memorize-teto").textContent).toBe(MEMORY_TETO_START_JA);
    expect(screen.getByTestId("memorize-start").textContent).toBe(MEMORY_PREVIEW_START_JA);
    // 閉じるボタンは無い。背景タップ・Esc でも閉じない（時間制限は無いが、始めるまでは見ている）。
    expect(screen.queryByRole("button", { name: /閉じる/ })).toBeNull();
    fireEvent.click(document.querySelector(".reference-preview__backdrop")!);
    fireEvent.keyDown(window, { key: "Escape" });
    expect(previewPanel()).not.toBeNull();
  });

  it("after 覚えたら始める: the sample is gone, the mini sample is a ? mark, the name carries 記憶, and the tray hides ×N", () => {
    render(<Harness initial={round("MEMORY")} />);
    fireEvent.click(screen.getByTestId("memorize-start"));
    expect(previewPanel()).toBeNull();
    expect(screen.getByTestId("mini-reference-memory").textContent).toContain("？");
    expect(document.querySelector(".mini-reference .reference-thumbnail")).toBeNull();
    expect(screen.getByTestId("order-card-memory-mark")).toBeInTheDocument();
    // 在庫バッジ `×N`（有限在庫の数字）は 1 つも出ない。
    const badges = Array.from(document.querySelectorAll(".ingredient-chip__stock")).map((e) => e.textContent ?? "");
    expect(badges.filter((t) => /×\d/.test(t))).toEqual([]);
    expect(screen.getByRole("button", { name: /ペパロニ/ })).toBeEnabled();
    // チップそのものは残る（種類はトレイで分かる）。
    expect(document.querySelectorAll(".ingredient-chip").length).toBeGreaterThan(0);
  });

  it("an out-of-stock chip stays greyed out and unpressable in a memory round (only the number is hidden)", () => {
    const base = round("MEMORY");
    render(<Harness initial={{ ...base, inventory: { pepperoni: 0 } }} />);
    fireEvent.click(screen.getByTestId("memorize-start"));
    expect(screen.getByRole("button", { name: /ペパロニ/ })).toBeDisabled();
    expect(document.querySelectorAll(".ingredient-chip__stock").length).toBe(0);
  });

  it("tapping the ? mark shows a one-line toast and never opens the sample", () => {
    render(<Harness initial={round("MEMORY")} />);
    fireEvent.click(screen.getByTestId("memorize-start"));
    fireEvent.click(screen.getByTestId("mini-reference-memory"));
    expect(screen.getByTestId("memory-toast").textContent).toBe(MEMORY_MINI_REFERENCE_TOAST_JA);
    expect(previewPanel()).toBeNull();
  });

  it("a normal order round is unchanged: the sample button opens the normal (closable) sample, ×N is shown", () => {
    render(<Harness initial={round(null)} />);
    expect(previewPanel()).toBeNull();
    expect(screen.queryByTestId("memorize-start")).toBeNull();
    expect(screen.queryByTestId("order-card-memory-mark")).toBeNull();
    expect(screen.queryByTestId("mini-reference-memory")).toBeNull();
    expect(document.querySelector(".mini-reference .reference-thumbnail")).not.toBeNull();
    expect(Array.from(document.querySelectorAll(".ingredient-chip__stock")).some((e) => /×\d/.test(e.textContent ?? ""))).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: /見本を拡大表示/ }));
    expect(previewPanel()).not.toBeNull();
    expect(screen.queryByTestId("memorize-start")).toBeNull();
    act(() => {
      fireEvent.keyDown(window, { key: "Escape" });
    });
    expect(previewPanel()).toBeNull();
  });

  it("a baking-advanced (BAKE) round is not a memory round: normal sample and ×N", () => {
    render(<Harness initial={round("BAKE")} />);
    expect(previewPanel()).toBeNull();
    expect(screen.queryByTestId("mini-reference-memory")).toBeNull();
    expect(Array.from(document.querySelectorAll(".ingredient-chip__stock")).some((e) => /×\d/.test(e.textContent ?? ""))).toBe(true);
  });

  it("#883: the over-target cheese line is shown in a normal order but never in a memory order (it would reveal the target)", () => {
    const over: GameState["hint"] = { speaker: "yui", id: "hint.margherita", textJa: CHEESE_EXCESS_HINT };
    const withHint = (kind: AdvancedOrderKind | null): GameState => ({ ...round(kind), makingStep: "CHEESE", hint: over });
    const normal = render(<Harness initial={withHint(null)} />);
    expect(screen.getByTestId("order-card-hint").textContent).toBe(CHEESE_EXCESS_HINT);
    normal.unmount();
    render(<Harness initial={withHint("MEMORY")} />);
    fireEvent.click(screen.getByTestId("memorize-start"));
    expect(screen.getByTestId("order-card-hint").textContent).toBe(CHEESE_DONE_HINT);
  });
});
