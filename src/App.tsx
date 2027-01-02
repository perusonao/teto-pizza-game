import { regularsRequestPresetFromLocation } from "./preview/regularsPreview";
import { advancedOrderPresetKindFromLocation } from "./preview/advancedOrdersPreview";
import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from "react";
import { HomeScreen } from "./screens/HomeScreen";
import { HomeTabBar, type HomeTabBarTab } from "./screens/HomeTabBar";
import { dexDiscoveredCount, menuCountableDex } from "./state/recipeChapters";
import {
  buildHistoryState,
  parseHistoryState,
  shopBackLabelFor,
  snapshotsEqual,
  type AppScreen,
  type GlobalOverlay,
  type HomeTab,
  isHomeTab,
  type NavSnapshot,
  type ShopReturnTarget,
  type SubView,
  type TetoHistoryState,
} from "./state/appNavigation";
import { PizzaSelectScreen } from "./screens/PizzaSelectScreen";
import { OrderBoardScreen } from "./screens/OrderBoardScreen";
import { RegularsBookScreen } from "./screens/RegularsBookScreen";
import { isOrderBoardUnlocked, orderFeasibility } from "./state/orderBoard";
import {
  STARTER_REFILL_INTERVAL_HOURS,
  starterRefillWaitView,
  starterStockMapOf,
} from "./state/starterPantry";
import { DinnerMissionScreen } from "./screens/DinnerMissionScreen";
import { LunchRushScreen } from "./screens/LunchRushScreen";
import { PreviewBadge } from "./components/PreviewBadge";
import { CookPrepHvStarter } from "./preview/CookPrepHvStarter";
import { CookSearHvStarter } from "./preview/CookSearHvStarter";
import { GameScreen } from "./screens/GameScreen";
import { DexOverlay } from "./components/DexOverlay";
import { ShopOverlay } from "./components/ShopOverlay";
import type { MarketCart } from "./logic/marketCart";
import { MenuSlotScreen, SupplySlotScreen } from "./components/ShopSlotScreens";
import { boardMenuSelection, recipesLeftOutOfMenu, shopSlotView, supplyRestriction } from "./state/shopSlots";
import { InventoryOverlay } from "./components/InventoryOverlay";
import { SettingsOverlay } from "./components/SettingsOverlay";
import type { ImportSaveOutcome } from "./components/SaveTransferSection";
import { importSave } from "./state/saveExport";
import { confirmSaveDurable } from "./state/saveDurability";
import { ChangelogOverlay } from "./components/ChangelogOverlay";
import { WeeklyRankingOverlay } from "./components/WeeklyRankingOverlay";
import { WeeklyRewardDialog } from "./components/WeeklyRewardDialog";
import { useWeeklyRewardClaim } from "./state/useWeeklyRewardClaim";
import { LeaveHomeConfirmDialog } from "./components/LeaveHomeConfirmDialog";
import { getReferencePizza } from "./data/referencePizza";
import { computeSauceMetrics, emptySauceMetrics } from "./logic/sauceField";
import { scorePiecesAgainstReference, scoreSauceAgainstReference } from "./logic/referenceScoring";
import { resolvePieceDropForPan } from "./logic/pan/panPlacement";
import { effectivePanShape } from "./logic/pan/effectivePan";
import type { DoughPoint } from "./logic/pizzaCoordinates";
import type { SquareDough } from "./logic/pan/squareDough";
import type { PanChoice } from "./state/panSelection";
import type { DoughKind } from "./logic/dough/doughKind";
import { doughChipOtherLabel } from "./logic/techniques/doughSwitch";
import { DOUGH_CHIP_OTHER_JA } from "./components/DoughKindSwitch";
import type { CutLine } from "./logic/cut/types";
import type { SauceDeposit } from "./state/pizzaState";
import { liveSauceDeposits } from "./state/sauceLedger";
import { getRecipe, type Recipe, type RecipeId } from "./data/recipes";
import { remainingTargetIds } from "./mission/dinner/dinnerRun";
import { findInitialIngredientIdForStep } from "./logic/sauceSelectionGate";
import { getIngredient, STARTER_INGREDIENT_IDS, type Ingredient, type IngredientCategory } from "./data/ingredients";
import { isDoughShapeComplete, type DoughShape } from "./logic/doughShape";
import { doughSizeStatus } from "./logic/doughFeedback";
import { COMPLETE_SIZE as DOUGH2_COMPLETE_SIZE } from "./logic/dough2/dough2Params";
import { isAnyCookingTimingPauseReasonActive } from "./logic/cookingTiming";
import {
  gameReducer,
  type GameAction,
  type GameState,
  type MakingStep,
  type MenuEntryNotice,
} from "./state/gameReducer";
import { remainingStock } from "./state/inventory";
import {
  journalToSettleOnLeave,
  progressionSnapshotOf,
  runAcknowledgeSettled,
  runBake,
  runDinnerClear,
  runHomeMenuSettlement,
  runLeaveRound,
  runPostBakeStep,
  type DinnerClearAction,
} from "./state/roundCommit";
import { buildStartup } from "./state/startup";
import type { PendingRound } from "./state/pendingRound";
import {
  describeHeldDiscardDialog,
  describeHeldDiscardDone,
  describeHeldDiscardFailure,
  describeHeldRound,
  describeRoundSaveFailure,
  describeSettledRound,
  type HeldDiscardDialogCopy,
  type RoundNoticeCopy,
} from "./state/roundNoticeCopy";
import { discardHeldJournal, inspectHeldJournal, type HeldJournalInspection } from "./state/heldJournalDiscard";
import { HeldJournalDiscardDialog, HeldRoundNotice, RoundSaveFailureNotice, SettledRoundNotice } from "./components/RoundSaveNotices";
import { homeDiscoveryRoute, isHintSheetVisible, isValidResearchTarget } from "./state/discoveryHint";
import {
  loadMissionBest,
  persistProgress,
  persistMissionBest,
  reconcileIdenticalProgress,
  resetSaveResult,
  getDefaultStorage,
  SAVE_STORAGE_KEY,
  type CommitResult,
  type SaveWriteBlock,
  type ResetSaveResult,
} from "./state/persistence";
import { activeProgressionModel } from "./logic/progression/progressionModel";
import { shopReputationStatus } from "./logic/progression/shopStatus";
import { stageCapOf, stageShopOf } from "./state/shopStage";
import { completeReputationTable } from "./logic/progression/progressionModel";
import { regularsBookView } from "./state/regularsBook";
import { chapterForReputation } from "./logic/progression/shopProgression";
import { rankUpStatusOf } from "./state/rankUpState";
import { homeRankUpView, orderBoardRankUpView, type HomeRankUpView } from "./state/rankUpView";
import { runShopExpansion } from "./state/shopExpansionCommit";
import { stageOpeningView } from "./logic/progression/shopStageView";
import { ShopPromotionConfirmDialog, ShopPromotionDialog } from "./components/ShopPromotionDialogs";
import { PurchaseSheet } from "./components/PurchaseSheet";
import { activePurchaseStore } from "./state/purchase/activeStore";
import { currentFullGameAccess, refreshFullGameAccess } from "./state/purchase/fullGameAccess";
import { duePurchaseAutoPrompt, purchaseWaitingCount, rankUpNeedsFullGame, type PurchaseAutoPrompt } from "./state/purchase/purchaseView";
import { markPurchasePromptsShown, readShownPurchasePrompts } from "./state/purchase/purchasePrompts";
import { isPurchaseEnabled } from "./state/purchaseFlag";
import { researchPointBalanceOf } from "./logic/progression/shopProgress";
import { shopHintBoardFor } from "./state/shopHintState";
import { techniqueDexViews } from "./logic/techniques/dexView";
import { inspectSaveHealth, type SaveHealth } from "./state/saveHealth";
import { checkSaveSession } from "./state/saveSession";
import { beginSaveAttempt, recordSaveAttempt } from "./state/saveDiagnostics";
import { SaveNoticeBanner } from "./components/SaveNoticeBanner";
import { preloadBakeAssets } from "./logic/bakeAssetPreload";
import { acknowledgeQuarantine, discardQuarantine } from "./state/saveQuarantine";
import { ensureAnonymousUser, isFirebaseAvailable, submitLunchRushScore } from "./firebase";
import {
  DEFAULT_MISSION_CONFIG,
  LUNCH_RUSH_MISSION_ID,
  canStartLunchRush,
  cookableMissionRecipeIds,
  isMissionExpired,
  missionRunReducer,
  INITIAL_MISSION_STATE,
  type MissionConfig,
} from "./mission/lunchRush";
import { missionScore } from "./logic/missionScoring";
import { calculateMissionReward } from "./logic/economy";
import { canStartGuidedRound, isRecipeCookable } from "./state/recipeDiscoveryState";
import { useDinnerRuntime } from "./state/useDinnerRuntime";
import { isDinnerRound } from "./state/roundKind";
import { resolveDinnerDurationMs, resolveDinnerMinimumStars } from "./state/dinnerView";
import { dinnerMenuMembership } from "./state/dinnerProgression";
import {
  getDinnerMission,
  type DinnerMissionDefinition,
} from "./mission/dinner/dinnerMission";
import { dinnerStartBlock } from "./mission/dinner/dinnerRun";
import type { QualityStars } from "./logic/scoring";
import { runtimeCatalog } from "./logic/catalog/catalogSource";
import { DEFAULT_HAND_CAPACITY_CANDIDATE } from "./logic/catalog/handPolicy";
import { emptyHandSession, type HandSession } from "./logic/catalog/handSession";
import { familyFirstPageIds } from "./logic/trayFamilyFilter";
import type { FamilyFilter } from "./data/ingredientShelf";
import { handTrayTransition, resolveTrayHandIds, type TrayHandInput } from "./logic/catalog/handTray";
import "./App.css";

/** LC-R5-d: the catalog descriptors the dormant tray hand reads (ids / category / order only). */
const HAND_CATALOG = runtimeCatalog();

const MISSION_TICK_MS = 250;

/**
 * Production always runs the canonical 180s Lunch Rush duration. The only way to shorten it
 * is a `?missionDuration=` URL param gated behind `import.meta.env.DEV` -- Vite statically
 * replaces that check with `false` in a production build, so this whole branch (and the
 * shortened-duration code path) is dead-code-eliminated from what ships; it exists purely so
 * manual browser verification (Playwright, real device) doesn't have to sit through a real
 * 3-minute run. This is not a debug UI -- there is no on-screen control, only a URL param.
 */
function resolveMissionConfig(): MissionConfig {
  if (import.meta.env.DEV) {
    const override = Number(new URLSearchParams(window.location.search).get("missionDuration"));
    if (Number.isFinite(override) && override > 0) {
      return { durationSeconds: override };
    }
  }
  return DEFAULT_MISSION_CONFIG;
}

/** DEV and Preview builds only (Vite replaces both env checks statically, so production has none). */
const DINNER_PREVIEW_ALLOWED = Boolean(import.meta.env.DEV || import.meta.env.VITE_PREVIEW_MODE);

/**
 * Dinner Mission DM-3 (OD-DM3-1): a Dinner mission has no time limit until DM-5, so production
 * never starts one (START shows 「制限時間を調整中」). DEV and Preview builds may pass
 * `?dinnerDuration=<seconds>` for Human Verification; production passes `""`, so no provisional
 * duration exists in what ships.
 */
function dinnerDurationFor(mission: DinnerMissionDefinition): number | null {
  return resolveDinnerDurationMs(
    mission,
    DINNER_PREVIEW_ALLOWED ? window.location.search : "",
  );
}

/**
 * DM-3R-2 (OD-R2): the quality gate S -- the mission's own value once DM-5 sets one; until then
 * DEV / Preview only use the explicit placeholder or `?dinnerMinStars=<1..5>`, and production has
 * none (so START stays unavailable, like the duration above).
 */
function dinnerMinimumStarsFor(mission: DinnerMissionDefinition): QualityStars | null {
  return resolveDinnerMinimumStars(
    mission,
    DINNER_PREVIEW_ALLOWED ? window.location.search : "",
    DINNER_PREVIEW_ALLOWED,
  );
}

/** Issue #32 Phase 2: `activeCategory` is a *view* of the reducer's own `state.makingStep`,
 *  never the other way around -- the tray always shows the category for whichever making
 *  step is currently open (App.tsx no longer owns an independent, freely-switchable
 *  category selection). Issue #33 D1: DOUGH has no tray/`IngredientCategory` of its own --
 *  IngredientTray is hidden entirely while `makingStep === "DOUGH"` (see GameScreen.tsx), so
 *  this value is never actually rendered for it; "sauce" is a harmless placeholder purely to
 *  keep this a total function without inventing a new `IngredientCategory`/widening that
 *  shared type (Issue #33 D1 Risk 1: keep `IngredientCategory` untouched).
 *
 *  Recipe Cooking Steps 1.0 Phase 1A (docs/design/TETO_RECIPE-COOKING-STEPS_1.0.md §8): `default`
 *  covers the five widened `MakingStep` values (CUT/FOLD/SEAL/EDGE_FILL/FINISH) with the same
 *  harmless "topping" placeholder DOUGH already used above -- no `CookingProfile` for any of the
 *  15 shipped recipes ever produces one of these, and `IngredientTray` (the only consumer of
 *  `activeCategory`) is hidden outside PREPARE, so this is exactly as unreachable as DOUGH's own
 *  placeholder was before this phase, kept a total function ahead of each step's own UI. */
function makingStepToCategory(step: MakingStep): IngredientCategory {
  switch (step) {
    case "DOUGH":
      return "sauce";
    case "SAUCE":
      return "sauce";
    case "CHEESE":
      return "cheese";
    case "TOPPING":
      return "topping";
    default:
      return "topping";
  }
}

function findInitialIngredientId(
  state: Pick<GameState, "makingStep" | "roundKind" | "recipe" | "dinner" | "ownedIngredientIds">,
): string | null {
  const dinnerTargetRecipes = state.dinner?.run
    ? remainingTargetIds(state.dinner.run)
        .map((id) => getRecipe(id as RecipeId))
        .filter((r): r is Recipe => r !== undefined)
    : undefined;
  return findInitialIngredientIdForStep({
    makingStep: state.makingStep,
    roundKind: state.roundKind,
    recipe: state.recipe,
    dinnerTargetRecipes,
    ownedIngredientIds: state.ownedIngredientIds,
  });
}

