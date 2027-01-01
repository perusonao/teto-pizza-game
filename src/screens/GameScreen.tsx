import { stageShopOf } from "../state/shopStage";
import { resultRegularView } from "../state/regularsView";
import { canSearIngredient } from "../data/searIngredients";
import { rankUpStatusOf } from "../state/rankUpState";
import { resultRankUpLine } from "../state/rankUpView";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type MutableRefObject, type ReactNode } from "react";
import { isSquareDough2Complete } from "../logic/dough2/doughModel";
import { Dough2Gauge } from "../components/dough2/Dough2Gauge";
import { useDough2NextDisabledReason, useDough2StatusText } from "../components/dough2/useDough2StatusText";
import { useFreshPress } from "../components/useFreshPress";
import { researchPointBalanceOf } from "../logic/progression/shopProgress";
import type { ShopHintItemKind } from "../logic/progression/shopHints";
import { shopHintBoardFor } from "../state/shopHintState";
import { t } from "../i18n";
import { knownLateIngredientIdsOf, menuDevTargetView } from "../state/menuDevTargetView";
import { MenuDevTargetCard, ResearchTargetPicker } from "../components/MenuDevTargetCard";
import { OrderIngredientCounts } from "../components/OrderIngredientCounts";
import type { FamilyFilter } from "../data/ingredientShelf";
import { DialogueBox } from "../components/DialogueBox";
import { PizzaStage } from "../components/PizzaStage";
import { IngredientTray } from "../components/IngredientTray";
import { MakingStepTabs } from "../components/MakingStepTabs";
import { getCookingProfile, preBakeSteps, postBakeSteps } from "../data/cookingProfiles";
import { classifyBake5 } from "../logic/bake";
import { stepTimingRows } from "../logic/cookingTimingDisplay";
import { familyRowFits, finishTrayIngredients, maxDockReserve, prepareDockReserve, SHORT_HEIGHT_QUERY, trayIngredientsFor } from "../logic/prepareDock";
import { isThroughCut } from "../logic/cut/cutVisual";
import { requiredCutCount } from "../logic/cut/evaluation";
import { resolveRequestedSliceCount, type CutLine } from "../logic/cut/types";
import { BakeOverlay } from "../components/BakeOverlay";
import { StepTimingDebugPanel } from "../components/StepTimingDebugPanel";
import { preloadBakeAssets } from "../logic/bakeAssetPreload";
import { ResultPanel } from "../components/ResultPanel";
import { ShareEntryButton, SharePictureSheet } from "../components/SharePictureSheet";
import { shareTargetOf } from "../share/shareTarget";
import { isSnsShareEnabled } from "../share/snsShareFlag";
import { FREE_COOK_BAKE_TARGET } from "../data/freeCook";
import { withFreeCookBakeWindow } from "../logic/discovery/freeCook";
import { RESEARCH_IDENTIFY_ENABLED } from "../logic/discovery/researchIdentifyFlag";
import { TrialNotebookSheet } from "../components/TrialNotebookSheet";
import { researchBoardOf } from "../logic/discovery/researchBoard";
import { RESEARCH_UX_COPY } from "../components/researchUxCopy";
import { ResearchContextLine } from "../components/ResearchLabel";
import { MissionHud } from "../components/MissionHud";
import { MissionServePanel } from "../components/MissionServePanel";
import { MissionShortagePanel } from "../components/MissionShortagePanel";
import { recipeStockShortage } from "../state/recipeDiscoveryState";
import { MissionResultOverlay } from "../components/MissionResultOverlay";
import {
  DinnerAbandonDialog,
  DinnerAttemptResultPanel,
  DinnerHud,
  DinnerResultOverlay,
  DinnerTargetRow,
} from "../components/DinnerGameUi";
import { getDinnerMission } from "../mission/dinner/dinnerMission";
import { getReferencePizza } from "../data/referencePizza";
import { getRecipe, type RecipeId } from "../data/recipes";
import { stageMenuHeading } from "../logic/progression/shopStageView";
import { ReferencePreview } from "../components/ReferencePreview";
import { PlayerReferencePreview } from "../components/PlayerReferencePreview";
import { ReferenceThumbnail } from "../components/ReferenceThumbnail";
import { isFirstOrderBakeAssist } from "../logic/bakeAssist";
import { SauceMetricsPanel } from "../components/SauceMetricsPanel";
import { AdvancedOrdersDebugPanel } from "../components/AdvancedOrdersDebugPanel";
import { ScoringV2DebugPanel } from "../components/ScoringV2DebugPanel";
import { CutDebugPanel } from "../components/CutDebugPanel";
import { HintSheet } from "../components/HintSheet";
import { notebookView } from "../logic/discovery/trialNotebook";
import { matchesUndiscoveredRecipe } from "../state/undiscoveredMatch";
import { hintSheetView, isHintSheetVisible, researchableEntryIds, researchResultView } from "../state/discoveryHint";
import { postDiscoveryPrimary } from "../logic/discovery/postDiscoveryPrimary";
import { buildMaterialUnlockNotice, newShopMaterialCount } from "../state/materialEntitlement";
import { executionAdviceJa } from "../state/executionAdvice";
import { panShapeNoticeJa } from "../state/panShapeNotice";
import { finishStepAvailable, selectPostBakeStep } from "./postBakeView";
import { buildFinishHintLine, finishTrayEmptyText } from "../data/finishHint";
import { resultNearMiss } from "../state/resultNearMiss";
import { discoveryRevealOrder } from "../state/discoveryReveal";
import type { ReferencePizza } from "../data/referencePizza";
import { getPlayerReferencePizza } from "../data/playerReference";
import { buildQuantityNote } from "../data/quantityMessages";
import { buildResultBreakdownSections } from "../logic/resultBreakdownSections";
import { dinnerRatedScore } from "../mission/dinner/dinnerResultDetection";
import type { SauceMetrics } from "../logic/sauceField";
import type { SauceReferenceShadowScore } from "../logic/referenceScoring";
import type { SauceDeposit } from "../state/pizzaState";
import type { DoughShape } from "../logic/doughShape";
import { type DoughSizeStatus } from "../logic/doughFeedback";
import {
  buildCustomerOrderLine,
  buildTetoBakeLine,
  buildTetoOrderLine,
  buildTetoShortageLine,
  buildTetoResultLine,
} from "../data/dialogue";
import { getIngredient, MAX_INGREDIENT_PALETTE_SLOTS, type Ingredient, type IngredientCategory } from "../data/ingredients";
import type { GameState } from "../state/gameReducer";
import type { ActiveAdvancedOrder } from "../state/advancedOrders";
import {
  MEMORY_MINI_REFERENCE_LABEL_JA,
  MEMORY_MINI_REFERENCE_TOAST_JA,
  MEMORY_NAME_MARK_JA,
  MEMORY_PREVIEW_NOTE_JA,
  MEMORY_PREVIEW_START_JA,
  BAKE_TETO_START_JA,
  BAKE_TETO_FAILED_JA,
  MEMORY_TETO_START_JA,
  isBakeAdvancedRound,
  isMemoryRound,
} from "../state/advancedOrdersView";
import { discoveredRecipeIds } from "../state/dex";
import { canStartLunchRush, missionOrderRecipeIds, remainingSeconds, type MissionState } from "../mission/lunchRush";
import { averageQualityScore, missionScore } from "../logic/missionScoring";
import { deriveMissionResultStats } from "../logic/missionResultStats";
import { calculateMissionReward } from "../logic/economy";
import type { PieceReferenceMetrics } from "../logic/referenceMatching";
import type { DoughPoint } from "../logic/pizzaCoordinates";
import { createInitialSquareDough, type SquareDough } from "../logic/pan/squareDough";
import { DOUGH2_HINT, DOUGH2_HINT_EXPLICIT, DOUGH_DONE_HINT, LEGACY_DOUGH_HINT, LEGACY_DOUGH_HINT_EXPLICIT, buildHintLine } from "../data/hints";
import { describePizzaStateJa } from "../logic/pizzaStateLabel";
import tetoImg from "../assets/characters/teto.webp";
import { createLumpySquareDough } from "../logic/pan/squareDoughFixtures";
import { wantsLumpySquareStart } from "../preview/panShapePreview";
import { doughOutlineOf } from "../logic/dough/doughOutline";
import { effectivePanShape } from "../logic/pan/effectivePan";
import { isTrayAffordanceOpenNow, panSwitchOffered, type PanChoice } from "../state/panSelection";
import { howLayerMethodsLineJa } from "../state/howLayerMethods";
import { canRebake } from "../state/rebake";
import { isDinnerRound } from "../state/roundKind";
import { missingCheeseWarning, missingSauceWarning } from "../logic/sauceSelectionGate";
import { isFreeCookRecipe } from "../data/freeCook";
import { remainingTargetIds } from "../mission/dinner/dinnerRun";
import { PanSwitch } from "../components/PanSwitch";
import { DoughKindSwitch, DOUGH_CHIP_OTHER_JA } from "../components/DoughKindSwitch";
import { resolveDoughKind, type DoughKind } from "../logic/dough/doughKind";
import { doughSwitchOffered } from "../state/doughSelection";
import { buildRecipeChapters, chapterProgress, recipeChapter, recipeChapterSlot } from "../state/recipeChapters";
import { canUndoPlacement } from "../state/undoPlacement";
import { ConfirmDialog } from "../components/LeaveHomeConfirmDialog";
import { canPlaceIngredient, canPlacePostBakeIngredient } from "../state/inventory";
import { activeStarterStockForRound } from "../state/starterPantry";
import { isLunchRushRound, isPracticeRound, isRecipeFirstRound } from "../state/roundKind";
import { searHintJa } from "../state/searNotice";
import { recipeSearTarget } from "../logic/sear/searWindow";
import { searNoticeJa } from "../state/searNotice";
import { CookingPrepLayer } from "../components/CookingPrepLayer";
import { SearLayer } from "../components/SearLayer";
import { UiIcon } from "../components/UiIcon";

/**
 * GAME screen (Issue #24). Everything that happens while an actual round is in play --
 * ORDER/PREPARE/BAKE/RESULT/DISCOVERED (unchanged, see src/state/gameReducer.ts) plus the
 * Lunch Rush mission overlays -- lives here. This is a straight extraction of what used to be
 * App.tsx's entire body: no gameplay behavior changes, only where the JSX (and the small
 * per-phase dialogue derivations that used to sit inline in App.tsx's JSX) lives. App.tsx
 * keeps owning every hook/reducer/effect/navigation decision and hands this component the raw
 * `state`/`mission` plus the handful of UI-only fields (selected ingredient, active tray
 * category, live bake progress) it can't derive on its own, so HOME (./HomeScreen.tsx) and
 * GAME stay two views over one shared App-level state rather than duplicating any game logic.
 */

/** Dinner Mission DM-3 (Issue #242) / DM-3R-2 (Issue #250): what the Dinner screens need from App.
 *  The run itself is `state.dinner` -- these are only the display clock and the tap handlers. */
export interface DinnerScreenProps {
  now: number;
  retryBlocked: boolean;
  /** DM-3R-2: a resolved pizza's 「次のピザを作る」 (DINNER_NEXT_PIZZA). */
  onNextPizza: () => void;
  onRetry: () => void;
  onHome: () => void;
  onOpenShop: () => void;
  onContinue: () => void;
  onQuit: () => void;
}