function newRoundId(now: number): string {
  return `r${now.toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

function App() {
  // The round in progress never persists (ORDER/PREPARE/BAKE/RESULT always start fresh), but
  // Dex BEST/timesMade, owned ingredients, and Pitz balance do -- load them once on mount and
  // hydrate the initial state with them.
  const [startup] = useState(buildStartup);
  const [state, dispatch] = useReducer(gameReducer, startup.state);
  // 常連 1.0 PR-5（§6.6-5）: Preview／DEV の `?regularsPreview=on&regularsRequest=now`。注文ボードができたら 1 回だけ、ボードの 1 枚を
  // いま出せる常連のリクエストにする。本番ビルドでは `regularsRequestPresetFromLocation()` が静的に false（この分岐ごと除去される）。
  const regularsRequestPresetDoneRef = useRef(false);
  useEffect(() => {
    if (!(import.meta.env.DEV || import.meta.env.VITE_PREVIEW_MODE)) return;
    if (regularsRequestPresetDoneRef.current || !state.orderBoard || !state.regulars) return;
    regularsRequestPresetDoneRef.current = true;
    if (regularsRequestPresetFromLocation()) dispatch({ type: "PRESET_REGULAR_REQUEST" });
  }, [state.orderBoard, state.regulars]);
  // 上級注文 1.0 PR-5（§6.5-6）: Preview／DEV の `?advancedOrdersPreview=on&advancedOrder=memory|bake`。注文ボードができたら 1 回だけ、
  // ボードの注文 1 枚をその種類の上級にする。本番ビルドでは `advancedOrderPresetKindFromLocation()` が静的に null（この分岐ごと除去される）。
  const advancedPresetDoneRef = useRef(false);
  useEffect(() => {
    if (!(import.meta.env.DEV || import.meta.env.VITE_PREVIEW_MODE)) return;
    if (advancedPresetDoneRef.current || !state.orderBoard || !state.advancedOrders) return;
    const kind = advancedOrderPresetKindFromLocation();
    advancedPresetDoneRef.current = true;
    if (kind) dispatch({ type: "PRESET_ADVANCED_ORDER", kind });
  }, [state.orderBoard, state.advancedOrders]);
  // R8 (#617): the round journal's notices. `settledRound` = a round completed for the player, held until they confirm it.
  const [settledRound, setSettledRound] = useState<PendingRound | null>(startup.settled);
  // P1-1 (#664): the kept journal's reason; becomes null only when the player discards it (./state/heldJournalDiscard.ts).
  const [heldRoundReason, setHeldRoundReason] = useState(startup.held);
  const [heldDiscard, setHeldDiscard] = useState<{
    inspection: HeldJournalInspection;
    copy: HeldDiscardDialogCopy;
    busy: boolean;
    failure: RoundNoticeCopy | null;
  } | null>(null);
  const [heldDiscardDone, setHeldDiscardDone] = useState(false);
  // R8: why the last round commit did not go through (the game did not move on); shown on GAME and HOME until dismissed or retried.
  const [roundSaveFailure, setRoundSaveFailure] = useState<RoundNoticeCopy | null>(null);
  // #1002 PR-C (design §6.3): the promotion's confirm dialog (busy while the verified commit runs: no double tap).
  const [rankUpConfirm, setRankUpConfirm] = useState<{ targetRank: number; fee: number; busy: boolean } | null>(null);
  // 本編購入 1.0 PR-4: 「本編を持っているか」（購入・復元で読み直す）と、購入画面（自動表示なら、その種類）。
  const purchaseEnabled = isPurchaseEnabled();
  const [fullGameAccess, setFullGameAccess] = useState(() => currentFullGameAccess());
  const [purchaseSheet, setPurchaseSheet] = useState<{ auto: PurchaseAutoPrompt | null } | null>(null);
  // The state a bake or Dinner clear last committed for, so a double tap commits and dispatches once.
  const bakeCommittedForRef = useRef<GameState | null>(null);
  // Dinner Mission DM-2 / DM-3R-2 (Issues #239, #250): the Dinner run's clock, START and HOME exit;
  // the run itself lives in `state.dinner` (./state/gameReducer.ts).
  const dinnerRuntime = useDinnerRuntime(state, dispatch);
  // HOME is always the first screen shown (Issue #24 requirement) regardless of what round
  // hydration produced -- a resumed ORDER-phase round from a prior session is simply what
  // GAME shows once the player taps into it from HOME.
  const [screen, setScreen] = useState<AppScreen>("HOME");
  const [homeMenuNotice, setHomeMenuNotice] = useState<MenuEntryNotice | null>(null);
  // P1-b (Q-2c / Q-12): once-only notice for existing saves on first load after `SHOP_SCALE_ENABLED` turns ON (always false when OFF).
  const [starterInitialGrantNotice, setStarterInitialGrantNotice] = useState(startup.starterInitialGrantNotice);
  const [starterClockNow, setStarterClockNow] = useState(() => Date.now());
  // Progression 2.0 Phase 3-3 (Issue #198): true once the player has discovered any recipe at
  // all -- gates Lunch Rush (HOME's own button + handleStartLunchRush below) until the player's
  // first discovery. Derived, never independently stored, same discipline as `activeCategory`.
  // B案 Phase 2a: under the shop model (Preview only) the gate is "the menu has a recipe" (the first menu, Q2); the legacy
  // expression is unchanged.
  const hasAnyDiscovery = activeProgressionModel().menuRecipeIds(state).length > 0;
  // Phase 4 UI P5 (Owner 2026-12-01): the Dex's practice link waits for the first developed menu (the HOME 「メニュー n/60」 count,
  // not the starting margherita guidance that `hasAnyDiscovery` already counts under the shop model).
  const hasDevelopedMenu = dexDiscoveredCount(menuCountableDex(state.dex, stageShopOf(state))) > 0;
  const orderStarterStock = state.shopScaleEnabled ? starterStockMapOf(state.shopGrowth) : undefined;
  // 店の規模 P3: 枠（OFF では `null`）。`slotEditor` はいつでもの編集（Q-9d）で開いている画面。
  const menuSlotView = shopSlotView("menu", state);
  const supplySlotView = shopSlotView("supply", state);
  const supplyLimit = supplyRestriction(state);
  // #973: the Dex's stage tab, kept while the player is away in the Shop (the Dex unmounts there).
  const [dexChapter, setDexChapter] = useState<number | null>(null);
  // #257: the Dinner Mission detail being read, kept while the player is away in the Shop.
  const [dinnerDetailId, setDinnerDetailId] = useState<string | null>(null);
  const [slotEditor, setSlotEditor] = useState<"menu" | "supply" | null>(null);
  // 画面を移ったら編集は閉じる（ブラウザの戻るで離れたあと、勝手に開き直さない）。
  // #1221: the Shop unmounts while the supply-slot editor is up; its cart is carried across.
  const [shopCartDraft, setShopCartDraft] = useState<MarketCart | null>(null);
  const [slotEditorScreen, setSlotEditorScreen] = useState(screen);
  if (slotEditorScreen !== screen) {
    setSlotEditorScreen(screen);
    setSlotEditor(null);
    setShopCartDraft(null);
  }
  // #1221: the 常連帳 opened from the order board (lifted here so the browser history knows it).
  const [orderBookOpen, setOrderBookOpen] = useState(false);
  const orderBoardInputs = {
    ...state,
    ...(orderStarterStock === undefined ? {} : { starterStock: orderStarterStock }),
    ...(supplyLimit === null ? {} : { supplyIngredientIds: supplyLimit }),
  };
  const dinnerInputs = {
    dex: state.dex,
    ownedIngredientIds: state.ownedIngredientIds,
    inventory: state.inventory,
    isOnMenu: dinnerMenuMembership(state),
    ...(orderStarterStock !== undefined ? { starterStock: orderStarterStock } : {}),
  };
  // Issue #212 (OD-2): Lunch Rush also needs at least one discovered recipe that is cookable with
  // the stock on hand -- otherwise every order would be short. Derived, like `hasAnyDiscovery`.
  const lunchRushCookable = canStartLunchRush(state);
  // Issue #32 Phase 2: derived, never independently set -- see makingStepToCategory's doc
  // comment above.
  const activeCategory = makingStepToCategory(state.makingStep);
  // Issue #33 D1: a fresh round now starts at DOUGH, which has no tray/selectable ingredient
  // at all -- nothing is pre-selected here any more. SAUCE's own "start with the recipe's
  // primary sauce already picked" behavior (unchanged) now fires from the `lastMakingStep`
  // sync below, the moment the round actually reaches SAUCE, instead of at round start.
  const [selectedIngredientId, setSelectedIngredientId] = useState<string | null>(null);
  // Large Catalog UX LC-R5-c (OD-R5-9): the hand pins are App-level and session-only. Unlike the selection above
  // they are NOT reset on a round change, a making-step change, HOME, a FREE restart or a Dinner run; a reload /
  // app restart (and so Full Game Reset, which reloads) starts empty. Never saved, never in GameState. The only
  // writer was the pantry's pin editing, which is gone with the pantry (All-Owned Cooking Tray): the pins stay empty.
  const [handSession] = useState<HandSession>(emptyHandSession);
  const [globalOverlay, setGlobalOverlay] = useState<GlobalOverlay>(null);
  // Issue #939: in-app confirmation modal for leaving an in-progress round via 🏠ホーム
  // (replaces browser-native window.confirm). Holds the open timestamp for Issue #453's CUT span exclusion.
  const [leaveHomeConfirm, setLeaveHomeConfirm] = useState<{ openedAt: number } | null>(null);
  // Issue #1038: in shop mode, tracks where the full-screen Shop should return when opened from a sub-screen (Order Board, Dex, etc.).
  const [shopReturnTarget, setShopReturnTarget] = useState<ShopReturnTarget | null>(null);
  // 注文ボードの「お店で買う」: the order's missing materials, highlighted in the Shop (cleared on every other entry).
  const [shopHighlightIds, setShopHighlightIds] = useState<readonly string[]>([]);
  // Issue #1038: browser History API synchronization refs (no URL rewrite; natural Back / iPhone swipe-back).
  const historySeqRef = useRef(0);
  const currentHistoryRef = useRef<TetoHistoryState>(buildHistoryState(0, null, { screen: "HOME", overlay: null }));
  const pendingProgrammaticBackRef = useRef(0);
  const isDexOpen = globalOverlay === "DEX";
  const isShopOpen = globalOverlay === "SHOP";
  const isInventoryOpen = globalOverlay === "INVENTORY";
  const isSettingsOpen = globalOverlay === "SETTINGS";
  // 更新情報 overlay (legacy mode only; shop mode uses screen === "CHANGELOG"): session-only state, nothing persisted.
  const isChangelogOpen = globalOverlay === "CHANGELOG";
  const isRankingOpen = globalOverlay === "RANKING";
  // Phase 4A-1A (Post-Codex-Fix) MUST FIX 1/9: opening the Reference ("見本") popover must
  // abort any in-progress tomato-sauce dispense session, exactly like BAKE does -- lifted
  // here (rather than left as ReferencePreview's own local state) so `interactive` below can
  // fold it in, reusing PizzaStage's existing "interactive went false -> abort" effect
  // instead of adding a second, parallel abort mechanism.
  const [isReferencePopoverOpen, setReferencePopoverOpen] = useState(false);
  // Research UX Phase 1: GameScreen's PREPARE 試作ノート sheet is UI-local; this only relays "is it open" so reading it never
  // costs cooking time (same as the Hint sheet, OD-HINT-8). Nothing is stored or dispatched from it.
  const [isPrepareNotebookOpen, setPrepareNotebookOpen] = useState(false);
  // Issue #967 + #900: relays whether GameScreen's ResearchTargetPicker modal is open so cooking time stays paused.
  const [isTargetPickerOpen, setTargetPickerOpen] = useState(false);
  // Phase 4A-1A (Post-Codex-Fix) MUST FIX 7 -- Cancel Transaction: the current in-progress
  // dispense session's not-yet-committed deposits, mirrored up from PizzaStage purely so
  // Prototype Metrics can show live numbers while holding -- see handleDispenseProgress/
  // handleDispenseCommit below. Declared here (not lower, near those handlers) so the
  // lastRoundKey reset block just below can safely clear it.
  const [pendingSauceDeposits, setPendingSauceDeposits] = useState<SauceDeposit[]>([]);
  // Issue #33 D1: mirrors `pendingSauceDeposits` exactly -- the current in-progress DOUGH
  // gesture's uncommitted shape, mirrored up from PizzaStage purely so the DOUGH step's CTA
  // can react to the size-completion threshold live, while dragging, without canonical game
  // state ever seeing an uncommitted gesture. `null` whenever no DOUGH gesture is active.
  const [pendingDoughShape, setPendingDoughShape] = useState<DoughShape | null>(null);
  const [liveBake, setLiveBake] = useState(0);
  const bakeFrameSkip = useRef(0);
  const pizzaDropTargetRef = useRef<HTMLDivElement | null>(null);

  const handleDoughElementChange = useCallback((element: HTMLDivElement | null) => {
    pizzaDropTargetRef.current = element;
  }, []);

  // Square-Pan Dough D2-a2 (#537): the finger-to-dough step follows the round's pan; a round pizza resolves with `resolvePieceDrop` itself.
  const dropPan = effectivePanShape(state.recipe, state.pizza);
  const resolvePhysicalDrop = useCallback((clientX: number, clientY: number) => {
    const element = pizzaDropTargetRef.current;
    return element ? resolvePieceDropForPan(dropPan, clientX, clientY, element.getBoundingClientRect()) : null;
  }, [dropPan]);

  // Every new order should start the player off with the recipe's own sauce selected,
  // so a fresh order never opens on a sauce that belongs to a different recipe.
  // Dinner Mission DM-3R-2: every Dinner pizza shares the one recipe-free order id, so the round key
  // also carries the run (`startedAt`) and the per-run round counter -- each next pizza (and a
  // retried run) is a fresh round with no stale 見本 popover, selection or gesture.
  const roundKey = state.dinner
    ? `${state.order.id}|dinner:${state.dinner.run.clock.startedAt}:${state.dinner.roundSeq}`
    : state.order.id;
  const [lastRoundKey, setLastRoundKey] = useState(roundKey);
  if (lastRoundKey !== roundKey) {
    setLastRoundKey(roundKey);
    // Issue #33 D1: a fresh round starts at DOUGH, not SAUCE -- nothing selectable yet (see
    // `selectedIngredientId`'s own declaration above).
    setSelectedIngredientId(null);
    // A leftover-open Reference popover from the previous round must never carry over --
    // it would otherwise hold `interactive` false on the fresh round for no visible reason.
    setReferencePopoverOpen(false);
    // Defensive: a fresh round's pizza is always empty, so any uncommitted dispense preview
    // from the previous round (which should already be [] by the time a round can end) must
    // never bleed into the new one's Prototype Metrics.
    setPendingSauceDeposits([]);
    setPendingDoughShape(null);
  }

  // Issue #32 Phase 2 / Issue #33 D1: a making-step confirmation (or a RESET_PIZZA, which
  // returns `makingStep` to "DOUGH") never carries the previous step's selection forward --
  // the tray only ever offers the new step's own category, so a stale selection would
  // otherwise sit unusable (or, worse, silently no-op the next tap since the reducer rejects
  // it) until the player explicitly picks something new from the tray. DOUGH/CHEESE/TOPPING
  // all start with nothing selected (tap-to-pick, unchanged); SAUCE is the one step that
  // starts with the recipe's own primary sauce already picked for the player -- previously
  // this ran once, at round start, back when SAUCE was itself the first step; now it fires
  // here instead, the moment the round actually reaches SAUCE (round start or a same-round
  // DOUGH -> SAUCE confirm alike). `lastRoundKey`'s own sync above already handles a brand new
  // round's own reset, so this only fires for a same-round step change.
  const [lastMakingStep, setLastMakingStep] = useState(state.makingStep);
  if (lastMakingStep !== state.makingStep) {
    setLastMakingStep(state.makingStep);
    if (lastRoundKey === roundKey) {
      setSelectedIngredientId(findInitialIngredientId(state));
    }
  }

  // Large Catalog UX LC-R5-d (DORMANT): the hand as the Builder tray shows it. `resolveTrayHandIds` is `null` while
  // `HAND_ENFORCEMENT_ENABLED` is false (and for every non-FREE round, DOUGH, and an inactive hand), so in production
  // the tray keeps its current list and nothing below runs or writes state. When the hand is on, an ACTUAL change of
  // the catalog-ordered list (a priority-only reorder is not one) sends the tray to page 0 (the tray does that in its
  // own render) and keeps `selectedIngredientId` only if it is on the new page 0 (#197 / OD-R5d-1). Derived during
  // render like `lastRoundKey` / `lastMakingStep` above: no effect, no stale frame, no double clear. A different key
  // (round or step change) is not a hand change: the resets above already own that.
  const trayCategory =
    state.phase === "PREPARE" && (state.makingStep === "SAUCE" || state.makingStep === "CHEESE" || state.makingStep === "TOPPING")
      ? activeCategory
      : null;
  const trayHandInput: TrayHandInput = {
    round: state,
    category: trayCategory,
    catalog: HAND_CATALOG,
    ownership: {
      ownedIds: state.ownedIngredientIds,
      stock: (id) => {
        const ingredient = getIngredient(id);
        return ingredient ? remainingStock(ingredient, state.inventory) : 0;
      },
    },
    session: handSession,
    placedIds: [...new Set([...state.pizza.sauceIds, ...state.pizza.toppings.map((t) => t.ingredientId)])],
    starterIds: STARTER_INGREDIENT_IDS,
    candidateCapacity: DEFAULT_HAND_CAPACITY_CANDIDATE,
  };
  const trayHandIds = resolveTrayHandIds(trayHandInput);
  // Issue #396: the tray publishes its current family filter here (display state stays in the tray; nothing is lifted).
  const trayFamilyRef = useRef<FamilyFilter>("all");
  const trayHandKey = `${roundKey}|${activeCategory}`;
  const [trayHandTrack, setTrayHandTrack] = useState<{ key: string; ids: readonly string[] } | null>(null);
  if (trayHandIds === null) {
    if (trayHandTrack !== null) setTrayHandTrack(null);
  } else if (trayHandTrack === null || trayHandTrack.key !== trayHandKey || trayHandTrack.ids.join("|") !== trayHandIds.join("|")) {
    setTrayHandTrack({ key: trayHandKey, ids: trayHandIds });
    if (trayHandTrack !== null && trayHandTrack.key === trayHandKey) {
      const next = handTrayTransition({ before: trayHandTrack.ids, after: trayHandIds, selectedIngredientId });
      // Issue #396: with a tray family filter, page 1 is the FILTERED first page, so a selection the unfiltered rule
      // drops is still kept when it is on the page the player sees. Only ever keeps more (a filtered position is never
      // later than the unfiltered one); a selection that left the hand or the filtered page is cleared as before.
      const keep =
        next.selectedIngredientId === null &&
        selectedIngredientId !== null &&
        familyFirstPageIds(trayHandIds, trayFamilyRef.current).includes(selectedIngredientId);
      const nextSelected = keep ? selectedIngredientId : next.selectedIngredientId;
      if (nextSelected !== selectedIngredientId) setSelectedIngredientId(nextSelected);
    }
  }
  const trayHand = {
    ids: trayHandIds,
  };

  const [lastPhase, setLastPhase] = useState(state.phase);
  if (lastPhase !== state.phase) {
    setLastPhase(state.phase);
    if (state.phase === "BAKE") {
      setLiveBake(0);
    }
  }

  // Save Protection PR-2 (#560): what HOME / Settings tell the player about the save. `lastWriteBlockRef` is the reason
  // the most recent write was refused (null = it went through); the rest is read back from storage, so the notice is
  // never a guess. Re-inspected after every save attempt and after an acknowledge / discard; an unchanged result does not
  // re-render.
  const lastWriteBlockRef = useRef<SaveWriteBlock | null>(null);
  const [saveHealth, setSaveHealth] = useState<SaveHealth>(() => inspectSaveHealth(getDefaultStorage(), null));
  const refreshSaveHealth = useCallback(() => {
    const next = inspectSaveHealth(getDefaultStorage(), lastWriteBlockRef.current);
    setSaveHealth((current) => (JSON.stringify(current) === JSON.stringify(next) ? current : next));
  }, []);

  // Issue #1091 (#1089 案A): another tab changed (or removed) the save. The write gate already refuses this page's next write
  // (`checkSaveSession` -> `stale-save`), but the page would only find out at that write -- e.g. the bake commit, mid-round. The
  // browser's `storage` event (fired for OTHER documents' writes only, never for this page's own) lets the existing stale-save
  // notice show right away. The decision stays the gate's: only a change the session itself rejects is reported (the same text
  // written back, or another key, is not). Nothing is written here.
  const [saveChangedElsewhere, setSaveChangedElsewhere] = useState(false);
  const latestSaveContextRef = useRef({ state, settledRound });
  useEffect(() => {
    latestSaveContextRef.current = { state, settledRound };
  });
  useEffect(() => {
    const storage = getDefaultStorage();
    if (!storage) return;
    const onStorage = (event: StorageEvent) => {
      if (event.storageArea !== storage) return;
      // `key === null`: the whole storage was cleared.
      if (event.key !== null && event.key !== SAVE_STORAGE_KEY) return;
      let raw: string | null;
      try {
        raw = storage.getItem(SAVE_STORAGE_KEY);
      } catch {
        return;
      }
      if (checkSaveSession(storage, raw) !== "stale-save") return;
      const ctx = latestSaveContextRef.current;
      // Issue #1100: if another tab wrote the exact bytes this session's own deterministic migration
      // (e.g. M2-2 startupShopGrowth) would write from the same base, advance expectedRaw without warning.
      const snapshot = progressionSnapshotOf(ctx.state, ctx.state.pendingRound ?? ctx.settledRound ?? undefined);
      if (reconcileIdenticalProgress(storage, snapshot, raw)) return;
      lastWriteBlockRef.current = "stale-save";
      setSaveChangedElsewhere(true);
      beginSaveAttempt();
      recordSaveAttempt({
        step: "storage-event",
        result: { status: "blocked", block: "stale-save" },
        roundId: ctx.state.pendingRound?.id ?? null,
        phase: ctx.state.phase,
      });
      refreshSaveHealth();
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [refreshSaveHealth]);

  // Fires whenever any of GameState's own persisted progression fields change (Dex BEST/
  // timesMade, Pitz balance, owned ingredients) -- the reducer itself stays pure, this is the
  // one place that saves them (Phase 3C-5's canonical `persistProgress`, see
  // src/state/persistence.ts). `missionBest` is a separate concern, saved by its own effect
  // below.
  useEffect(() => {
    // DM-4-3: a Dinner CLEAR changes `pitzBalance` and a record in the same reducer step, so they
    // arrive here together and are written in one save write. `requireDinnerRecords`: if a record
    // cannot be stored (its mission became blocked in storage underneath), nothing is written --
    // never the payout without its record.
    // R8: the round journal rides in the same write -- the active round's, or the `settled` one awaiting confirmation; never removed
    // from here (only a commit removes it). Lunch Rush stock not yet served is saved as it was before the bake (L-1).
    const persisted = persistProgress({
      ...progressionSnapshotOf(state, state.pendingRound ?? settledRound ?? undefined),
      requireDinnerRecords: true,
    });
    if (persisted.blocked) {
      lastWriteBlockRef.current = persisted.blocked;
      beginSaveAttempt();
      recordSaveAttempt({
        step: "auto-save",
        result: { status: "blocked", block: persisted.blocked },
        roundId: state.pendingRound?.id ?? null,
        phase: state.phase,
      });
    } else if (lastWriteBlockRef.current === "stale-save") {
      // Issue #1100: a no-op persistProgress skip does not run guardStoredRoot; keep an active
      // stale-save notice until storage actually matches this session again.
      const storage = getDefaultStorage();
      let stillStale = false;
      if (storage) {
        try {
          stillStale = checkSaveSession(storage, storage.getItem(SAVE_STORAGE_KEY)) === "stale-save";
        } catch {
          stillStale = true;
        }
      }
      if (!stillStale) {
        lastWriteBlockRef.current = null;
        setSaveChangedElsewhere(false);
      }
    } else {
      lastWriteBlockRef.current = null;
    }
    refreshSaveHealth();
    // Refused (nothing was written): reconcile memory with storage -- the missions become blocked,
    // an unsaved payout is reverted, and the next save (without those records) goes through.
    if (persisted.refusedDinnerMissionIds.length > 0) {
      dispatch({ type: "DINNER_RECORDS_REFUSED", missionIds: persisted.refusedDinnerMissionIds });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- fires off the saved fields only (listed below), not off every state change.
  }, [
    state.dex,
    state.pitzBalance,
    state.ownedIngredientIds,
    state.inventory,
    state.starterGrantClaimedRecipeIds,
    state.unlockedForShopIngredientIds,
    state.discoveryHintPurchases,
    state.discoveryHintFacts,
    state.researchExclusions,
    state.discoveredTechniqueIds,
    state.dinnerMissionRecordsState,
    state.shop,
    // M2-2: the shop growth records (served normal orders, Lunch Rush best) -- usually changed with the Pitz above anyway.
    state.shopGrowth,
    // Issue #1080 P2: the weekly-reward markers (saved with the Pitz they paid).
    state.weeklyRewards,
    // 常連 1.0 PR-2: the regulars (satisfaction, clocks, requests) -- changed by DECLINE_BOARD_ORDER without any other saved field.
    state.regulars,
    // 上級注文 1.0 PR-2: the advanced marks/counts -- changed by DOWNGRADE_ADVANCED_ORDER / the board refill without any other saved field.
    state.advancedOrders,
    // 注文ボード: saved so a reload restores the same board (no manual reroll).
    state.orderBoard,
    // 店の規模 P3: the menu / supply slot selections.
    state.shopSetup,
    state.unservedConsumption,
    state.pendingRound,
    settledRound,
    refreshSaveHealth,
  ]);

  useEffect(() => {
    if (screen !== "HOME") return;
    const step = runHomeMenuSettlement(state, state.pendingRound ?? settledRound ?? undefined);
    if (step.status === "ignored") return;
    lastWriteBlockRef.current = step.status === "refused" && step.commit.status === "blocked" ? step.commit.block : null;
    refreshSaveHealth();
    if (step.status === "committed") {
      for (const action of step.actions) dispatch(action);
      setHomeMenuNotice(step.notice);
    }
    // 本編購入 1.0 PR-4: 購入・復元のあとも（判明済みの第2章以降のレシピをメニューへ入れる）。
    // eslint-disable-next-line react-hooks/exhaustive-deps -- each arrival at HOME, including startup, after the save effect above.
  }, [screen, refreshSaveHealth, fullGameAccess]);

  // Issue #1080 P3 (R-7): the weekly ranking reward is asked for and shown only on a HOME with nothing else in the way -- no save /
  // round / menu notice, no discard dialog, no overlay on top. It never runs during play.
  const homeIsClear =
    screen === "HOME" &&
    globalOverlay === null &&
    !saveHealth.notice &&
    !homeMenuNotice &&
    !starterInitialGrantNotice &&
    !state.lastStarterRefillNotice &&
    !heldRoundReason &&
    !heldDiscard &&
    !heldDiscardDone &&
    !settledRound?.settled &&
    !roundSaveFailure &&
    !rankUpConfirm &&
    !state.lastShopExpansion &&
    !purchaseSheet;
  const weeklyReward = useWeeklyRewardClaim({ active: homeIsClear, state, dispatch });

  // P1-b (§4.13): check the 3-hour JST refill boundary on screen entry, foreground resume, and 30s tick while active.
  // Complete no-op while `SHOP_SCALE_ENABLED` is OFF.
  useEffect(() => {
    if (!state.shopScaleEnabled) return;
    const tick = () => {
      const now = Date.now();
      setStarterClockNow(now);
      if (screen === "HOME" || screen === "ORDER_BOARD" || screen === "SHOP") {
        dispatch({ type: "CHECK_STARTER_REFILL", now });
      }
    };
    tick();
    const timer = window.setInterval(tick, 30_000);
    const onVisibility = () => {
      if (document.visibilityState === "visible") tick();
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [state.shopScaleEnabled, screen]);

  // Firebase Ranking 1.0 Phase 1A (Issue #87): establishes an anonymous Firebase identity in
  // the background, ahead of Phase 1B's score-submission path actually needing one -- purely
  // fire-and-forget, no UI, no gameplay dependency. `isFirebaseAvailable()` is `false` for
  // every build without a Firebase config (all of local dev/CI/production today, until Manual
  // Setup happens -- see docs/design/TETO_FIREBASE-RANKING_SETUP.md), so this is a no-op then;
  // `ensureAnonymousUser()` itself never throws or rejects, so a network failure here can never
  // surface as an error to the player. Empty deps: runs once per mount, matching the "resolve
  // to a stable identity for the session" intent -- there is nothing to re-run on state change.
  useEffect(() => {
    if (!isFirebaseAvailable()) return;
    void ensureAnonymousUser();
  }, []);

  // Issue #1101: preload & decode BAKE screen image(s) (`teto.webp`) ahead of time so the first
  // order in shop mode does not fetch/decode during the 3-second bake window.
  useEffect(() => {
    preloadBakeAssets();
  }, []);

  // Cooking Time CT2: closes CT1's own deliberately-deferred gap -- the app being backgrounded
  // (iOS home-screen swipe / app switch, browser tab switch, alt-tab) must not silently keep
  // billing Cooking Time while the player isn't even looking at the screen. Tracks
  // `document.visibilitychange` and `window` `blur`/`focus` as two independent booleans (a
  // mobile Safari backgrounding fires both roughly together, a desktop alt-tab may fire only
  // `blur`) rather than one merged handler, so neither signal going stale on its own platform
  // can mask the other.
  const [isDocumentHidden, setDocumentHidden] = useState(() => document.hidden);
  const [isWindowBlurred, setWindowBlurred] = useState(false);
  useEffect(() => {
    const handleVisibilityChange = () => setDocumentHidden(document.hidden);
    const handleBlur = () => setWindowBlurred(true);
    const handleFocus = () => setWindowBlurred(false);
    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("blur", handleBlur);
    window.addEventListener("focus", handleFocus);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("blur", handleBlur);
      window.removeEventListener("focus", handleFocus);
    };
  }, []);

  // Cooking Time CT1/CT2: the pause boundary (see the Fresh Audit report's §2.2 and
  // gameReducer.ts's GameAction doc comment) -- CT1 covered `isReferencePopoverOpen`/
  // `isGlobalOverlayOpen` only (the Reference popover and the Dex/Shop/Inventory overlays);
  // CT2 adds the background signals above into the same combined boolean via
  // `isAnyCookingTimingPauseReasonActive` (../logic/cookingTiming.ts). This is still a single
  // OR, not a reason-`Set`/counter, and that is deliberately enough: because every reason feeds
  // this one signal and the effect below only dispatches on *its* transitions, an overlapping
  // case -- Reference open -> app backgrounds -> foregrounds -> Reference still open -- can
  // never resume early. The combined value only flips to `false` once every reason is `false`
  // at the same time, regardless of the order they toggled in. A no-op whenever `cookingTiming`
  // isn't running (Mission rounds, or FREE outside PREPARE) since PAUSE/RESUME_COOKING_TIMING's
  // own reducer guards already handle that; this effect only needs to track the transitions.
  const isHintSheetOpen = isHintSheetVisible(state);
  const isLeaveHomeConfirmActive =
    leaveHomeConfirm !== null && screen === "GAME" && !dinnerRuntime.active && globalOverlay === null;
  const isCookingTimingPauseSignal = isAnyCookingTimingPauseReasonActive(
    isReferencePopoverOpen,
    isDexOpen,
    screen === "SHOP",
    isInventoryOpen,
    // Discovery Hint 2.0 (229-B, OD-HINT-8 no penalty): reading hints never costs cooking time.
    isHintSheetOpen,
    isPrepareNotebookOpen,
    isTargetPickerOpen,
    isLeaveHomeConfirmActive,
    isDocumentHidden,
    isWindowBlurred,
  );
  const wasCookingTimingPausedRef = useRef(false);
  // Discovery Hint 2.0 (#229, PR #231 review): a round can also *start* under an already-active
  // signal -- the Dex 「💡 ヒントを見る」 closes the Dex and opens the hint sheet in the same render
  // that starts a new Free Cooking timer, so the signal never transitions. A timer running while
  // the signal is on is therefore paused too (PAUSE_COOKING_TIMING is a no-op when already paused).
  const isCookingTimingRunning =
    !!state.cookingTiming && state.cookingTiming.pausedAt === null && state.cookingTiming.completedMs === null;
  useEffect(() => {
    if (isCookingTimingPauseSignal === wasCookingTimingPausedRef.current) {
      if (isCookingTimingPauseSignal && isCookingTimingRunning) {
        dispatch({ type: "PAUSE_COOKING_TIMING", now: Date.now() });
      }
      return;
    }
    wasCookingTimingPausedRef.current = isCookingTimingPauseSignal;
    const now = Date.now();
    if (isCookingTimingPauseSignal) {
      dispatch({ type: "PAUSE_COOKING_TIMING", now });
    } else {
      dispatch({ type: "RESUME_COOKING_TIMING", now });
    }
  }, [isCookingTimingPauseSignal, isCookingTimingRunning]);

  // --- Lunch Rush mission (Phase 3C-4) --------------------------------------------------
  // A separate reducer, not a field on GameState: Mission run state (which screen, the
  // clock, served-this-run metrics) has no overlap with what GameState already tracks
  // (order/recipe/pizza/dex/ownedIngredientIds), so keeping it apart is a clean boundary,
  // not duplication -- see src/mission/lunchRush.ts's top comment.
  const [mission, missionDispatch] = useReducer(missionRunReducer, INITIAL_MISSION_STATE);
  // The persisted Mission BEST as of the *start* of the current/most recent run -- read fresh
  // from storage every time a run starts (see `startMission` below), not tracked as a
  // continuously-updated cache. This is purely a snapshot for the "NEW BEST!" comparison on
  // the eventual Mission Result screen: it deliberately does not move when the persistence
  // effect below writes a new BEST mid-run, so that comparison (and the badge it drives)
  // stays stable for the rest of this run instead of flickering off the instant it's written.
  const [missionBestAtStartOfRun, setMissionBestAtStartOfRun] = useState(() =>
    loadMissionBest(LUNCH_RUSH_MISSION_ID),
  );
  // Firebase Ranking 1.0 Phase 1B: the last `mission.runId` a score submission was already
  // attempted for -- see the submission effect below for why this guards against resubmitting
  // the same run's score a second time.
  const submittedMissionRunIdRef = useRef<number | null>(null);
  // The run whose round on screen has been counted (SERVE at completion) but not yet registered by 「次の注文へ」.
  const countedMissionRunIdRef = useRef<number | null>(null);
  // Ticks a display timestamp roughly 4x/second while PLAYING, driving both the HUD's
  // countdown and the expiration check below. One interval, cleared whenever Mission stops
  // PLAYING -- never a per-second (or finer) setTimeout chain (SSOT section 4/14).
  const [missionNow, setMissionNow] = useState(() => Date.now());
  useEffect(() => {
    if (mission.mode !== "PLAYING") return;
    const id = window.setInterval(() => {
      const now = Date.now();
      setMissionNow(now);
      missionDispatch({ type: "TICK", now });
    }, MISSION_TICK_MS);
    return () => window.clearInterval(id);
  }, [mission.mode]);

  // Persists the Mission BEST exactly once per run, the moment the run's own Result screen
  // appears -- mirrors the persistDex effect's "fires on the canonical state change" shape.
  // Talks only to storage (an external system), never back into local component state, so
  // this can't cascade into an extra render of its own.
  useEffect(() => {
    if (mission.mode !== "RESULT") return;
    const written = persistMissionBest(LUNCH_RUSH_MISSION_ID, missionScore(mission.metrics));
    lastWriteBlockRef.current = written.blocked ?? null;
    refreshSaveHealth();
  }, [mission.mode, mission.metrics, refreshSaveHealth]);

  // Firebase Ranking 1.0 Phase 1B (Issue #87): the trusted score-submission path's one call
  // site -- Lunch Rush RESULT -> submitLunchRushScore (src/firebase/submitLunchRushScore.ts),
  // itself a no-op whenever Firebase is unconfigured or no auth user can be established. Purely
  // fire-and-forget: nothing here awaits or branches on the result, so a rejected/failed/
  // unavailable submission can never fail Lunch Rush's own RESULT screen or block offline
  // gameplay -- this run's local `missionBest` (the effect above) has already been persisted
  // regardless of whether this succeeds. `submittedMissionRunIdRef` guards against resubmitting
  // the same run a second time if this effect body re-runs while `mission.mode` is still
  // "RESULT" (a rerender, React StrictMode's dev-only double effect invocation, opening/closing
  // an overlay) -- the same idempotency shape `CLAIM_MISSION_REWARD`'s own runId guard already
  // uses for the Pitz reward effect below, applied here at the effect level since this call has
  // no reducer state of its own to guard with.
  useEffect(() => {
    if (mission.mode !== "RESULT") return;
    if (submittedMissionRunIdRef.current === mission.runId) return;
    submittedMissionRunIdRef.current = mission.runId;
    if (!isFirebaseAvailable()) return;
    const clientDurationMs = mission.clock ? mission.clock.endsAt - mission.clock.startedAt : 0;
    void submitLunchRushScore({ clientDurationMs, serves: mission.serves });
  }, [mission.mode, mission.runId, mission.clock, mission.serves]);

  // The run ended with a counted pizza still on the serve panel: register it (Dex + its stock) as 「次の注文へ」 would have,
  // without drawing another order. Declared before the reward effect, so the reward step sees the updated Dex. The reducer
  // ignores a pizza that is already registered.
  useEffect(() => {
    if (mission.mode !== "RESULT" || countedMissionRunIdRef.current !== mission.runId) return;
    dispatch({ type: "MISSION_NEXT_ORDER", registerOnly: true });
  }, [mission.mode, mission.runId]);

  // Grants this run's Pitz reward exactly once (Phase 3C-5). Deliberately does NOT rely on
  // this effect only ever firing once per run -- a rerender, React StrictMode's dev-only
  // double effect invocation, or opening/closing the Dex/Shop overlay can all cause this
  // effect body to run again while `mission.mode` is still "RESULT". Safety instead comes
  // from `CLAIM_MISSION_REWARD`'s own idempotency guard (src/state/gameReducer.ts): it's keyed
  // on `mission.runId` (a fresh id assigned by every START, retry included -- see
  // src/mission/lunchRush.ts), so dispatching the exact same runId+amount any number of times
  // only ever applies the first one. The reward amount itself
  // (`calculateMissionReward`, ../logic/economy.ts) is a pure function of `mission.metrics`,
  // which is frozen the instant `mode` becomes "RESULT" -- recomputing it here on every fire
  // always yields the same amount for the same run.
  useEffect(() => {
    if (mission.mode !== "RESULT") return;
    dispatch({
      type: "CLAIM_MISSION_REWARD",
      runId: mission.runId,
      amount: calculateMissionReward(mission.metrics),
      // M2-2: recorded as the Lunch Rush best (max) with the reward, once per run. RESULT is reached only by a run that ended
      // normally (time up / nothing left to cook); a run left for HOME never gets here.
      servedCount: mission.metrics.servedCount,
    });
  }, [mission.mode, mission.runId, mission.metrics]);

  // Canonical entry point for both a fresh Mission start (from Intro) and "もう一度"
  // (retry, from Result) -- both must behave identically. Codex review (PR #18, P2-2): the
  // Dex overlay has a higher z-index than Mission's own overlays, so if it was left open
  // when the previous run ended (Result covers it, but doesn't close it), it would resurface
  // on top of the *newly started* run the instant Result unmounts, with that run's timer
  // already counting down underneath. Force it closed here so neither entry point can leave
  // it open over a running Mission.
  function startMission() {
    // Issue #212 (OD-2): never start (or retry) a run with nothing cookable -- the HOME button,
    // LunchRushScreen's スタート, and RESULT's 「もう一度」 are disabled for it, and this is the backstop.
    if (!hasAnyDiscovery || !canStartLunchRush(state)) return;
    // Dinner Mission DM-2: never a Lunch Rush run on top of a Dinner one.
    if (dinnerRuntime.active) return;
    setLeaveHomeConfirm(null);
    setScreen("GAME");
    setGlobalOverlay(null);
    setShopHighlightIds([]);
    setShopReturnTarget(null);
    const liveGameEntry = buildHistoryState(
      currentHistoryRef.current.seq,
      currentHistoryRef.current.parentSeq,
      { screen: "GAME", overlay: null },
    );
    currentHistoryRef.current = liveGameEntry;
    try {
      window.history.replaceState(liveGameEntry, "");
    } catch {
      // Ignore restricted history contexts.
    }
    const now = Date.now();
    // #1124 / #1115: `missionNow` only ticks while PLAYING, so it is as old as the page (or the last run) when a run starts; the HUD's
    // first frame read `endsAt - staleNow` (e.g. 49:59 for a 180s run). Sync it to the start instant in the same batch as START.
    setMissionNow(now);
    setMissionBestAtStartOfRun(loadMissionBest(LUNCH_RUSH_MISSION_ID));
    missionDispatch({ type: "START", now, config: resolveMissionConfig() });
    dispatch({ type: "MISSION_RESET_ORDER" });
    // Issue #1070 (Owner decision 2026-12-07): Lunch Rush skips the pre-order conversation screen
    // on the first order too (matching handleMissionServeNext / handleMissionSkipOrder). React 18
    // batches same-tick dispatches so cookable orders land straight on PREPARE with the timer
    // starting right as cooking begins; a short order (#212) is rejected by BEGIN_PREPARE's stock
    // guard and stays on MissionShortagePanel so it can still be skipped.
    dispatch({ type: "BEGIN_PREPARE", now });
  }

  // RESULT 2.0 Slice 1: FREE's Dex/BEST/Pitz registration (REGISTER_TO_DEX) used to be a
  // separate player-facing "レシピ図鑑に登録する" tap between two phases (RESULT -> DISCOVERED).
  // That two-step bureaucratic-feeling flow is gone -- this dispatches both actions back to
  // back in the same handler, so useReducer applies REGISTER_TO_DEX against the state
  // CONFIRM_BAKE just produced (phase: "RESULT", state.score set) before anything renders.
  // REGISTER_TO_DEX itself, its exactly-once phase guard, and the Pitz/BEST/Dex reducer logic
  // it runs (../state/gameReducer.ts) are completely unchanged -- only the trigger moved from
  // a button's onClick to this orchestration point. Guarded on `!state.isMissionRound` (the
  // same flag REGISTER_TO_DEX's own Pitz-credit branch already reads) so a Mission round's
  // CONFIRM_BAKE never also fires this -- Lunch Rush keeps registering exclusively via its own
  // MISSION_NEXT_ORDER/MISSION_SERVE path, untouched by this change.
  // R8 (#617): a round commit is the SAME write the save effect would make, done now, synchronously, and checked (read back). The
  // game moves on only when it says `ok`; otherwise the round stays where it is and the player is told why. Returns true on `ok`.
  function reportRoundCommit(result: CommitResult, step: "bake" | "post-bake" | "leave" | "dinner-clear"): boolean {
    lastWriteBlockRef.current = result.status === "blocked" ? result.block : null;
    refreshSaveHealth();
    if (result.status === "ok") {
      setRoundSaveFailure(null);
      return true;
    }
    setRoundSaveFailure(
      describeRoundSaveFailure(
        result.status === "blocked" ? { kind: "blocked", block: result.block } : { kind: "failed", failure: result.failure },
        step,
        heldRoundReason !== null,
      ),
    );
    return false;
  }

  function handleOpenHeldDiscard() {
    // Only on HOME with no round in progress; the dialog is built from a fresh read of the save, never from startup memory.
    if (screen !== "HOME" || state.pendingRound) return;
    const inspected = inspectHeldJournal(getDefaultStorage());
    if (!inspected.ok) {
      setRoundSaveFailure(describeHeldDiscardFailure(inspected.reason));
      return;
    }
    setHeldDiscard({
      inspection: inspected.inspection,
      copy: describeHeldDiscardDialog(inspected.inspection.reason, inspected.inspection.replacesLatest),
      busy: false,
      failure: null,
    });
  }

  function handleConfirmHeldDiscard() {
    if (!heldDiscard || heldDiscard.busy) return;
    setHeldDiscard({ ...heldDiscard, busy: true, failure: null });
    const result = discardHeldJournal(getDefaultStorage(), {
      expected: { reason: heldDiscard.inspection.reason, journalJson: heldDiscard.inspection.journalJson },
      confirmReplaceLatest: heldDiscard.inspection.replacesLatest,
    });
    if (!result.ok) {
      setHeldDiscard({ ...heldDiscard, busy: false, failure: describeHeldDiscardFailure(result.reason) });
      refreshSaveHealth();
      return;
    }
    setHeldDiscard(null);
    setHeldRoundReason(null);
    setHeldDiscardDone(true);
    setRoundSaveFailure(null);
    refreshSaveHealth();
  }

  function handleAcknowledgeSettledRound() {
    if (!settledRound) return;
    // The confirmation is what removes the journal; if the save cannot take it, the notice stays (nothing is lost by waiting).
    if (reportRoundCommit(runAcknowledgeSettled(state), "leave")) setSettledRound(null);
  }

  function confirmDinnerClear(action: DinnerClearAction): boolean | null {
    if (bakeCommittedForRef.current === state) return true;
    const step = runDinnerClear(state, action);
    if (step.status === "ignored") return null;
    if (step.status === "refused") return reportRoundCommit(step.commit, "dinner-clear");
    if (step.status === "committed") reportRoundCommit({ status: "ok" }, "dinner-clear");
    bakeCommittedForRef.current = state;
    for (const committedAction of step.actions) dispatch(committedAction);
    return true;
  }

  /** Lunch Rush: a pizza is served the moment it is completed (the panel's 「+1 SERVED」), so it is counted here and not on
   *  「次の注文へ」 -- the clock may run out in between. SERVE itself rejects a pizza completed at or after the deadline. */
  function serveCompletedMissionRound(action: GameAction, now: number) {
    if (!state.isMissionRound) return;
    const next = gameReducer(state, action);
    if (next.phase !== "RESULT" || state.phase === "RESULT" || !next.score) return;
    const inTime = mission.clock !== null && !isMissionExpired(now, mission.clock);
    countedMissionRunIdRef.current = inTime ? mission.runId : null;
    const completionFailed = next.completion?.status === "FAILED";
    missionDispatch({
      type: "SERVE",
      qualityTotal: completionFailed ? 0 : next.score.total,
      recipeId: next.recipe.id,
      completionFailed,
      now,
    });
  }

  function handleConfirmBake(value: number): boolean {
    if (bakeCommittedForRef.current === state) return true;
    // R8: the bake (and, when no CUT / FINISH follows, the registration) is saved in ONE verified write first -- consumed stock
    // together with the journal, or with the registered pizza. Nothing is dispatched unless the save holds it (./state/roundCommit.ts).
    // Lunch Rush (L-1: its stock stays in the save as it was until the pizza is served -- `GameState.unservedConsumption`, read by
    // the save effect) and Dinner are not committed here.
    const now = Date.now();
    const step = runBake(state, value, now, newRoundId(now));
    if (step.status === "refused") {
      reportRoundCommit(step.commit, "bake");
      // BakeOverlay keeps the needle where the player took it out, so the retry submits this same value.
      return false;
    }
    if (step.status === "committed") {
      reportRoundCommit({ status: "ok" }, "bake");
      bakeCommittedForRef.current = state;
      // REGISTER_TO_DEX's own `state.phase !== "RESULT"` guard makes it a safe no-op the instant a CUT-enabled recipe's profile
      // lands the round on "POST_BAKE" instead -- handleConfirmMakingStep below fires it once the last post-BAKE step confirms.
      for (const action of step.actions) dispatch(action);
      return true;
    }
    const bake = { type: "CONFIRM_BAKE", value, now } as const;
    const dinnerClear = confirmDinnerClear(bake);
    if (dinnerClear !== null) return dinnerClear;
    if (state.isMissionRound) {
      bakeCommittedForRef.current = state;
      serveCompletedMissionRound(bake, now);
    }
    dispatch(bake);
    // Dinner Mission DM-2: a Dinner target never registers (its result goes to the Dinner run).
    if (!state.isMissionRound && !isDinnerRound(state)) {
      dispatch({ type: "REGISTER_TO_DEX" });
    }
    return true;
  }

  // Pizza Cutting 1.0 Phase 2 (design doc §12): CONFIRM_MAKING_STEP is also what finally leaves
  // POST_BAKE for RESULT (confirming a CUT-enabled recipe's own last post-BAKE step) -- mirrors
  // handleConfirmBake's own back-to-back dispatch exactly, relying on the same
  // `state.phase !== "RESULT"` guard to make every other CONFIRM_MAKING_STEP call (every PREPARE
  // step confirm, for every recipe) a harmless no-op here. Lunch Rush is unaffected: Mission's
  // own registration (MISSION_NEXT_ORDER) fires from MissionServePanel's own explicit "次の注文へ"
  // tap once phase is "RESULT" -- untouched by this dispatch.
  function handleConfirmMakingStep() {
    // A second tap before the rerender must not count one pizza twice.
    if (state.isMissionRound && bakeCommittedForRef.current === state) return;
    const now = Date.now();
    // R8: a step of a baked round that has a journal changes what the save must hold -- see runPostBakeStep.
    const step = runPostBakeStep(state, now);
    if (step.status === "refused") {
      reportRoundCommit(step.commit, "post-bake");
      return;
    }
    if (step.status === "committed") {
      reportRoundCommit({ status: "ok" }, "post-bake");
      for (const action of step.actions) dispatch(action);
      return;
    }
    const confirm = { type: "CONFIRM_MAKING_STEP", now } as const;
    if (confirmDinnerClear(confirm) !== null) return;
    if (state.isMissionRound) {
      bakeCommittedForRef.current = state;
      serveCompletedMissionRound(confirm, now);
    }
    dispatch(confirm);
    if (!state.isMissionRound && !isDinnerRound(state)) {
      dispatch({ type: "REGISTER_TO_DEX" });
    }
  }

  function handleMissionServeNext() {
    if (!state.score) return;
    const now = Date.now();
    // The pizza was already counted when it was completed (serveCompletedMissionRound). After the deadline this only ends
    // the run (the effect above registers the pizza); before it, the pizza is registered and the next order starts.
    if (mission.clock && isMissionExpired(now, mission.clock)) {
      missionDispatch({ type: "TICK", now });
      return;
    }
    if (mission.clock) {
      countedMissionRunIdRef.current = null;
      dispatch({ type: "MISSION_NEXT_ORDER" });
      // Issue #212 (OD-2): the pizza just baked may have used the last stock of everything still
      // cookable. MISSION_NEXT_ORDER then registers it and keeps the round at RESULT (no order to
      // draw), and the run ends into its RESULT here instead of preparing anything. Stock and the
      // discovered set are the same before and after MISSION_NEXT_ORDER, so reading `state` here
      // agrees with the reducer.
      if (cookableMissionRecipeIds(state, state.missionSoldOutRecipeIds).length === 0) {
        missionDispatch({ type: "END_EARLY" });
        return;
      }
      // Issue #85 UX-1: MISSION_NEXT_ORDER always lands at a fresh phase "ORDER"
      // (gameReducer.ts's buildOrderState), which used to wait for a second, redundant
      // 「ピザを作る！」 tap before PREPARE reopened. React 18 batches same-tick dispatches (this
      // mirrors handleConfirmBake's own back-to-back CONFIRM_BAKE + REGISTER_TO_DEX above), so
      // this never renders the ORDER screen -- it advances straight to PREPARE, the same way
      // SELECT_RECIPE/RETRY_SAME_RECIPE already skip it (gameReducer.ts's startPreparingRecipe).
      // FREE's own onBeginPrepare/ORDER gate is a separate call site, untouched by this.
      // Cooking Time CT1: `now` is passed here too, but MISSION_NEXT_ORDER above already set
      // `isMissionRound: true` before this reducer case runs, so it stays a no-op --
      // Lunch Rush never accumulates a Cooking Time of its own.
      dispatch({ type: "BEGIN_PREPARE", now: Date.now() });
    }
  }

  // Issue #212 (H-R): 「この注文をスキップ」 on a short order. The reducer re-checks everything (a
  // Lunch Rush ORDER, this exact recipe, really short) and marks the recipe SOLD OUT; the next order
  // comes from the cookable pool and goes straight to PREPARE, like every order after the first
  // (UX-1). The mission clock is never touched -- the seconds spent reading the shortage are the
  // only cost. If nothing cookable is left (defensive; stock does not change at ORDER), the run
  // ends into its RESULT (OD-2).
  function handleMissionSkipOrder() {
    if (mission.mode !== "PLAYING" || !mission.clock) return;
    const now = Date.now();
    // Past the deadline the TICK interval is about to end the run; nothing is skipped after it.
    if (isMissionExpired(now, mission.clock)) return;
    if (
      !state.isMissionRound ||
      (state.phase !== "ORDER" && state.phase !== "PREPARE") ||
      isRecipeCookable(state.recipe, state)
    ) return;
    const recipeId = state.recipe.id;
    dispatch(
      state.phase === "PREPARE"
        ? { type: "MISSION_SKIP_PREPARE_ORDER", recipeId }
        : { type: "MISSION_SKIP_ORDER", recipeId },
    );
    if (cookableMissionRecipeIds(state, [...state.missionSoldOutRecipeIds, recipeId]).length === 0) {
      missionDispatch({ type: "END_EARLY" });
      return;
    }
    dispatch({ type: "BEGIN_PREPARE", now });
  }

  function exitMissionToFree() {
    missionDispatch({ type: "EXIT_TO_FREE" });
    dispatch({ type: "PLAY_AGAIN" });
  }

  function handlePurchaseIngredient(ingredientId: string) {
    dispatch({ type: "PURCHASE_INGREDIENT", ingredientId });
  }

  // Economy & Progression 1.0 EP3: a separate dispatch from handlePurchaseIngredient above --
  // see gameReducer.ts's RESTOCK_INGREDIENT case for why the two transactions stay distinct.
  function handleRestockIngredient(ingredientId: string) {
    dispatch({ type: "RESTOCK_INGREDIENT", ingredientId });
  }

  /** P2 (§4.7): the market cart is confirmed in ONE transaction (`PURCHASE_CART`). */
  function handlePurchaseCart(lines: readonly { ingredientId: string; packs: number }[]) {
    dispatch({ type: "PURCHASE_CART", lines });
  }

  function handleSelectIngredient(ingredient: Ingredient) {
    setSelectedIngredientId(ingredient.id);
  }

  // Issue #32 Phase 2: `activeCategory` is derived from `state.makingStep` (see
  // makingStepToCategory above) -- tabs no longer freely switch, so there is nothing left for
  // a category-tab click to do. IngredientTray still calls this (its own tabs stay disabled
  // for every category but the current step, see IngredientTray.tsx), so this is kept as an
  // explicit no-op rather than removed, to make that "does nothing" intentional rather than
  // an unwired prop.
  function handleChangeCategory(_category: IngredientCategory) {}

  function handleTapPizza(x: number, y: number) {
    if (!selectedIngredientId) return;
    const ingredient = getIngredient(selectedIngredientId);
    if (!ingredient) return;
    if (ingredient.placement === "spread") {
      dispatch({ type: "APPLY_SAUCE", ingredientId: ingredient.id, x, y });
    } else {
      dispatch({ type: "PLACE_TOPPING", ingredientId: ingredient.id, x, y });
    }
  }

  // Expansion Batch 13 (#708, "案A"): one stroke of the selected squeezable topping (mayo). The reducer is the boundary (it keeps the stroke only for such an
  // ingredient, caps it and anchors the piece at its midpoint); the anchor sent here is only the fallback for a stroke it refuses.
  function handlePlaceTrail(points: readonly { x: number; y: number }[]) {
    if (!selectedIngredientId || points.length < 2) return;
    const ingredient = getIngredient(selectedIngredientId);
    if (!ingredient || ingredient.placement === "spread") return;
    const mid = points[Math.floor(points.length / 2)];
    dispatch({ type: "PLACE_TOPPING", ingredientId: ingredient.id, x: mid.x, y: mid.y, trail: points });
  }

  function handlePhysicalDrop(ingredient: Ingredient, point: DoughPoint) {
    setSelectedIngredientId(ingredient.id);
    dispatch({ type: "PLACE_TOPPING", ingredientId: ingredient.id, x: point.x, y: point.y });
  }

  // Phase 4A-1A (Post-Codex-Fix) MUST FIX 7 -- Cancel Transaction: PizzaStage buffers every
  // dispense tick locally and only ever calls one of these two -- `onDispenseProgress` many
  // times per session (live preview, never touching canonical state) and
  // `onDispenseCommit` at most once, only from a *successful* pointerup. A cancelled/
  // discarded session calls neither commit nor leaves anything in `pendingSauceDeposits`
  // (PizzaStage always follows a discard with `onDispenseProgress([])`).
  function handleDispenseProgress(deposits: readonly SauceDeposit[]) {
    setPendingSauceDeposits(deposits as SauceDeposit[]);
  }

  function handleDispenseCommit(ingredientId: string, deposits: SauceDeposit[]) {
    dispatch({ type: "COMMIT_SAUCE_DISPENSE", ingredientId, deposits });
    setPendingSauceDeposits([]);
  }

  // Issue #33 D1: mirrors handleDispenseProgress/handleDispenseCommit exactly -- see
  // PizzaStageProps' own doc comments for the full contract.
  function handleDoughStretchProgress(shape: DoughShape | null) {
    setPendingDoughShape(shape);
  }

  function handleDoughStretchCommit(shape: DoughShape) {
    dispatch({ type: "COMMIT_DOUGH_STRETCH", shape });
    setPendingDoughShape(null);
  }

  function handleSquareDoughCommit(dough: SquareDough) {
    dispatch({ type: "COMMIT_SQUARE_DOUGH", dough });
  }

  function handleSelectPan(pan: PanChoice) {
    dispatch({ type: "SELECT_PAN", pan });
  }

  function handleSelectDough(dough: DoughKind) {
    dispatch({ type: "SELECT_DOUGH", dough });
  }

  // Issue #418: a completed trace is committed at once; no duplicate gate, no undo.
  function handleAddCutLine(line: CutLine) {
    dispatch({ type: "ADD_CUT_LINE", line });
  }

  function handleBakeTick(value: number) {
    bakeFrameSkip.current += 1;
    if (bakeFrameSkip.current % 3 !== 0) return;
    setLiveBake(value);
  }

  // --- HOME / GAME navigation (Issue #24) -----------------------------------------------
  // A round only counts as "in progress" (and therefore worth confirming before it's
  // discarded) while the player has actually started building or is mid-Mission -- ORDER,
  // RESULT and DISCOVERED all reflect a completed or not-yet-started step, so leaving from
  // any of those loses nothing. Issue #47 Finding C: SELECT_RECIPE/RETRY_SAME_RECIPE now land
  // straight at PREPARE with a still-untouched round (no more intermediate ORDER tap), so
  // PREPARE alone no longer implies anything would actually be lost -- also require the round
  // to have actually moved (past the DOUGH making step, or with sauce/toppings already on the
  // pizza -- Issue #33 D1: DOUGH is now the first step, replacing SAUCE here). BAKE is
  // unconditional: reaching it always means TOPPING was confirmed, a real step worth
  // confirming before discarding. POST_BAKE (CUT) is likewise unconditional (Issue #453): the
  // bake already consumed the inventory, but Dex/Pitz registration only happens once the
  // post-BAKE steps finish, so leaving there silently loses the reward.
  function isRoundInProgress(): boolean {
    const hasStartedPreparing =
      state.makingStep !== "DOUGH" ||
      state.pizza.sauceIds.length > 0 ||
      state.pizza.toppings.length > 0;
    return (
      mission.mode === "PLAYING" ||
      (mission.mode === "FREE" &&
        (state.phase === "BAKE" ||
          state.phase === "POST_BAKE" ||
          (state.phase === "PREPARE" && hasStartedPreparing)))
    );
  }

  const isLeaveHomeConfirmOpen = isLeaveHomeConfirmActive && isRoundInProgress();
  if (leaveHomeConfirm !== null && !isLeaveHomeConfirmOpen) setLeaveHomeConfirm(null);

  const applyNavSnapshot = useCallback((snap: NavSnapshot) => {
    setScreen(snap.screen);
    setGlobalOverlay(snap.overlay);
    setShopHighlightIds(snap.shopHighlightIds ?? []);
    setShopReturnTarget(snap.shopReturn ?? null);
    setOrderBookOpen(snap.sub === "REGULARS_BOOK");
    setSlotEditor(snap.sub === "MENU_SLOTS" ? "menu" : snap.sub === "SUPPLY_SLOTS" ? "supply" : null);
    // The screen-change reset above must not close an editor that history has just reopened. Only for that case: any other
    // navigation must still run the reset (it also drops the carried market cart).
    if (snap.sub) setSlotEditorScreen(snap.screen);
  }, []);

  const pushNav = useCallback(
    (snap: NavSnapshot) => {
      if (snapshotsEqual(currentHistoryRef.current.snapshot, snap)) {
        applyNavSnapshot(snap);
        return;
      }
      const parentSeq = currentHistoryRef.current.seq;
      const nextSeq = historySeqRef.current + 1;
      historySeqRef.current = nextSeq;
      const entry = buildHistoryState(nextSeq, parentSeq, snap);
      currentHistoryRef.current = entry;
      try {
        window.history.pushState(entry, "");
      } catch {
        // Ignore restricted history contexts; React state still transitions synchronously.
      }
      applyNavSnapshot(snap);
    },
    [applyNavSnapshot],
  );

  const replaceNav = useCallback(
    (snap: NavSnapshot) => {
      const entry = buildHistoryState(currentHistoryRef.current.seq, currentHistoryRef.current.parentSeq, snap);
      currentHistoryRef.current = entry;
      try {
        window.history.replaceState(entry, "");
      } catch {
        // Ignore restricted history contexts.
      }
      applyNavSnapshot(snap);
    },
    [applyNavSnapshot],
  );

  /** Synchronously updates UI state to `fallbackSnap` and unwinds one browser history entry when
   *  we entered the current view from a parent entry, so subsequent browser Back presses stay in sync. */
  const popOrReplaceNav = useCallback(
    (fallbackSnap: NavSnapshot) => {
      applyNavSnapshot(fallbackSnap);
      const parentSeq = currentHistoryRef.current.parentSeq;
      if (parentSeq !== null) {
        pendingProgrammaticBackRef.current += 1;
        currentHistoryRef.current = buildHistoryState(parentSeq, null, fallbackSnap);
        try {
          window.history.back();
        } catch {
          pendingProgrammaticBackRef.current = Math.max(0, pendingProgrammaticBackRef.current - 1);
        }
        return;
      }
      replaceNav(fallbackSnap);
    },
    [applyNavSnapshot, replaceNav],
  );

  // #1221: a sub-view gets its own history entry, so browser Back closes it instead of leaving the screen. Opening it pushes
  // the entry; closing it with its own button (still on that entry) unwinds it. A forced first-time slot choice (Q-9a) is not
  // one: it stands in for the screen itself.
  const subView: SubView | undefined =
    screen === "ORDER_BOARD" && orderBookOpen
      ? "REGULARS_BOOK"
      : screen === "ORDER_BOARD" && slotEditor === "menu" && menuSlotView && !menuSlotView.needsSelection
        ? "MENU_SLOTS"
        : screen === "SHOP" && slotEditor === "supply" && supplySlotView && !supplySlotView.needsSelection
          ? "SUPPLY_SLOTS"
          : undefined;
  const shownSubViewRef = useRef<SubView | undefined>(undefined);
  useEffect(() => {
    const previous = shownSubViewRef.current;
    shownSubViewRef.current = subView;
    if (previous === subView) return;
    const current = currentHistoryRef.current.snapshot;
    if (subView) {
      if (current.sub !== subView) pushNav({ ...current, sub: subView });
    } else if (current.sub === previous) {
      popOrReplaceNav({ ...current, sub: undefined });
    }
  }, [subView, pushNav, popOrReplaceNav]);

  const popGuardRef = useRef({
    screen,
    dinnerActive: dinnerRuntime.active,
    isRoundInProgress: () => false as boolean,
    onRequestLeaveGame: () => {},
    isMissionResultOpen: false,
    onLeaveMissionResult: () => {},
  });
  popGuardRef.current = {
    screen,
    dinnerActive: dinnerRuntime.active,
    isRoundInProgress,
    onRequestLeaveGame: handleGoHome,
    isMissionResultOpen: mission.mode === "RESULT",
    onLeaveMissionResult: exitMissionToFree,
  };

  useEffect(() => {
    try {
      const existing = parseHistoryState(window.history.state);
      if (existing) {
        historySeqRef.current = Math.max(historySeqRef.current, existing.seq);
        currentHistoryRef.current = buildHistoryState(existing.seq, null, { screen: "HOME", overlay: null });
      }
      window.history.replaceState(currentHistoryRef.current, "");
    } catch {
      // Ignore restricted history contexts.
    }

    const handlePopState = (event: PopStateEvent) => {
      const parsed = parseHistoryState(event.state);
      if (pendingProgrammaticBackRef.current > 0) {
        pendingProgrammaticBackRef.current -= 1;
        if (parsed && parsed.seq === currentHistoryRef.current.seq) {
          currentHistoryRef.current = parsed;
        } else {
          // A newer navigation already ran before the async history.back() settled; re-sync history.
          try {
            window.history.pushState(currentHistoryRef.current, "");
          } catch {
            // Ignore restricted history contexts.
          }
        }
        return;
      }

      const guard = popGuardRef.current;
      const targetSnap: NavSnapshot = parsed?.snapshot ?? { screen: "HOME", overlay: null };

      // Protect an active cooking round from accidental browser/iPhone swipe-back:
      // re-push the current GAME history entry and show the existing in-app leave confirmation.
      if (guard.screen === "GAME" && targetSnap.screen !== "GAME" && (guard.dinnerActive || guard.isRoundInProgress())) {
        try {
          window.history.pushState(currentHistoryRef.current, "");
        } catch {
          // Ignore restricted history contexts.
        }
        guard.onRequestLeaveGame();
        return;
      }

      const currentSnap = currentHistoryRef.current.snapshot;
      const isReturningToGameFromShop =
        currentSnap.screen === "SHOP" &&
        parsed !== null &&
        parsed.seq < currentHistoryRef.current.seq &&
        ((currentSnap.shopReturn?.kind === "SCREEN" && currentSnap.shopReturn.screen === "GAME") ||
          (currentSnap.shopReturn?.kind === "DEX" && currentSnap.shopReturn.screen === "GAME"));

      if (targetSnap.screen === "GAME" && guard.screen !== "GAME" && !isReturningToGameFromShop) {
        // Browser Forward into an ended round falls back cleanly to HOME instead of showing stale GAME state.
        replaceNav({ screen: "HOME", overlay: null });
        return;
      }

      if (parsed) {
        currentHistoryRef.current = parsed;
      } else {
        currentHistoryRef.current = buildHistoryState(0, null, targetSnap);
      }
      // Browser Back out of the Lunch Rush RESULT is the same as leaving it with its ホーム button: end the run, or
      // `mission.mode` stays RESULT and the old result comes back in place of the next order board.
      if (guard.screen === "GAME" && targetSnap.screen !== "GAME" && guard.isMissionResultOpen) {
        guard.onLeaveMissionResult();
      }
      setLeaveHomeConfirm(null);
      applyNavSnapshot(targetSnap);
    };

    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, [applyNavSnapshot, replaceNav]);

  function openOverlay(overlay: Exclude<GlobalOverlay, null>) {
    // #973: a fresh open of the Dex forgets the stage tab; returning from the Shop (not through here) keeps it.
    if (overlay === "DEX") setDexChapter(null);
    pushNav({
      screen,
      overlay,
      shopHighlightIds,
      shopReturn: shopReturnTarget,
    });
  }

  function closeOverlay() {
    popOrReplaceNav({
      screen,
      overlay: null,
      shopHighlightIds,
      shopReturn: shopReturnTarget,
    });
  }

  function navigateToTab(tab: HomeTab) {
    if (tab === "SHOP" && dinnerRuntime.active) return;
    setLeaveHomeConfirm(null);
    if (screen === tab && globalOverlay === null && shopReturnTarget === null && shopHighlightIds.length === 0) {
      return;
    }
    pushNav({ screen: tab, overlay: null });
  }

  // Dinner Mission DM-2 (OD-DM-8): no Shop while a Dinner run is on screen (the reducer rejects
  // purchases and refills during Dinner too; this keeps the overlay/screen closed).
  function openShop() {
    if (dinnerRuntime.active) return;
    if (globalOverlay === "DEX") {
      pushNav({ screen: "SHOP", overlay: null, shopReturn: { kind: "DEX", screen } });
      return;
    }
    if (screen === "HOME" || screen === "CHANGELOG" || screen === "SETTINGS") {
      pushNav({ screen: "SHOP", overlay: null });
      return;
    }
    if (screen === "SHOP") {
      if (globalOverlay !== null) {
        pushNav({ screen: "SHOP", overlay: null, shopHighlightIds, shopReturn: shopReturnTarget });
      }
      return;
    }
    const label = screen === "DINNER" ? "特別注文へ戻る" : screen === "ORDER_BOARD" ? "注文へ戻る" : "戻る";
    pushNav({ screen: "SHOP", overlay: null, shopReturn: { kind: "SCREEN", screen, label } });
  }

  function closeShop() {
    if (shopReturnTarget?.kind === "ORDER_BOARD") {
      popOrReplaceNav({ screen: "ORDER_BOARD", overlay: null });
      return;
    }
    if (shopReturnTarget?.kind === "DEX") {
      popOrReplaceNav({ screen: shopReturnTarget.screen, overlay: "DEX" });
      return;
    }
    if (shopReturnTarget?.kind === "SCREEN") {
      popOrReplaceNav({ screen: shopReturnTarget.screen, overlay: null });
      return;
    }
    popOrReplaceNav({ screen: "HOME", overlay: null });
  }

  function openInventoryFromShop() {
    pushNav({
      screen: "SHOP",
      overlay: "INVENTORY",
      shopHighlightIds,
      shopReturn: shopReturnTarget,
    });
  }

  function closeInventory() {
    popOrReplaceNav({
      screen,
      overlay: null,
      shopHighlightIds,
      shopReturn: shopReturnTarget,
    });
  }

  /** 注文ボード: the Shop with the order's missing materials highlighted. Returning goes back to the board. */
  function openShopForOrder(ingredientIds: readonly string[]) {
    if (dinnerRuntime.active) return;
    pushNav({
      screen: "SHOP",
      overlay: null,
      shopHighlightIds: ingredientIds,
      shopReturn: { kind: "ORDER_BOARD" },
    });
  }

  /** Issue #1458: Special Order refill opens the Shop with missing/tight ingredients highlighted and returns to DINNER. */
  function openShopForDinner(ingredientIds?: readonly string[]) {
    if (dinnerRuntime.active) return;
    pushNav({
      screen: "SHOP",
      overlay: null,
      ...(ingredientIds && ingredientIds.length > 0 ? { shopHighlightIds: ingredientIds } : {}),
      shopReturn: { kind: "SCREEN", screen: "DINNER", label: "特別注文へ戻る" },
    });
  }

  // --- Dinner Mission (DM-3 #242 / DM-3R-2 #250) -----------------------------------------------
  function handleStartDinner(missionId: string, durationMs: number, minimumStars: QualityStars) {
    if (dinnerRuntime.active || mission.mode !== "FREE") return;
    // Leave for GAME only with a run the reducer will accept (the same checks as startDinnerRun),
    // so a rejected START never lands on an unrelated non-Dinner round.
    const target = getDinnerMission(missionId);
    if (!target || dinnerStartBlock(target, dinnerInputs) !== null || !Number.isFinite(durationMs) || durationMs <= 0) return;
    setLeaveHomeConfirm(null);
    dinnerRuntime.startDinner(missionId, durationMs, minimumStars);
    pushNav({ screen: "GAME", overlay: null });
  }

  /** 「もう一度」 on CLEAR / FAILED: re-checks the start conditions (stock may have run out). */
  const dinnerRetryMission = state.dinner ? getDinnerMission(state.dinner.run.missionId) : undefined;
  const dinnerRetryDurationMs = dinnerRetryMission ? dinnerDurationFor(dinnerRetryMission) : null;
  const dinnerRetryMinimumStars = dinnerRetryMission ? dinnerMinimumStarsFor(dinnerRetryMission) : null;
  const dinnerRetryBlocked =
    !dinnerRetryMission ||
    dinnerRetryDurationMs === null ||
    dinnerRetryMinimumStars === null ||
    dinnerStartBlock(dinnerRetryMission, dinnerInputs) !== null;

  function handleDinnerRetry() {
    if (!dinnerRetryMission || dinnerRetryDurationMs === null || dinnerRetryMinimumStars === null || dinnerRetryBlocked) return;
    dinnerRuntime.exitFinished();
    dinnerRuntime.startDinner(dinnerRetryMission.missionId, dinnerRetryDurationMs, dinnerRetryMinimumStars);
  }

  /** Every navigation to HOME clears the App-level modal slot first, so an overlay that was
   * opened over a result screen can never survive the underlying screen transition (#880). */
  function showHome() {
    setLeaveHomeConfirm(null);
    pushNav({ screen: "HOME", overlay: null });
  }

  function handleDinnerHome() {
    dinnerRuntime.exitFinished();
    showHome();
  }

  /** After a finished run only: leave it first (the Shop is closed while a run exists). */
  function handleDinnerOpenShop() {
    dinnerRuntime.exitFinished();
    setLeaveHomeConfirm(null);
    pushNav({ screen: "SHOP", overlay: null });
  }

  function handleDinnerQuit() {
    dinnerRuntime.confirmLeave();
    showHome();
  }

  function executeGoHome() {
    setLeaveHomeConfirm(null);
    // R8: a baked round with a journal is not lost on HOME -- it is completed (the same completion a restart would do).
    const bakedJournal = mission.mode === "FREE" ? journalToSettleOnLeave(state) : null;
    if (mission.mode !== "FREE") {
      // Also tidies up a lingering Mission Intro/Result overlay (no confirmation needed for
      // those -- nothing in-progress to lose there).
      exitMissionToFree();
    } else if (bakedJournal) {
      // One verified write: the registered progression and the `settled` journal. If the save cannot take it, the journal stays in
      // the save as it is (it completes the next time the game opens with a working save) and the player is told.
      const left = runLeaveRound(state);
      if (left.status === "settled") {
        reportRoundCommit({ status: "ok" }, "leave");
        dispatch({ type: "ADOPT_STATE", state: left.completed.state });
        setSettledRound(left.completed.settled);
      } else if (left.status === "refused") {
        // The save did not take the completion: stay in the round (dropping it would leave the journal in the save with nothing
        // on screen to say so, and block the next CUT / FINISH bake). A retry, or a reload, completes it.
        reportRoundCommit(left.commit, "leave");
        return;
      } else {
        dispatch({ type: "PLAY_AGAIN" });
      }
    } else if (state.phase === "PREPARE" || state.phase === "BAKE" || state.phase === "POST_BAKE") {
      dispatch({ type: "PLAY_AGAIN" });
    }
    showHome();
  }

  function handleGoHome() {
    // Dinner Mission DM-2 (OD-DM-7): HOME during a Dinner run asks first, then abandons it (no
    // reward); cancelling keeps the run going. DM-3: the confirmation is the in-app
    // DinnerAbandonDialog (GameScreen), not window.confirm.
    if (dinnerRuntime.active) {
      if (dinnerRuntime.requestLeave()) showHome();
      return;
    }
    // Issue #939: in-app confirmation modal replaces browser-native window.confirm so leaving works
    // consistently across mobile browsers, WebViews, and automated browsers.
    if (isRoundInProgress()) {
      setLeaveHomeConfirm((current) => current ?? { openedAt: Date.now() });
      return;
    }
    executeGoHome();
  }

  function handleCancelLeaveHome() {
    if (!leaveHomeConfirm) return;
    const openedAt = leaveHomeConfirm.openedAt;
    setLeaveHomeConfirm(null);
    // Issue #453: POST_BAKE/CUT has no pausable whole-round clock, so the modal dwell time is
    // excluded from the CUT step explicitly.
    const now = Date.now();
    dispatch({ type: "EXCLUDE_STEP_SPAN", now, spanMs: now - openedAt });
  }

  // Full Game Reset (Issue #89): the reload itself is the reset mechanism (Fresh Audit §13
  // Option B), not a new fresh-state construction here -- clearing the one save key means the
  // very next mount's `useReducer` lazy initializer above (`loadSave()` -> `createDefaultSave()`
  // -> `resolveEntitlement` -> `createInitialGameState`) runs exactly as it does for a genuine
  // first launch, and the reload also discards every one of this component's other ~13
  // useState/useReducer hooks (screen, overlay flags, mission state, ...) for free, with no
  // per-field enumeration to keep in sync. `resetSave` (persistence.ts) verifies the key is
  // actually gone before this reloads -- a `false` return (storage removal failed/unavailable
  // in a way that leaves the old save intact) must not reload into what would look like a
  // silently-broken reset, so `SettingsOverlay` shows an error and lets the player retry instead.
  function handleResetGameData(): ResetSaveResult {
    const result = resetSaveResult();
    if (result.ok) {
      window.location.reload();
    }
    return result;
  }

  // M2-4 (M2 design §7.2, M-11 / M-13): the player's import, after they confirmed it. The current save goes to the quarantine,
  // the imported one is written and read back (`importSave`), and -- like Full Game Reset -- the reload is what starts the game from
  // it. The app build first waits for the native store to confirm the write (`flush()`); a reload before that could lose it.
  async function handleImportSave(raw: string): Promise<ImportSaveOutcome> {
    const storage = getDefaultStorage();
    const result = importSave(storage, raw, new Date());
    if (!result.ok) {
      refreshSaveHealth();
      return result;
    }
    if ((await confirmSaveDurable(storage)) !== "ok") return { ok: false, reason: "not-durable" };
    window.location.reload();
    return result;
  }

  // Save Protection PR-2 (#560): the ONLY player-facing deletion of quarantined data, reached from Settings behind its own
  // explicit confirmation. Full Game Reset above never reaches it.
  function handleDiscardQuarantine(): boolean {
    const ok = discardQuarantine(getDefaultStorage(), SAVE_STORAGE_KEY);
    refreshSaveHealth();
    return ok;
  }

  // #1002 (design §6.1 / §6.3): the home's rank-up card and the promotion by the expansion. A save without `shopGrowth` (written
  // by a newer version) shows the one line instead of the card.
  const rankUpStatus = rankUpStatusOf(state);
  const homeRankUp: HomeRankUpView | "NEWER_VERSION" =
    state.shopGrowth && rankUpStatus
      ? homeRankUpView(rankUpStatus, state.shopGrowth.rank, state.shop.reputation, state.pitzBalance)
      : "NEWER_VERSION";

  // 本編購入 1.0 PR-4（D-8）: 自動表示は最大 2 回、HOME に何も出ていないときだけ（週間ランキングの報酬の知らせとも重ねない）。
  const rankUpTarget = rankUpStatus?.targetRank ?? null;
  const rankUpConditionsMet = rankUpStatus?.conditionsMet ?? false;
  useEffect(() => {
    if (!homeIsClear || weeklyReward.dialog) return;
    const due = duePurchaseAutoPrompt({
      purchaseEnabled,
      fullGame: fullGameAccess,
      savedRank: state.shopGrowth?.rank ?? null,
      reputation: state.shop.reputation,
      rankUpStatus,
      shown: readShownPurchasePrompts(),
    });
    if (!due) return;
    markPurchasePromptsShown(due.markShown);
    setPurchaseSheet({ auto: due.prompt });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- rankUpStatus is rebuilt every render; its two fields below are the inputs.
  }, [homeIsClear, weeklyReward.dialog, purchaseEnabled, fullGameAccess, state.shopGrowth?.rank, state.shop.reputation, rankUpTarget, rankUpConditionsMet]);

  function handleOpenPurchase() {
    setPurchaseSheet({ auto: null });
  }

  function handleEntitlementGranted() {
    setFullGameAccess(refreshFullGameAccess());
  }

  function handleOpenRankUpConfirm() {
    if (!rankUpStatus || rankUpStatus.targetRank === null || rankUpStatus.fee === null) return;
    setRankUpConfirm({ targetRank: rankUpStatus.targetRank, fee: rankUpStatus.fee, busy: false });
  }

  // §6.3: the verified commit (re-check, the saved state, one write), then the app build's flush, then the dispatch. Refused: the
  // save-failure warning (nothing changed). Already expanded (another tab): reload the saved state. Not eligible: close; the card
  // shows the rows again.
  async function handleConfirmRankUp() {
    if (!rankUpConfirm || rankUpConfirm.busy) return;
    setRankUpConfirm({ ...rankUpConfirm, busy: true });
    const storage = getDefaultStorage();
    const step = runShopExpansion(state, storage);
    if (step.status === "refused") {
      lastWriteBlockRef.current = step.commit.status === "blocked" ? step.commit.block : null;
      refreshSaveHealth();
      setRankUpConfirm(null);
      setRoundSaveFailure(
        describeRoundSaveFailure(
          step.commit.status === "blocked"
            ? { kind: "blocked", block: step.commit.block }
            : { kind: "failed", failure: step.commit.failure },
          "shop-expansion",
        ),
      );
      return;
    }
    if (step.status === "already-expanded") {
      window.location.reload();
      return;
    }
    if (step.status !== "committed") {
      setRankUpConfirm(null);
      return;
    }
    lastWriteBlockRef.current = null;
    await confirmSaveDurable(storage);
    refreshSaveHealth();
    setRoundSaveFailure(null);
    for (const action of step.actions) dispatch(action);
    setRankUpConfirm(null);
  }

  function handleAcknowledgeSaveNotice() {
    acknowledgeQuarantine(getDefaultStorage(), SAVE_STORAGE_KEY);
    refreshSaveHealth();
  }

  // Issue #39: 「ピザを作る」no longer drops straight into GAME/ORDER with whatever recipe
  // random selection last landed on -- it goes to Pizza Select first, so the player picks the
  // recipe explicitly (see handleSelectRecipe below). No stale-RESULT reset is needed here
  // (unlike the old direct-to-GAME behavior this replaces): SELECT_RECIPE always builds a
  // fresh ORDER-phase round via buildOrderState regardless of whatever phase the previous
  // round was left in.
  function handleStartFreePlay() {
    pushNav({ screen: "PIZZA_SELECT", overlay: null });
  }

  // B案 Phase 2a (shop model, Preview only): 「注文を受ける」 / RESULT's 「次の注文へ」 -- a service order. The FREE service order
  // (the ORDER phase) drawn from the menu ∩ cookable by PLAY_AGAIN's `nextOrderState`; a FREE ORDER already waiting is kept.
  // 注文ボード (Owner 2026-11-29): once the save's first order (the margherita guidance) has been served, 「注文を受ける」 /
  // 「次の注文へ」 open the board instead (shop model only; legacy never reaches this handler's board branch).
  function handleTakeOrder() {
    if (mission.mode === "FREE" && state.dinner === null && isOrderBoardUnlocked(state.dex)) {
      dispatch({ type: "OPEN_ORDER_BOARD", now: Date.now() });
      pushNav({ screen: "ORDER_BOARD", overlay: null });
      return;
    }
    const waitingOrder = state.phase === "ORDER" && !state.isMissionRound && state.dinner === null && mission.mode === "FREE";
    if (!waitingOrder) dispatch({ type: "PLAY_AGAIN" });
    pushNav({ screen: "GAME", overlay: null });
  }

  // 店の規模 P3（§4.9）: RESULT の「メニューに入れる？」-- 注文ボードへ移って、メニューの入れ替えを開く。
  function handleSwapMenuFromResult() {
    dispatch({ type: "OPEN_ORDER_BOARD", now: Date.now() });
    pushNav({ screen: "ORDER_BOARD", overlay: null });
    setSlotEditorScreen("ORDER_BOARD");
    setSlotEditor("menu");
  }
  const newRecipeIdsThisRound = [...(state.justDiscovered ? [state.recipe.id] : []), ...(state.lastMenuEntries?.recipeIds ?? [])];
  const canSwapMenuFromResult =
    state.phase === "DISCOVERED" &&
    mission.mode === "FREE" &&
    state.dinner === null &&
    isOrderBoardUnlocked(state.dex) &&
    recipesLeftOutOfMenu(menuSlotView, newRecipeIdsThisRound).length > 0;

  // 注文ボード: a card's 「この注文を作る」. GAME is entered only when the reducer accepts the pick (the same LK-8 authority).
  function handleTakeBoardOrder(orderId: string) {
    const entry = state.orderBoard?.orders.find((o) => o.id === orderId);
    if (!entry || !canStartGuidedRound(entry.recipeId, orderBoardInputs)) return;
    dispatch({ type: "TAKE_BOARD_ORDER", orderId, now: Date.now() });
    pushNav({ screen: "GAME", overlay: null });
  }

  // Pizza Select's card tap -- starts a fresh FREE round for the explicitly chosen recipe
  // (SELECT_RECIPE, src/state/gameReducer.ts) and enters GAME. Discovery 2.0 (LK-8d / NF-2): GAME
  // is entered only when the reducer will accept the selection -- the same pure authority
  // (`canStartGuidedRound`) SELECT_RECIPE applies, evaluated on the same state -- so a rejected
  // pick can never surface a stale ORDER left over from an earlier round.
  function handleSelectRecipe(recipeId: RecipeId) {
    if (!canStartGuidedRound(recipeId, state)) return;
    dispatch({ type: "SELECT_RECIPE", recipeId, now: Date.now() });
    pushNav({ screen: "GAME", overlay: null });
  }

  // RESULT's 「もう一度つくる」. A guided retry follows the same authority as SELECT_RECIPE
  // (Discovery 2.0, F-15): when the recipe can no longer be cooked (its stock ran out), the reducer
  // rejects the retry, so App goes to Pizza Select instead of leaving a dead button.
  function handleRetrySameRecipe() {
    if (!state.freeCook && !canStartGuidedRound(state.recipe.id, state)) {
      pushNav({ screen: "PIZZA_SELECT", overlay: null });
      return;
    }
    dispatch({ type: "RETRY_SAME_RECIPE", now: Date.now() });
  }

  // Discovery Hint 2.0 (#229 229-C): a Free Cooking RESULT's 「💡 ヒントを見る」 -- the same fresh
  // free-cook round as "もう一度じゆうに作る", with the hint sheet opened on today's target (the
  // result never pins a recipe; the sheet picks its target as always).
  function handleRetryWithHint() {
    if (!state.freeCook) return;
    dispatch({ type: "RETRY_SAME_RECIPE", now: Date.now() });
    dispatch({ type: "SHOW_HINT" });
  }

  // Discovery Hint 2.0 (#229 229-D): a Dex 🎨 card's 「💡 ヒントを見る」 -- always a Free Cooking
  // round (never a guided round for an undiscovered recipe, LK-8), with the hint sheet pinned to
  // that card's recipe. The reducer re-checks the pin: a recipe no longer DISCOVERABLE falls back
  // to the automatic target.
  function handleDexShowHint(recipeId: string) {
    if (isValidResearchTarget(state, recipeId)) {
      dispatch({ type: "START_FREE_COOK", now: Date.now(), researchTargetId: recipeId });
      pushNav({ screen: "GAME", overlay: null });
    } else {
      handleStartFreeCook();
    }
    dispatch({ type: "SHOW_HINT", pinnedRecipeId: recipeId });
  }

  // Discovery 3.0 (#346 S3): a Dex Research Entry card's 「このピザを研究する」 -- a Free Cooking round
  // with that entry as the Research Target (Hint subject only; the matcher is untouched). The id
  // travels through this callback, never the DOM; the reducer re-validates it.
  function handleStartResearch(recipeId: string) {
    dispatch({ type: "START_FREE_COOK", now: Date.now(), researchTargetId: recipeId });
    pushNav({ screen: "GAME", overlay: null });
  }

  // #346 S4 / OD-RX-4: the post-discovery 「次のピザを研究する」. One researchable entry left -> start it;
  // 2+ -> under the shop model (#967/#900) enter Menu Development with the mandatory Research Target Picker;
  // under legacy -> back to the Dex's anonymous Research cards (the player picks; nothing is chosen for them).
  function handleResearchNext(recipeId: string | null) {
    if (recipeId) handleStartResearch(recipeId);
    else handleStartFreeCook();
  }

  // Progression 2.0 Phase 3-2 (Issue #194): HOME's フリークッキング -- a fresh FREE round with
  // no recipe selected (START_FREE_COOK). Like SELECT_RECIPE it lands straight at PREPARE; the
  // previous round (whatever phase it was left in) is replaced wholesale by the reducer.
  function handleStartFreeCook() {
    dispatch({ type: "START_FREE_COOK", now: Date.now() });
    pushNav({ screen: "GAME", overlay: null });
  }

  // Issue #373 + #967/#900: HOME's 「メニュー開発 / レシピ発見」 follows the cookable Research Entries:
  // none -> targetless Free Cook; one -> that entry is the Research Target; 2+ -> under the shop model
  // enter Menu Development where the mandatory Research Target Picker blocks trial start until chosen
  // (under legacy, open the Dex's anonymous Research cards). HOME and Pizza Select share this routing.
  function handleStartDiscovery() {
    const route = homeDiscoveryRoute(state);
    if (route.kind === "RESEARCH") handleStartResearch(route.recipeId);
    else if (route.kind === "CHOOSE" && mission.mode === "FREE") {
      handleStartFreeCook();
    } else handleStartFreeCook();
  }

  // Pizza Select's own back button. No confirmation needed -- Pizza Select never has an
  // in-progress round of its own to lose (mirrors leaving ORDER/RESULT today), and this must
  // not reuse `handleGoHome`'s Mission-exit branch, which is irrelevant here since Pizza
  // Select is only reachable while `mission.mode` is already "FREE".
  function handleBackFromPizzaSelect() {
    popOrReplaceNav({ screen: "HOME", overlay: null });
  }

  // Issue #47 Finding D: DISCOVERED's "別のピザを作る" -- same destination/no-confirmation
  // shape as HOME's own 「ピザを作る」 entry point (handleStartFreePlay); DISCOVERED has
  // nothing in-progress to lose, mirroring handleGoHome's own isRoundInProgress() exemption
  // for DISCOVERED.
  function handleBackToPizzaSelectFromDiscovered() {
    pushNav({ screen: "PIZZA_SELECT", overlay: null });
  }

  // Issue #1070: HOME's Lunch Rush button navigates to the dedicated LunchRushScreen (integrating
  // rules, personal bests, Start CTA, and weekly ranking) instead of opening a modal over GAME.
  function handleStartLunchRush() {
    if (!hasAnyDiscovery || !lunchRushCookable || dinnerRuntime.active) return;
    pushNav({ screen: "LUNCH_RUSH", overlay: null });
  }

  // Gameplay UX PR-E (Finished Pizza Visual 2.0): POST_BAKE (the CUT step) used to fall through
  // to `null` here, the same "no bake-derived styling" value PREPARE uses -- so the pizza's own
  // crust/cheese/topping bake tint visibly reverted to raw the instant BAKE ended, then reappeared
  // at RESULT. `state.pizza.bakeResult` (the same committed value RESULT already reads) is already
  // available the whole time POST_BAKE is active, so this closes that gap: the finished pizza now
  // stays visually baked continuously from the end of BAKE through CUT into RESULT.
  const bakeProgress =
    state.phase === "BAKE"
      ? liveBake
      : state.phase === "POST_BAKE" || state.phase === "RESULT" || state.phase === "DISCOVERED"
        ? state.pizza.bakeResult
        : null;

  // Issue #33 D1: the dough boundary only starts rendering/clipping `.pizza-dough` once the
  // round has actually entered PREPARE (or later) -- ORDER's own pre-existing plain-circle
  // dough preview (e.g. normal orders and Lunch Rush short-order screens) is untouched.
  const showDoughShape = state.phase !== "ORDER";
  // Live size-completion gate for the DOUGH step's own CTA (GameScreen): includes the
  // current in-progress gesture's uncommitted shape (`pendingDoughShape`) alongside the
  // canonical committed one, mirroring `sauceMetrics`' own live-preview pattern above, so the
  // CTA can unlock mid-drag rather than only after the player releases.
  // Cooking Techniques TQ-1D: the Dex's 「調理法」 section, from the ledger + the Dex + the ladder only.
  const techniqueViews = useMemo(
    () => techniqueDexViews(state.discoveredTechniqueIds, state.dex, undefined, stageShopOf(state)),
    [state.discoveredTechniqueIds, state.dex, state.shop, state.shopGrowth],
  );
  // Dough Shaping 2.0 (Q3): the shop model's round dough completes at 0.90 of the ring (the shape it commits is derived so that its
  // mean radius is the dough's mean outline radius); legacy keeps DOUGH_COMPLETION_THRESHOLD.
  const doughThreshold = DOUGH2_COMPLETE_SIZE;
  const doughShapeComplete = useMemo(
    () => isDoughShapeComplete(pendingDoughShape ?? state.pizza.doughShape, doughThreshold),
    [pendingDoughShape, state.pizza.doughShape, doughThreshold],
  );
  // Issue #474 A-1: the same live shape, as a display-only status line under the pizza.
  const doughSizeStatusValue = useMemo(
    () => doughSizeStatus(pendingDoughShape ?? state.pizza.doughShape, doughThreshold),
    [pendingDoughShape, state.pizza.doughShape, doughThreshold],
  );

  // Mirrors GameScreen's own `isMissionActive` derivation (mission.mode-based, cheap to
  // recompute) -- needed here too because `referenceModeEnabled` below must stay gated on it
  // regardless of which screen is currently showing.
  const isMissionActive = mission.mode === "PLAYING" || mission.mode === "RESULT";

  // Phase 4A-1A Scope Guard: the Reference Pizza / tomato-sauce dispenser / Prototype
  // Metrics are a shadow-only prototype for exactly one case -- FREE Margherita, never
  // Mission play, never any other recipe. `referencePizza` is null for every other recipe
  // (../data/referencePizza.ts), which alone would gate everything below it, but the
  // explicit `!isMissionActive` check keeps that true by construction even if a future
  // recipe reuses "margherita" during a Mission-only variant.
  const referencePizza = getReferencePizza(state.recipe.id);
  const referenceModeEnabled = referencePizza !== null && !isMissionActive;
  // Live metrics include the current in-progress dispense session's uncommitted deposits
  // (`pendingSauceDeposits`, MUST FIX 7) alongside canonical `state.pizza.sauceDeposits`, so
  // the Prototype Metrics panel updates in real time while holding -- without canonical game
  // state ever seeing the uncommitted stroke itself.
  const sauceMetrics = useMemo(
    () =>
      referenceModeEnabled
        ? computeSauceMetrics(
            // Sauce B1: the reference sauce's own deposits (all of them while one sauce kind is in play).
            liveSauceDeposits(state.pizza, pendingSauceDeposits, selectedIngredientId, referencePizza?.sauce?.ingredientId ?? ""),
          )
        : emptySauceMetrics(),
    [referenceModeEnabled, state.pizza, pendingSauceDeposits, selectedIngredientId, referencePizza],
  );
  const sauceShadowScore = useMemo(
    () =>
      referencePizza?.sauce
        ? scoreSauceAgainstReference(sauceMetrics, referencePizza.sauce)
        : { quantitySimilarity: 0, coverageSimilarity: 0, overall: 0 },
    [referencePizza, sauceMetrics],
  );
  const pieceShadowMetrics = useMemo(
    () =>
      referencePizza
        ? scorePiecesAgainstReference(state.pizza.toppings, referencePizza.pieceGroups)
        : [],
    [referencePizza, state.pizza.toppings],
  );
  const shopBackLabel = shopBackLabelFor(shopReturnTarget);
  const openRegularsBook = state.regulars ? () => pushNav({ screen: "REGULARS", overlay: null }) : undefined;
  const renderTabBar = (activeTab: HomeTabBarTab) => (
    <HomeTabBar
      activeTab={activeTab}
      // Dex is an overlay on top of the tab screen: Home from the Dex on HOME just closes it (no extra history entry).
      onHome={() => (activeTab === "DEX" && screen === "HOME" ? closeOverlay() : navigateToTab("HOME"))}
      onOpenDex={() => (activeTab === "DEX" ? undefined : openOverlay("DEX"))}
      onOpenRegularsBook={openRegularsBook}
      lowStock={hasAnyDiscovery && !lunchRushCookable}
      onOpenShop={() => navigateToTab("SHOP")}
      onOpenSettings={() => navigateToTab("SETTINGS")}
    />
  );

  return (
    <div className="app-frame">
      <PreviewBadge />
      {(import.meta.env.DEV || import.meta.env.VITE_PREVIEW_MODE) && (
        <>
          <CookPrepHvStarter state={state} dispatch={dispatch} setScreen={setScreen} setSelectedIngredientId={setSelectedIngredientId} />
          <CookSearHvStarter state={state} dispatch={dispatch} setScreen={setScreen} setSelectedIngredientId={setSelectedIngredientId} />
        </>
      )}
      {screen === "REGULARS" && state.regulars && (
        <RegularsBookScreen
          view={regularsBookView(state.regulars, {
            playerStage: chapterForReputation(stageShopOf(state).reputation, completeReputationTable().chapterFloors),
            menuRecipeIds: state.dex.filter((e) => e.discovered).map((e) => e.recipeId),
            fullGame: fullGameAccess,
          })}
          pitzBalance={state.pitzBalance}
          onBack={() => navigateToTab("HOME")}
          tabBar={renderTabBar("REGULARS")}
          onOpenPurchase={purchaseEnabled && !fullGameAccess ? handleOpenPurchase : undefined}
        />
      )}
      {screen === "HOME" && (
        <HomeScreen
          onOpenRegularsBook={openRegularsBook}
          pitzBalance={state.pitzBalance}
          dex={state.dex}
          shop={stageShopOf(state)}
          onTakeOrder={handleTakeOrder}
          shopStatus={shopReputationStatus(state.shop)}
          researchPointBalance={researchPointBalanceOf(state.shop)}
          rankUp={homeRankUp}
          onRankUp={handleOpenRankUpConfirm}
          rankUpNeedsPurchase={purchaseEnabled && rankUpNeedsFullGame(rankUpStatus, fullGameAccess)}
          onOpenPurchase={handleOpenPurchase}
          onStartFreeCook={handleStartDiscovery}
          onStartLunchRush={handleStartLunchRush}
          onOpenDinner={() => {
            setDinnerDetailId(null);
            pushNav({ screen: "DINNER", overlay: null });
          }}
          lunchRushLocked={!hasAnyDiscovery}
          lunchRushNoCookable={hasAnyDiscovery && !lunchRushCookable}
          onOpenDex={() => openOverlay("DEX")}
          onOpenShop={openShop}
          onOpenSettings={() => navigateToTab("SETTINGS")}
          onOpenChangelog={() => navigateToTab("CHANGELOG")}
          dexHasNew={state.justDiscovered}
          saveNotice={saveHealth.notice}
          onAcknowledgeSaveNotice={handleAcknowledgeSaveNotice}
          roundNotices={
            <>
              {homeMenuNotice && (
                <section className="save-notice save-notice--info" role="status" aria-labelledby="home-menu-entry-title">
                  <h2 className="save-notice__title" id="home-menu-entry-title">メニューに加わりました</h2>
                  <p className="save-notice__body">{homeMenuNotice.recipeIds.map((id) => getRecipe(id)?.nameJa ?? id).join("・")}</p>
                  <p className="save-notice__body">メニュー開発ボーナス +{homeMenuNotice.bonusPitz} Pitz・評判 +{homeMenuNotice.reputation}</p>
                  <div className="save-notice__actions">
                    <button type="button" className="save-notice__button" onClick={() => setHomeMenuNotice(null)}>確認した</button>
                  </div>
                </section>
              )}
              {starterInitialGrantNotice && (
                <section
                  className="save-notice save-notice--info"
                  role="status"
                  aria-labelledby="starter-initial-grant-title"
                  data-testid="starter-initial-grant-notice"
                >
                  <h2 className="save-notice__title" id="starter-initial-grant-title">開店準備のスターターを届けました</h2>
                  <p className="save-notice__body">
                    トマトソース・モッツァレラ・バジルを各ピザ 10 枚分（1 パック）お届けしました。
                  </p>
                  <p className="save-notice__body">
                    注文と特別注文では在庫を消費します。以後は {STARTER_REFILL_INTERVAL_HOURS} 時間ごとに自動で補充されます。
                  </p>
                  <div className="save-notice__actions">
                    <button
                      type="button"
                      className="save-notice__button"
                      onClick={() => setStarterInitialGrantNotice(false)}
                    >
                      確認した
                    </button>
                  </div>
                </section>
              )}
              {state.lastStarterRefillNotice && state.lastStarterRefillNotice.length > 0 && (
                <section
                  className="save-notice save-notice--info"
                  role="status"
                  aria-labelledby="starter-auto-refill-title"
                  data-testid="starter-auto-refill-notice"
                >
                  <h2 className="save-notice__title" id="starter-auto-refill-title">スターター食材が自動補充されました</h2>
                  <p className="save-notice__body">
                    {state.lastStarterRefillNotice.map((id) => getIngredient(id)?.nameJa ?? id).join("・")}が上限（各 1 パック）まで戻りました。
                  </p>
                  <div className="save-notice__actions">
                    <button
                      type="button"
                      className="save-notice__button"
                      onClick={() => dispatch({ type: "DISMISS_STARTER_REFILL_NOTICE" })}
                    >
                      確認した
                    </button>
                  </div>
                </section>
              )}
              {heldRoundReason && <HeldRoundNotice copy={describeHeldRound(heldRoundReason)} onDiscard={handleOpenHeldDiscard} />}
              {heldDiscardDone && !heldRoundReason && (
                <SettledRoundNotice copy={describeHeldDiscardDone()} onAcknowledge={() => setHeldDiscardDone(false)} />
              )}
              {heldDiscard && (
                <HeldJournalDiscardDialog
                  copy={heldDiscard.copy}
                  busy={heldDiscard.busy}
                  failure={heldDiscard.failure}
                  onCancel={() => setHeldDiscard(null)}
                  onConfirm={handleConfirmHeldDiscard}
                />
              )}
              {settledRound?.settled && (
                <SettledRoundNotice copy={describeSettledRound(settledRound.settled)} onAcknowledge={handleAcknowledgeSettledRound} />
              )}
              {roundSaveFailure && <RoundSaveFailureNotice copy={roundSaveFailure} onDismiss={() => setRoundSaveFailure(null)} />}
            </>
          }
        />
      )}

      {screen === "CHANGELOG" && (
        <ChangelogOverlay
          variant="screen"
          onClose={() => navigateToTab("HOME")}
          tabBar={renderTabBar("HOME")}
        />
      )}

      {/* 店の規模 P3（Q-9a）: 超過分があれば、市場を最初に開くときに選んでもらう。決めずに閉じたらホームへ。 */}
      {screen === "SHOP" && supplySlotView && (supplySlotView.needsSelection || slotEditor === "supply") && (
        <SupplySlotScreen
          view={supplySlotView}
          dex={state.dex}
          menuIds={
            // メニューが未決定の間は、メニューにある全レシピを「使う先」として数える。
            menuSlotView && !menuSlotView.needsSelection
              ? (boardMenuSelection(state) ?? [])
              : (menuSlotView?.candidateIds ?? [])
          }
          inventory={state.inventory}
          onConfirm={(ids) => {
            dispatch({ type: "SET_SHOP_SELECTION", kind: "supply", ids });
            setSlotEditor(null);
          }}
          onClose={() => {
            setSlotEditor(null);
            if (supplySlotView.needsSelection) navigateToTab("HOME");
          }}
        />
      )}

      {screen === "SHOP" && !(supplySlotView && (supplySlotView.needsSelection || slotEditor === "supply")) && (
        <ShopOverlay
          variant="screen"
          dex={state.dex}
          ownedIngredientIds={state.ownedIngredientIds}
          unlockedForShopIngredientIds={state.unlockedForShopIngredientIds}
          pitzBalance={state.pitzBalance}
          inventory={state.inventory}
          onPurchase={handlePurchaseIngredient}
          onRestock={handleRestockIngredient}
          onClose={closeShop}
          shopStatus={shopReputationStatus(state.shop)}
          highlightIngredientIds={shopHighlightIds}
          onOpenInventory={openInventoryFromShop}
          backAction={shopBackLabel ? { label: shopBackLabel, onBack: closeShop } : null}
          tabBar={renderTabBar("SHOP")}
          ariaHidden={globalOverlay !== null}
          scale={
            state.shopScaleEnabled
              ? {
                  starterStock: starterStockMapOf(state.shopGrowth),
                  nowMs: starterClockNow,
                  onPurchaseCart: handlePurchaseCart,
                  resumeCart: shopCartDraft,
                  supply: supplySlotView
                    ? {
                        restrictionIds: supplyLimit,
                        selected: supplySlotView.selectedIds.length,
                        slots: supplySlotView.slots,
                        onEdit: (cart: MarketCart) => {
                          setShopCartDraft(cart);
                          setSlotEditor("supply");
                        },
                      }
                    : null,
                }
              : undefined
          }
        />
      )}

      {screen === "SETTINGS" && (
        <SettingsOverlay
          variant="screen"
          onClose={() => navigateToTab("HOME")}
          onResetGameData={handleResetGameData}
          saveHealth={saveHealth}
          onDiscardQuarantine={handleDiscardQuarantine}
          onImportSave={handleImportSave}
          tabBar={renderTabBar("SETTINGS")}
          purchase={purchaseEnabled ? { owned: fullGameAccess, onOpen: handleOpenPurchase } : null}
        />
      )}

      {screen === "LUNCH_RUSH" && (
        <LunchRushScreen
          durationSeconds={resolveMissionConfig().durationSeconds}
          missionBest={loadMissionBest(LUNCH_RUSH_MISSION_ID)}
          canStart={hasAnyDiscovery && lunchRushCookable && !dinnerRuntime.active}
          blockReason={!hasAnyDiscovery ? "locked" : !lunchRushCookable ? "no-cookable" : null}
          onStart={startMission}
          onBack={() => popOrReplaceNav({ screen: "HOME", overlay: null })}
          onOpenShop={openShop}
        />
      )}

      {screen === "DINNER" && (
        <DinnerMissionScreen
          dex={state.dex}
          shop={stageShopOf(state)}
          isOnMenu={dinnerInputs.isOnMenu}
          ownedIngredientIds={state.ownedIngredientIds}
          inventory={state.inventory}
          starterStock={orderStarterStock}
          durationFor={dinnerDurationFor}
          minimumStarsFor={dinnerMinimumStarsFor}
          onStart={handleStartDinner}
          onBack={() => popOrReplaceNav({ screen: "HOME", overlay: null })}
          onOpenShop={openShopForDinner}
          initialDetailId={dinnerDetailId}
          onDetailChange={setDinnerDetailId}
        />
      )}

      {screen === "PIZZA_SELECT" && (
        <PizzaSelectScreen
          dex={state.dex}
          ownedIngredientIds={state.ownedIngredientIds}
          unlockedForShopIngredientIds={state.unlockedForShopIngredientIds}
          inventory={state.inventory}
          shop={stageShopOf(state)}
          onSelectRecipe={handleSelectRecipe}
          onBack={handleBackFromPizzaSelect}
          onGoFreeCook={handleStartDiscovery}
          onOpenShop={openShop}
          newlyDiscoveredId={state.justDiscovered ? state.recipe.id : null}
        />
      )}

      {/* 店の規模 P3（Q-9a・Q-9c）: 超過分があれば、注文ボードを最初に開くときに選んでもらう。決めずに閉じたらホームへ。 */}
      {screen === "ORDER_BOARD" && menuSlotView && (menuSlotView.needsSelection || slotEditor === "menu") && (
        <MenuSlotScreen
          view={menuSlotView}
          dex={state.dex}
          onConfirm={(ids) => {
            dispatch({ type: "SET_SHOP_SELECTION", kind: "menu", ids });
            dispatch({ type: "OPEN_ORDER_BOARD", now: Date.now() });
            setSlotEditor(null);
          }}
          onClose={() => {
            setSlotEditor(null);
            if (menuSlotView.needsSelection) popOrReplaceNav({ screen: "HOME", overlay: null });
          }}
        />
      )}

      {screen === "ORDER_BOARD" && !(menuSlotView && (menuSlotView.needsSelection || slotEditor === "menu")) && (
        <OrderBoardScreen
          board={state.orderBoard}
          inputs={orderBoardInputs}
          shopStatus={shopReputationStatus(state.shop)}
          starterRefillWait={
            state.shopScaleEnabled
              ? starterRefillWaitView({
                  shopGrowth: state.shopGrowth,
                  nowMs: starterClockNow,
                  cards: (state.orderBoard?.orders ?? []).flatMap((o) => {
                    const recipe = getRecipe(o.recipeId);
                    return recipe ? [{ feasibility: orderFeasibility(recipe, orderBoardInputs) }] : [];
                  }),
                  shopScaleEnabled: state.shopScaleEnabled,
                })
              : null
          }
          rankUp={rankUpStatus && state.shopGrowth ? orderBoardRankUpView(rankUpStatus, state.shopGrowth.rank, state.shop.reputation) : null}
          menuSlots={
            menuSlotView
              ? { selected: menuSlotView.selectedIds.length, slots: menuSlotView.slots, onEdit: () => setSlotEditor("menu") }
              : null
          }
          bookOpen={orderBookOpen}
          onBookOpenChange={setOrderBookOpen}
          regulars={state.regulars ?? null}
          advancedOrders={state.advancedOrders ?? null}
          onDowngradeAdvanced={(orderId) => dispatch({ type: "DOWNGRADE_ADVANCED_ORDER", orderId })}
          regularsBook={
            state.regulars
              ? regularsBookView(state.regulars, {
                  playerStage: chapterForReputation(stageShopOf(state).reputation, completeReputationTable().chapterFloors),
                  menuRecipeIds: state.dex.filter((e) => e.discovered).map((e) => e.recipeId),
                  fullGame: fullGameAccess,
                })
              : null
          }
          onDeclineOrder={(orderId) => dispatch({ type: "DECLINE_BOARD_ORDER", orderId })}
          onTakeOrder={handleTakeBoardOrder}
          onOpenShop={openShopForOrder}
          onBack={() => popOrReplaceNav({ screen: "HOME", overlay: null })}
        />
      )}

      {screen === "GAME" && (
        <GameScreen
          dinner={{
            now: dinnerRuntime.now,
            retryBlocked: dinnerRetryBlocked,
            onNextPizza: () => dispatch({ type: "DINNER_NEXT_PIZZA", now: Date.now() }),
            onRetry: handleDinnerRetry,
            onHome: handleDinnerHome,
            onOpenShop: handleDinnerOpenShop,
            onContinue: dinnerRuntime.cancelLeave,
            onQuit: handleDinnerQuit,
          }}
          state={state}
          mission={mission}
          missionNow={missionNow}
          missionBestAtStartOfRun={missionBestAtStartOfRun}
          activeCategory={activeCategory}
          selectedIngredientId={selectedIngredientId}
          trayHand={trayHand}
          trayFamilyRef={trayFamilyRef}
          bakeProgress={bakeProgress}
          referenceModeEnabled={referenceModeEnabled}
          referencePizza={referencePizza}
          isReferencePopoverOpen={isReferencePopoverOpen}
          isGlobalOverlayOpen={
            isDexOpen ||
            isShopOpen ||
            isInventoryOpen ||
            isSettingsOpen ||
            isChangelogOpen ||
            isRankingOpen ||
            isHintSheetOpen ||
            isLeaveHomeConfirmOpen
          }
          sauceMetrics={sauceMetrics}
          sauceShadowScore={sauceShadowScore}
          isDispensingSauce={pendingSauceDeposits.length > 0}
          pieceShadowMetrics={pieceShadowMetrics}
          showDoughShape={showDoughShape}
          doughShapeComplete={doughShapeComplete}
          doughSizeStatus={doughSizeStatusValue}
          onGoHome={handleGoHome}
          onBeginPrepare={() => dispatch({ type: "BEGIN_PREPARE", now: Date.now() })}
          onResetPizza={() => dispatch({ type: "RESET_PIZZA" })}
          onUndoPlacement={() => dispatch({ type: "UNDO_LAST_PLACEMENT" })}
          onPrepIngredient={(ingredientId, progress) => dispatch({ type: "PREP_INGREDIENT", ingredientId, progress })}
          onSearIngredient={(ingredientId, amount, replace) =>
            dispatch({ type: "SEAR_INGREDIENT", ingredientId, amount, ...(replace ? { replace } : {}) })
          }
          onConfirmMakingStep={handleConfirmMakingStep}
          onStartBake={() => dispatch({ type: "START_BAKE", now: Date.now() })}
          onShowHint={() => dispatch({ type: "SHOW_HINT" })}
          onBuyShopHint={(recipeId, kind, expectedPrice) => dispatch({ type: "PURCHASE_SHOP_HINT", recipeId, kind, expectedPrice })}
          onCloseHint={() => dispatch({ type: "CLOSE_HINT" })}
          onRetryWithHint={handleRetryWithHint}
          onChangeCategory={handleChangeCategory}
          onSelectIngredient={handleSelectIngredient}
          onClearIngredientSelection={() => setSelectedIngredientId(null)}
          onTapPizza={handleTapPizza}
          onPlaceTrail={handlePlaceTrail}
          onBakeTick={handleBakeTick}
          onConfirmBake={handleConfirmBake}
          roundNotices={
            roundSaveFailure ? (
              <RoundSaveFailureNotice copy={roundSaveFailure} />
            ) : (
              // Issue #1091: mid-round, the stale-save notice that HOME shows -- so the player learns before the bake commit.
              saveChangedElsewhere &&
              saveHealth.notice?.kind === "stale-save" && (
                <SaveNoticeBanner notice={saveHealth.notice} onOpenSettings={() => navigateToTab("SETTINGS")} />
              )
            )
          }
          onRetrySameRecipe={handleRetrySameRecipe}
          onRebake={() => dispatch({ type: "REBAKE" })}
          onNextOrder={handleTakeOrder}
          onSwapMenu={canSwapMenuFromResult ? handleSwapMenuFromResult : null}
          onBackToPizzaSelect={handleBackToPizzaSelectFromDiscovered}
          onOpenShop={openShop}
          onOpenDex={() => openOverlay("DEX")}
          onResearchNext={handleResearchNext}
          onMissionServeNext={handleMissionServeNext}
          onMissionSkipOrder={handleMissionSkipOrder}
          onMissionStart={startMission}
          onMissionExitToFree={exitMissionToFree}
          onShowRanking={() => openOverlay("RANKING")}
          onReferencePopoverChange={setReferencePopoverOpen}
          onPrepareNotebookOpenChange={setPrepareNotebookOpen}
          onSelectResearchTarget={(recipeId) => dispatch({ type: "SELECT_RESEARCH_TARGET", recipeId })}
          onTargetPickerOpenChange={setTargetPickerOpen}
          onDispenseProgress={handleDispenseProgress}
          onDispenseCommit={handleDispenseCommit}
          onDoughStretchProgress={handleDoughStretchProgress}
          onDoughStretchCommit={handleDoughStretchCommit}
          onSquareDoughCommit={handleSquareDoughCommit}
          onSelectPan={handleSelectPan}
          onSelectDough={handleSelectDough}
          doughOtherLabel={doughChipOtherLabel(state.discoveredTechniqueIds, DOUGH_CHIP_OTHER_JA)}
          onAddCutLine={handleAddCutLine}
          onDoughElementChange={handleDoughElementChange}
          resolvePhysicalDrop={resolvePhysicalDrop}
          onPhysicalDrop={handlePhysicalDrop}
        />
      )}

      {isDexOpen && (
        <DexOverlay
          dex={state.dex}
          shop={stageShopOf(state)}
          newlyDiscoveredId={state.justDiscovered ? state.recipe.id : null}
          newBestRecipeId={!state.justDiscovered && state.justGotNewBest ? state.recipe.id : null}
          onClose={closeOverlay}
          initialChapter={dexChapter}
          onChapterChange={setDexChapter}
          // Issue #1282: footer tabs only when the Dex was opened from a tab screen (HOME / SHOP / SETTINGS / REGULARS).
          // Opened from a result / game / order-board screen it stays the legacy sheet and "close" returns to that screen.
          tabBar={isHomeTab(screen) || screen === "REGULARS" ? renderTabBar("DEX") : undefined}
          ownedIngredientIds={state.ownedIngredientIds}
          unlockedForShopIngredientIds={state.unlockedForShopIngredientIds}
          inventory={state.inventory}
          discoveryHintFacts={state.discoveryHintFacts}
          techniqueViews={techniqueViews}
          shopHint={{
            boardOf: (recipeId) => shopHintBoardFor(state, recipeId),
            onBuy: (recipeId, kind, expectedPrice) => dispatch({ type: "PURCHASE_SHOP_HINT", recipeId, kind, expectedPrice }),
          }}
          onGoFreeCook={
            mission.mode === "FREE"
              ? () => {
                  handleStartDiscovery();
                }
              : undefined
          }
          onShowHint={mission.mode === "FREE" ? handleDexShowHint : undefined}
          onResearch={mission.mode === "FREE" ? handleStartResearch : undefined}
          onOpenShop={openShop}
          onStartPractice={
            // Phase 4 UI P5 (Owner 2026-12-01 案 3a): HOME's 「メニューから選んで練習する」 lives here now -- shop model, HOME
            // only (never over a round), and only once a menu is developed.
            screen === "HOME" && mission.mode === "FREE" && hasDevelopedMenu
              ? () => {
                  handleStartFreePlay();
                }
              : undefined
          }
        />
      )}

      {isInventoryOpen && (
        <InventoryOverlay
          ownedIngredientIds={state.ownedIngredientIds}
          inventory={state.inventory}
          starterStock={orderStarterStock}
          onClose={closeInventory}
        />
      )}

      {isRankingOpen && <WeeklyRankingOverlay onClose={closeOverlay} />}
      {screen === "HOME" && rankUpConfirm && (
        <ShopPromotionConfirmDialog
          targetRank={rankUpConfirm.targetRank}
          fee={rankUpConfirm.fee}
          busy={rankUpConfirm.busy}
          onConfirm={() => void handleConfirmRankUp()}
          onCancel={() => setRankUpConfirm(null)}
        />
      )}
      {screen === "HOME" && state.lastShopExpansion && (
        <ShopPromotionDialog
          targetRank={state.lastShopExpansion.targetRank}
          stageOpening={stageOpeningView(
            state.lastShopExpansion.stageGain,
            state.dex,
            state.lastShopExpansion.newMaterialIds,
            state.lastShopExpansion.enteredRecipeIds,
          )}
          bonusPitz={state.lastShopExpansion.bonusPitz}
          reputationGained={state.lastShopExpansion.reputationGained}
          scale={state.lastShopExpansion}
          onReview={(kind) => {
            // 店の規模 P4（§4.9 (3)）: 拡張の知らせの「見直す」。RESULT の入れ替えと同じく、移動先で選択画面を開く。
            dispatch({ type: "DISMISS_SHOP_EXPANSION" });
            if (kind === "menu") {
              dispatch({ type: "OPEN_ORDER_BOARD", now: Date.now() });
              pushNav({ screen: "ORDER_BOARD", overlay: null });
              setSlotEditorScreen("ORDER_BOARD");
            } else {
              pushNav({ screen: "SHOP", overlay: null });
              setSlotEditorScreen("SHOP");
            }
            setSlotEditor(kind);
          }}
          onClose={() => dispatch({ type: "DISMISS_SHOP_EXPANSION" })}
        />
      )}
      {purchaseSheet && (
        <PurchaseSheet
          store={activePurchaseStore()}
          waitingCount={purchaseWaitingCount(state.shop, stageCapOf(state))}
          owned={fullGameAccess}
          autoPrompt={purchaseSheet.auto}
          onEntitlementGranted={handleEntitlementGranted}
          onClose={() => setPurchaseSheet(null)}
        />
      )}
      {homeIsClear && weeklyReward.dialog && (
        <WeeklyRewardDialog credited={weeklyReward.dialog.credited} totalPitz={weeklyReward.dialog.totalPitz} onClose={weeklyReward.dismiss} />
      )}

      {isLeaveHomeConfirmOpen && (
        <LeaveHomeConfirmDialog
          baked={mission.mode === "FREE" && journalToSettleOnLeave(state) !== null}
          onContinue={handleCancelLeaveHome}
          onConfirm={executeGoHome}
        />
      )}
    </div>
  );
}

export default App;