interface GameScreenProps {
  /** Dinner Mission DM-3: required only while `state.dinner` exists. */
  dinner?: DinnerScreenProps;
  state: GameState;
  mission: MissionState;
  missionNow: number;
  missionDurationSeconds?: number;
  missionBestAtStartOfRun: number;
  activeCategory: IngredientCategory;
  selectedIngredientId: string | null;
  /** LC-R5-d (dormant): the Builder tray's hand ids in catalog order, or `null` = today's tray (always `null` while
   *  `HAND_ENFORCEMENT_ENABLED` is false, for every non-FREE round and when the hand is inactive). Computed once in
   *  App; GameScreen only relays. */
  trayHand?: { ids: readonly string[] | null };
  /** Issue #396: where the tray publishes its family filter (read by App's HAND-change selection rule). */
  trayFamilyRef?: MutableRefObject<FamilyFilter>;
  bakeProgress: number | null;
  referenceModeEnabled: boolean;
  referencePizza: ReferencePizza | null;
  isReferencePopoverOpen: boolean;
  /** Independent Review P2-A (PR #26, discussion_r4017018600): true whenever a global overlay
   *  (Dex or Shop -- Reference has its own `isReferencePopoverOpen` already wired into the same
   *  gate below) is open. A second pointer opening one of these mid-drag must abort the first
   *  pointer's physical-drag session exactly like Reference already does, since IngredientTray's
   *  window-level pointerup/pointercancel listeners don't know or care what's visually on top. */
  isGlobalOverlayOpen: boolean;
  sauceMetrics: SauceMetrics;
  sauceShadowScore: SauceReferenceShadowScore;
  /** Human Feel Fix 2: whether a tomato-sauce dispense session currently has any buffered
   *  (uncommitted) deposits -- drives SauceMetricsPanel's live message visibility. */
  isDispensingSauce: boolean;
  pieceShadowMetrics: readonly PieceReferenceMetrics[];
  /** Issue #33 D1: true once the round has entered PREPARE (or later) -- threaded straight
   *  through to PizzaStage's own `showDoughShape` prop. */
  showDoughShape: boolean;
  /** Issue #33 D1: live size-completion gate (mean radii / DOUGH_RADIUS >= threshold),
   *  including the current in-progress gesture -- drives the DOUGH step's own CTA
   *  disabled/enabled state. */
  doughShapeComplete: boolean;
  /** Issue #474 A-1: display-only status for the DOUGH step's one-line readout under the pizza
   *  (why 次へ is unavailable). Optional: absent, it falls back to what `doughShapeComplete` alone
   *  says, so it can never disagree with the CTA. */
  doughSizeStatus?: DoughSizeStatus;
  onGoHome: () => void;
  onBeginPrepare: () => void;
  onResetPizza: () => void;
  /** Cooking Steps 2.0 Phase 1 (Issue #449): "1つ戻す" -- dispatches UNDO_LAST_PLACEMENT. */
  onUndoPlacement: () => void;
  /** Cooking Prep Phase 1 PR-B: dispatches PREP_INGREDIENT (the optional 炒める prep). Absent = the prep UI is never offered. */
  onPrepIngredient?: (ingredientId: string, progress: number) => void;
  /** Cooking Sear (#724 / #941): dispatches SEAR_INGREDIENT. Absent = the sear UI is never offered. */
  onSearIngredient?: (ingredientId: string, amount: number, replace?: boolean) => void;
  onConfirmMakingStep: () => void;
  onStartBake: () => void;
  onShowHint: () => void;
  /** B案 Phase 3d (shop model only): buy one research point hint item (PURCHASE_SHOP_HINT). */
  onBuyShopHint?: (recipeId: string, kind: ShopHintItemKind, expectedPrice: number) => void;
  onCloseHint?: () => void;
  /** Discovery Hint 2.0 (229-C): the Free Cooking RESULT's 「💡 ヒントを見る」 -- cook freely again
   *  with the hint sheet open. */
  onRetryWithHint?: () => void;
  onChangeCategory: (category: IngredientCategory) => void;
  onSelectIngredient: (ingredient: Ingredient) => void;
  /** Clears the tray selection (IngredientTray's page switch hides the selected chip). */
  onClearIngredientSelection?: () => void;
  onTapPizza: (x: number, y: number) => void;
  /** Expansion Batch 13 (#708, "案A"): one stroke of a squeezable topping (mayo) = one piece (dough percent points). */
  onPlaceTrail?: (points: readonly { x: number; y: number }[]) => void;
  onBakeTick: (value: number) => void;
  onConfirmBake: (value: number) => void | boolean;
  /** R8 (#617): why the last bake / post-BAKE step was not saved (the round did not move on). Optional. */
  roundNotices?: ReactNode;
  /** Issue #47 Finding D: DISCOVERED's "もう一度つくる" -- retries the exact same recipe
   *  (RETRY_SAME_RECIPE), replacing the old single "もう一度作る" button that always started a
   *  *different* recipe. */
  onRetrySameRecipe: () => void;
  /** Issue #886: practice only -- bake the same pizza again after a failed bake. */
  onRebake?: () => void;
  /** B案 Phase 2a (shop model only): RESULT's 「次の注文へ」 (App's `handleTakeOrder`). Absent under the legacy model. */
  onNextOrder?: () => void;
  /** Issue #47 Finding D: DISCOVERED's "別のピザを作る" -- returns to Pizza Select so the
   *  player can explicitly choose a different recipe (mirrors HOME's own 「ピザを作る」 entry
   *  point rather than picking a new recipe at random). */
  onBackToPizzaSelect: () => void;
  /** Progression 2.0 I4b-4: the DISCOVERED NEW MATERIAL notice's "ショップへ" CTA -- opens the
   *  App-level Shop overlay (App.tsx's `setShopOpen`, same as HOME's Shop entry) on top of this
   *  screen, so closing it returns right here. Optional: no CTA is rendered without it. */
  onOpenShop?: () => void;
  /** 店の規模 P3（§4.9）: RESULT の「メニューに入れる？」。出す条件は App が決める。 */
  onSwapMenu?: (() => void) | null;
  /** Progression 2.0 W1-d: the Discovery Result's 「📖 図鑑を見る」 (on the Dex-registration row)
   *  -- opens the App-level Dex overlay on top of this screen. Optional: no CTA without it. */
  onOpenDex?: () => void;
  /** #346 S4: the post-discovery 「🔎 次のピザを研究する」 -- starts the one remaining Research Entry
   *  (`recipeId`) or, with `null`, opens the Dex's anonymous Research cards. */
  onResearchNext?: (recipeId: string | null) => void;
  /** Research UX Phase 1: relays whether the PREPARE 試作ノート sheet is open so App pauses the cooking clock while it is read. */
  onPrepareNotebookOpenChange?: (open: boolean) => void;
  /** Issue #967 + #900 (shop model only): selects or switches the Research Target during Menu Development PREPARE. */
  onSelectResearchTarget?: (recipeId: string) => void;
  /** Issue #967 + #900: relays whether the Research Target Picker modal is open so App pauses the cooking clock. */
  onTargetPickerOpenChange?: (open: boolean) => void;
  onMissionServeNext: () => void;
  /** Issue #212 (H-R): 「この注文をスキップ」 on a short Lunch Rush order. */
  onMissionSkipOrder: () => void;
  onMissionStart: () => void;
  onMissionExitToFree: () => void;
  /** @deprecated Issue #1070 moved Lunch Rush intro to dedicated LunchRushScreen; kept optional for existing GameScreen test harnesses. */
  onMissionCloseIntro?: () => void;
  /** Firebase Ranking 1.0 Phase 2A (Issue #87): opens WeeklyRankingOverlay, rendered at
   *  App.tsx's own top level (mirrors onOpenDex/onOpenShop) rather than inside GameScreen --
   *  see App.tsx's `isRankingOpen` state. */
  onShowRanking: () => void;
  onReferencePopoverChange: (isOpen: boolean) => void;
  onDispenseProgress: (deposits: readonly SauceDeposit[]) => void;
  onDispenseCommit: (ingredientId: string, deposits: SauceDeposit[]) => void;
  onDoughStretchProgress: (shape: DoughShape | null) => void;
  onDoughStretchCommit: (shape: DoughShape) => void;
  /** Square-Pan Dough B2 (#535): commits the square dough of a square-pan round (App dispatches COMMIT_SQUARE_DOUGH). */
  onSquareDoughCommit?: (dough: SquareDough) => void;
  /** Square Dough F4-b (#538): the DOUGH step's ○/□ choice (App dispatches SELECT_PAN). The switch renders only where `panSwitchOffered`. */
  onSelectPan?: (pan: PanChoice) => void;
  /** Dough Kind P2 (#577): the DOUGH step's dough-kind choice (App dispatches SELECT_DOUGH). The chips render only where `doughSwitchOffered`. */
  onSelectDough?: (dough: DoughKind) => void;
  /** The second chip's text, pre-computed by App from the technique ledger (screens never read the raw ledger): the neutral label until the
   *  dough technique is discovered, then its name. Absent = the neutral label. */
  doughOtherLabel?: string;
  onAddCutLine: (line: CutLine) => void;
  onDoughElementChange: (element: HTMLDivElement | null) => void;
  resolvePhysicalDrop: (clientX: number, clientY: number) => DoughPoint | null;
  onPhysicalDrop: (ingredient: Ingredient, point: DoughPoint) => void;
}

/** Distinct ingredient ids on the pizza, sauce first, in placement order. */
function usedIngredientIds(pizza: GameState["pizza"]): string[] {
  return [...new Set([...pizza.sauceIds, ...pizza.toppings.map((t) => t.ingredientId)])];
}

/** Square-Pan Dough B2: provisional one-line guide under the square pan (final wording is the Owner's). */
/** The order card's line for a square-pan DOUGH step (the round pizza's "のばしたり縮めたり" does not describe it); only the default DOUGH line is replaced, never a hint the player asked for. */
/** Dough Shaping 2.0 (Phase 5, K6 = a): the reducer now records the new DOUGH lines itself; a save or pending-round journal written before
 *  that can still hold the old lines in `state.hint`, which are shown as the new ones. */
function dough2HintText(text: string | undefined): string | undefined {
  if (text === LEGACY_DOUGH_HINT) return DOUGH2_HINT;
  if (text === LEGACY_DOUGH_HINT_EXPLICIT) return DOUGH2_HINT_EXPLICIT;
  return undefined;
}
const SQUARE_DOUGH_ORDER_TEXT = "四すみまで生地を広げよう";

/** The PREPARE order card's line for `hint` (the one place that maps the reducer's hint to the words on the card). */
function orderCardHintText(
  state: GameState,
  hint: GameState["hint"],
  squareDoughRound: boolean,
  doughShapeComplete: boolean,
): string {
  const isDefaultDoughHint = hint === null || hint.textJa === DOUGH2_HINT || hint.textJa === LEGACY_DOUGH_HINT;
  if (state.makingStep === "DOUGH" && doughShapeComplete && isDefaultDoughHint) return DOUGH_DONE_HINT;
  if (state.makingStep === "DOUGH" && squareDoughRound && isDefaultDoughHint) return SQUARE_DOUGH_ORDER_TEXT;
  return dough2HintText(hint?.textJa) ?? hint?.textJa ?? state.recipe.description;
}

/**
 * Issue #938: may 「ヒント」 be pressed right now? A pressable button always does something visible.
 * - Free Cooking (メニュー開発 / レシピ発見) PREPARE: it opens the hint sheet -- always.
 * - Order / practice PREPARE: SHOW_HINT only swaps the order card's line for `buildHintLine(..., true)`. Where that explicit line
 *   reads the same as the line already on the card (once a step's ingredients are satisfied / ready, or after it was pressed once),
 *   nothing would change, so the button is disabled until the card's line changes again.
 * - FINISH: the same rule on the FINISH card's `buildFinishHintLine` (explicit only while a late ingredient is still missing).
 */
/** Issue #1102: shown when 「ヒント」 is pressed and the card already says everything the explicit hint would. */
export const HINT_NO_NEW_JA = "いまは新しいヒントはないよ。このまま進めてみよう！";

function hintButtonActive(
  state: GameState,
  squareDoughRound: boolean,
  isFinishStep: boolean,
  doughShapeComplete: boolean,
): boolean {
  if (isFinishStep) {
    const shown = buildFinishHintLine(state.recipe, state.pizza, state.hint?.id.startsWith("hint.finish.") === true).textJa;
    return buildFinishHintLine(state.recipe, state.pizza, true).textJa !== shown;
  }
  if (state.freeCook) return state.phase === "PREPARE";
  if (state.phase !== "PREPARE") return false;
  const explicit = buildHintLine(state.recipe, state.pizza, state.makingStep, true, state.preDiscoveryFreeCookAttempts, searHintJa(state, state.pizza));
  return orderCardHintText(state, explicit, squareDoughRound, doughShapeComplete) !== orderCardHintText(state, state.hint, squareDoughRound, doughShapeComplete);
}

/** Issue #1440: explains why 「ヒント」 is currently disabled (faded / aria-disabled) in PREPARE or FINISH. */
export interface HintDisabledReason {
  readonly kind: "ALREADY_SHOWN" | "STEP_DONE";
  readonly shortJa: string;
  readonly fullJa: string;
}

export function hintDisabledReason(
  state: GameState,
  squareDoughRound: boolean,
  isFinishStep: boolean,
  doughShapeComplete = false,
): HintDisabledReason | null {
  if (hintButtonActive(state, squareDoughRound, isFinishStep, doughShapeComplete)) return null;
  if (state.freeCook) return null;
  if (isFinishStep) {
    const plain = buildFinishHintLine(state.recipe, state.pizza, false).textJa;
    const explicit = buildFinishHintLine(state.recipe, state.pizza, true).textJa;
    if (explicit !== plain) {
      return { kind: "ALREADY_SHOWN", shortJa: "表示済み", fullJa: `ヒント表示済み：${HINT_NO_NEW_JA}` };
    }
    return { kind: "STEP_DONE", shortJa: "工程完了", fullJa: `この工程は完了しているよ。${HINT_NO_NEW_JA}` };
  }
  if (state.phase !== "PREPARE") return null;
  const sear = searHintJa(state, state.pizza);
  const plain = orderCardHintText(
    state,
    buildHintLine(state.recipe, state.pizza, state.makingStep, false, state.preDiscoveryFreeCookAttempts, sear),
    squareDoughRound,
    doughShapeComplete,
  );
  const explicit = orderCardHintText(
    state,
    buildHintLine(state.recipe, state.pizza, state.makingStep, true, state.preDiscoveryFreeCookAttempts, sear),
    squareDoughRound,
    doughShapeComplete,
  );
  if (explicit !== plain) {
    return { kind: "ALREADY_SHOWN", shortJa: "表示済み", fullJa: `ヒント表示済み：${HINT_NO_NEW_JA}` };
  }
  return { kind: "STEP_DONE", shortJa: "工程完了", fullJa: `この工程は完了しているよ。${HINT_NO_NEW_JA}` };
}

export function GameScreen({
  dinner: dinnerUi,
  state,
  mission,
  missionNow,
  missionBestAtStartOfRun,
  activeCategory,
  selectedIngredientId,
  trayHand,
  trayFamilyRef,
  bakeProgress,
  referenceModeEnabled,
  referencePizza,
  isReferencePopoverOpen,
  isGlobalOverlayOpen,
  sauceMetrics,
  sauceShadowScore,
  isDispensingSauce,
  pieceShadowMetrics,
  showDoughShape,
  doughShapeComplete,
  doughSizeStatus: doughSizeStatusProp,
  onGoHome,
  onBeginPrepare,
  onResetPizza,
  onUndoPlacement,
  onPrepIngredient,
  onSearIngredient,
  onConfirmMakingStep,
  onStartBake,
  onShowHint,
  onBuyShopHint = () => {},
  onCloseHint = () => {},
  onRetryWithHint,
  onChangeCategory,
  onSelectIngredient,
  onClearIngredientSelection,
  onTapPizza,
  onPlaceTrail,
  onBakeTick,
  onConfirmBake,
  roundNotices = null,
  onRetrySameRecipe,
  onRebake,
  onNextOrder,
  onBackToPizzaSelect,
  onOpenShop,
  onSwapMenu = null,
  onOpenDex,
  onResearchNext,
  onPrepareNotebookOpenChange,
  onSelectResearchTarget,
  onTargetPickerOpenChange,
  onMissionServeNext,
  onMissionSkipOrder,
  onMissionStart,
  onMissionExitToFree,
  onShowRanking,
  onReferencePopoverChange,
  onDispenseProgress,
  onDispenseCommit,
  onDoughStretchProgress,
  onDoughStretchCommit,
  onSquareDoughCommit,
  onSelectPan,
  onSelectDough,
  doughOtherLabel,
  onAddCutLine,
  onDoughElementChange,
  resolvePhysicalDrop,
  onPhysicalDrop,
}: GameScreenProps) {
  // RESET_PIZZA only clears `state.pizza`; it does not change the interaction props that would
  // otherwise abort local pointer state. This generation was introduced for IngredientTray's
  // physical-drag reset race in PR #26 and is now shared with PizzaStage so both topping drags
  // and buffered Sauce gestures become permanently invalid in the same reset transaction.
  // Issue #482 (OD-B6 F1): a Free Cooking pizza is judged -- Gate, badge and the stage's own bake visuals / perfect glow --
  // by the generic window its gauge showed. A matched pizza replaces `state.recipe` with the matched recipe (whose own window
  // is Scoring 2.0's only), so the stage reads the recipe with the generic window swapped in; every other round is untouched.
  const stageRecipe = useMemo(
    () => (state.freeCook ? withFreeCookBakeWindow(state.recipe) : state.recipe),
    [state.freeCook, state.recipe],
  );
  const [confirmSaucelessBake, setConfirmSaucelessBake] = useState(false);
  // Menu development / special order: leaving the SAUCE step with no sauce chosen asks first (see `missingSauceWarning`).
  const [confirmSauceUnselected, setConfirmSauceUnselected] = useState(false);
  // Issue #1446: warn before leaving CHEESE or starting BAKE with 0 cheese when the recipe requires cheese.
  const [confirmCheeseUnselected, setConfirmCheeseUnselected] = useState(false);
  const [confirmCheeselessBake, setConfirmCheeselessBake] = useState(false);
  // Issue #1375: warn before starting BAKE when a sear-gated ingredient is placed but outside its sear window.
  const [confirmUnsearedBake, setConfirmUnsearedBake] = useState(false);
  const [pizzaResetToken, setPizzaResetToken] = useState(0);
  // Issue #1114: the CUT 「切り終わる」 / FINISH 「完成」 buttons take a click only if it started on them (see useFreshPress).
  const cutConfirmPress = useFreshPress();
  const finishCompletePress = useFreshPress();
  // Issue #1102: a press on 「ヒント」 while the explicit line would add nothing is answered on screen instead of silently ignored.
  // The note is tied to the step and pizza it was shown for, so any placement / step change drops it without an effect.
  const [hintNoNewFor, setHintNoNewFor] = useState<{ step: GameState["makingStep"]; pizza: GameState["pizza"] } | null>(null);
  // DM-3R-2: which Dinner target's reference the popover shows. Purely a view choice -- it is never
  // dispatched, stored in GameState or read by the result detection (a tap is not a selection).
  const [dinnerReferenceId, setDinnerReferenceId] = useState<string | null>(null);
  // Discovery Hint 2.0 (229-B): the sheet's open state is reducer-owned; closing it hands focus
  // back to the 「ヒント」 button that opened it.
  const hintSheetOpen = isHintSheetVisible(state);
  // The one read-only relay of the session notebook's display view (Hint sheet + the Research RESULT's sheet).
  const notebookRows = notebookView(state.trialNotebook);
  // The RESULT keeps the research context even if the trial used up the target's last stock (not cookable now).
  const researchResult = state.freeCook ? researchResultView(state) : null;
  // Issue #967 + #900 (shop model only): permanent top Target Card & Research Target Picker view-model.
  const menuDevTarget = state.freeCook ? menuDevTargetView(state) : null;
  // Research Board (Phase 2 / S4): the S1 read model of the selected Research Target only; no target -> no Board.
  const researchBoard = researchResult
    ? researchBoardOf(
        {
          dex: state.dex,
          ownedIngredientIds: state.ownedIngredientIds,
          discoveryHintFacts: state.discoveryHintFacts,
          researchExclusions: state.researchExclusions,
        },
        researchResult.recipeId,
      )
    : null;
  // #346 S4: the Trial Notebook opened from a Research ORIGINAL result (UI-only; reads the session notebook).
  const [resultNotebookOpen, setResultNotebookOpen] = useState(false);
  const resultNotebookEntryRef = useRef<HTMLButtonElement>(null);
  // Research UX Phase 1: the same read-only sheet opened from the PREPARE research card (UI-only, never dispatched).
  const [prepareNotebookOpen, setPrepareNotebookOpen] = useState(false);
  const prepareNotebookEntryRef = useRef<HTMLButtonElement>(null);
  // Issue #1101: ensure BAKE screen image(s) are preloaded (and retried if an earlier preload failed)
  // before the player taps 「焼く！」.
  useEffect(() => {
    if (state.phase === "PREPARE") preloadBakeAssets();
  }, [state.phase]);

  // 上級注文 1.0 PR-3（記憶注文・設計書 §5.1.3 A・§9.2）: ボードの記憶注文だけ。調理開始（PREPARE の最初）に見本を自動で開き、「覚えたら始める」を
  // 押したら、そのラウンドの焼きの確定まで見本・ミニ見本の内容・トレイの `×N` を隠す。時間制限なし（見本を開いている間は調理の時計も止まる）。
  // 「覚えた」印はこのラウンドの `activeAdvanced`（注文を選ぶたびに新しい）で持つ。中断して同じ注文を選び直すと、もう一度覚える画面から始まる。
  const memoryRound = isMemoryRound(state.activeAdvanced) && !state.freeCook && state.dinner === null;
  const bakeAdvancedRound = isBakeAdvancedRound(state.activeAdvanced) && !state.freeCook && state.dinner === null;
  const [memorizedActive, setMemorizedActive] = useState<ActiveAdvancedOrder | null>(null);
  const memorizing = memoryRound && state.phase === "PREPARE" && memorizedActive !== state.activeAdvanced;
  // 0 は非表示。押すたびに増やして、表示時間を数え直す（#1221）。
  const [memoryToast, setMemoryToast] = useState(0);
  // 結果画面の「見本と比べる」（A-18）: 答え合わせとして見本ポップオーバーを開く（結果画面の高さは増えない。閉じるは通常の見本と同じ）。
  const [compareOpen, setCompareOpen] = useState(false);
  if (compareOpen && state.phase !== "RESULT" && state.phase !== "DISCOVERED") setCompareOpen(false);
  useEffect(() => {
    if (memorizing && !isReferencePopoverOpen) onReferencePopoverChange(true);
  }, [memorizing, isReferencePopoverOpen, onReferencePopoverChange]);
  useEffect(() => {
    if (memoryToast === 0) return undefined;
    const t = window.setTimeout(() => setMemoryToast(0), 2600);
    return () => window.clearTimeout(t);
  }, [memoryToast]);
  const memorizeConfig = memorizing
    ? {
        noteJa: MEMORY_PREVIEW_NOTE_JA,
        tetoJa: MEMORY_TETO_START_JA,
        startLabelJa: MEMORY_PREVIEW_START_JA,
        onStart: () => {
          setMemorizedActive(state.activeAdvanced);
          onReferencePopoverChange(false);
        },
      }
    : undefined;

  // Issue #967 + #900: voluntary target switcher modal opened via the Target Card's 「変更」 button.
  const [targetPickerOpen, setTargetPickerOpen] = useState(false);
  const hintButtonRef = useRef<HTMLButtonElement>(null);
  const wasHintSheetOpenRef = useRef(hintSheetOpen);
  const hintToDexRef = useRef(false);
  useEffect(() => {
    // #353: closing the sheet to open 「研究するピザを選ぶ」 -> Dex (an overlay over this screen): never focus the covered button.
    if (wasHintSheetOpenRef.current && !hintSheetOpen && !hintToDexRef.current) hintButtonRef.current?.focus();
    hintToDexRef.current = false;
    wasHintSheetOpenRef.current = hintSheetOpen;
  }, [hintSheetOpen]);

  function handleResetPizza() {
    setPizzaResetToken((token) => token + 1);
    onResetPizza();
  }

  // Cooking Steps 2.0 Phase 1 (Issue #449): the same gesture-abort generation as 「やり直す」, so a tray drag still in
  // flight when the piece is taken back can never commit a late PLACE_TOPPING. The button is rendered in every
  // PREPARE step of a non-Lunch-Rush round (a constant slot, so the CTA never shifts between steps) and is
  // enabled only while the reducer would accept the action (`canUndoPlacement` is the reducer's own rule).
  const showUndoButton = !isLunchRushRound(state);
  const undoAvailable = canUndoPlacement(state);
  function handleUndoPlacement() {
    if (!undoAvailable) return;
    setPizzaResetToken((token) => token + 1);
    onUndoPlacement();
  }

  // FINISH FIN-C: 完成 leaves FINISH through the existing CONFIRM_MAKING_STEP (the FINAL evaluation and the one inventory
  // consumption). The reducer is the backstop for a repeated press: `bakeValue` is cleared and the step is left in the same
  // transition, so a second dispatch hits its phase / step guards and consumes nothing. The reset token aborts any gesture in flight.
  function handleCompleteFinish() {
    setPizzaResetToken((token) => token + 1);
    onConfirmMakingStep();
  }

  // Issue #86 (UX-2): the single gate for "may the immediate next making step be entered right
  // now" -- computed once here and shared by both MakingStepTabs (its own next-tab tappability)
  // and the 「次へ」 CTA's own `disabled` attribute below, so the one existing UI-only completion
  // rule (DOUGH's `doughShapeComplete`, the reducer itself never gates CONFIRM_MAKING_STEP on
  // completion -- see onewayFlow.test.ts) is defined in exactly one place, never duplicated.
  // SAUCE/CHEESE have no completion gate today, so this is unconditionally true for them.
  // Square-Pan Dough B2 (#535): in a square-pan round the DOUGH step is the square sheet; completion is C's (#536), so in B
  // 「次へ」 stays unavailable there.
  const squareDoughRound = effectivePanShape(state.recipe, state.pizza) === "square";
  // The Preview lumpy start keeps B2's colour range; the production start (a small ball) has its own (C, #536).
  const squareDoughLumpyStart = wantsLumpySquareStart();
  // Square Dough F4-b (#538): the ○/□ switch -- Free Cooking / Research DOUGH step once the derived affordance is open.
  const showPanSwitch =
    onSelectPan !== undefined &&
    panSwitchOffered({
      phase: state.phase,
      makingStep: state.makingStep,
      isMissionRound: state.isMissionRound,
      isDinnerRound: isDinnerRound(state),
      freeCook: state.freeCook,
      recipe: state.recipe,
      dex: state.dex,
      shop: stageShopOf(state),
    });
  // Dough Kind P2 (#577): the dough-kind chips -- the dough technique's own affordance, independent of the ○/□ switch above.
  const showDoughSwitch =
    onSelectDough !== undefined &&
    doughSwitchOffered({
      phase: state.phase,
      makingStep: state.makingStep,
      isMissionRound: state.isMissionRound,
      isDinnerRound: isDinnerRound(state),
      freeCook: state.freeCook,
      recipe: state.recipe,
      dex: state.dex,
      shop: stageShopOf(state),
    });
  const squareDoughStart = useMemo(
    () => state.pizza.squareDough ?? (squareDoughLumpyStart ? createLumpySquareDough() : createInitialSquareDough()),
    [state.pizza.squareDough, squareDoughLumpyStart],
  );
  // Dough Shaping 2.0 (Q1 / Q3): the shop model's square dough is done when every corner is reached and the pan is covered; a round one
  // when it is big enough (App's `doughShapeComplete`, at the 2.0 threshold).
  const squareDoughComplete = isSquareDough2Complete(squareDoughStart);
  const nextStepReady = state.makingStep !== "DOUGH" || (squareDoughRound ? squareDoughComplete : doughShapeComplete);
  const dough2StatusText = useDough2StatusText(squareDoughRound ? squareDoughComplete : doughShapeComplete);
  const doughNextDisabledReason = useDough2NextDisabledReason(squareDoughRound ? squareDoughComplete : doughShapeComplete);
  // Issue #474 A-1: the status line must agree with the CTA above, so an unavailable 次へ always
  // reads SMALL whatever the (optional) prop says.
  const doughStatus: DoughSizeStatus = !doughShapeComplete ? "SMALL" : doughSizeStatusProp === "LARGE" ? "LARGE" : "READY";

  // Gameplay UX / Scoring 3.0 PR-A (Dynamic Cooking Steps): the active round's own recipe-specific
  // pre-BAKE sequence (`../data/cookingProfiles.ts`'s `deriveCoreSteps`, via `getCookingProfile`) --
  // computed once here and shared by the tab strip below and the 「次へ」/「焼く！」 CTA's own
  // "is this the last PREPARE step" check, so a recipe that skips CHEESE/TOPPING never has that
  // check hardcoded to a step it might not have.
  const activePreBakeSteps = preBakeSteps(state.cookingProfile);
  const activePostBakeSteps = postBakeSteps(state.cookingProfile);
  // Was `state.makingStep === "TOPPING"` -- broke for any recipe whose last PREPARE step isn't
  // TOPPING (e.g. quattro-formaggi, which has no TOPPING step at all): the CTA would keep
  // rendering "次へ" (a no-op past the last step, see gameReducer.ts's CONFIRM_MAKING_STEP) and
  // 「焼く！」 would never appear. Generalized to "is the current step this round's own last
  // PREPARE step", which is TOPPING for every recipe that has one and CHEESE/SAUCE for the few
  // that don't, exactly matching each recipe's own derived profile.
  const isLastPrepareStep =
    activePreBakeSteps.length > 0 &&
    state.makingStep === activePreBakeSteps[activePreBakeSteps.length - 1];
  // The oven glow: lit on 焼く！ only (so only where it is rendered), and never says which recipe.
  const ovenGlow = isLastPrepareStep && matchesUndiscoveredRecipe(state);

  // DM-3R-0 Cooking Stage Size Stability (Issue #245): the readout and the tray share one
  // "PREPARE dock" under the pizza stage whose height is reserved for the tallest PREPARE step
  // of *this* round (src/logic/prepareDock.ts), so the stage -- and the dough inside it -- keeps
  // one size from DOUGH to the last PREPARE step instead of shrinking whenever the readout or a
  // second chip row appears (App.css `.prepare-dock`).
  // DM-3R-2 (OD-R5): a Dinner round is recipe-free like Free Cooking -- every OWNED ingredient on
  // the tray -- without being a Free Cooking (Discovery) round.
  const recipeFreeTray = state.freeCook || state.dinner !== null;
  const roundDockReserve = prepareDockReserve({
    steps: activePreBakeSteps,
    ownedIngredientIds: state.ownedIngredientIds,
    freeCook: recipeFreeTray,
    recipe: state.recipe,
    sauceReadout: referenceModeEnabled && referencePizza !== null,
  });
  // Lunch Rush serves orders back to back, so the dock (and with it the tray and the pizza) is reserved for the tallest recipe the
  // run can order, not just this one: the tray stays put from order to order (テストプレイ88回目).
  const isLunchRound = state.isMissionRound && state.dinner === null && !state.freeCook;
  const dockReserve = isLunchRound
    ? maxDockReserve([
        roundDockReserve,
        ...missionOrderRecipeIds(state).map((id) =>
          prepareDockReserve({
            steps: preBakeSteps(getCookingProfile(id)),
            ownedIngredientIds: state.ownedIngredientIds,
            freeCook: false,
            recipe: getRecipe(id)!,
            sauceReadout: false,
          }),
        ),
      ])
    : roundDockReserve;

  // Issue #399 (Owner decision) + Issue #1053 (Android short visible height) + Phase 5 Q11 F1 (Owner 2026-12-07, PR #1075 comment 7475930327):
  // Keep the family filter on its own row ABOVE the ingredient cards. On a SHORT visible height (<= 700px: Safari with its toolbars,
  // 390x664 / 360x640) the row is the compressed 28px one (App.css, `.game-screen--menu-development` in the short media query) and the
  // stage's paddings are trimmed to pay for it, so the board stays at 271 / 247px (Layout Contract floor 269.06 / 245.06). On taller
  // heights the row is above wherever the stage can spare 42px (390x844, Android fullscreen 360x800 / 360x740 / 412x732, and always
  // in legacy progression, which has no MenuDevTargetCard above the stage); if it cannot, the filter folds into the inline utility
  // row so the board stays the same size as the Order flow.
  const gameScreenRef = useRef<HTMLDivElement>(null);
  const hasMenuDevTarget = menuDevTarget !== null;
  const [menuDevFamilyFits, setMenuDevFamilyFits] = useState(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return true;
    return true; // above on a short height too (the compressed row); a taller height is measured below
  });
  useLayoutEffect(() => {
    if (state.phase !== "PREPARE" || !hasMenuDevTarget || !dockReserve.familyRow) return;
    const screen = gameScreenRef.current;
    if (!screen) return;
    const stage = screen.querySelector<HTMLElement>(":scope > .pizza-stage--compact");
    if (!stage) return;
    const mq = typeof window.matchMedia === "function" ? window.matchMedia(SHORT_HEIGHT_QUERY) : null;
    const measure = () => {
      const shortViewport = mq?.matches ?? false;
      if (shortViewport) {
        setMenuDevFamilyFits(true);
        return;
      }
      const cs = getComputedStyle(stage);
      const contentHeight = stage.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
      const cap = parseFloat(getComputedStyle(stage, "::before").width);
      if (stage.clientHeight > 0 && Number.isFinite(cap) && cap > 0) {
        setMenuDevFamilyFits((prev) => familyRowFits({ contentHeight, pizzaCap: cap, placedAbove: prev, shortViewport }));
      }
    };
    measure();
    const ro = typeof ResizeObserver === "function" ? new ResizeObserver(measure) : null;
    ro?.observe(stage);
    mq?.addEventListener?.("change", measure);
    window.addEventListener("resize", measure);
    return () => {
      ro?.disconnect();
      mq?.removeEventListener?.("change", measure);
      window.removeEventListener("resize", measure);
    };
  }, [state.phase, hasMenuDevTarget, dockReserve.familyRow]);

  const familyAbove = dockReserve.familyRow && (!hasMenuDevTarget || menuDevFamilyFits);

  const prepareNotebookVisible = prepareNotebookOpen && state.phase === "PREPARE" && researchResult !== null;
  const targetPickerVisible =
    state.phase === "PREPARE" &&
    !isGlobalOverlayOpen &&
    !hintSheetOpen &&
    onSelectResearchTarget !== undefined &&
    menuDevTarget !== null &&
    (menuDevTarget.requiresSelection || (targetPickerOpen && menuDevTarget.canChangeTarget));
  const cookingInputPaused = isGlobalOverlayOpen || prepareNotebookVisible || targetPickerVisible;
  // Cooking Prep Phase 1 PR-B: true while the pan screen (and the short input guard after it) is up -- the dock is inert meanwhile (AC-9).
  const [prepBusy, setPrepBusy] = useState(false);
  // Leaving the eligible screen (step change, round end, HOME) drops the open flag so the sheet can never
  // re-open by itself later (adjusted during render, React's "derive from previous state" pattern).
  if (prepareNotebookOpen && !prepareNotebookVisible) setPrepareNotebookOpen(false);
  if (targetPickerOpen && (state.phase !== "PREPARE" || !menuDevTarget?.canChangeTarget)) setTargetPickerOpen(false);
  // Reports "open" while visible; the cleanup reports "closed" on close, on leaving PREPARE and on unmount, so the pause can never stick.
  useEffect(() => {
    if (!prepareNotebookVisible) return;
    onPrepareNotebookOpenChange?.(true);
    return () => onPrepareNotebookOpenChange?.(false);
  }, [prepareNotebookVisible, onPrepareNotebookOpenChange]);
  useEffect(() => {
    if (!targetPickerVisible) return;
    onTargetPickerOpenChange?.(true);
    return () => onTargetPickerOpenChange?.(false);
  }, [targetPickerVisible, onTargetPickerOpenChange]);

  // Gameplay UX Phase 1 (材料選択スクロール解消, see docs/reports/
  // TETO_GAMEPLAY-UX_4ITEMS_Fresh-Audit.md sec.1.4): PREPARE no longer gets the larger roomy
  // PizzaStage that Visual Polish 2.0A (Finding P1-1) added -- the Fresh Audit's real-browser
  // measurements confirmed its ~375px static footprint (versus the pre-2.0A ~300px) was the
  // single biggest contributor to PREPARE overflowing 390x844/360x800 once a player owns more
  // than one ingredient per category (recommended reproduction: a multi-cheese/multi-sauce
  // recipe like quattro-formaggi, see IngredientTray.recommendedOther.test.tsx and
  // e2e/viewport-1screen.spec.ts's own PREPARE-overflow fixture). BAKE (no ingredient tray at
  // all, so no overflow risk) and CUT (Pizza Cutting 1.0's own tap-precision/Human-Feel needs,
  // explicitly called out as a *different* concern from PREPARE's tray-overflow problem) keep
  // the exact pre-existing roomy size -- this is a pure PREPARE-only reversion, not a new CSS
  // variant, matching the Fresh Audit's own recommended fix verbatim.
  // Cooking Steps 2.0 CS-1a: the one POST_BAKE rendering decision (./postBakeView.ts). Layout
  // sites read `postBakeStepRendered`; CUT-content sites read `isCutStep`. Only CUT is rendered
  // today, so both equal the old `phase === "POST_BAKE" && makingStep === "CUT"`.
  // FINISH FIN-A (Issue #294): FINISH is also selected, but only when `finishStepAvailable` says so -- a Guided round whose
  // profile carries FINISH. No shipped profile does, so Production is unchanged (finishD2Inert.test.ts pins it).
  const postBakeStep = selectPostBakeStep(state.phase, state.makingStep, finishStepAvailable(state, state.cookingProfile.steps));
  const postBakeStepRendered = postBakeStep !== null;
  // Whether the stage may take input at all. Cooking Prep keeps TWO separate questions apart: the pan screen is OFFERED while this is true
  // (`CookingPrepLayer`'s `active`), and the dough stops taking pointer AND keyboard input while the pan screen / its short guard is up
  // (`interactive` = this && !prepBusy). Tying the layer to `interactive` itself would discard the pan screen the moment it opened.
  const stageInputActive =
    (state.phase === "PREPARE" || postBakeStepRendered) && !isReferencePopoverOpen && !cookingInputPaused && !state.dinner?.abandonRequested;
  const isCutStep = postBakeStep === "CUT";
  const isFinishStep = postBakeStep === "FINISH";
  // Issue #938: 「ヒント」 is enabled only while pressing it changes what the player sees.
  const hintActive = hintButtonActive(state, squareDoughRound, isFinishStep, doughShapeComplete);
  const hintDisabled = hintDisabledReason(state, squareDoughRound, isFinishStep, doughShapeComplete);
  const hintNoNewVisible = hintNoNewFor !== null && hintNoNewFor.step === state.makingStep && hintNoNewFor.pizza === state.pizza;
  /** Issue #1102: the button stays pressable; with nothing new to say it answers with {@link HINT_NO_NEW_JA} instead of doing nothing. */
  const handleHintPress = () => {
    if (hintActive) {
      setHintNoNewFor(null);
      onShowHint();
    } else {
      setHintNoNewFor({ step: state.makingStep, pizza: state.pizza });
    }
  };
  // Menu development uses the same post-bake board as CUT, with a compact FINISH tray below it.
  const roomyStage = state.phase === "BAKE" || (postBakeStepRendered && (!isFinishStep || menuDevTarget !== null));
  const finishTray = isFinishStep ? finishTrayIngredients(state.recipe, state.ownedIngredientIds) : [];
  const finishTrayCount = finishTray.length;
  // Issue #944 Phase 5 (F-8): the research target's post-bake ingredients the player already uncovered (bought hints), marked in the
  // FINISH tray -- the same disclosed `slot.late` the target card shows. Free Cooking with a target only.
  const finishKnownLateIds = isFinishStep && state.freeCook ? knownLateIngredientIdsOf(shopHintBoardFor(state, state.researchTargetId)) : [];
  // Mayo squeeze (#708): the Stock Gate for the selected ingredient, so a squeeze press with no stock left is an ordinary tap (the refusal mark shows at
  // once; no line is drawn and then lost). Pre-bake only: FINISH keeps its own selection rule below and never squeezes.
  const roundStarterStock = activeStarterStockForRound(state.roundKind, state.shopGrowth, state.shopScaleEnabled);
  const outOfStockSauces =
    state.phase === "PREPARE" && state.freeCook && isLastPrepareStep && state.pizza.sauceIds.length === 0
      ? trayIngredientsFor("sauce", state).filter((sauce) =>
          !canPlaceIngredient(sauce, state.inventory, state.pizza, roundStarterStock),
        )
      : [];
  const needsSaucelessConfirmation = outOfStockSauces.length > 0;
  const dinnerRemainingTargetRecipes = state.dinner?.run
    ? remainingTargetIds(state.dinner.run)
        .map((id) => getRecipe(id as RecipeId))
        .filter((r): r is NonNullable<ReturnType<typeof getRecipe>> => r !== undefined)
    : undefined;
  const disclosedSauceIds = state.freeCook
    ? [
        ...new Set([
          ...(shopHintBoardFor(state, state.researchTargetId)?.sauceIds ?? []),
          ...(researchResult?.knownExactIngredientIds.filter((id) => getIngredient(id)?.category === "sauce") ?? []),
        ]),
      ]
    : [];
  const disclosedCheeseIds = state.freeCook
    ? [
        ...new Set(
          researchResult?.knownExactIngredientIds.filter((id) => getIngredient(id)?.category === "cheese") ?? [],
        ),
      ]
    : [];
  const unselectedSauceIds =
    state.phase === "PREPARE"
      ? missingSauceWarning({
          roundKind: state.roundKind,
          recipe: state.recipe,
          makingStep: state.makingStep,
          pizza: state.pizza,
          disclosedSauceIds,
          dinnerTargetRecipes: dinnerRemainingTargetRecipes,
        })
      : null;
  const missingCheeseStepIds =
    state.phase === "PREPARE"
      ? missingCheeseWarning({
          timing: "STEP_EXIT",
          roundKind: state.roundKind,
          recipe: state.recipe,
          makingStep: state.makingStep,
          pizza: state.pizza,
          disclosedCheeseIds,
          dinnerTargetRecipes: dinnerRemainingTargetRecipes,
        })
      : null;
  const missingCheeseBakeIds =
    state.phase === "PREPARE"
      ? missingCheeseWarning({
          timing: "BAKE",
          roundKind: state.roundKind,
          recipe: state.recipe,
          makingStep: state.makingStep,
          pizza: state.pizza,
          disclosedCheeseIds,
          dinnerTargetRecipes: dinnerRemainingTargetRecipes,
        })
      : null;
  const searBakeWarning =
    state.phase === "PREPARE" ? searHintJa(state, state.pizza) : null;
  const advanceMakingStepChecked = () => {
    if (unselectedSauceIds) {
      setConfirmSauceUnselected(true);
      return;
    }
    if (missingCheeseStepIds) {
      setConfirmCheeseUnselected(true);
      return;
    }
    onConfirmMakingStep();
  };
  const startBakeChecked = () => {
    if (needsSaucelessConfirmation) {
      setConfirmSaucelessBake(true);
      return;
    }
    if (missingCheeseBakeIds) {
      setConfirmCheeselessBake(true);
      return;
    }
    if (searBakeWarning) {
      setConfirmUnsearedBake(true);
      return;
    }
    onStartBake();
  };
  const selectedIngredientForGate = selectedIngredientId ? getIngredient(selectedIngredientId) : undefined;
  const selectedIngredientPlaceable =
    !selectedIngredientForGate ||
    isFinishStep ||
    canPlaceIngredient(selectedIngredientForGate, state.inventory, state.pizza, roundStarterStock);

  // FIN-B carry-over: once the stock of the selected late ingredient is used up (or after an ingredient that FINISH does
  // not offer was left selected), release the selection so a tap on the pizza cannot act on a disabled chip.
  useEffect(() => {
    if (!isFinishStep || selectedIngredientId === null) return;
    const ingredient = getIngredient(selectedIngredientId);
    const offered = finishTray.some((i) => i.id === selectedIngredientId);
    if (!ingredient || !offered || !canPlacePostBakeIngredient(ingredient, state.inventory, state.pizza, roundStarterStock)) {
      onClearIngredientSelection?.();
    }
  }, [isFinishStep, selectedIngredientId, finishTray, state.inventory, state.pizza, roundStarterStock, onClearIngredientSelection]);

  // Pizza Cutting 1.0 Phase 2 (design doc §8.4): mirrors `nextStepReady`'s own "UI-only
  // completion gate, reducer never assumes it" role for CUT's own "切り終わる" CTA -- the
  // reducer's own CONFIRM_MAKING_STEP re-checks this exact threshold independently (the real
  // backstop, see gameReducer.ts), this is purely the CTA's disabled/enabled state.
  const cutRequiredCount = requiredCutCount(resolveRequestedSliceCount(state.cutState.config));
  const cutConfirmReady = state.cutState.lines.length >= cutRequiredCount;
  const cutThroughCount = state.cutState.lines.filter((line) => isThroughCut(line, state.pizza.doughShape)).length;
  const cutHasPartialLine = cutThroughCount < state.cutState.lines.length;

  const isMissionPlaying = mission.mode === "PLAYING";
  // Issue #212 (H-R): a Lunch Rush order the player cannot make with the stock on hand. The
  // reducer already refuses BEGIN_PREPARE for it (isRecipeCookable); this only decides what the
  // ORDER screen offers -- the shortage and 「この注文をスキップ」 instead of 「ピザを作る！」.
  const missionShortages =
    state.phase === "ORDER" && state.isMissionRound && !state.freeCook ? recipeStockShortage(state.recipe, state) : [];
  const isMissionShortOrder = isMissionPlaying && missionShortages.length > 0;
  // Issue #1444 (3): if a non-freeCook PREPARE round has insufficient stock for the recipe, offer a 1-tap skip (Lunch Rush) or market jump (Order).
  const hasPrepareShortage =
    state.phase === "PREPARE" && !state.freeCook && state.dinner === null && recipeStockShortage(state.recipe, state).length > 0;
  // Free play's own RESULT dialogue/ResultPanel are gated on this, not just `!isMissionPlaying`
  // -- once a run's timer expires mid-round, `mission.mode` flips straight to "RESULT" while
  // `state.phase` can still be sitting at "RESULT" (or PREPARE/BAKE) from the interrupted
  // round. `MissionResultOverlay` covers the whole screen either way, but this keeps free
  // play's own RESULT UI from rendering (uselessly) underneath it during that window.
  const isMissionActive = mission.mode === "PLAYING" || mission.mode === "RESULT";
  // RESULT 2.0 Slice 1: REGISTER_TO_DEX now applies automatically the instant CONFIRM_BAKE
  // lands (App.tsx's `handleConfirmBake`), so a FREE round's `state.phase` goes straight from
  // "BAKE" to "DISCOVERED" -- there is no longer a player-visible moment where phase sits at
  // "RESULT" alone for FREE (Mission is untouched: MissionServePanel/MissionResultOverlay
  // still read `state.phase === "RESULT"` exactly as before). This single flag gates the one
  // merged Hero result screen for both of FREE's internal phases, so a stray/interrupted
  // dispatch that somehow leaves phase at "RESULT" (e.g. a failed REGISTER_TO_DEX guard) still
  // renders a complete screen instead of the old score-only one.
  const isFreeResultScreen =
    !isMissionActive && state.dinner === null && (state.phase === "RESULT" || state.phase === "DISCOVERED");
  // Share images PR-2 (docs/design/TETO_SHARE-IMAGES_1.0.md §3): the 「シェア」 pill on this RESULT's pizza stage, and its sheet.
  const shareStars = state.score?.stars ?? null;
  const shareTotal = state.score?.total ?? null;
  const shareTarget = useMemo(
    () =>
      shareTargetOf({
        resultScreen: isFreeResultScreen,
        completionFailed: state.completion?.status === "FAILED",
        score: shareStars !== null && shareTotal !== null ? { stars: shareStars, total: shareTotal } : null,
        freeCook: state.freeCook,
        discoveryKind: state.lastDiscovery?.kind ?? null,
        identifiedAwaiting: state.lastIdentifiedAwaiting != null,
        recipeNameJa: state.recipe.nameJa,
      }),
    [isFreeResultScreen, state.completion?.status, shareStars, shareTotal, state.freeCook, state.lastDiscovery?.kind, state.lastIdentifiedAwaiting, state.recipe.nameJa],
  );
  const [shareOpen, setShareOpen] = useState(false);
  const shareEntryRef = useRef<HTMLButtonElement | null>(null);
  if (shareOpen && !shareTarget) setShareOpen(false);
  // Dinner Mission DM-3R-2 (Issue #250): the run drives its own screens -- the target row in PREPARE,
  // the HUD elsewhere, a per-pizza result, and the CLEAR / FAILED overlay. FREE's ResultPanel never
  // renders for a Dinner pizza, and nothing here reads the internal identity (`dinner.pending`).
  const dinnerSession = state.dinner;
  const dinnerRun = dinnerSession?.run ?? null;
  const dinnerPlaying = dinnerRun?.status === "PLAYING";
  const dinnerTitleJa = dinnerRun ? (getDinnerMission(dinnerRun.missionId)?.display.titleJa ?? "特別注文") : "";
  const isDinnerResult = dinnerSession !== null && state.phase === "RESULT";
  // P10: the ★ / total / 内訳 of a rated Dinner pizza, from the classifier's own scoring call (display only).
  const dinnerRated =
    isDinnerResult && dinnerSession?.lastResult ? dinnerRatedScore(dinnerSession.lastResult, state.pizza, state.cutState.evaluation) : null;
  const dinnerReferenceRecipe = dinnerReferenceId ? (getRecipe(dinnerReferenceId as RecipeId) ?? null) : null;
  const dinnerReferencePizza = dinnerReferenceId ? getReferencePizza(dinnerReferenceId) : null;

  const customerOrderLine = buildCustomerOrderLine(
    state.order,
    state.recipe,
    discoveredRecipeIds(state.dex),
  );

  // RESULT 2.0 Slice 1: Teto's existing short reaction line (`buildTetoResultLine`, unchanged
  // -- same authored-variant-line pattern, same seeding) is now the merged screen's own short
  // heading (`ResultPanel`'s `headingJa`), rendered directly under the completed-pizza hero
  // instead of in a separate portrait DialogueBox above it.
  // Completion Gate Phase 1: a FAILED round never computes this quality-based reaction line --
  // ResultPanel renders its own "失敗" heading instead once `state.completion` is FAILED (see
  // its own file header), so a congratulatory/neutral bake line can never appear alongside a
  // pizza that was never actually servable.
  // Progression 2.0 W1-d: the Dex slot of a recipe discovered this round -- chapter / No. / chapter
  // progress from the canonical chapter functions only (OD-DISC-9). `state.recipe` is the
  // matcher's recipe at this point (CONFIRM_BAKE), already registered by REGISTER_TO_DEX.
  const dexRegistration =
    isFreeResultScreen && state.lastDiscovery?.kind === "NEW_DISCOVERY"
      ? (() => {
          const chapter = buildRecipeChapters().find((c) => c.chapter === recipeChapter(state.recipe));
          // B案 Phase 3a: under the shop model a recipe outside the curated 60 has no Dex slot (legacy: every recipe has one).
          if (!chapter || !chapter.recipes.some((r) => r.id === state.recipe.id)) return null;
          const progress = chapterProgress(chapter, state.dex);
          return {
            slot: recipeChapterSlot(state.recipe),
            // Issue #956 O-3: shop model uses title notation (e.g. 「一人前のメニュー」); legacy keeps 「第○章」.
            chapterTitleJa: stageMenuHeading(chapter.chapter),
            discovered: progress.discovered,
            total: progress.total,
          };
        })()
      : null;

  // #520 (Owner, supersedes #469 D2 / #481 item 2): the 5-level label is shown for FREE Cooking too. FREE is judged -- and its gauge drawn --
  // by the one generic window (`FREE_COOK_BAKE_TARGET`, #482), although a matched pizza carries the matched recipe in `state.recipe`; so
  // the level reads the window the player saw. Display only: scoring, stars, Pitz, the Completion Gate and saves are untouched.
  // 常連 1.0 PR-3: the regular's line / milestones for this order result (null while the regulars are off or the round is off the board).
  const regularResultView =
    state.lastRegularCredit && state.score
      ? resultRegularView(
          state.lastRegularCredit,
          state.score.stars,
          state.regulars?.byCustomer[state.lastRegularCredit.customerKey]?.served ?? 0,
          state.regulars?.byCustomer[state.lastRegularCredit.customerKey]?.ms ?? [],
        )
      : null;
  const resultBakeLevel5 =
    state.pizza.bakeResult !== null
      ? classifyBake5(state.pizza.bakeResult, state.freeCook ? FREE_COOK_BAKE_TARGET : state.recipe.bakeTarget)
      : null;

  const resultHeadingJa =
    isFreeResultScreen && state.score && state.bakeState && state.completion?.status !== "FAILED"
      ? buildTetoResultLine(state.recipe, state.bakeState, state.pizza.bakeResult, resultBakeLevel5, state.score.stars).textJa
      : "";

  // Issue #159 P0 (bullet 5): computed once, independent of whether this recipe has a Scoring
  // 2.0 Reference (`referencePizza`) -- used as the fallback popover/thumbnail data when it
  // doesn't. Cheap pure function (../data/playerReference.ts), safe to compute unconditionally.
  const playerReference = getPlayerReferencePizza(state.recipe);

  // Progression 2.0 W1 I5b-4b (Cooking layout contract, docs/reports/
  // TETO_PROGRESS2_W1_I5B4_UIUX_FRESH-AUDIT.md §3-§4 / §13): PREPARE, BAKE and CUT share one
  // flex-column skeleton -- header / HUD / tabs / order-card / stage / tray / pager / CTA bar --
  // in which only the pizza stage takes the left-over height and every CTA bar is in-flow at the
  // bottom. Nothing below the stage can be pushed under a fixed bar or off-screen, whatever the
  // visible height, safe-area or HUD (App.css `.game-screen--cooking`).
  const isCookingLayout =
    state.phase === "PREPARE" ||
    state.phase === "BAKE" ||
    postBakeStepRendered;

  const resultNotebookVisible = isFreeResultScreen && resultNotebookOpen && researchResult !== null;

  return (
    <>
    <div
      ref={gameScreenRef}
      className={`game-screen${isCookingLayout ? " game-screen--cooking" : ""}${prepBusy ? " game-screen--prep-busy" : ""}${menuDevTarget ? " game-screen--menu-development" : ""}${state.freeCook ? " game-screen--research" : state.isMissionRound && state.dinner === null ? " game-screen--lunch" : state.dinner === null ? " game-screen--order" : ""}`}
      // Keep background controls out of the focus order while a sheet is open.
      inert={prepareNotebookVisible || resultNotebookVisible || targetPickerVisible || undefined}
    >
      {/* Issue #47 Finding K: Shop/Pizza Dex were reachable from every Making phase
          (ORDER/PREPARE/BAKE/RESULT/DISCOVERED) via this header -- removed so Making stays
          focused on making and HOME remains the sole hub for Shop/Dex navigation (Issue #22's
          navigation contract). 🏠ホーム stays -- it is the correct "leave Making, land on the
          hub" affordance and already has its own isRoundInProgress()-gated confirm dialog. */}
      <header className="app-header">
        <button type="button" className="app-header__home-button" onClick={onGoHome}>
          <UiIcon name="home" size="status" /> ホーム
        </button>
        <div className="app-header__actions">
          <span className="app-header__pitz" aria-label={`Pitz残高 ${state.pitzBalance}`}>
            <UiIcon name="coin" size="text" /> {state.pitzBalance}
          </span>
        </div>
      </header>

      {roundNotices}

      {/* DM-3R-2: outside the cooking layout (the per-pizza result) the Dinner HUD is its own row;
          during PREPARE / BAKE / CUT it is folded into the target row below the tabs, so the tabs
          never move between steps (Layout Contract L-J). */}
      {dinnerRun && dinnerPlaying && dinnerUi && !isCookingLayout && <DinnerHud run={dinnerRun} now={dinnerUi.now} />}

      {isMissionPlaying && mission.clock && (
        <MissionHud
          remainingSeconds={remainingSeconds(missionNow, mission.clock)}
          servedCount={mission.metrics.servedCount}
        />
      )}

      {/* RESULT 2.0 Slice 1: the merged Hero result screen (`isFreeResultScreen`) renders its
          own short heading (`resultHeadingJa`, fed to `ResultPanel`) directly under the
          completed-pizza hero instead of here -- skipping this whole section for that screen,
          not just its old RESULT/DISCOVERED-specific content, reclaims the `.dialogue-area`'s
          `min-height: 84px` reserved space so the hero pizza is the first thing on screen
          (the task's own "完成ピザを押し下げない" requirement), rather than leaving an empty
          gap above it. ORDER/BAKE dialogue is completely unaffected, Mission or not. */}
      {/* W1 I5b-4b: BAKE no longer uses the portrait DialogueBox here (108px, above the tabs) --
          its line moves into the compact `.order-card` row below the tabs, like PREPARE and CUT,
          so the tabs stay right under the header on every cooking step. */}
      {state.phase === "ORDER" && state.dinner === null && (
        <section className="dialogue-area">
          <DialogueBox {...customerOrderLine} />
          <DialogueBox {...(isMissionShortOrder ? buildTetoShortageLine(state.recipe) : buildTetoOrderLine(state.recipe))} />
        </section>
      )}

      {/* Human Feel Fix 3 (Compact Header/Reference, brief section C): PREPARE used to spend
          the dialogue-area's full character-portrait DialogueBox on `state.hint` (always
          non-null -- see data/hints.ts's buildHintLine) plus a separate .reference-tools-row
          just for the 見本 button -- together the single biggest reason PREPARE didn't fit
          390x844 without scrolling. One compact row replaces both: the recipe name, the same
          live hint text (still sourced from state.hint, just without the portrait/bubble
          chrome), and a persistent mini Reference thumbnail.

          Issue #47 Slice B (Findings F/H): the mini thumbnail is now always shown here, for
          every recipe -- not gated on `referenceModeEnabled` (Scoring 2.0's own
          Reference-coverage gate, FREE-only, still unchanged and still driving
          SauceMetricsPanel/physical drag below). Tapping it opens the same
          `isReferencePopoverOpen` popover as before: the precise `ReferencePreview` panel
          (numeric bars, exact target coordinates) for any recipe B2 has a Scoring 2.0 Reference
          fixture for -- originally Margherita-only, now every recipe B2 has covered -- or the
          generic `PlayerReferencePreview` panel (../data/playerReference.ts, independent of
          Scoring 2.0) for any recipe that still has none.

          Issue #159 P0 (bullet 5): the mini thumbnail (`ReferenceThumbnail`, ../components/
          ReferenceThumbnail.tsx) renders from `playerReference`/`referencePizza` -- the exact
          same resolved data the popover below reads, not `PizzaThumbnail`'s own independent
          recomputation from `recipe.requiredIngredients` (which a real-device Fresh Audit found
          could show a different piece count than the popover for the same recipe). */}
      {/* Issue #86 (UX-2): the primary making-step navigation, replacing "next-only" CTA
          navigation as the way a player understands which step they're on and which is next.
          Rendered for every PREPARE step, including DOUGH (which had no tab of its own before
          this -- see MakingStepTabs.tsx's own header comment for the full SSOT contract). The
          pre-existing 「次へ」/「焼く！」 CTA bar below stays as an auxiliary control, unchanged.

          Issue #159 P0: also rendered during BAKE and POST_BAKE (CUT) now, not just PREPARE, so
          a cut-target recipe's own nav reads 生地→ソース→チーズ→トッピング→焼く→切る
          consistently across the whole pre-RESULT flow instead of only showing CUT on a
          separate POST_BAKE-only screen with no memory of the steps before it. `postSteps` is
          `["CUT"]` for margherita, `[]` (nothing extra rendered) for every other recipe --
          still fully recipe-aware via `state.cookingProfile`, no new per-recipe branching. */}
      {(state.phase === "PREPARE" || state.phase === "BAKE" || postBakeStepRendered) && (
        <MakingStepTabs
          steps={activePreBakeSteps}
          postSteps={activePostBakeSteps}
          currentStep={state.makingStep}
          currentPhase={state.phase === "PREPARE" ? "PREPARE" : state.phase === "BAKE" ? "BAKE" : "POST_BAKE"}
          // FINISH completes through its own 完成 button (FIN-C), so the tab after it still cannot advance the round.
          nextReady={state.phase === "POST_BAKE" ? (isFinishStep ? false : cutConfirmReady) : nextStepReady}
          onAdvance={state.phase === "PREPARE" ? advanceMakingStepChecked : onConfirmMakingStep}
        />
      )}

      {/* Progression 2.0 Phase 3-2 (Issue #194): a free-cook round has no recipe card and no
          見本 target -- the row only names the mode and carries the step hint. */}
      {/* DM-3R-2 (OD-R7): a Dinner round has no recipe card -- the target row (with the time and
          progress folded in) takes its place in every cooking step (PREPARE / BAKE / CUT, one
          slot, so nothing moves), and a chip tap opens that target's reference. */}
      {isCookingLayout && dinnerRun && dinnerPlaying && dinnerUi && (
        <>
          <DinnerTargetRow
            run={dinnerRun}
            now={dinnerUi.now}
            onOpenReference={(recipeId) => {
              setDinnerReferenceId(recipeId);
              onReferencePopoverChange(true);
            }}
          />
          {dinnerReferenceRecipe &&
            (dinnerReferencePizza ? (
              <ReferencePreview
                reference={dinnerReferencePizza}
                recipeNameJa={dinnerReferenceRecipe.nameJa}
                isOpen={isReferencePopoverOpen}
                onOpenChange={onReferencePopoverChange}
                renderTrigger={false}
              />
            ) : (
              <PlayerReferencePreview
                reference={getPlayerReferencePizza(dinnerReferenceRecipe)}
                isOpen={isReferencePopoverOpen}
                onOpenChange={onReferencePopoverChange}
                renderTrigger={false}
              />
            ))}
        </>
      )}

      {/* Owner decision (#401 HV): during a Research round the context card above the pizza is gone -- its content (the label,
          わかっていること, the one fixed guidance sentence and the way to the 試作ノート) is in the ヒント sheet below, and the
          height it took goes back to the pizza. The same already-public strings, nothing new. */}

      {/* Owner decision (#401 HV): the targetless Free Cooking note card above the pizza is gone too; it is in the ヒント sheet. */}

      {/* Menu development uses the order-card slot. */}
      {state.phase === "PREPARE" && menuDevTarget && (
        <MenuDevTargetCard
          view={menuDevTarget}
          onChangeTarget={menuDevTarget.canChangeTarget && onSelectResearchTarget ? () => setTargetPickerOpen(true) : undefined}
          onOpenShop={onOpenShop}
          onGoHome={onGoHome}
        />
      )}

      {state.phase === "PREPARE" && !state.freeCook && state.dinner === null && (
        <div className="order-card">
          <div className="order-card__text">
            <div className="order-card__head-row">
              <span className="order-card__recipe-name">
                {state.recipe.nameJa}
                {memoryRound && (
                  <span className="order-card__memory-mark" data-testid="order-card-memory-mark">
                    {MEMORY_NAME_MARK_JA}
                  </span>
                )}
                {hasPrepareShortage && (
                  isMissionPlaying ? (
                    <button
                      type="button"
                      className="order-card__shortage-btn"
                      data-testid="prepare-shortage-skip"
                      onClick={onMissionSkipOrder}
                    >
                      材料不足・スキップ
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="order-card__shortage-btn order-card__shortage-btn--market"
                      data-testid="prepare-shortage-market"
                      onClick={onOpenShop}
                    >
                      <UiIcon name="cart" size="text" /> 材料不足・市場へ
                    </button>
                  )
                )}
              </span>
              {!memoryRound && (
                <OrderIngredientCounts recipe={state.recipe} pizza={state.pizza} phase="PRE_BAKE" />
              )}
            </div>
            <div className="order-card__hint-row">
              <img className="order-card__teto" src={tetoImg} alt="" aria-hidden="true" width={18} height={18} />
              <span className="order-card__hint" data-testid="order-card-hint">
                {orderCardHintText(state, state.hint, squareDoughRound, doughShapeComplete)}
              </span>
            </div>
            {hintNoNewVisible && !hintActive && (
              <span className="order-card__hint-note" role="status" data-testid="hint-no-new-note">
                {hintDisabled?.fullJa ?? HINT_NO_NEW_JA}
              </span>
            )}
          </div>
          {memoryRound ? (
            <>
              {/* 記憶注文: ミニ見本は「？」の札に置き換える（個数が読めない）。タップすると 1 行トースト（見本は開かない）。 */}
              <button
                type="button"
                className="mini-reference mini-reference--memory"
                data-testid="mini-reference-memory"
                onClick={() => setMemoryToast((n) => n + 1)}
                aria-label="記憶注文：見本は調理中は見られません"
              >
                <span className="mini-reference__thumb mini-reference__thumb--memory" aria-hidden="true">
                  {MEMORY_MINI_REFERENCE_LABEL_JA}
                </span>
                <span className="mini-reference__label">見本</span>
              </button>
              {memorizing &&
                (referencePizza ? (
                  <ReferencePreview
                    reference={referencePizza}
                    recipeNameJa={state.recipe.nameJa}
                    pan={effectivePanShape(state.recipe, state.pizza)}
                    isOpen={isReferencePopoverOpen}
                    onOpenChange={onReferencePopoverChange}
                    renderTrigger={false}
                    memorize={memorizeConfig}
                  />
                ) : (
                  <PlayerReferencePreview
                    reference={playerReference}
                    isOpen={isReferencePopoverOpen}
                    onOpenChange={onReferencePopoverChange}
                    renderTrigger={false}
                    memorize={memorizeConfig}
                  />
                ))}
              {memoryToast > 0 && (
                <p className="memory-toast" data-testid="memory-toast" role="status">
                  {MEMORY_MINI_REFERENCE_TOAST_JA}
                </p>
              )}
            </>
          ) : (
            <>
              <button
                type="button"
                className="mini-reference"
                onClick={() => onReferencePopoverChange(true)}
                aria-haspopup="dialog"
                aria-label={`${state.recipe.nameJa}の見本を拡大表示`}
              >
                {/* Issue #159 P0 (bullet 5): the mini thumbnail and the popover it opens below both
                    read from `activeReference` -- the exact same resolved value, not two independent
                    recomputations -- so they can never show a different piece count/composition for
                    the same recipe (see ReferenceThumbnail.tsx's own header comment). */}
                <span className="mini-reference__thumb" aria-hidden="true">
                  <ReferenceThumbnail
                    recipeId={referencePizza?.recipeId ?? playerReference.recipeId}
                    sauceIngredientId={
                      referencePizza ? (referencePizza.sauce?.ingredientId ?? null) : playerReference.sauceIngredientId
                    }
                    pieceGroups={referencePizza ? referencePizza.pieceGroups : playerReference.pieceGroups}
                    oval={effectivePanShape(state.recipe, state.pizza) !== "square" && doughOutlineOf(state.pizza, state.recipe) === "oval"}
                  />
                </span>
                <span className="mini-reference__label">見本</span>
              </button>
              {referencePizza ? (
                <ReferencePreview
                  reference={referencePizza}
                  recipeNameJa={state.recipe.nameJa}
                  pan={effectivePanShape(state.recipe, state.pizza)}
                  isOpen={isReferencePopoverOpen}
                  onOpenChange={onReferencePopoverChange}
                  renderTrigger={false}
                />
              ) : (
                <PlayerReferencePreview
                  reference={playerReference}
                  isOpen={isReferencePopoverOpen}
                  onOpenChange={onReferencePopoverChange}
                  renderTrigger={false}
                />
              )}
            </>
          )}
        </div>
      )}

      {/* W1 I5b-4b: BAKE's Teto line, in the same compact row PREPARE / CUT use (2-line clamp). */}
      {state.phase === "BAKE" && state.dinner === null && (
        <div className={`order-card order-card--bake${state.freeCook ? " order-card--free-cook" : ""}`}>
          <div className="order-card__text">
            <span className="order-card__recipe-name">
              {state.freeCook ? (
                researchResult ? <ResearchContextLine labelJa={researchResult.label} /> : <><UiIcon name="palette" size="text" /> {"メニュー開発の試作"}</>
              ) : (
                state.recipe.nameJa
              )}
            </span>
            <span className="order-card__hint">{bakeAdvancedRound ? BAKE_TETO_START_JA : buildTetoBakeLine(state.recipe).textJa}</span>
          </div>
        </div>
      )}

      {/* Pizza Cutting 1.0 Phase 2 (design doc §8.1): the CUT step's own compact instruction
          row -- same `.order-card`-style component PREPARE already uses, reused verbatim rather
          than inventing a second layout for what is structurally the same "recipe name + short
          instruction" row. */}
      {/* FINISH FIN-A: the same compact row as CUT's, carrying the FINISH hint (buildFinishHintLine -- derived from the
          pieces placed so far, so it follows the pizza without the reducer storing it). */}
      {isFinishStep && state.dinner === null && (
        <div className="order-card" data-testid="finish-order-card">
          <div className="order-card__text">
            <div className="order-card__head-row">
              <span className="order-card__recipe-name">{state.recipe.nameJa}</span>
              {!memoryRound && !state.freeCook && (
                <OrderIngredientCounts recipe={state.recipe} pizza={state.pizza} phase="POST_BAKE" />
              )}
            </div>
            <span className="order-card__hint" data-testid="finish-hint">
              {buildFinishHintLine(state.recipe, state.pizza, state.hint?.id.startsWith("hint.finish.") === true).textJa}
            </span>
            {hintNoNewVisible && !hintActive && (
              <span className="order-card__hint-note" role="status" data-testid="hint-no-new-note">
                {hintDisabled?.fullJa ?? HINT_NO_NEW_JA}
              </span>
            )}
          </div>
        </div>
      )}

      {isCutStep && state.dinner === null && (
        <div className="order-card">
          <div className="order-card__text">
            <span className="order-card__recipe-name">{state.recipe.nameJa}</span>
            <span className="order-card__hint">
              {`ピザを${state.cutState.config.requestedSliceCount ?? 6}等分に切ろう！`}
            </span>
          </div>
        </div>
      )}

      <PizzaStage
        pizza={state.pizza}
        recipe={stageRecipe}
        interactive={stageInputActive && !prepBusy}
        freeCookSelectionHints={state.freeCook}
        activeIngredient={selectedIngredientId ? (getIngredient(selectedIngredientId) ?? null) : null}
        bakeProgress={bakeProgress}
        placement={state.placement}
        resultRevealed={isFreeResultScreen || isDinnerResult}
        referenceModeEnabled={referenceModeEnabled}
        resetToken={pizzaResetToken}
        makingStepToken={state.makingStepToken}
        makingStep={state.makingStep}
        showDoughShape={showDoughShape}
        onDoughElementChange={onDoughElementChange}
        onTap={onTapPizza}
        onPlaceTrail={onPlaceTrail}
        activeIngredientPlaceable={selectedIngredientPlaceable}
        onDispenseProgress={onDispenseProgress}
        onDispenseCommit={onDispenseCommit}
        onDoughStretchProgress={onDoughStretchProgress}
        onDoughStretchCommit={onDoughStretchCommit}
        squareDough={
          squareDoughRound && onSquareDoughCommit
            ? { dough: squareDoughStart, onCommit: onSquareDoughCommit }
            : undefined
        }
        cutState={state.cutState}
        onAddCutLine={onAddCutLine}
        roomy={roomyStage}
        compact={state.phase === "PREPARE" || (isFinishStep && !roomyStage)}
        resultCompact={isFreeResultScreen || isDinnerResult}
        preparedIngredientIds={state.preparedIngredientIds}
        preparedLook={state.preparedLook}
        searedLook={state.searedLook}
        stateLabelJa={
          state.phase === "PREPARE" || isFinishStep
            ? describePizzaStateJa(state.pizza, { doughShapeComplete, makingStep: state.makingStep })
            : null
        }
        resultAction={shareTarget ? <ShareEntryButton onClick={() => setShareOpen(true)} buttonRef={shareEntryRef} /> : undefined}
        searOverlay={
          onSearIngredient ? (
            <SearLayer
              phase={state.phase}
              makingStep={state.makingStep}
              roundKind={state.roundKind}
              active={stageInputActive}
              selectedIngredientId={selectedIngredientId}
              ownedIngredientIds={state.ownedIngredientIds}
              placedIngredientIds={state.pizza.toppings.map((t) => t.ingredientId)}
              searedLook={state.searedLook}
              searTarget={
                !state.freeCook && isRecipeFirstRound(state)
                  ? recipeSearTarget(
                      state.recipe,
                      selectedIngredientId !== null && canSearIngredient(selectedIngredientId)
                        ? selectedIngredientId
                        : (state.pizza.toppings.find((t) => canSearIngredient(t.ingredientId))?.ingredientId ?? null),
                    )
                  : null
              }
              makingStepToken={state.makingStepToken}
              resetToken={pizzaResetToken}
              onSear={onSearIngredient}
              onBusyChange={setPrepBusy}
            />
          ) : undefined
        }
        overlay={
          onPrepIngredient ? (
            <CookingPrepLayer
              phase={state.phase}
              makingStep={state.makingStep}
              roundKind={state.roundKind}
              active={stageInputActive}
              selectedIngredientId={selectedIngredientId}
              ownedIngredientIds={state.ownedIngredientIds}
              preparedIngredientIds={state.preparedIngredientIds}
              makingStepToken={state.makingStepToken}
              resetToken={pizzaResetToken}
              onPrep={onPrepIngredient}
              onBusyChange={setPrepBusy}
            />
          ) : undefined
        }
      />

      {/* Pizza Cutting 1.0 Phase 2 (design doc §8.1/§8.4): progress readout + the CUT step's own
          bottom bar -- "切り終わる" (confirm, gated on
          `cutConfirmReady`, same "reducer is the real backstop" discipline every other CTA in
          this screen already follows). Deliberately its own bar, not a relabeled
          `.prepare-bake-bar` -- "やり直す" there discards the *whole pizza* (RESET_PIZZA, PREPARE
          -only), which has no meaning once a round has already left PREPARE/BAKE. */}
      {isCutStep && (
        <>
          {/* PR-A (Issue #167 §11): both operands were already local consts computed once per
              render (`cutRequiredCount`/`cutConfirmReady`, `:214-215` above;
              `state.cutState.lines.length` is read directly) -- no new game state. Phase 0's own
              Fresh Audit found the disabled 「切り終わる」 CTA alone didn't communicate *what*
              still had to happen, even though this numeric readout already existed; this adds a
              short derived completion message next to the same X/Y count rather than replacing
              it, so both the precise number and the plain-language target are visible together. */}
          <div className="cut-progress-readout">
            {state.cutState.lines.length} / {cutRequiredCount} 本
            {cutConfirmReady
              ? cutThroughCount >= cutRequiredCount
                ? "・切り終わったよ！"
                : "・端まで切れていないよ"
              : cutHasPartialLine
                ? `・端まで切ろう（あと${cutRequiredCount - state.cutState.lines.length}本）`
                : `・あと${cutRequiredCount - state.cutState.lines.length}本切ろう`}
          </div>
          <div className="action-row prepare-bake-bar">
            <button
              type="button"
              className="cta-button cta-button--bake"
              onPointerDown={cutConfirmPress.onPointerDown}
              onPointerCancel={cutConfirmPress.onPointerCancel}
              onClick={cutConfirmPress.guardClick(onConfirmMakingStep)}
              disabled={!cutConfirmReady}
            >
              切り終わる <UiIcon name="arrowRight" size="text" />
            </button>
          </div>
        </>
      )}

      {/* FINISH FIN-B: the tray + dock of the FINISH step, the PREPARE dock's structure reused. Only the recipe's late
          ingredients are offered, placed by tap (select -> tap the pizza -> PLACE_TOPPING, stage "post"). The ↩ / 完成 bar is below (FIN-C). */}
      {isFinishStep && state.dinner === null && (
        <div
          className={`prepare-dock prepare-dock--finish${finishTrayCount > MAX_INGREDIENT_PALETTE_SLOTS ? "" : " prepare-dock--no-pager"}`}
          data-testid="finish-dock"
          style={
            {
              "--dock-other-rows": Math.min(2, Math.max(1, Math.ceil(finishTrayCount / 3))),
              "--dock-pager": finishTrayCount > MAX_INGREDIENT_PALETTE_SLOTS ? 1 : 0,
            } as CSSProperties
          }
        >
          {finishTrayCount === 0 ? (
            <p className="finish-tray-empty" data-testid="finish-tray-empty">
              {finishTrayEmptyText(state.recipe)}
            </p>
          ) : (
            <IngredientTray
              activeCategory="topping"
              selectedIngredientId={selectedIngredientId}
              onSelectIngredient={onSelectIngredient}
              onClearSelection={onClearIngredientSelection}
              ownedIngredientIds={state.ownedIngredientIds}
              recipe={state.recipe}
              inventory={state.inventory}
              starterStock={roundStarterStock}
              pizza={state.pizza}
              finish
              knownLateIngredientIds={finishKnownLateIds}
              resetToken={pizzaResetToken}
              makingStepToken={state.makingStepToken}
              reservePagerRow={false}
              showNeededCount={!state.freeCook && !memoryRound}
              showPlacedCount
            />
          )}
        </div>
      )}

      {/* FINISH FIN-B/FIN-C: the bar of the FINISH step -- ↩ (UNDO_LAST_PLACEMENT: only the latest piece placed in FINISH, never a
          pre-bake one; disabled when there is none), 完成 (CONFIRM_MAKING_STEP -> FINAL evaluation -> RESULT; allowed with no late
          piece, which the existing rules judge FAILED; no confirm dialog) and the hint. No やり直す / 全消し in FINISH. */}
      {isFinishStep && state.dinner === null && (
        <div className="action-row prepare-bake-bar prepare-bake-bar--compact" data-testid="finish-bar">
          <button
            type="button"
            className="secondary-button prepare-undo-button"
            data-testid="finish-undo"
            onClick={handleUndoPlacement}
            disabled={!undoAvailable}
            title="1つ戻す"
          >
            <span className="prepare-undo-button__icon" aria-hidden="true">
              <UiIcon name="undo" size="text" />
            </span>
            <span className="prepare-undo-button__label">1つ戻す</span>
          </button>
          <button type="button" className="cta-button cta-button--bake" data-testid="finish-complete" onPointerDown={finishCompletePress.onPointerDown} onPointerCancel={finishCompletePress.onPointerCancel} onClick={finishCompletePress.guardClick(handleCompleteFinish)}>
            完成
          </button>
          <button
            type="button"
            className={`secondary-button${hintDisabled ? " hint-button--disabled-reason" : ""}`}
            data-testid="hint-button"
            aria-label="ヒント"
            aria-describedby={hintDisabled ? "hint-disabled-reason" : undefined}
            title={hintDisabled?.fullJa}
            onClick={handleHintPress}
            aria-disabled={!hintActive || undefined}
          >
            <span className="hint-button__label">ヒント</span>
            {hintDisabled && (
              <span id="hint-disabled-reason" className="hint-button__reason" data-testid="hint-disabled-reason">
                {hintDisabled.shortJa}
              </span>
            )}
          </button>
        </div>
      )}

      {isMissionShortOrder && <MissionShortagePanel shortages={missionShortages} onSkip={onMissionSkipOrder} />}

      {state.phase === "ORDER" && !isMissionShortOrder && state.dinner === null && (
        <div className="action-row">
          <button type="button" className="cta-button cta-button--primary" onClick={onBeginPrepare}>
            {mission.mode === "FREE" ? <><UiIcon name="pizza" size="status" /> ピザを作る</> : "ピザを作る！"}
          </button>
        </div>
      )}

      {state.phase === "PREPARE" && (
        <>
          {/* DM-3R-0 (Issue #245): the PREPARE dock -- laid out in every PREPARE step, DOUGH
              included (empty there), with the same reserved height for the whole round, so the
              pizza stage above it never changes size between steps. */}
          <div
            className={`prepare-dock${dockReserve.pager ? "" : " prepare-dock--no-pager"}${familyAbove ? " prepare-dock--family-above" : ""}`}
            data-testid="prepare-dock"
            inert={prepBusy ? true : undefined}
            style={
              {
                "--dock-sauce-rows": dockReserve.sauceRows,
                "--dock-other-rows": dockReserve.otherRows,
                "--dock-readout": dockReserve.readout ? 1 : 0,
                "--dock-pager": dockReserve.pager ? 1 : 0,
                "--dock-family": familyAbove ? 1 : undefined, // absent when the round has no family row (the CSS default is 0)
              } as CSSProperties
            }
          >
            {/* Issue #474 A-1: DOUGH's one fixed-height status line (inside the dock's own reserved,
                otherwise-empty DOUGH space, so nothing moves). Words only: no number, no score. */}
            {/* Square-Pan Dough B2 (#535): STEP 1/2 strip + the goal sentence, above the operation line. Square rounds only. */}
            {state.makingStep === "DOUGH" && (
              <div
                id="dough-size-status"
                className={squareDoughRound ? "dough-status-readout dough-status-readout--square" : "dough-status-readout"}
                role="status"
                aria-live="polite"
                data-testid="dough-size-status"
                data-status={squareDoughRound ? "SQUARE" : doughStatus}
              >
                {dough2StatusText}
              </div>
            )}
            {/* Square-Pan Dough B2 (#535): the smoothness gauge -- the dough's real evenness, and what each gesture changed. Square rounds only. */}
            {state.makingStep === "DOUGH" && doughNextDisabledReason && (
              <div
                id="dough-next-disabled-reason"
                className="dough-next-disabled-reason"
                role="status"
                aria-live="polite"
                data-testid="dough-next-disabled-reason"
              >
                {doughNextDisabledReason}
              </div>
            )}
            {/* Dough Shaping 2.0 (Q7): two bars with words, never a number. */}
            {state.makingStep === "DOUGH" && <Dough2Gauge />}
            {/* Dough Kind P2 (#577): the ○/□ switch and the dough-kind chips are separate radiogroups. When BOTH are open they share one row
                (a second row would grow the dock and shrink the pizza); when only one is open the DOM is exactly what it was. */}
            {(() => {
              const pan = showPanSwitch ? <PanSwitch selected={state.pizza.pan === "tray" ? "tray" : "round"} onSelect={onSelectPan} /> : null;
              const dough = showDoughSwitch ? (
                <DoughKindSwitch
                  selected={resolveDoughKind({ doughKind: state.pizza.dough })}
                  otherLabel={doughOtherLabel ?? DOUGH_CHIP_OTHER_JA}
                  onSelect={onSelectDough}
                />
              ) : null;
              return pan && dough ? (
                <div className="dock-switch-row" data-testid="dock-switch-row">
                  {pan}
                  {dough}
                </div>
              ) : (
                <>
                  {pan}
                  {dough}
                </>
              );
            })()}
            {/* Issue #33 D1: DOUGH isn't a tray-selectable ingredient/category at all (see
                App.tsx's makingStepToCategory) -- the whole ingredient palette is hidden while
                it's the active step, reappearing exactly as before once SAUCE opens. */}
            {state.makingStep !== "DOUGH" && (
              <IngredientTray
                activeCategory={activeCategory}
                onChangeCategory={onChangeCategory}
                selectedIngredientId={selectedIngredientId}
                onSelectIngredient={onSelectIngredient}
                onClearSelection={onClearIngredientSelection}
                ownedIngredientIds={state.ownedIngredientIds}
                recipe={state.recipe}
                freeCook={recipeFreeTray}
                inventory={state.inventory}
                starterStock={roundStarterStock}
                pizza={state.pizza}
                physicalDragEnabled={
                  referenceModeEnabled && !isReferencePopoverOpen && !cookingInputPaused
                }
                draggableIngredientIds={["mozzarella", "basil"]}
                resolvePhysicalDrop={resolvePhysicalDrop}
                onPhysicalDrop={onPhysicalDrop}
                resetToken={pizzaResetToken}
                makingStepToken={state.makingStepToken}
                reservePagerRow={dockReserve.pager}
                handIds={trayHand?.ids ?? null}
                familyRef={trayFamilyRef}
                familyPlacement={familyAbove ? "above" : "inline"}
                hideStockCount={memoryRound}
                showNeededCount={!state.freeCook && state.dinner === null && !memoryRound}
                showPlacedCount
              />
            )}
            {/* Human Feel Fix 3 (Compact Evaluation UI, brief section F): shown only while Sauce
                is the active category -- Cheese/Topping never needed a sauce readout. Positioned
                under the tray (テストプレイ88回目): above it, it pushed the SAUCE tray lower than the CHEESE / TOPPING one. Issue #33 D1:
                explicitly excludes DOUGH too -- there is no sauce readout to show before sauce
                is even reachable. */}
            {state.makingStep !== "DOUGH" &&
              referenceModeEnabled &&
              referencePizza &&
              referencePizza.sauce &&
              activeCategory === "sauce" && (
                <SauceMetricsPanel
                  metrics={sauceMetrics}
                  shadowScore={sauceShadowScore}
                  reference={referencePizza.sauce}
                  isDispensing={isDispensingSauce}
                  pieceMetrics={pieceShadowMetrics}
                />
              )}
          </div>
          {/* Human Feel Fix 3 (Fixed Bake CTA, brief section B): `.prepare-bake-bar` is
              `position: fixed` to the viewport (matching .app-frame's own centered max-width,
              see App.css), not the old `.action-row` + flex `margin-top: auto` this replaces
              -- that trick only pushes to the bottom of content that already fits the
              viewport, which is exactly what silently failed once PREPARE grew taller than
              844px (the bug this whole round exists to fix). `.ingredient-panel` reserves
              matching bottom padding so this bar can never cover the Palette above it.
              Issue #32 Phase 2 / Issue #33 D1: every step but the round's own last PREPARE step
              gets an explicit "次へ" (next step) CTA that dispatches CONFIRM_MAKING_STEP -- the
              last step's forward action is the existing 焼く！ button, which doubles as that
              step's own implicit confirm (no separate button needed: 焼く！ already leaves
              PREPARE entirely via START_BAKE). Gameplay UX / Scoring 3.0 PR-A: this used to be
              hardcoded to `state.makingStep === "TOPPING"`, which broke for any recipe whose
              derived profile has no TOPPING step (quattro-formaggi's own last PREPARE step is
              CHEESE) -- generalized to `isLastPrepareStep` above. DOUGH's own 次へ is
              additionally disabled until `doughShapeComplete` (the task's own "size-only"
              completion gate) -- the only step whose CTA is ever disabled; SAUCE/CHEESE's has
              never been (no reducer-side completion gate exists for them either, by design). */}
          {/* Cooking Prep: with the pan screen up, やり直す / 焼く！/ 次へ must not be reachable behind it (touch, keyboard, screen reader). */}
          <div className="action-row prepare-bake-bar prepare-bake-bar--compact" inert={prepBusy ? true : undefined}>
            {ovenGlow && (
              <span id="oven-glow-note" className="sr-only" role="status">
                {t("menuDev.ovenGlow")}
              </span>
            )}
            <button type="button" className="secondary-button" onClick={handleResetPizza}>
              生地からやり直す
            </button>
            {showUndoButton && (
              <button
                type="button"
                className="secondary-button prepare-undo-button"
                onClick={handleUndoPlacement}
                disabled={!undoAvailable}
                title="1つ戻す"
              >
                <span className="prepare-undo-button__icon" aria-hidden="true">
                  <UiIcon name="undo" size="text" />
                </span>
                <span className="prepare-undo-button__label">1つ戻す</span>
              </button>
            )}
            {isLastPrepareStep ? (
              <button
                type="button"
                className={ovenGlow ? "cta-button cta-button--bake cta-button--oven-glow" : "cta-button cta-button--bake"}
                onClick={unselectedSauceIds ? () => setConfirmSauceUnselected(true) : startBakeChecked}
                aria-describedby={ovenGlow ? "oven-glow-note" : undefined}
              >
                <UiIcon name="flame" size="status" /> 焼く！
              </button>
            ) : (
              <button
                type="button"
                className="cta-button cta-button--bake"
                onClick={advanceMakingStepChecked}
                disabled={!nextStepReady}
                aria-describedby={state.makingStep === "DOUGH" ? "dough-size-status" : undefined}
              >
                次へ <UiIcon name="arrowRight" size="text" />
              </button>
            )}
            {state.dinner === null && (
              <button
                ref={hintButtonRef}
                type="button"
                className={`secondary-button${!state.freeCook && hintDisabled ? " hint-button--disabled-reason" : ""}`}
                data-testid="hint-button"
                aria-label={state.freeCook ? undefined : "ヒント"}
                aria-describedby={!state.freeCook && hintDisabled ? "hint-disabled-reason" : undefined}
                title={!state.freeCook && hintDisabled ? hintDisabled.fullJa : undefined}
                onClick={handleHintPress}
                disabled={state.freeCook && !hintActive}
                aria-disabled={!hintActive || undefined}
                aria-haspopup={state.freeCook ? "dialog" : undefined}
              >
                {state.freeCook ? (
                  t("menuDev.hint")
                ) : (
                  <>
                    <span className="hint-button__label">ヒント</span>
                    {hintDisabled && (
                      <span id="hint-disabled-reason" className="hint-button__reason" data-testid="hint-disabled-reason">
                        {hintDisabled.shortJa}
                      </span>
                    )}
                  </>
                )}
              </button>
            )}
          </div>
          {hintSheetOpen && (
            <HintSheet
              view={hintSheetView(state)}
              notebook={notebookRows}
              researchLabelJa={researchResult?.label ?? null}
              researchBoard={researchBoard}
              researchPointBalance={state.freeCook ? researchPointBalanceOf(state.shop) : null}
              stageLockedDetailJa={menuDevTarget?.status.kind === "EMPTY" && menuDevTarget.status.emptyKind === "STAGE_LOCKED" ? (menuDevTarget.nextStep?.hintJa ?? null) : null}
              onOpenShop={onOpenShop}
              shopHint={{ board: shopHintBoardFor(state, state.hintSession?.targetId) }}
              onBuyShopHint={onBuyShopHint}
              freeCookNote={
                state.freeCook && !researchResult
                  ? { titleJa: "\u{1F3A8} メニュー開発の試作", bodyJa: dough2HintText(state.hint?.textJa) ?? state.hint?.textJa ?? state.recipe.description }
                  : null
              }
              researchDetails={
                researchResult
                  ? {
                      knownItems: [
                        ...researchResult.knownExactIngredientIds.map((id) => ({
                          kind: "exact" as const,
                          textJa: `${getIngredient(id)?.nameJa ?? ""}を使う`,
                        })),
                        ...researchResult.classLinesJa.map((textJa) => ({ kind: "class" as const, textJa })),
                        ...(researchResult.totalIngredientCount !== null
                          ? [{ kind: "other" as const, textJa: `全部で${researchResult.totalIngredientCount}種類` }]
                          : []),
                      ],
                      guidanceJa:
                        RESEARCH_IDENTIFY_ENABLED && state.researchTargetValidAtStart
                          ? RESEARCH_UX_COPY.prepareGuidance
                          : RESEARCH_UX_COPY.prepareGuidanceNoRows,
                    }
                  : null
              }
              onChooseResearch={
                onOpenDex
                  ? () => {
                      hintToDexRef.current = true;
                      onCloseHint();
                      onOpenDex();
                    }
                  : undefined
              }
              onClose={onCloseHint}
            />
          )}
        </>
      )}

      {state.phase === "BAKE" && (
        <BakeOverlay
          targetStart={state.recipe.bakeTarget.start}
          targetEnd={state.recipe.bakeTarget.end}
          // #481 / #520 (Owner): the JUST band is drawn in every round kind, FREE Cooking included (its window is the generic one).
          showJustBand
          paused={cookingInputPaused || Boolean(state.dinner?.abandonRequested)}
          // Owner (2026-12-11): assist only a save's first pizza; never slow the bake for everyone.
          firstOrderAssist={isFirstOrderBakeAssist(state)}
          // 上級注文 1.0 PR-4（焼き上級）: ボードの焼き上級だけ。ゾーンが途中で消える。
          advancedBake={bakeAdvancedRound}
          onConfirm={onConfirmBake}
          onTick={onBakeTick}
        />
      )}

      {state.phase === "RESULT" && state.score && state.completion && isMissionPlaying && (
        <MissionServePanel
          score={state.score}
          servedCount={mission.metrics.servedCount}
          completion={state.completion}
          cutEvaluation={state.cutState.evaluation}
          quantityNoteJa={buildQuantityNote(state.scoringV2Result)}
          onNext={onMissionServeNext}
        />
      )}

      {dinnerRun && dinnerPlaying && dinnerUi && isDinnerResult && dinnerSession?.lastResult && (
        <DinnerAttemptResultPanel
          view={dinnerSession.lastResult}
          completed={dinnerRun.completedRecipeIds.length}
          total={dinnerRun.targetRecipeIds.length}
          onNext={dinnerUi.onNextPizza}
          score={dinnerRated?.score ?? null}
          breakdownSections={buildResultBreakdownSections({
            score: dinnerRated?.score ?? null,
            sauceScore: dinnerRated?.sauceScore ?? null,
            scoringV3: dinnerRated?.scoringV3 ?? null,
            cutEvaluation: state.cutState.evaluation,
          })}
          bakeState={state.bakeState}
          bakeLevel5={resultBakeLevel5}
          cookingTimeMs={state.cookingTiming?.completedMs ?? null}
        />
      )}

      {unselectedSauceIds && confirmSauceUnselected && (
        <ConfirmDialog
          id="sauce-unselected-confirm"
          title={selectedIngredientForGate?.category === "sauce" ? "ソースが塗られていません" : "ソースが選ばれていません"}
          body={`${state.dinner && isFreeCookRecipe(state.recipe) && unselectedSauceIds.length > 1 ? "残りの特別注文にはソースが必要です：" : "このレシピにはソースが必要です："}${unselectedSauceIds.map((id) => getIngredient(id)?.nameJa ?? id).join("、")}`}
          continueLabel={selectedIngredientForGate?.category === "sauce" ? "ソースを塗る" : "ソースを選ぶ"}
          confirmLabel="ソースなしで進む"
          onContinue={() => setConfirmSauceUnselected(false)}
          onConfirm={() => {
            setConfirmSauceUnselected(false);
            if (isLastPrepareStep) startBakeChecked();
            else onConfirmMakingStep();
          }}
        />
      )}
      {needsSaucelessConfirmation && confirmSaucelessBake && (
        <ConfirmDialog
          id="sauceless-bake-confirm"
          title="ソースを塗らずに焼きますか？"
          body={`在庫切れのソース：${outOfStockSauces.map((sauce) => sauce.nameJa).join("、")}`}
          continueLabel="調理に戻る"
          confirmLabel="ソースなしで焼く"
          onContinue={() => setConfirmSaucelessBake(false)}
          onConfirm={() => {
            setConfirmSaucelessBake(false);
            if (missingCheeseBakeIds) setConfirmCheeselessBake(true);
            else onStartBake();
          }}
        />
      )}
      {missingCheeseStepIds && confirmCheeseUnselected && (
        <ConfirmDialog
          id="cheese-unselected-confirm"
          title="チーズがのっていません"
          body={`${state.dinner && isFreeCookRecipe(state.recipe) && missingCheeseStepIds.length > 1 ? "残りの特別注文にはチーズが必要です：" : "このレシピにはチーズが必要です："}${missingCheeseStepIds.map((id) => getIngredient(id)?.nameJa ?? id).join("、")}`}
          continueLabel={selectedIngredientForGate?.category === "cheese" ? "チーズをのせる" : "チーズを選ぶ"}
          confirmLabel="チーズなしで進む"
          onContinue={() => setConfirmCheeseUnselected(false)}
          onConfirm={() => {
            setConfirmCheeseUnselected(false);
            if (isLastPrepareStep) startBakeChecked();
            else onConfirmMakingStep();
          }}
        />
      )}
      {missingCheeseBakeIds && confirmCheeselessBake && (
        <ConfirmDialog
          id="cheeseless-bake-confirm"
          title="チーズをのせずに焼きますか？"
          body={`${state.dinner && isFreeCookRecipe(state.recipe) && missingCheeseBakeIds.length > 1 ? "残りの特別注文にはチーズが必要です：" : "このレシピにはチーズが必要です："}${missingCheeseBakeIds.map((id) => getIngredient(id)?.nameJa ?? id).join("、")}（このまま焼くと失敗になります）`}
          continueLabel="調理に戻る"
          confirmLabel="チーズなしで焼く"
          onContinue={() => setConfirmCheeselessBake(false)}
          onConfirm={() => {
            setConfirmCheeselessBake(false);
            if (searBakeWarning) setConfirmUnsearedBake(true);
            else onStartBake();
          }}
        />
      )}
      {searBakeWarning && confirmUnsearedBake && (
        <ConfirmDialog
          id="unseared-bake-confirm"
          title="このまま焼きますか？"
          body={`${searBakeWarning}（焼き加減とは別の判定のため、このまま焼くと失敗になります）`}
          continueLabel="調理に戻る"
          confirmLabel="このまま焼く"
          onContinue={() => setConfirmUnsearedBake(false)}
          onConfirm={() => {
            setConfirmUnsearedBake(false);
            onStartBake();
          }}
        />
      )}
      {/* RESULT 2.0 Slice 1: one merged Hero result screen replaces the old two-phase
          ResultPanel (RESULT, score/stars only, behind a "レシピ図鑑に登録する" tap) +
          DISCOVERED (a separate action-row for the banner/Pitz/retry CTAs) split. The
          underlying phase split and REGISTER_TO_DEX's reducer transaction are both unchanged
          (see App.tsx's `handleConfirmBake` and ../state/gameReducer.ts) -- this only merges
          what was already, by the time a player could see it, always-together information
          into one component. Issue #47 Finding D's two retry CTAs are unchanged. */}
      {isFreeResultScreen && (state.score || state.freeCook) && (
        <ResultPanel
          completion={state.completion}
          score={state.score}
          bakeState={state.bakeState}
          // #469 / #520: 5-level in every round kind. FREE reads the generic window its gauge showed (see `resultBakeLevel5`), not the matched recipe's.
          bakeLevel5={resultBakeLevel5}
          sauceScore={
            state.scoringV2Result?.components.sauce.available
              ? state.scoringV2Result.components.sauce.score
              : null
          }
          scoringV3={state.scoringV3Result}
          headingJa={resultHeadingJa}
          recipeNameJa={state.recipe.nameJa}
          justDiscovered={state.justDiscovered}
          justGotNewBest={state.justGotNewBest}
          pitzCredit={state.lastPitzCredit}
          efficiencyCredit={state.lastEfficiencyCredit}
          orderCredit={state.lastOrderCredit}
          advancedCredit={state.lastAdvancedCredit}
          advancedFailedTetoJa={bakeAdvancedRound && state.completion?.status === "FAILED" ? BAKE_TETO_FAILED_JA : null}
          onCompareAdvancedReference={state.lastAdvancedCredit?.kind === "MEMORY" ? () => setCompareOpen(true) : null}
          regularResult={regularResultView}
          stepTimingRows={stepTimingRows(state.cookingProfile.steps, state.cookingTiming?.perStepElapsedMs)}
          materialUnlockNotice={state.lastMaterialUnlockNotice}
          materialGrantPizzas={state.lastMidStageGrant?.pizzas ?? null}
          onOpenShop={onOpenShop}
          onSwapMenu={onSwapMenu}
          cutEvaluation={state.cutState.evaluation}
          freeCook={state.freeCook}
          discovery={state.lastDiscovery}
          usedIngredientIds={usedIngredientIds(state.pizza)}
          quantityNoteJa={buildQuantityNote(state.scoringV2Result)}
          onRetrySameRecipe={onRetrySameRecipe}
          onRebake={canRebake(state) ? onRebake : null}
          onBackToPizzaSelect={onBackToPizzaSelect}
          reputationGain={state.lastReputationGain}
          researchPointGain={state.lastResearchPointGain}
          descriptionReward={state.lastDescriptionReward}
          identifiedAwaiting={
            state.lastIdentifiedAwaiting
              ? {
                  recipeNameJa: getRecipe(state.lastIdentifiedAwaiting.recipeId)?.nameJa ?? state.recipe.nameJa,
                  chapter: state.lastIdentifiedAwaiting.chapter,
                  firstTime: state.lastIdentifiedAwaiting.firstTime,
                }
              : null
          }
          menuEntries={state.lastMenuEntries}
          // #1002 (design §6.4): the stage opening is HOME's promotion modal; RESULT shows the rank-up line.
          rankUpLine={
            state.lastReputationGain
              ? resultRankUpLine(
                  rankUpStatusOf(state),
                  state.lastRankUpReady ?? null,
                  state.lastReputationGain.before,
                  state.lastReputationGain.after,
                )
              : null
          }
          onNextOrder={onNextOrder}
          practice={isPracticeRound(state)}
          dexRegistration={dexRegistration}
          onOpenDex={onOpenDex}
          // (#346 S4: with a valid Research Target ResultPanel itself renders no near/far line.)
          nearMiss={resultNearMiss(state)}
          researchLabelJa={researchResult?.label ?? null}
          researchRows={RESEARCH_IDENTIFY_ENABLED ? state.lastResearchRows : null}
          howLayerMethodsJa={
            state.freeCook && state.lastResearchRows?.howLayer === 2
              ? howLayerMethodsLineJa({
                  trayOpen: isTrayAffordanceOpenNow(state.dex, stageShopOf(state)),
                  finishOpen: postBakeSteps(state.cookingProfile).includes("FINISH"),
                  searOpen: state.ownedIngredientIds.some(canSearIngredient),
                })
              : null
          }
          onOpenAttemptLog={() => setResultNotebookOpen(true)}
          attemptLogEntryRef={resultNotebookEntryRef}
          postDiscovery={
            state.freeCook && state.lastDiscovery?.kind === "NEW_DISCOVERY"
              ? postDiscoveryPrimary({
                  researchableEntryIds: researchableEntryIds(state),
                  newMaterialAvailable: newShopMaterialCount(state.ownedIngredientIds, state.unlockedForShopIngredientIds) > 0,
                })
              : null
          }
          onResearchNext={onResearchNext}
          techniqueReveal={discoveryRevealOrder(state).includes("TECHNIQUE") ? state.lastTechniqueDiscovery : null}
          executionAdviceJa={state.freeCook ? executionAdviceJa(state.pizza) : null}
          panShapeNoticeJa={state.freeCook ? panShapeNoticeJa(state.pizza) : null}
          searNoticeJa={state.freeCook ? searNoticeJa(state.pizza, state.searedLook) : null}
          trialNoticeNumber={state.freeCook && state.lastTrialAttempt?.kind === "DUPLICATE" ? state.lastTrialAttempt.number : null}
          onShowHint={state.freeCook ? onRetryWithHint : undefined}
          cookingTimeMs={state.cookingTiming?.completedMs ?? null}
        />
      )}

      {shareOpen && shareTarget && (
        <SharePictureSheet
          target={shareTarget}
          getStage={() => document.querySelector(".pizza-stage--result")}
          onClose={() => setShareOpen(false)}
          returnFocusRef={shareEntryRef}
          sns={isSnsShareEnabled()}
        />
      )}

      {/* 上級注文 1.0 PR-3（A-18）: 記憶注文の答え合わせ。結果画面の「見本と比べる」で、通常と同じ見本ポップオーバーを開く（閉じられる）。 */}
      {compareOpen &&
        state.lastAdvancedCredit?.kind === "MEMORY" &&
        (referencePizza ? (
          <ReferencePreview
            reference={referencePizza}
            recipeNameJa={state.recipe.nameJa}
            pan={effectivePanShape(state.recipe, state.pizza)}
            isOpen
            onOpenChange={(open) => setCompareOpen(open)}
            renderTrigger={false}
          />
        ) : (
          <PlayerReferencePreview reference={playerReference} isOpen onOpenChange={(open) => setCompareOpen(open)} renderTrigger={false} />
        ))}

      {/* Phase 4A-2 / A1: Scoring 2.0 debug panel (Preview-only internal breakdown) -- shown
          for both FREE and Lunch Rush RESULT, and internally gated on VITE_PREVIEW_MODE so
          production never renders it (see ScoringV2DebugPanel.tsx's own file header). RESULT
          2.0 Slice 1: FREE's own RESULT/DISCOVERED are now merged (`isFreeResultScreen`) --
          Mission's still-separate RESULT (`isMissionPlaying`, MissionServePanel) is unchanged. */}
      {(isFreeResultScreen || (state.phase === "RESULT" && isMissionPlaying)) && (
        <ScoringV2DebugPanel result={state.scoringV2Result} />
      )}
      {/* Issue #886: 工程ごとの秒数（Preview／DEV の `?debug=1` のときだけ）。失敗した焼きの結果にも出る。 */}
      {(state.phase === "RESULT" || state.phase === "DISCOVERED") && (
        <StepTimingDebugPanel
          rows={stepTimingRows(state.cookingProfile.steps, state.cookingTiming?.perStepElapsedMs)}
          prepareTotalMs={state.cookingTiming?.completedMs ?? null}
        />
      )}
      {/* 上級注文 1.0 PR-5（§6.5-3）: stats の一覧（Preview／DEV の `?debug=1` のときだけ。フラグ OFF では `advancedOrders` が無く何も出ない）。 */}
      {isFreeResultScreen && <AdvancedOrdersDebugPanel advancedOrders={state.advancedOrders} />}

      {/* Pizza Cutting 1.0 Phase 3 (design doc §18): CUT's own Preview-only debug panel,
          same gating condition/contract as ScoringV2DebugPanel above -- `evaluation` is `null`
          for every non-CUT recipe and any round that hasn't confirmed CUT yet, so this
          renders nothing then (CutDebugPanel.tsx's own guard). */}
      {(isFreeResultScreen || (state.phase === "RESULT" && isMissionPlaying)) && (
        <CutDebugPanel evaluation={state.cutState.evaluation} lines={state.cutState.lines} shape={state.pizza.doughShape} />
      )}

      {dinnerRun && !dinnerPlaying && dinnerUi && (
        <DinnerResultOverlay
          run={dinnerRun}
          titleJa={dinnerTitleJa}
          lastResult={dinnerSession?.lastResult ?? null}
          settlement={dinnerSession?.settlement}
          retryBlocked={dinnerUi.retryBlocked}
          onRetry={dinnerUi.onRetry}
          onHome={dinnerUi.onHome}
          onOpenShop={dinnerUi.onOpenShop}
        />
      )}

      {dinnerSession?.abandonRequested && dinnerPlaying && dinnerUi && (
        <DinnerAbandonDialog onContinue={dinnerUi.onContinue} onQuit={dinnerUi.onQuit} />
      )}

      {mission.mode === "RESULT" && (
        <MissionResultOverlay
          stats={deriveMissionResultStats(mission.serves)}
          averageQuality={averageQualityScore(mission.metrics)}
          bestQuality={mission.metrics.bestQualityScore}
          score={missionScore(mission.metrics)}
          isNewBest={missionScore(mission.metrics) > missionBestAtStartOfRun}
          pitzReward={calculateMissionReward(mission.metrics)}
          pitzBalance={state.pitzBalance}
          onRetry={onMissionStart}
          onExit={onMissionExitToFree}
          onShowRanking={onShowRanking}
          onGoHome={onGoHome}
          endedEarly={mission.endedEarly}
          retryBlocked={!canStartLunchRush(state)}
          materialUnlockNotice={buildMaterialUnlockNotice(state.missionMaterialUnlockIds)}
          descriptionReward={state.lastDescriptionReward}
        />
      )}
    </div>
      {/* Rendered beside (not inside) the inert game screen. */}
      {prepareNotebookVisible && researchResult && (
        <TrialNotebookSheet
          entries={notebookRows}
          backLabel={RESEARCH_UX_COPY.notebookBack}
          researchLabelJa={researchResult.label}
          researchBoard={researchBoard}
          onBack={() => {
            setPrepareNotebookOpen(false);
            queueMicrotask(() => prepareNotebookEntryRef.current?.focus());
          }}
        />
      )}
      {resultNotebookVisible && researchResult && (
        <TrialNotebookSheet
          entries={notebookRows}
          backLabel="結果にもどる"
          researchLabelJa={researchResult.label}
          researchBoard={researchBoard}
          onBack={() => {
            setResultNotebookOpen(false);
            requestAnimationFrame(() => resultNotebookEntryRef.current?.focus());
          }}
        />
      )}

      {targetPickerVisible && menuDevTarget && onSelectResearchTarget && (
        <ResearchTargetPicker
          view={menuDevTarget}
          mandatory={menuDevTarget.requiresSelection}
          onSelectTarget={(recipeId) => {
            setTargetPickerOpen(false);
            onSelectResearchTarget(recipeId);
          }}
          onGoHome={() => {
            setTargetPickerOpen(false);
            onGoHome();
          }}
          onOpenShop={
            onOpenShop
              ? () => {
                  setTargetPickerOpen(false);
                  onOpenShop();
                }
              : undefined
          }
          onClose={() => setTargetPickerOpen(false)}
        />
      )}
    </>
  );
}
