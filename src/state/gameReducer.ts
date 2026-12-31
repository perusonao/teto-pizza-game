import type { RegularsSaveState } from "./save/regularsSave";
import type { AdvancedOrdersSaveState } from "./save/advancedOrdersSave";
import {
  downgradeAdvancedOrder,
  presetAdvancedOrder,
  noteAdvancedGateFailure,
  pruneOrphanAdvancedMarks,
  settleAdvancedServe,
  startAdvancedRound,
  type ActiveAdvancedOrder,
  type AdvancedOrderCredit,
  type AdvancedOrderKind,
} from "./advancedOrders";
import { applyAdvancedOnBoardChange } from "./advancedOrdersBoard";
import { applyDecline, applyRegularService, type RegularServiceCredit } from "./regulars";
import { drawRequestOnRefill, presetRegularRequest, reconcileRequestsWithBoard } from "./regularsBoard";
import type { ShopGrowthSaveState } from "./save/shopGrowthSave";
import { isShopPromotionActive, recordLunchRushServed, recordServedOrderRecipe } from "./save/shopGrowthRecords";
import { rankUpReadyAfter, type RankUpReadyNotice } from "./rankUpState";
import { stageCapOf, stageShopOf } from "./shopStage";
import { canExpandToRankLevel, menuChapterLimit } from "./purchase/fullGameAccess";
import { applyOpeningGrant, midStageArrivalIds, MID_STAGE_GRANT_ID, OPENING_GRANT_PIZZAS, rankGrantId, type OpeningGrantNotice } from "./shopScaleGrants";
import { shopScaleForRank } from "../logic/progression/shopScale";
import { expandShopGrowth, recordKakedashi } from "./save/shopExpansion";
import type { ShopSetupSaveState } from "./save/shopSetupSave";
import {
  autoAddNewCandidates,
  boardMenuSelection,
  decideShopSelection,
  isOutsideSupply,
  shopSlotView,
  supplyRestriction,
  type ShopSlotKind,
} from "./shopSlots";
import type { WeeklyRewardsSaveState } from "./save/weeklyRewardsSave";
import { settleWeeklyRewards, type WeeklyRewardsServerAnswer } from "./save/weeklyRewardsSettle";
import { findOrderForRecipe, getNextFreeOrder, type NextFreeOrderOptions, type Order } from "../data/orders";
import { getRecipe, RECIPES, type Recipe, type RecipeId } from "../data/recipes";
import {
  freeCookingProfile,
  getCookingProfile,
  postBakeSteps,
  preBakeSteps,
  type CookingProfile,
} from "../data/cookingProfiles";
import { buildMaterialUnlockNotice, type MaterialUnlockNotice } from "./materialEntitlement";
import { activeProgressionModel, completeReputationTable, type ProgressionModel } from "../logic/progression/progressionModel";
import { menuDevelopmentServiceQuality, orderReputationGain, serviceQualityOf } from "../logic/progression/serviceQuality";
import {
  activeShopCatalog,
  addReputation,
  catalogChapterOf,
  chapterForReputation,
  isRecipeStageOpenAt,
  markAwaitingMenu,
  settleAwaitingMenu,
  cappedReputationGain,
  type ReputationGain,
} from "../logic/progression/shopProgression";
import {
  EMPTY_SHOP_PROGRESS,
  researchPointBalanceOf,
  researchPointsEarnedOf,
  acquiredDescriptionIdsOf,
  lunchRushServedTotalOf,
  type ShopProgressState,
} from "../logic/progression/shopProgress";
import { researchPointsForStage, researchTrialStage } from "../logic/progression/researchPoints";
import type { ShopHintItemKind } from "../logic/progression/shopHints";
import { purchaseShopHintFor } from "./shopHintState";
import {
  grantDescriptionReward,
  milestonesCrossed,
  revokeDescriptionReward,
  type DescriptionRewardNotice,
  type DescriptionRewardSource,
} from "../logic/descriptionRewardGrant";
import { buildHintLine } from "../data/hints";
import { undoablePlacementIndex } from "./undoPlacement";
import { exceedsSauceCaps, planSauceCommit, sauceUsedByKind } from "./sauceLedger";
import { isAllowedSauceDepositBatch, isPresenceDabSauce } from "../logic/sauceInteractionPolicy";
import { roundRunsFinish } from "./finishEngine";
import { deferFreeCookAtBake } from "./finishFreeCook";
import { freeCookFinishEnabled } from "../data/freeCookFinishGate";
import { buildFinishHintLine } from "../data/finishHint";
import { getIngredient, STARTER_INGREDIENT_IDS } from "../data/ingredients";
import { applyMarketCart } from "../logic/marketCart";
import type { DialogueLine } from "../data/dialogue";
import type { ScoreBreakdown } from "../logic/scoring";
import type { BakeState } from "../logic/bake";
import {
  advanceStepTiming,
  excludeActiveStepSpan,
  finishCookingTiming,
  pauseCookingTiming,
  resumeCookingTiming,
  startCookingTiming,
  type CookingTimingState,
} from "../logic/cookingTiming";
import type { ScoringV2Result } from "../logic/scoringV2";
import {
  bakeCompletionFailure,
  type BakeCompletionFailure,
  type PizzaCompletionResult,
} from "../logic/completionGate";
import { purchaseFirstPack, refillPack } from "../logic/materialShop";
import { applyPitzCredit, PITZ_FIRST_DISCOVERY_BONUS, type PitzCredit } from "../logic/pitzReward";
import { toScoreBreakdownV3, withCutDeductionV3, type ScoringV3Result } from "../logic/scoringV3";
import { evaluateCookingEfficiency, type CookingEfficiencyCredit } from "../logic/efficiency";
import {
  ensureOrderBoardDetailed,
  evaluateOrderCredit,
  isOrderBoardUnlocked,
  orderStageBonusPitz,
  replaceServedOrder,
  type ActiveBoardOrder,
  type OrderBoard,
  type OrderBoardContext,
  type OrderCredit,
} from "./orderBoard";
import { discoveredRecipeIds, isDiscovered, registerScoreToDex, registerUnratedToDex, EMPTY_DEX, type DexState } from "./dex";
import { RECIPE_DISCOVERY_CATALOG } from "../data/discoveryCatalog";
import { evaluateDiscovery, type DiscoveryOutcome } from "../logic/discovery/matcher";
import { signatureOfPizza } from "../logic/discovery/signature";
import { registerDiscoveryToDex } from "./discoveryRegistration";
import { createTrialNotebook, type TrialNotebook } from "../logic/discovery/trialNotebook";
import { sanitizeStringArray, sanitizeToppings } from "../logic/scoringV2/boundary";
import { lastShownLineOf, recordFailedResearchAttempt, recordTrialAttempt, type LastTrialAttempt } from "./trialRecord";
import type { TechniqueId } from "../data/techniques";
import {
  productionTechniqueContext,
  resolveRoundTechniques,
  techniqueRoundEligibility,
} from "../logic/techniques/runtime";
import { FREE_COOK_BAKE_TARGET, FREE_COOK_ORDER, FREE_COOK_RECIPE, isFreeCookRecipe } from "../data/freeCook";
import { finalizeRound, resolveMenuDevelopmentPizza, type UnmatchedFreeCookFinalization } from "./finalizeRound";
import { buildPendingRound, withJournalPizza, type PendingRound } from "./pendingRound";
import { canRebake } from "./rebake";
import { RESEARCH_IDENTIFY_ENABLED } from "../logic/discovery/researchIdentifyFlag";
import { addResearchExclusions, type ResearchExclusions } from "./researchExclusions";
import { researchResultRows, type ResearchResultRow } from "../logic/discovery/researchResultRows";
import { isHowLayerLineFor, researchRowsFeedback } from "../logic/discovery/researchResultFeedback";
import { howLayerNearMiss } from "../logic/discovery/howLayerNearMiss";
import { canStartGuidedRound, isRecipeCookable } from "./recipeDiscoveryState";
import {
  canPlaceIngredient,
  canPlacePostBakeIngredient,
  EMPTY_INVENTORY,
  type InventoryState,
  addInventory,
  consumedInventory,
} from "./inventory";
import { isShopScaleEnabled } from "./shopScaleFlag";
import {
  activeStarterStockForRound,
  applyStarterAutoRefill,
  consumeStarterLedger,
  isStarterIngredient,
  purchaseStarterPack,
  roundConsumesStarters,
  starterStockMapOf,
  type StarterStockMap,
} from "./starterPantry";
import { cookableMissionRecipeIds, missionOrderRecipeIds, pickMissionOrder } from "../mission/lunchRush";
import { getDinnerMission } from "../mission/dinner/dinnerMission";
import { SHOP_DINNER_FIRST_CLEAR_REPUTATION } from "../mission/dinner/dinnerShopBalance";
import { dinnerMenuMembership } from "./dinnerProgression";
import { dinnerRunReducer, startDinnerRun, type DinnerRunState } from "../mission/dinner/dinnerRun";
import {
  dinnerAttemptView,
  dinnerBakePlanView,
  planDinnerBake,
  resolveDinnerAttempt,
} from "../mission/dinner/dinnerResultDetection";
import type { DinnerSession, DinnerSettlementView } from "../mission/dinner/dinnerSession";
import { getDinnerRewardTable } from "../mission/dinner/dinnerReward";
import { decideDinnerSettlement, dinnerRunKey } from "../mission/dinner/dinnerSettlement";
import {
  dinnerRecordForSettlement,
  EMPTY_DINNER_MISSION_RECORDS_STATE,
  type DinnerMissionRecordsState,
} from "./dinnerMissionRecordsSave";
import type { QualityStars } from "../logic/scoring";
import { isCookingStepRound, isDinnerRound, isPracticeRound, registersToDexAtResult, roundKindFor, type RoundKind } from "./roundKind";
import {
  addCutLine,
  createCutState,
  evaluateCutState,
  type CutState,
} from "../logic/cut/state";
import { isEdgeToEdgeCutLine, resolveRequestedSliceCount, type CutLine } from "../logic/cut/types";
import { requiredCutCount } from "../logic/cut/evaluation";
import { normalizeCutLine } from "../logic/cut/trace";
import { isValidDoughShape, type DoughShape } from "../logic/doughShape";
import { isValidSquareDough, type SquareDough } from "../logic/pan/squareDough";
import { activePanShape } from "../preview/panShapePreview";
import { getPanGeometry } from "../logic/pan/panGeometry";
import { anchorCandidates, isSqueezeIngredientId, normalizeTrail, shiftTrail, trailAnchor } from "../logic/squeeze";
import { cookingProfileForPan } from "../logic/pan/panProfile";
import { effectivePanShape } from "../logic/pan/effectivePan";
import type { PanShape } from "../logic/pan/panShape";
import { panSwitchOffered, pizzaWithPan, type PanChoice } from "./panSelection";
import { doughSwitchOffered, pizzaWithDough, startingPizzaFor } from "./doughSelection";
import type { DoughKind } from "../logic/dough/doughKind";
import { findOpenSpotOnPan } from "../logic/pan/panPlacement";
import { canPrepIngredient } from "../data/prepIngredients";
import { canSearIngredient } from "../data/searIngredients";
import { searExperienceEnabled } from "../data/searExperienceGate";
import { recipeSearTarget } from "../logic/sear/searWindow";
import { searHintJa } from "./searNotice";
import { canSteamIngredient } from "../data/steamIngredients";
import { steamExperienceEnabled } from "../data/steamExperienceGate";
import { prepExperienceEnabled } from "../data/prepExperienceGate";
import {
  resolveHintSession,
  researchAttemptContext,
  isValidResearchTarget,
  needsResearchTargetChoice,
  type HintSession,
} from "./discoveryHint";
import type { DiscoveryHintPurchases } from "../logic/discovery/hintPurchase";
import {
  findOpenSpot,
  MIN_TOPPING_DISTANCE,
  isValidSauceDepositBatch,
  type PizzaState,
  type PlacementFeedback,
  type SauceDeposit,
} from "./pizzaState";

/** Recipe Cooking Steps 1.0 Phase 1A (docs/design/TETO_RECIPE-COOKING-STEPS_1.0.md §8): adds
 *  `POST_BAKE`, a phase between BAKE and RESULT that hosts any step a recipe's `CookingProfile`
 *  places after BAKE (CUT/FINISH). Every one of the 15 shipped recipes has an empty post-BAKE
 *  step list (`../data/cookingProfiles.ts`'s `DEFAULT_COOKING_PROFILE`), so `CONFIRM_BAKE` below
 *  skips `POST_BAKE` entirely and lands directly on `RESULT` for all of them, exactly as before
 *  this phase -- `POST_BAKE` is reachable only via a recipe-specific profile, and Phase 1A
 *  activates none. */
export type GamePhase = "ORDER" | "PREPARE" | "BAKE" | "POST_BAKE" | "RESULT" | "DISCOVERED";

/** Issue #32 Phase 2: the canonical, reducer-authoritative sub-step of the PREPARE/POST_BAKE
 *  phases' making flow, one-way only (see CONFIRM_MAKING_STEP below). A string union rather than
 *  a numeric index so Issue #33 could prepend "DOUGH" (now done) without renumbering anything
 *  else. `activeCategory` (App.tsx) is a *view* of this field, never the other way around -- the
 *  reducer is the only place this contract is enforced.
 *
 *  Recipe Cooking Steps 1.0 Phase 1A (docs/design/TETO_RECIPE-COOKING-STEPS_1.0.md §8): widened
 *  from the original 4-value union (DOUGH/SAUCE/CHEESE/TOPPING) to represent every step the
 *  design doc's taxonomy (§3) names, so a future recipe's `CookingProfile`
 *  (../data/cookingProfiles.ts) and Phase 1A-T's per-step timing (§22.2) can be typed against the
 *  full set now. CUT/FOLD/SEAL/EDGE_FILL/FINISH have zero gameplay behind them in this phase --
 *  no reducer case, no UI, no `CookingProfile` entry ever produces one of these five for any of
 *  the 15 shipped recipes (`DEFAULT_COOKING_PROFILE` never includes them) -- they exist purely so
 *  the type is representable ahead of the step-implementation phases that will give each one real
 *  behavior (design doc §21's roadmap). */
export type MakingStep = "DOUGH" | "SAUCE" | "CHEESE" | "TOPPING" | "FOLD" | "SEAL" | "EDGE_FILL" | "CUT" | "FINISH";

/** Generalizes the old module-level `MAKING_STEP_ORDER`/`nextMakingStep` (Issue #32 Phase 2) into
 *  a pure, order-agnostic "advance one step within this list, clamped at the end" helper --
 *  Recipe Cooking Steps 1.0 Phase 1A (§8) now calls this with the *active round's* own
 *  `preBakeSteps(state.cookingProfile)`/`postBakeSteps(state.cookingProfile)` instead of one
 *  global constant, so a recipe-specific sequence can be walked the exact same way the fixed one
 *  always was. For every recipe on `DEFAULT_COOKING_PROFILE`, `steps` here is always exactly
 *  `["DOUGH", "SAUCE", "CHEESE", "TOPPING"]` -- byte-identical to the pre-Phase-1A behavior. */
function nextStepWithin(step: MakingStep, steps: readonly MakingStep[]): MakingStep {
  const index = steps.indexOf(step);
  return steps[Math.min(index + 1, steps.length - 1)];
}

/** Contract 2.1: the disclosed RESULT judgments of one attempt (the label is fixed at REGISTER_TO_DEX, never recomputed). */
export interface LastResearchRows {
  labelJa: string;
  rows: readonly ResearchResultRow[];
  /** 4+ unknown toppings were used: no individual topping row is disclosed (the copy is the UI's). */
  toppingOverCap: boolean;
  /** known(T) at evaluation time (before this attempt's positives were stored). Display-only: it lets the RESULT mark a
   *  used ingredient as "already known" (✓); it is never a judgment, never persisted, never in the Notebook. */
  knownIngredientIds: readonly string[];
  /** Issue #944 Phase 3/4 (Contract 2.2 §16): the RESULT shows the L1 line ("the ingredients match, the way of cooking
   *  differs"); 2 = L2, the player was already shown L1 for this label and this combination (F-6). Never names an axis.
   *  Absent -> no line. */
  howLayer?: 1 | 2;
}

/** B案 Phase 3b: an identified recipe waiting for its stage (RESULT copy). */
export interface IdentifiedAwaiting {
  recipeId: RecipeId;
  /** The recipe's stage (1-5); the stage's shop form names when it joins the menu. */
  chapter: number;
  /** True when this round identified it (a first exact match); false for a repeat while it still waits. */
  firstTime: boolean;
}

/** B案 Phase 3b: identified recipes that joined the menu in this round (RESULT's stage-opening banner). */
export interface MenuEntryNotice {
  recipeIds: readonly RecipeId[];
  /** Pitz paid for them (the menu-development bonus each), already in `pitzBalance`. */
  bonusPitz: number;
  /** Reputation paid for them, already in `shop.reputation`. */
  reputation: number;
}

/** #1002 PR-B: what one expansion did (`GameState.lastShopExpansion`). Session-only. */
export interface ShopExpansionNotice {
  targetRank: number;
  fee: number;
  /** The stages before / after, as the stage readers see them (for `stageOpeningView`, the same list RESULT used to show). */
  stageGain: ReputationGain;
  /** Identified recipes that joined the menu now, with their bonus. */
  enteredRecipeIds: readonly RecipeId[];
  bonusPitz: number;
  reputationGained: number;
  /** Materials that arrived with the opened stages. */
  newMaterialIds: readonly string[];
  /** 店の規模 P4（§4.2 (a)）: 開店祝い（材料 1 種につきピザ 3 枚分）。`shopScaleEnabled` が OFF のときは付かない。 */
  openingGrant?: OpeningGrantNotice;
  /** 店の規模 P4（§3.1・§4.9 (3)）: 拡張で増えた枠（前→後）。`shopScaleEnabled` が OFF のときは付かない。 */
  slotGain?: { menu: { from: number; to: number }; supply: { from: number; to: number } };
}

export interface GameState {
  phase: GamePhase;
  order: Order;
  recipe: Recipe;
  /** Recipe Cooking Steps 1.0 Phase 1A (docs/design/TETO_RECIPE-COOKING-STEPS_1.0.md §8):
   *  snapshotted once per round (`buildOrderState`/`startPreparingRecipe` below, mirroring how
   *  `recipe` itself is already snapshotted), the same way `getReferencePizza` is looked up
   *  on demand rather than stored -- except this *is* stored, because `nextStepWithin` below
   *  needs a stable ordered list to walk for the whole round, not a value re-derived per call.
   *  `preBakeSteps`/`postBakeSteps` (../data/cookingProfiles.ts) derive the active PREPARE/
   *  POST_BAKE sub-sequence from this on demand. Never persisted -- transient exactly like
   *  `pizza`/`score` (`state/persistence.ts` never serializes `GameState`). */
  cookingProfile: CookingProfile;
  pizza: PizzaState;
  /** Issue #32 Phase 2 / Issue #33 D1: which making step (DOUGH/SAUCE/CHEESE/TOPPING) is
   *  currently open for interaction. Always "DOUGH" for a fresh round (`buildOrderState`
   *  below) and after RESET_PIZZA -- a discarded pizza re-enters the making flow at the
   *  start. Only CONFIRM_MAKING_STEP advances it, and only forward. */
  makingStep: MakingStep;
  /** Bumped by CONFIRM_MAKING_STEP (and by RESET_PIZZA alongside its own `makingStep` reset)
   *  so PizzaStage/IngredientTray's existing `resetToken`-style gesture-abort effects can key
   *  off a step transition exactly like they already key off a whole-pizza reset -- a gesture
   *  in flight when a step confirms must not be able to commit into the step that follows it. */
  makingStepToken: number;
  score: ScoreBreakdown | null;
  bakeState: BakeState | null;
  /** Phase 4A-2 / A1: Scoring 2.0's own result (src/logic/scoringV2/), computed once at
   *  CONFIRM_BAKE from the exact canonical pizza that was just baked -- never App.tsx's
   *  UI-only live-preview useMemo (see ../logic/scoringV2/index.ts's own file header). This IS
   *  what `score` above is derived from that same CONFIRM_BAKE case, via
   *  `toLegacyScoreBreakdown` -- i.e. it feeds `score`/Dex/Mission/progression, it is not a
   *  side channel. Additive/transient only: never persisted (src/state/persistence.ts never
   *  serializes GameState at all). Null until the first CONFIRM_BAKE of a round, and reset to
   *  null for every fresh round (`buildOrderState` below) so a stale previous round's result
   *  can never leak into a new one's PREPARE/BAKE phases. */
  scoringV2Result: ScoringV2Result | null;
  /** Scoring 3.0 S2 (Issue #176): the Scoring 3.0 result `score` is derived from (CUT deduction included once CUT is confirmed),
   *  or null when the round is scored by Scoring 2.0 (Lunch Rush, the square pan -- `usesScoringV3`, ./finalizeRound.ts). Same
   *  lifecycle as `scoringV2Result`: set at CONFIRM_BAKE / FINISH, never persisted, reset for every fresh round. */
  scoringV3Result: ScoringV3Result | null;
  /** Completion Gate Phase 1 (../logic/completionGate.ts): PASS/FAILED for the exact pizza
   *  `scoringV2Result` was just computed from, at the same CONFIRM_BAKE step. FAILED gates
   *  REGISTER_TO_DEX's own Dex/BEST/Starter-Grant/Pitz side effects (see that case below) --
   *  Scoring 2.0 itself is computed either way (never gated on this), since a FAILED pizza's
   *  score is simply never used, not undefined. Null until the first CONFIRM_BAKE of a round,
   *  reset to null for every fresh round, same lifecycle as `scoringV2Result`. */
  completion: PizzaCompletionResult | null;
  dex: DexState;
  /** Canonical OWNED ingredient ids (Phase 3C-3+). Always a superset of the Starter Set.
   *  Mutated by PURCHASE_INGREDIENT (Phase 3C-5); every other action carries it through
   *  unchanged from the previous round. */
  ownedIngredientIds: readonly string[];
  /** Canonical Pitz balance (Phase 3C-5, SSOT section 3). Mutated by PURCHASE_INGREDIENT /
   *  RESTOCK_INGREDIENT / PURCHASE_DISCOVERY_HINT (spend), CLAIM_MISSION_REWARD and
   *  REGISTER_TO_DEX's reward (earn) only -- never by anything else, including the
   *  round machinery itself (making/serving a pizza never touches this directly). */
  pitzBalance: number;
  /** Save v2 / Inventory E1: canonical consumable stock, keyed by ingredient id
   *  (../state/inventory.ts). Separate from `ownedIngredientIds` -- this is "how many units
   *  remain," not "can this ever be placed." No reducer case mutates this in E1 (that's E2's
   *  job); every action that isn't a "start a new round" path carries it through unchanged via
   *  its existing `{ ...state, ... }` pattern, same as `ownedIngredientIds` today. */
  inventory: InventoryState;
  /** Economy & Progression 1.0 EP4: the exactly-once Starter Grant ledger (../state/
   *  starterStock.ts's `applyStarterGrants`) -- every recipe id whose free Starter Stock has
   *  ever been credited to `inventory`/`ownedIngredientIds`, so a later call (this round's own
   *  REGISTER_TO_DEX/MISSION_NEXT_ORDER, a future round, a reload, a future Achievement Reset)
   *  can never grant it a second time. Deliberately a separate concept from `dex`'s own
   *  discovery/unlock state -- "is this recipe currently unlocked" and "has its Starter Grant
   *  ever been claimed" must never be conflated, or a future Dex reset would either re-grant
   *  (if conflated one way) or permanently softlock the recipe after a reset (if conflated the
   *  other way). Progression 2.0 I4b-3 retired EP4: nothing mutates this any more; every action
   *  carries it through unchanged and it stays persisted, so a rollback to a pre-I4b build can
   *  never re-grant a recipe that was already claimed. */
  starterGrantClaimedRecipeIds: readonly string[];
  /** Progression 2.0 W1 Integration I4b-3 (REC-04 OD-REC04-1): every material the Discovery
   *  Ladder has unlocked for the Shop (`resolveShopModelEntitlement`). A
   *  ledger -- only ever grows. Unlocking grants no stock; `purchaseFirstPack` is what makes a
   *  material OWNED. Resolved at the same places EP4 used to grant (REGISTER_TO_DEX,
   *  MISSION_NEXT_ORDER, App.tsx's load path); carried through every other action unchanged. */
  unlockedForShopIngredientIds: readonly string[];
  /** Progression 2.0 Phase 3-3 (Issue #198): how many free-cook rounds in a row have resolved
   *  to something other than a new match (ORIGINAL/AMBIGUOUS/INCOMPLETE_MATCH/FAILED,
   *  `CONFIRM_BAKE`'s own `freeCook.kind !== "MATCHED"` branch below) while the Dex is still
   *  completely empty -- drives `buildHintLine`'s pre-first-discovery hint escalation
   *  (../data/hints.ts). Carried through every "fresh round" path via `ProgressionCarry` (unlike
   *  `hint`/`lastPitzCredit`/..., it must survive a retry, not reset each round, or the
   *  escalation could never advance); frozen the instant any recipe is ever discovered, since
   *  `CONFIRM_BAKE` only increments it while the Dex has zero discoveries. Transient -- never
   *  persisted, always starts at 0 for a fresh session load, same as every other `lastX`
   *  discovery/reward snapshot on this type. */
  preDiscoveryFreeCookAttempts: number;
  /** Discovery Hint 2.0 (Issue #229, 229-B): the Free Cooking hint sheet's target and revealed
   *  step (./discoveryHint.ts). Session-only: carried across rounds through `ProgressionCarry`
   *  so one discovery search keeps its target, never persisted (a reload starts at H0). */
  hintSession: HintSession | null;
  /** Discovery 3.0 Research Recipe (#346 S3): the Research Target the player picked from a Dex Research
   *  Entry card -- the subject of the Research UI and of Hint requests ONLY. It is never read by the
   *  matcher / CONFIRM_BAKE / REGISTER_TO_DEX (any exact recipe is discovered as always). Session-only:
   *  carried across Free Cooking retries through `ProgressionCarry`, never persisted (no save field). */
  researchTargetId: string | null;
  /** Discovery Hint Economy 1.0 (Issue #232, HE-1): `recipeId -> highest purchased hint level`,
   *  the persisted ledger (./persistence.ts). Only a successful hint purchase raises a level; no
   *  action ever lowers or removes one (an entry stays after its recipe is discovered). Carried
   *  through every "fresh round" path via `ProgressionCarry`, like `pitzBalance`. */
  discoveryHintPurchases: DiscoveryHintPurchases;
  /** Discovery Hint 3.0 (Issue #238, H3-3): `recipeId -> purchased Selectable Hint fact ids`, the
   *  persisted Hint 3.0 ledger (H3-2, ./persistence.ts). Pitz no longer buys a hint (Phase 5 PR-3, K7), so nothing
   *  adds to it any more; nothing removes an entry. Unknown / future ids loaded from the save are kept as is.
   *  Carried through every "fresh round" path via `ProgressionCarry`. */
  discoveryHintFacts: Readonly<Record<string, readonly string[]>>;
  /** 229-B: the hint sheet is open. Only SHOW_HINT during a Free Cooking PREPARE sets it; every
   *  fresh round (`buildOrderState`) closes it. Transient, never persisted. */
  hintSheetOpen: boolean;
  /** Idempotency key for CLAIM_MISSION_REWARD (Phase 3C-5): the Mission run id
   *  (`MissionState.runId`, ../mission/lunchRush.ts) whose Pitz reward has already been
   *  applied to `pitzBalance`. A run's reward is granted at most once no matter how many
   *  times CLAIM_MISSION_REWARD is dispatched for it (rerenders, StrictMode double effects,
   *  Dex/overlay toggling, ...) -- see that action's reducer case below. `null` until the
   *  first Mission run in this session completes; deliberately not persisted (Mission run
   *  identity has no meaning across a reload, same as `MissionState` itself). */
  lastClaimedMissionRunId: number | null;
  /** True for the whole lifetime of a Mission round. Sauce parity deliberately does not use
   *  this as an interaction gate: FREE and Lunch Rush resolve the same recipe sauce profile
   *  and dispatch through the same reducer action. Transient only; never persisted. */
  isMissionRound: boolean;
  /** Dinner Mission DM-2 (Issue #239): the explicit round authority (./roundKind.ts). Set once by
   *  `buildOrderState` for every round; `isMissionRound` / `freeCook` always agree with it. */
  roundKind: RoundKind;
  /** Dinner Mission DM-2: the Dinner run while a Dinner Mission is on screen, else `null`. Never
   *  saved. Non-null exactly when `roundKind === "DINNER"`. */
  dinner: DinnerSession | null;
  /** Dinner Mission DM-4-3: the saved per-mission records (./dinnerMissionRecordsSave.ts), hydrated
   *  from the save and carried through every round. Changed ONLY by the CLEAR settlement in
   *  `dinnerResolve`, in the same state step as its Pitz; App's persistence effect stores both in one
   *  write. Blocked missions (broken saved record) are part of it and are never settled. */
  dinnerMissionRecordsState: DinnerMissionRecordsState;
  /** Issue #212 (H-R): recipes skipped as short in the current Lunch Rush run -- SOLD OUT for the
   *  rest of it, never drawn again (stock cannot rise mid-run: the Shop is not reachable while
   *  PLAYING). Run-local: MISSION_SKIP_ORDER adds to it, MISSION_NEXT_ORDER carries it,
   *  MISSION_RESET_ORDER (a new run) and every FREE round (`buildOrderState`) reset it to `[]`.
   *  Never persisted. */
  missionSoldOutRecipeIds: readonly string[];
  justDiscovered: boolean;
  /** True when REGISTER_TO_DEX just improved this recipe's Dex BEST (including its very
   *  first discovery, which trivially sets the first BEST). RESULT/DISCOVERED UI uses this
   *  to show a "NEW BEST!" moment for repeat plays specifically. */
  justGotNewBest: boolean;
  hint: DialogueLine | null;
  placement: PlacementFeedback | null;
  /** Cooking Prep Phase 1 (PR-A): ingredient ids the player has prepped (炒めた) this round. Transient and ingredient-level: absent = none.
   *  Display-only -- scoring, identification, inventory, completion, the Dex and every save read `pizza` / `recipe` only, never this.
   *  Never persisted; RESET_PIZZA removes the property itself. See ../data/prepIngredients.ts, ../data/prepExperienceGate.ts. */
  preparedIngredientIds?: readonly string[];
  /** Cooking Prep Phase 1B: how far into the pan time each prepped ingredient was taken out (0..1, `PREP_INGREDIENT`'s `progress`). Transient, display-only,
   *  same life as `preparedIngredientIds`: never persisted, removed by RESET_PIZZA, read by nothing but the piece colour. Absent = the cooked look. */
  preparedLook?: Readonly<Record<string, number>>;
  /** Cooking Sear Phase 1 (Issue #724): how far each long-press-seared ingredient was seared (0..1, `SEAR_INGREDIENT`'s `amount`). Transient and display-only:
   *  never persisted, removed by RESET_PIZZA, read by nothing but the piece colour. Its keys are the seared ingredients. Absent = none. Independent of the 炒める prep. */
  searedLook?: Readonly<Record<string, number>>;
  /** Cooking Steam Phase 1 (Issue #726, S2): how far each steamed ingredient (clam / mussel) was steamed (`STEAM_INGREDIENT`'s `amount`, the number `steamResultOf` keeps, 0..1).
   *  Transient and display-only, same life as `searedLook`: never persisted, removed by RESET_PIZZA, read by nothing but the piece look. Its keys are the steamed
   *  ingredients. Absent = none. Independent of the 炒める prep and the 炙り sear. */
  steamedLook?: Readonly<Record<string, number>>;
  /** Issue #38 E-P1/E-P2: canonical transient RESULT/DISCOVERED display snapshot for the
   *  per-pizza Pitz credit `REGISTER_TO_DEX` just applied (../logic/pitzReward.ts) -- the display
   *  layer reads these five numbers rather than recomputing any of them (same discipline
   *  `scoringV2Result` already follows). `null` until `REGISTER_TO_DEX` actually credits a round
   *  (FREE only -- Lunch Rush's `MISSION_NEXT_ORDER` never sets this, so it never leaks a
   *  per-pizza number into Lunch Rush's own unchanged per-run reward), and reset to `null` for
   *  every fresh round (`buildOrderState` below) so a stale previous round's credit can never
   *  leak into a new one. Never persisted -- transient exactly like `score`/`scoringV2Result`. */
  lastPitzCredit: PitzCredit | null;
  /** Progression 2.0 I4b-3/4: transient NEW MATERIAL notice for the materials REGISTER_TO_DEX's
   *  ladder resolution just unlocked for the Shop (./materialEntitlement.ts), rendered by
   *  ResultPanel with a Shop CTA. `null` when nothing new was unlocked; reset to `null` every
   *  fresh round (`buildOrderState` below) like `lastPitzCredit`; never persisted. It replaces
   *  EP4's retired Starter Grant notice (`lastStarterGrantNotice`, removed). */
  lastMaterialUnlockNotice: MaterialUnlockNotice | null;
  /** Batch 6 PR-3 (OD-B6-PR3-1): materials newly unlocked while serving the CURRENT Lunch Rush run
   *  (`MISSION_NEXT_ORDER`'s `newlyUnlockedMaterialIds`, in unlock order, no duplicates), announced on the
   *  run's result overlay. Transient like `lastMaterialUnlockNotice`: never persisted, emptied when a run
   *  starts and on every non-Mission round. */
  missionMaterialUnlockIds: readonly string[];
  /** Cooking Time CT1/CT2: deterministic FREE-only "active making" timing (../logic/
   *  cookingTiming.ts), spanning `BEGIN_PREPARE`/an equivalent fresh-PREPARE entry (SELECT_RECIPE,
   *  RETRY_SAME_RECIPE) through `START_BAKE` -- BAKE's own needle-tap minigame is deliberately
   *  excluded (Fresh Audit boundary recommendation D). Always `null` for a Mission round
   *  (`isMissionRound`) -- Lunch Rush keeps its own unrelated `MissionClock`
   *  (../mission/lunchRush.ts) untouched, and this field is never read by any Mission/Scoring
   *  code path (CT2's own Efficiency bonus below is FREE-only for the same reason). Never
   *  persisted (`persistence.ts` never serializes `GameState`, same as `score`/`scoringV2Result`
   *  above). `completedMs` stays populated (not reset) across REGISTER_TO_DEX's RESULT ->
   *  DISCOVERED transition (that is in fact exactly where CT2's `lastEfficiencyCredit` below
   *  reads it from) and across DISCOVERED -> a same-order RESET_PIZZA is not possible (RESET_PIZZA
   *  is PREPARE-only); every "start a new round" path resets this to `null` via
   *  `buildOrderState`/`startPreparingRecipe` below, same as `score`/`scoringV2Result`. **CT2
   *  policy change**: `RESET_PIZZA` (mid-PREPARE discard/redo) is *not* one of the "start a new
   *  round" paths that resets this -- see its own reducer case below for why the same run's clock
   *  now continues through a reset uninterrupted, superseding CT1's original "fresh timer on
   *  reset" behavior (see docs/reports/TETO_COOKING-TIME_CT2_Efficiency-Result.md's RESET policy
   *  section for the full A/B/C comparison this decision is based on). */
  cookingTiming: CookingTimingState | null;
  /** Cooking Steps 2.0 FINISH engine (D1b, Issue #294): the bake value confirmed at CONFIRM_BAKE, held ONLY while the
   *  round waits in FINISH so the FINAL evaluation (CONFIRM_MAKING_STEP leaving FINISH) can re-judge the finished pizza
   *  against the same bake. `null` in every other situation -- always for a recipe without FINISH -- and reset to `null`
   *  the moment FINAL has run, which is also what makes FINAL run at most once. Transient: never persisted. */
  bakeValue: number | null;
  /** Issue #886: set by `REBAKE` (practice only). This pizza already paid its stock at the first CONFIRM_BAKE, so baking it
   *  again consumes nothing. Absent on every fresh round (`buildOrderState` never carries it over). Never persisted. */
  bakeStockPaid?: true;
  /** Save R8 (Issue #617, J-B): the journal of the round in progress, held from the moment a bake that still has post-BAKE steps
   *  (CUT / FINISH) is confirmed until the round reaches RESULT. It is what the save holds besides the consumed stock, so the
   *  round can be completed from the save alone (./pendingRoundSettle.ts). Only a Guided or Free Cooking round has one (Lunch
   *  Rush and Dinner never do), and only when CONFIRM_BAKE was given a `roundId`. Not carried to the next round
   *  (`ProgressionCarry` has no field for it), never part of a score: a mirror of what App committed to storage. */
  pendingRound: PendingRound | null;
  /** Save R8 (Lunch Rush L-1): the stock a Lunch Rush bake took, held until the pizza is SERVED. While it is set the save keeps the
   *  stock as it was before the bake (stock + this); a leave without serving (HOME, exit, a new run, a pizza finished after time up) puts it back in memory
   *  too, so the leave and a reload agree. `null` for every other round and once the pizza is served. */
  unservedConsumption: InventoryState | null;
  /** Cooking Time CT2: canonical transient RESULT/DISCOVERED display+reward snapshot for this
   *  round's "手際" (Efficiency) evaluation (../logic/efficiency.ts) -- `null` whenever
   *  `lastPitzCredit` is also `null` (Mission round) or `cookingTiming.completedMs` never
   *  finalized (should not happen for a FREE round that reached RESULT). Strictly additive to
   *  `lastPitzCredit`: never read by `computeScoringV2`/`ScoreBreakdown.total`, and never folded
   *  into `pitzReward.ts`'s own `baseReward x qualityMultiplier` -- `REGISTER_TO_DEX` adds
   *  `bonusPitz` on top of `lastPitzCredit.balanceAfter` when crediting `pitzBalance`. Reset to
   *  `null` for every fresh round exactly like `lastPitzCredit`. */
  lastEfficiencyCredit: CookingEfficiencyCredit | null;
  /** B案 Phase 2a (Issue #901): what this round added to the reputation (shop model only; RESULT shows it once). `null` for
   *  a Lunch Rush / Dinner round, and every fresh round. Never saved: the reputation itself is `shop`. */
  lastReputationGain: ReputationGain | null;
  /** 注文ボード（shop モードのみ、./orderBoard.ts）: 並んでいる注文。セッション内だけ（保存しない。再読込で引き直す）。
   *  `ProgressionCarry` で全ラウンドをまたいで残る。最初の注文を提供する前は `null`。 */
  orderBoard: OrderBoard | null;
  /** M2 セーブ形式（docs/design/TETO_SAVE-FORMAT_M2_DESIGN_2026-12-07.md §4）: the three M2 save items, once the game holds
   *  them. When set, `progressionSnapshotOf` passes them to the save, which merges them; when unset, every write leaves the
   *  stored value exactly as it is. `shopSetup`: held only while `shopScaleEnabled` (the stored value; SET_SHOP_SELECTION and
   *  the M-6 auto-add change it).
   *  常連 1.0 PR-2: `regulars` is set at startup only while the regulars flag is on (`REGULARS_ENABLED`, ON in production since 2026-12-13) (./regularsFlag.ts; the stored value, or the
   *  empty state; unset for a newer build's value) and carried through every round. Its presence is what turns the regulars on in
   *  this reducer: REGISTER_TO_DEX settles a served board order (satisfaction, milestones, the request), every refill draws a
   *  request, DECLINE_BOARD_ORDER declines. Unset (the flag off) = today's behaviour exactly. */
  regulars?: RegularsSaveState;
  /** 上級注文 1.0 PR-2: `advancedOrders` is set at startup only while `ADVANCED_ORDERS_ENABLED` is on (./advancedOrdersFlag.ts; the
   *  stored value, or the empty state; unset for a newer build's value) and carried through every round. Its presence is what turns
   *  the advanced orders on in this reducer: every board refill / fill draws the advanced mark, DOWNGRADE_ADVANCED_ORDER takes it
   *  off, TAKE_BOARD_ORDER starts an advanced round, REGISTER_TO_DEX pays the bonus, a gate failure is counted. Unset (the flag off)
   *  = today's behaviour exactly. */
  advancedOrders?: AdvancedOrdersSaveState;
  /** M2-2: set at startup (the stored value, or the §6 migration seed from the reputation; unset only for a newer build's
   *  value) and carried through every round (`ProgressionCarry`). REGISTER_TO_DEX records a served normal order, and
   *  CLAIM_MISSION_REWARD a Lunch Rush's serve count (./save/shopGrowthRecords.ts). M2-3: EXPAND_SHOP pays the fee and promotes
   *  (after `runShopExpansion` committed it), and every reducer step writes 駆け出し (rank 2) once the reputation reaches it
   *  (M-12, ./save/shopExpansion.ts). Nothing reads it for display or play yet. */
  shopGrowth?: ShopGrowthSaveState;
  shopSetup?: ShopSetupSaveState;
  /** Issue #1080 P2: the weekly ranking rewards already paid for (./save/weeklyRewardsSave.ts). Set at startup when the stored value
   *  reads and carried through every round; CREDIT_WEEKLY_REWARD adds a week's Pitz and its marker. */
  weeklyRewards?: WeeklyRewardsSaveState;
  /** P1 (Q-10b): single feature flag snapshot for this state (`SHOP_SCALE_ENABLED = true` in production since 2026-12-13). Never persisted. */
  shopScaleEnabled: boolean;
  /** P1-b (Q-16d): session-only guard for the last JST refill slot applied (prevents repeated refills within the same slot during >=1d clock-skew recovery). Never persisted. */
  lastStarterRefillSlot: number | null;
  /** P1-b (§7): starter ingredient ids replenished by an in-session auto-refill, shown once until dismissed. Never persisted. */
  lastStarterRefillNotice: readonly string[] | null;
  /** 進行中のラウンドがボードから選んだ注文なら、その id と条件。それ以外（最初の誘導注文・練習・メニュー開発・
   *  ランチラッシュ・特別注文・R8 ジャーナルからの完了）は `null`。新しいラウンドごとにリセット。 */
  activeBoardOrder: ActiveBoardOrder | null;
  /** shop の注文（GUIDED・練習以外）1 件の段階係数と条件の精算結果。RESULT が表示する。それ以外は `null`。保存しない。 */
  lastOrderCredit: OrderCredit | null;
  /** 常連 1.0 PR-2（設計書 §4.4）: ボードから選んで提供した注文の常連の精算（満足度の増減・届いた節目・リクエストの結果）。
   *  RESULT（PR-3）が表示する。常連が無効（`regulars` 無し）・ボード外のラウンドは `null`。新しいラウンドごとにリセット。保存しない。 */
  lastRegularCredit: RegularServiceCredit | null;
  /** 上級注文 1.0 PR-2（設計書 §10.2）: 進行中のラウンドが上級の注文なら、その注文と種類（調理の開始時に印から読む）。それ以外は `null`。
   *  新しいラウンドごとにリセット。保存しない。R8 ジャーナルから完了したラウンドは `activeBoardOrder` と同じく常に `null`。 */
  activeAdvanced: ActiveAdvancedOrder | null;
  /** 上級注文 1.0 PR-2（§6.2・§9.4）: 上級の注文を提供した精算（達成・ボーナス）。RESULT（PR-3）が表示する。上級でないラウンドは `null`。保存しない。 */
  lastAdvancedCredit: AdvancedOrderCredit | null;
  /** B案 Phase 3b (shop model only): this round's pizza is an exact match for an adopted recipe whose stage is not open yet --
   *  identified (判明), recorded in the Dex, kept off the menu until the stage opens. `firstTime` = identified by this round.
   *  `null` otherwise and for every fresh round; never saved (the ledger is `shop.awaitingMenuRecipeIds`). */
  lastIdentifiedAwaiting: IdentifiedAwaiting | null;
  /** B案 Phase 3b (shop model only): the identified recipes that joined the menu in this round because their stage opened, with
   *  the bonus they paid (Pitz +50 and reputation +3 each, once). `null` when none did and for every fresh round; never saved. */
  lastMenuEntries: MenuEntryNotice | null;
  /** #1002 PR-B (design §6.3 / §8.1): what the last expansion did -- the promotion and the stages it opened (the identified recipes
   *  that joined the menu with their bonus, the materials that arrived). HOME's promotion modal shows it once and dismisses it
   *  (`DISMISS_SHOP_EXPANSION`). Session-only, never saved; absent / `null` when there is nothing to show. */
  lastShopExpansion?: ShopExpansionNotice | null;
  /** 店の規模 P4（C-5）: 評判 275 の途中入荷で渡した開店祝い。結果画面の入荷のお知らせに添える。新しいラウンドで消える。保存しない。 */
  lastMidStageGrant?: OpeningGrantNotice | null;
  /** #1002 PR-B (design §5.1 / §6.4): set by the transition in which every condition of the next rank became met (RESULT's "you can
   *  be promoted" line). Session-only, never saved; absent while the promotion is off (./rankUpState.ts). */
  lastRankUpReady?: RankUpReadyNotice | null;
  /** B案 Phase 3c (shop model only): the research points this Free Cooking trial earned, once, when its result came out (RESULT
   *  shows "+N" and the balance). Also the per-round guard: while it is set, no further REGISTER_TO_DEX of this round pays again.
   *  `null` for every guided / practice / Lunch Rush / Dinner round and every fresh round; never saved (the
   *  points themselves are `shop.researchPointsEarned`). */
  lastResearchPointGain: ResearchPointGain | null;
  /** Issue #945: the description reward this transition paid (special order first clear / first met advanced order / Lunch Rush
   *  milestone), shown as one result line. `null` otherwise and on every fresh round. Never saved (the ledger is `shop`). */
  lastDescriptionReward: DescriptionRewardNotice | null;
  /** Progression 2.0 Phase 3-1 (Issue #192): what REGISTER_TO_DEX's signature match
   *  (../logic/discovery/) concluded for this round's pizza -- a new discovery, an already
   *  discovered recipe, an original pizza (no match), an ambiguous match, or an exact match to
   *  another recipe whose own Completion Gate failed. FREE only (`null` for a Mission round, same
   *  as `lastPitzCredit`), `null` until REGISTER_TO_DEX credits a round, and reset for every fresh
   *  round. Not rendered by any UI in this slice; never persisted. */
  lastDiscovery: DiscoveryOutcome | null;
  /** Original Pizza Recovery P3-3a: the session-only Trial Notebook (what the player tried). Carried across every
   *  round transition (`ProgressionCarry`), written only by REGISTER_TO_DEX's free-cook ORIGINAL branch through
   *  `recordTrialAttempt`, empty in a fresh `createInitialGameState` (reload / Full Game Reset), and never part
   *  of the save. Not rendered by any UI in this slice. */
  trialNotebook: TrialNotebook;
  /** Research 2.0 Phase 2 (OD-R1-2): the persisted negative ledger `recipeId -> bare ingredient ids`, written only by
   *  REGISTER_TO_DEX's free-cook ORIGINAL branch (`researchAttemptResult`) from the NEGATIVE rows the RESULT disclosed
   *  (INV-B1), saved by App as an additive ledger. Never part of `discoveryHintFacts` (INV-B9). Not rendered yet. */
  researchExclusions: ResearchExclusions;
  /** B案 Phase 1b (Issue #901): the shop model's progression state (../logic/progression/shopProgress.ts), saved under
   *  `shopProgress` only once it differs from the default. Carried through every round transition; nothing in the reducer
   *  changes it in Phase 1b. A save without one starts from the default. */
  shop: ShopProgressState;
  /** P3-3a: the display-only result of the Trial Notebook record committed by this round's REGISTER_TO_DEX
   *  (`NEW` / `DUPLICATE` with the stable `#n`), or `null` (not recorded, or no ORIGINAL committed yet). Reset for
   *  every fresh round exactly like `lastDiscovery`; the RESULT must read this, never re-look-up the notebook. */
  lastTrialAttempt: LastTrialAttempt | null;
  /** Contract 2.1: the RESULT membership rows of this round's Research Target attempt, written only by REGISTER_TO_DEX's
   *  free-cook ORIGINAL / AMBIGUOUS / INCOMPLETE_MATCH branch (flag ON, registered target; rows may be empty), reset every fresh round.
   *  Session-only, never persisted. Carries no recipe name / id, count or distance. `null` without a valid attempt context. */
  lastResearchRows: LastResearchRows | null;
  /** Contract 2.1 (OD-RB-18): whether the Research Target was a VALID (registered and cookable) target when THIS round
   *  began. Fixed at round start by `buildOrderState` and never recomputed, so the attempt that consumes the target's
   *  last stock keeps its result while the retry that starts without it does not. It only gates the membership
   *  evaluation: `researchTargetId` (and the research context it drives) is carried independent of it. Session-only. */
  researchTargetValidAtStart: boolean;
  /** Cooking Techniques 1.0 TQ-1C: the technique ledger (known ids only; unknown ids stay in the
   *  save through persistence's forward-compat merge). Hydrated from the save, changed only by
   *  REGISTER_TO_DEX, and saved by App in the same write as the Dex. */
  discoveredTechniqueIds: readonly TechniqueId[];
  /** TQ-1C: techniques REGISTER_TO_DEX newly discovered this round, in registry order -- revealed
   *  before the recipe (SSOT P5, `discoveryRevealOrder`). `null` until REGISTER_TO_DEX, reset every
   *  fresh round, never persisted (so a reload never replays it). Rendered by the RESULT's technique stage (TQ-1D). */
  lastTechniqueDiscovery: readonly TechniqueId[] | null;
  /** Progression 2.0 Phase 3-2 (Issue #194): true for a free-cook round (START_FREE_COOK) -- no
   *  recipe was selected, the tray offers every OWNED ingredient, and CONFIRM_BAKE decides what
   *  the pizza is with the Phase 3-1 matcher (../logic/discovery/freeCook.ts). Until CONFIRM_BAKE
   *  `recipe` is the inert `FREE_COOK_RECIPE` sentinel; a matched pizza then carries the matched
   *  recipe so scoring/Dex/Pitz run through the unchanged recipe path. Stays true through
   *  RESULT/DISCOVERED so "もう一度つくる" restarts free cooking. Always false for Lunch Rush and
   *  recipe-guided rounds (`buildOrderState`); transient, never persisted. */
  freeCook: boolean;
  /** Pizza Cutting 1.0 Phase 2 (docs/design/TETO_PIZZA-CUTTING_1.0.md §11): the CUT step's own
   *  transient state (../logic/cut/state.ts's `CutState` -- `config`/`lines`/`evaluation`),
   *  reused wholesale rather than split into separate `cutLines`/`cutResult` fields, per Phase
   *  1's own handoff note (its Result Report §23: "ready to be the implementation a
   *  `GameState.cutState`-shaped reducer slice delegates to, rather than reimplemented").
   *  Always present (never `null`) -- fresh every round via `createCutState(cookingProfile.
   *  cutConfig)` (`buildOrderState` below), exactly as inert for the 14 non-CUT recipes as
   *  `cookingProfile.cutConfig` itself is absent for them. Never persisted -- transient exactly
   *  like `pizza`/`cookingTiming`. */
  cutState: CutState;
}

export type GameAction =
  /** 注文ボード（shop のみ）: ボードを用意する（空き枠の補充と詰み防止）。最初の注文の前は何もしない。 */
  | { type: "OPEN_ORDER_BOARD"; now?: number }
  /** 注文ボード（shop のみ）: 並んでいる注文を 1 件選んで調理を始める（いま作れるときだけ。PREPARE へ直行）。 */
  | { type: "TAKE_BOARD_ORDER"; orderId: string; now?: number }
  /** 常連 1.0 PR-2（設計書 §3.4 案 B・§4.5）: ボードの注文を 1 件断る。リクエストはいつでも、通常の注文は断る権利があるときだけ。
   *  断った枠だけを補充し（補充時のリクエスト抽選・詰み防止つき）、満足度・評判は変えない。常連が無効（`regulars` 無し）なら何もしない。 */
  | { type: "DECLINE_BOARD_ORDER"; orderId: string }
  /** 上級注文 1.0 PR-2（設計書 §4.4 A・A-6）: 上級の印だけを外して普通の注文に戻す（同じレシピ・同じ枠・条件なし。リロールではない）。
   *  調理を始める前だけ・何回でも。上級が無効（`advancedOrders` 無し）・印が無い注文・調理中の注文なら何もしない。 */
  | { type: "DOWNGRADE_ADVANCED_ORDER"; orderId: string }
  /** 常連 1.0 PR-5（設計書 §6.6-5）: 検証用プリセット（Preview／DEV の `?regularsRequest=now` からだけ送る）。ボードの 1 枚を、いま出せる常連のリクエストにする。
   *  常連が無効（`regulars` 無し）・ボード無し・特別注文中・候補が無ければ何もしない。 */
  | { type: "PRESET_REGULAR_REQUEST" }
  /** 上級注文 1.0 PR-5（§6.5-6）: 検証用プリセット（Preview／DEV の `?advancedOrder=memory|bake` からだけ送る）。ボードの注文 1 枚をその種類の上級にする。
   *  上級が無効（`advancedOrders` 無し）・ボード無し・特別注文中・対象が無ければ何もしない。 */
  | { type: "PRESET_ADVANCED_ORDER"; kind: AdvancedOrderKind }
  /** HOME menu entries whose balance, reputation and paid ledger have been written and verified. */
  | { type: "APPLY_HOME_MENU_SETTLEMENT"; progress: Pick<GameState, "shop" | "pitzBalance" | "unlockedForShopIngredientIds"> }
  // Cooking Time CT1: `now` is optional so every pre-existing call site (production and the
  // ~50 tests that dispatch this with no timing concern at all) keeps compiling unchanged --
  // omitting it simply leaves `cookingTiming` at `null` (timing not measured for that
  // dispatch), it is never defaulted to `Date.now()` inside this reducer. App.tsx's real
  // dispatch always passes it; see ../logic/cookingTiming.ts's own file header for why the
  // reducer itself must never read the wall clock.
  | { type: "BEGIN_PREPARE"; now?: number }
  | { type: "APPLY_SAUCE"; ingredientId: string; x: number; y: number }
  // Commits one complete, already-finished recipe-sauce dispense gesture
  // (src/logic/sauceDispenseController.ts) as a single atomic batch -- PizzaStage buffers
  // every tick locally while the gesture is in progress and only ever dispatches this once,
  // at a successful pointerup. A cancelled/discarded gesture (pointercancel, lost pointer
  // capture, an ingredient change or Reference-overlay-open mid-hold, a BAKE abort, or
  // component unmount) never dispatches this at all, so canonical pizza state can never
  // reflect a stroke the player didn't actually finish. The reducer validates the ingredient
  // against the current recipe's shared sauce profile for both FREE and Lunch Rush.
  | { type: "COMMIT_SAUCE_DISPENSE"; ingredientId: string; deposits: SauceDeposit[] }
  | { type: "PLACE_TOPPING"; ingredientId: string; x: number; y: number; trail?: readonly { x: number; y: number }[] }
  // Cooking Steps 2.0 Phase 1 (Issue #449 / #270): takes back the piece placed last in the current CHEESE / TOPPING
  // step. No payload; see ./undoPlacement.ts for the rule (PREPARE only, never Lunch Rush, never a confirmed step).
  | { type: "UNDO_LAST_PLACEMENT" }
  // Cooking Prep Phase 1 (PR-A): marks one prep-able ingredient (beef) as prepped for this round. TOPPING step of a GUIDED / FREE_COOK round only,
  // behind PREP_EXPERIENCE_PRODUCTION / the Preview opt-in. Optional: nothing requires it and nothing can fail.
  | { type: "PREP_INGREDIENT"; ingredientId: string; progress?: number }
  // Cooking Sear (Issue #724 / #941): sets the sear amount (0..1) for one sear-able ingredient (sausage) in this round.
  // TOPPING step of a GUIDED / PRACTICE / FREE_COOK round only, behind SEAR_EXPERIENCE_PRODUCTION / the Preview opt-in.
  // Without `replace: true`, the action is write-once (Phase 1 contract); with `replace: true`, players can re-adjust the
  // whole-pizza sear level before baking (amount <= 0 resets to raw).
  | { type: "SEAR_INGREDIENT"; ingredientId: string; amount: number; replace?: boolean }
  // Cooking Steam Phase 1 (Issue #726, S2): marks one steam-able ingredient (clam / mussel) as steamed for this round at the amount the steam pot kept. TOPPING step of a
  // GUIDED / FREE_COOK round only, behind STEAM_EXPERIENCE_PRODUCTION (fixed OFF) / the Preview opt-in. Optional: nothing requires it and nothing can see it but the piece look.
  | { type: "STEAM_INGREDIENT"; ingredientId: string; amount: number }
  // Issue #33 D1: commits one complete DOUGH radial-stretch gesture's final shape as a
  // single atomic replacement of `pizza.doughShape` -- mirrors COMMIT_SAUCE_DISPENSE's own
  // "PizzaStage buffers locally, dispatches once at a successful pointerup" contract
  // (position-driven rather than tick-driven, so there is no accumulated deposit log to
  // append here, just the gesture's final radii). A cancelled/discarded gesture
  // (pointercancel, lost pointer capture, blur/hidden, a reset or step change mid-hold, or
  // component unmount) never dispatches this at all -- see PizzaStage's DOUGH gesture branch.
  | { type: "COMMIT_DOUGH_STRETCH"; shape: DoughShape }
  // Square-Pan Dough B (Issue #535): the square pan's own DOUGH commit -- the whole thickness grid as it stands after a press / hold
  // gesture (../components/dough2/useDough2Shaping.ts), replacing `pizza.squareDough` atomically at a successful pointerup. A no-op outside
  // PREPARE/DOUGH, for an invalid grid, and in any round whose pan is not square (so it can never touch a round pizza).
  | { type: "COMMIT_SQUARE_DOUGH"; dough: SquareDough }
  // Square Dough F4-b (Issue #538): the DOUGH step's ○/□ choice (../state/panSelection.ts). Sets / clears `pizza.pan`, keeps both
  // doughs, and re-derives the round's cooking profile (a tray round has no CUT). A no-op unless the switch is offered in this
  // round (Free Cooking / Research, DOUGH, affordance open), so a stray dispatch can never choose a pan in Guided / Lunch Rush / Dinner.
  | { type: "SELECT_PAN"; pan: PanChoice }
  // Dough Kind P2 (Issue #577): the DOUGH step's dough-kind choice (../state/doughSelection.ts). Sets / clears `pizza.dough` and nothing
  // else (not `pan`, the doughs, the cooking profile or the CUT state), and is a no-op unless the chips are offered in this round
  // (Free Cooking / Research, DOUGH, the dough technique's affordance open -- never in Production before P3).
  | { type: "SELECT_DOUGH"; dough: DoughKind }
  // Issue #32 Phase 2: the one reducer-authoritative transition for the making flow's
  // DOUGH -> SAUCE -> CHEESE -> TOPPING sub-steps (see MakingStep above). Advances
  // `makingStep` one step forward and bumps `makingStepToken`; a no-op past "TOPPING" or
  // outside PREPARE. TOPPING -> BAKE remains a separate, pre-existing transition
  // (START_BAKE) -- this action never touches `phase`. Issue #33 D1: deliberately ungated at
  // the reducer layer for DOUGH -> SAUCE too, exactly like every other step -- the size
  // completion threshold is a UI-only CTA-disabled gate (GameScreen), not a reducer rule.
  //
  // Recipe Cooking Steps 1.0 Phase 1A-T (design doc §22.2/§22.11): `now` is optional, same
  // back-compat convention as BEGIN_PREPARE/START_BAKE/SELECT_RECIPE/RETRY_SAME_RECIPE --
  // omitting it simply leaves `cookingTiming`'s per-step fields untouched by this dispatch
  // (never defaulted to `Date.now()` inside the reducer). When present, it finalizes the
  // outgoing step's `perStepElapsedMs` entry and starts the incoming step's own window; see the
  // reducer case below.
  | { type: "CONFIRM_MAKING_STEP"; now?: number }
  // Cooking Time CT2: no `now` payload -- unlike BEGIN_PREPARE/START_BAKE/SELECT_RECIPE/
  // RETRY_SAME_RECIPE, this action never starts, finishes, or otherwise touches `cookingTiming`
  // at all (see its own reducer case below). CT1 originally gave this a `now?: number` and
  // treated a reset as starting the timed attempt over; re-decided for CT2 now that an
  // Efficiency bonus exists to game -- a fresh timer on every reset would let a player "re-roll"
  // a slow start for free, so the same run's clock now continues through a reset uninterrupted
  // instead (see docs/reports/TETO_COOKING-TIME_CT2_Efficiency-Result.md's RESET policy section).
  // Phase 1A-T: this also means per-step timing is left exactly as untouched as the whole-round
  // clock -- `activeStep`/`stepStartedAt` carry straight through a discard/redo (§22.11).
  | { type: "RESET_PIZZA" }
  | { type: "START_BAKE"; now?: number }
  // Issue #886: bake the same practice pizza again after a failed bake (./rebake.ts's `canRebake`).
  | { type: "REBAKE" }
  // Recipe Cooking Steps 1.0 Phase 1A-T: `now` is optional, same convention as above -- when
  // present and the recipe's profile lands the round on POST_BAKE (none of the 15 shipped
  // recipes do), starts timing that phase's first step. No-op for `cookingTiming` on every
  // profile without post-BAKE steps, whether or not `now` is supplied.
  // R8: `roundId` (the journal's id, chosen by the caller) makes a bake that still has post-BAKE steps create the round's journal.
  | { type: "CONFIRM_BAKE"; value: number; now?: number; roundId?: string }
  // R8: replaces the whole state with one built by the pure settle (./pendingRoundSettle.ts) -- HOME leaving a round that has a journal.
  | { type: "ADOPT_STATE"; state: GameState }
  | { type: "REGISTER_TO_DEX" }
  | { type: "PLAY_AGAIN" }
  // Issue #39 (Pizza Select): starts a fresh FREE round for an explicitly player-chosen
  // recipe -- structurally identical to PLAY_AGAIN's `nextOrderState` case, just keyed by an
  // explicit id instead of "not the current recipe." Never touches Mission's own order
  // selection (MISSION_NEXT_ORDER/MISSION_RESET_ORDER, still `getNextOrder`-random). Rejects
  // (returns `state` unchanged) a recipe that isn't currently available, mirroring
  // PURCHASE_INGREDIENT's "reject invalid, return state unchanged" pattern -- Pizza Select's
  // UI already never wires a LOCKED card's button to this, but a stray/forced dispatch must
  // still be unable to start a locked recipe's round. Issue #47 Finding C: Pizza Select
  // already made the recipe choice explicit, so this lands straight at PREPARE (see
  // `startPreparingRecipe` below) instead of the old, now-redundant FREE-mode ORDER gate.
  | { type: "SELECT_RECIPE"; recipeId: RecipeId; now?: number }
  // Issue #47 Finding D: RESULT/DISCOVERED's "もう一度つくる" -- retries the *exact same*
  // recipe just played (unlike PLAY_AGAIN, which explicitly excludes it). Reuses
  // `startPreparingRecipe`'s own body keyed to `state.recipe.id`, so it lands at a fresh
  // PREPARE the same way SELECT_RECIPE does. A no-op if the current recipe somehow has no
  // order (should never happen for a recipe the player just played).
  | { type: "RETRY_SAME_RECIPE"; now?: number }
  // Progression 2.0 Phase 3-2 (Issue #194): starts a fresh FREE round with no recipe selected
  // (HOME's フリークッキング). Lands straight at PREPARE like SELECT_RECIPE. Never a Mission round.
  // #346 S3: `researchTargetId` -- the Dex Research Entry the player chose to research. The reducer
  // keeps it only while it is a valid, DISCOVERABLE entry; omitted (HOME) clears any earlier target.
  | { type: "START_FREE_COOK"; now?: number; researchTargetId?: string }
  // Issue #967 + #900: selects or switches the Research Target during a Free Cooking PREPARE round
  // without discarding the current dough/pizza. Re-validated by `isValidResearchTarget`; invalid ids are no-ops.
  | { type: "SELECT_RESEARCH_TARGET"; recipeId: string }
  // #356: declares (or, with `null`, clears) the ONE ingredient to check this attempt. PREPARE of a Research Target
  // round only; anything else is a no-op.
  // Free Cooking PREPARE: opens the Discovery Hint 2.0 sheet (229-B). Any other round: the
  // explicit one-line operational hint, as before.
  // 229-D: `pinnedRecipeId` -- the Dex card whose 「💡 ヒントを見る」 started this round. Never read
  // from the DOM; a stale or unknown id falls back to the automatic target.
  | { type: "SHOW_HINT"; pinnedRecipeId?: string }
  // B案 Phase 3d (shop model only): buys one research point hint item for `recipeId` (../logic/progression/shopHints.ts).
  // `expectedPrice` is the price the board showed (a double tap or a stale board is refused).
  | { type: "PURCHASE_SHOP_HINT"; recipeId: string; kind: ShopHintItemKind; expectedPrice: number }
  /** Issue #945: grant one recipe's full description (the achievement hook is an open Owner decision; nothing dispatches this yet). */
  | { type: "ACQUIRE_RECIPE_DESCRIPTION"; recipeId: string }
  | { type: "CLOSE_HINT" }
  // Phase 3C-4 (Lunch Rush): both below reuse this same round machinery (an ORDER phase with
  // a freshly-picked, available recipe) -- there is no separate Mission round state. See
  // src/mission/lunchRush.ts's top comment for the canonical/derived boundary this keeps.
  | { type: "MISSION_NEXT_ORDER"; registerOnly?: boolean }
  | { type: "MISSION_RESET_ORDER" }
  // Issue #212 (H-R): skip the current Lunch Rush order because it is short of stock. `recipeId`
  // is the order the player saw, so a stale/double tap against a newer order is a no-op.
  | { type: "MISSION_SKIP_ORDER"; recipeId: string }
  | { type: "MISSION_SKIP_PREPARE_ORDER"; recipeId: string }
  // Phase 3C-5 (Pitz + Shop), repriced by I4b-3: the reducer only applies the result of a pure
  // rule, it never computes a price or a reward itself. PURCHASE_INGREDIENT is the REC-04 first
  // pack (../logic/materialShop.ts's `purchaseFirstPack`); CLAIM_MISSION_REWARD uses
  // ../logic/economy.ts's `calculateMissionReward` amount.
  | { type: "PURCHASE_INGREDIENT"; ingredientId: string }
  /** `servedCount` (M2-2): the run's serve count, recorded as `shopGrowth.lunchRushBestServed` (max) with the reward. Only a run
   *  that reached RESULT (time up / nothing left to cook) claims; a run left for HOME never does (M-10). */
  | { type: "CLAIM_MISSION_REWARD"; runId: number; amount: number; servedCount?: number }
  /** M2-3 (§5.1-6): the shop expansion to `targetRank`, dispatched only after `runShopExpansion` (../shopExpansionCommit.ts)
   *  wrote it in one verified save. Pays the fee from the table and promotes; idempotent on `targetRank` (a growth already at it
   *  or above, or with it in the ledger, is left as it is), and refused without enough Pitz, during Dinner or Lunch Rush. */
  | { type: "EXPAND_SHOP"; targetRank: number }
  /** #1002: HOME's promotion modal closed. */
  | { type: "DISMISS_SHOP_EXPANSION" }
  /** Issue #1080 P2: credits the weekly ranking rewards the server answered with (`runWeeklyRewardClaim`, ../weeklyRewardCommit.ts,
   *  dispatches it only after the save took it in one write). Pays only the weeks with no marker yet, so it is idempotent; during
   *  Dinner or Lunch Rush it does nothing. */
  | ({ type: "CREDIT_WEEKLY_REWARDS" } & WeeklyRewardsServerAnswer)
  // Economy & Progression 1.0 EP3 (Shop 2.0 restock), repriced by I4b-3: the REC-04 refill
  // (`refillPack`), a *separate* transaction from PURCHASE_INGREDIENT above. Repeatable, unlike
  // PURCHASE_INGREDIENT's exactly-once first pack.
  | { type: "RESTOCK_INGREDIENT"; ingredientId: string }
  /** P2 (設計書 §4.7 Q-7): 市場のカートの確定。全行を 1 回の取引で買う（1 行でも失敗したら state は変わらない）。
   *  `shopScaleEnabled` が OFF のときは何もしない（現行の 1 品ずつの購入のまま）。 */
  | { type: "PURCHASE_CART"; lines: readonly { ingredientId: string; packs: number }[] }
  /** 店の規模 P3（§4.9）: メニュー枠／仕入れ枠の選択を決める。`shopScaleEnabled` が OFF なら何もしない。 */
  | { type: "SET_SHOP_SELECTION"; kind: ShopSlotKind; ids: readonly string[] }
  /** P1-b (§4.13): checks the 3-hour JST boundary and tops up starters up to 1 pack when `shopScaleEnabled`. */
  | { type: "CHECK_STARTER_REFILL"; now: number }
  /** P1-b: dismisses the in-session auto-refill toast/notice. */
  | { type: "DISMISS_STARTER_REFILL_NOTICE" }
  // Cooking Time CT1: the only minimal pause boundary this slice implements -- driven by
  // App.tsx from the exact same `isReferencePopoverOpen`/`isGlobalOverlayOpen` signals that
  // already gate PizzaStage interactivity during PREPARE (GameScreen.tsx's own
  // `interactive={...}` condition), not a new detection mechanism. No `visibilitychange`/
  // `blur` wiring here -- see cookingTiming's own module header / the Implementation Result
  // report's "CT2 recommended scope" for why that is deliberately deferred, not an oversight.
  // Both are no-ops outside PREPARE or once `cookingTiming` is already finished/absent
  // (Mission rounds always have it `null`), so a stray dispatch can never affect BAKE/RESULT
  // or leak into a Mission round.
  | { type: "PAUSE_COOKING_TIMING"; now: number }
  /** Issue #453: a cancelled HOME-leave confirmation during POST_BAKE/CUT -- `spanMs` of dialog
   *  dwell time is removed from the active step's elapsed time (see `excludeActiveStepSpan`). */
  | { type: "EXCLUDE_STEP_SPAN"; now: number; spanMs: number }
  | { type: "RESUME_COOKING_TIMING"; now: number }
  // Issue #418: commits one completed straight drag (../logic/cut/trace.ts's `buildTracedCutLine`;
  // `line.path` is the drawn cut, and #427's `normalizeCutLine` reduces any longer path to its two ends)
  // immediately and irrevocably -- there is no undo. A single atomic line -- mirrors
  // COMMIT_DOUGH_STRETCH's own "gesture layer buffers locally, dispatches once at a successful
  // pointerup" contract. Rejected (state unchanged) outside POST_BAKE's own CUT step, for a
  // line that isn't genuinely edge-to-edge, or once the cut limit (`requiredCutCount + 2`) is
  // already reached -- see the reducer case below for the full independent-of-the-UI guard.
  | { type: "ADD_CUT_LINE"; line: CutLine }
  | DinnerAction;

/**
 * Dinner Mission DM-2 (Issue #239): the runtime actions of a Dinner run. `now` is the wall clock
 * (`Date.now()`); the run's deadline is checked against it on every action that carries one.
 */
export type DinnerAction =
  /** Starts a run from any non-Lunch-Rush round when none is active. `durationMs` overrides the
   *  mission's own (untuned until DM-5) time limit; with neither, the start is rejected.
   *  DM-3R-2: `minimumStars` is the quality gate S for the run (OD-R2), injected by the caller
   *  (DM-5 decides the value); an invalid or missing one rejects the start. */
  | { type: "DINNER_START"; missionId: string; now: number; durationMs?: number; minimumStars: QualityStars }
  /** DM-3R-2: from a resolved pizza's RESULT (run still PLAYING) to the next recipe-free round. */
  | { type: "DINNER_NEXT_PIZZA"; now: number }
  | { type: "DINNER_TICK"; now: number }
  /** HOME during a PLAYING run: ask for confirmation first. */
  | { type: "DINNER_REQUEST_ABANDON" }
  | { type: "DINNER_CANCEL_ABANDON" }
  /** Confirmed HOME / navigation away: the run is FAILED (ABANDONED), no reward. */
  | { type: "DINNER_CONFIRM_ABANDON"; now: number }
  /** Leaves a finished (CLEARED / FAILED) run for a normal round. */
  | { type: "DINNER_EXIT" }
  /** DM-4-3: App's save write refused these missions' records (their stored record is broken --
   *  it became so underneath this session). Fail-closed reconciliation: the missions become blocked
   *  in memory too, their in-memory records are dropped, and an unsaved settlement of one of them is
   *  reverted (its Pitz removed, shown as BLOCKED) -- so memory never keeps a payout storage refused,
   *  and the next save (which no longer carries the record) goes through. */
  | { type: "DINNER_RECORDS_REFUSED"; missionIds: readonly string[] };

/** Progression fields every "start a new round" path must carry forward unchanged --
 *  factored out so `buildOrderState`'s signature can't silently drop one when a new field is
 *  added here later. */
interface ProgressionCarry {
  /** Run-scoped (see `GameState.missionMaterialUnlockIds`); `buildOrderState` empties it for a non-Mission round. */
  missionMaterialUnlockIds: readonly string[];
  dex: DexState;
  ownedIngredientIds: readonly string[];
  pitzBalance: number;
  lastClaimedMissionRunId: number | null;
  inventory: InventoryState;
  starterGrantClaimedRecipeIds: readonly string[];
  unlockedForShopIngredientIds: readonly string[];
  preDiscoveryFreeCookAttempts: number;
  hintSession: HintSession | null;
  /** #346 S3: session-only Research Target; survives every round transition like `hintSession`. */
  researchTargetId: string | null;
  discoveryHintPurchases: DiscoveryHintPurchases;
  discoveryHintFacts: Readonly<Record<string, readonly string[]>>;
  /** DM-4-3: must survive every round transition, or a later clear would read a stale record. */
  dinnerMissionRecordsState: DinnerMissionRecordsState;
  /** TQ-1C: the technique ledger survives every round transition like the Dex. */
  discoveredTechniqueIds: readonly TechniqueId[];
  /** P3-3a: the session-only Trial Notebook survives every round transition (guided / Lunch Rush / Dinner included). */
  trialNotebook: TrialNotebook;
  /** Research 2.0 Phase 2: the persisted negative ledger (disclosed NEGATIVE rows only) survives every round transition. */
  researchExclusions: ResearchExclusions;
  /** B案 Phase 1b: the shop progression state survives every round transition like the Dex. */
  shop: ShopProgressState;
  /** 注文ボード: 全ラウンドをまたいで残る（セッション内のみ）。 */
  orderBoard: OrderBoard | null;
  /** M2-2: the shop growth records survive every round transition like the Dex (absent only for a newer build's value). */
  shopGrowth?: ShopGrowthSaveState;
  weeklyRewards?: WeeklyRewardsSaveState;
  /** 店の規模 P3: メニュー枠・仕入れ枠の選択（フラグ OFF では持たない）。 */
  shopSetup?: ShopSetupSaveState;
  /** 常連 1.0 PR-2: survives every round transition like the Dex (absent while the regulars are off). */
  regulars?: RegularsSaveState;
  /** 上級注文 1.0 PR-2: survives every round transition like the Dex (absent while the advanced orders are off). */
  advancedOrders?: AdvancedOrdersSaveState;
  shopScaleEnabled: boolean;
  lastStarterRefillSlot: number | null;
  lastStarterRefillNotice: readonly string[] | null;
}

/** Builds a fresh ORDER-phase state around an already-picked `order` -- the one place that
 *  resets pizza/score/bakeState/hint/placement/justDiscovered/justGotNewBest for a new round,
 *  shared by every "start a new round" path (free play's `nextOrderState` below, and Mission's
 *  MISSION_NEXT_ORDER/MISSION_RESET_ORDER) so they can never drift out of sync on what a
 *  "fresh round" resets. Everything in `carry` (Dex, owned ingredients, Pitz balance, claimed
 *  Mission run id) passes through untouched -- a new round never resets progression.
 *  `isMissionRound` is set explicitly by each caller (never carried) since it describes the
 *  round about to start, not something to preserve from the previous one. */
/** B案 Phase 3c: what one Free Cooking trial earned (see `GameState.lastResearchPointGain`). */
export interface ResearchPointGain {
  /** Points this trial earned (`RESEARCH_POINTS_BY_STAGE`). */
  earned: number;
  /** The adopted match stage capped by the research target, or stage 1 without an adopted match. */
  stage: number;
  /** The balance after this trial (`researchPointBalanceOf`). */
  balanceAfter: number;
}

/**
 * B案 Phase 3c (Owner 2026-11-27, shop model only): a Free Cooking trial (menu development) earns research points once its result
 * is out -- matched, an original pizza, or a failed (burnt) one alike; a trial left before the bake never reaches RESULT and earns
 * nothing. Orders, practice (Pizza Select), Lunch Rush and Dinner earn none. Exactly once per round: `before` must still be at
 * RESULT (REGISTER_TO_DEX moves every passing round on to DISCOVERED) and must not have earned yet (`lastResearchPointGain`, which
 * a failed round -- parked at RESULT -- carries from its first REGISTER_TO_DEX). The journal settle (restart / leaving for HOME)
 * runs the same REGISTER_TO_DEX, and its `settled` journal never settles again, so a reload cannot pay twice either.
 */
function registerToDexWithResearch(before: GameState, after: GameState): GameState {
  if (before.phase !== "RESULT" || before.lastResearchPointGain !== null) return after;
  if (!before.freeCook || before.isMissionRound || isDinnerRound(before)) return after;
  const exactMatchRecipeId = before.score ? before.recipe.id : null;
  const { stage } = researchTrialStage(before.researchTargetId, exactMatchRecipeId, activeShopCatalog());
  const earned = researchPointsForStage(stage);
  const shop: ShopProgressState = { ...after.shop, researchPointsEarned: researchPointsEarnedOf(after.shop) + earned };
  return { ...after, shop, lastResearchPointGain: { earned, stage, balanceAfter: researchPointBalanceOf(shop) } };
}

/**
 * Issue #945: grants one description reward (or its research point fallback) on `shop`. The pool is the shop catalog's recipes whose
 * stage the TITLE has opened (the stage reputation, which follows the saved rank once the promotion is active). Pure; no discovery.
 */
function grantDescriptionOn(
  state: Pick<GameState, "dex" | "shopGrowth">,
  shop: ShopProgressState,
  source: DescriptionRewardSource,
  sourceRecipeId?: string,
) {
  const catalog = activeShopCatalog();
  const floors = completeReputationTable().chapterFloors;
  const reputation = stageShopOf({ shop, shopGrowth: state.shopGrowth }).reputation;
  return grantDescriptionReward({
    shop,
    dex: state.dex,
    source,
    recipes: RECIPES.filter((r) => catalogChapterOf(r.id, catalog) !== null),
    isOpen: (id) => isRecipeStageOpenAt(id, reputation, floors, catalog),
    ...(sourceRecipeId ? { sourceRecipeId } : {}),
  });
}

/**
 * The round's cooking profile: the recipe's own, minus CUT on a square pan (Square-Pan Dough D1-b), plus FINISH for a Free Cooking
 * round while the Free Cooking FINISH gate is open (FIN-E3a, UD-B). Every place that re-derives the profile mid-round (pan / dough
 * switches, RESET_PIZZA) goes through here, so a round never loses or gains FINISH halfway. With the gate OFF (Production) this is
 * `cookingProfileForPan(getCookingProfile(...))` and nothing else, the same object as before.
 */
function roundCookingProfile(roundKind: RoundKind, recipe: Recipe, pan: PanShape): CookingProfile {
  const profile = cookingProfileForPan(getCookingProfile(recipe.id), pan);
  return roundKind === "FREE_COOK" ? freeCookingProfile(profile, freeCookFinishEnabled()) : profile;
}

function buildOrderState(
  order: Order,
  carry: ProgressionCarry,
  isMissionRound: boolean,
  freeCook = false,
  missionSoldOutRecipeIds: readonly string[] = [],
  dinner: DinnerSession | null = null,
): GameState {
  // DM-3R-2: a Dinner round is recipe-free too -- the same inert sentinel, but it is not a Free
  // Cooking round (`freeCook` stays false; `roundKind` is DINNER).
  const recipe =
    freeCook || (dinner !== null && isFreeCookRecipe({ id: order.recipeId })) ? FREE_COOK_RECIPE : getRecipe(order.recipeId);
  if (!recipe) {
    throw new Error(`Unknown recipe for order ${order.id}`);
  }
  // Square-Pan Dough D1-b: a square-pan round has no CUT (the round pan's profile is returned as it is).
  const cookingProfile = roundCookingProfile(freeCook ? "FREE_COOK" : dinner ? "DINNER" : "GUIDED", recipe, activePanShape(recipe));
  return {
    phase: "ORDER",
    order,
    recipe,
    cookingProfile,
    pizza: startingPizzaFor(recipe),
    // Pizza Cutting 1.0 Phase 2: fresh every round, from this round's own profile -- the one
    // place `cutState` is (re)created, shared by every "start a new round" path exactly like
    // `pizza`/`cookingTiming` above, so a previous pizza's cut lines/evaluation can never leak
    // into a new one (design doc's own RESET/recipe-change semantics).
    cutState: createCutState(cookingProfile.cutConfig),
    // Issue #33 D1 (D0 revalidation §R.4 item 1): every "start a new round" path shares this
    // one literal -- nextOrderState/FREE, nextMissionOrderState/Lunch Rush, and
    // startPreparingRecipe/SELECT_RECIPE+RETRY_SAME_RECIPE all route through here, so a fresh
    // dough ball is what every one of them starts at, with no per-path edit needed.
    makingStep: "DOUGH",
    makingStepToken: 0,
    score: null,
    bakeState: null,
    scoringV2Result: null,
    scoringV3Result: null,
    completion: null,
    cookingTiming: null,
    bakeValue: null,
    pendingRound: null,
    unservedConsumption: null,
    ...carry,
    isMissionRound,
    // Dinner Mission DM-2: a Dinner round is only ever built with `isMissionRound: false` /
    // `freeCook: false` (see `dinnerFreeRound`), so the kind is DINNER exactly while a session exists.
    roundKind: dinner ? "DINNER" : roundKindFor(isMissionRound, freeCook),
    dinner,
    missionSoldOutRecipeIds: isMissionRound ? missionSoldOutRecipeIds : [],
    justDiscovered: false,
    justGotNewBest: false,
    hint: null,
    hintSheetOpen: false,
    placement: null,
    lastPitzCredit: null,
    lastMaterialUnlockNotice: null,
    lastMidStageGrant: null,
    missionMaterialUnlockIds: isMissionRound ? carry.missionMaterialUnlockIds : [],
    lastEfficiencyCredit: null,
    lastReputationGain: null,
    activeBoardOrder: null,
    lastOrderCredit: null,
    lastRegularCredit: null,
    activeAdvanced: null,
    lastAdvancedCredit: null,
    lastIdentifiedAwaiting: null,
    lastMenuEntries: null,
    lastResearchPointGain: null,
    lastDescriptionReward: null,
    lastDiscovery: null,
    lastTrialAttempt: null,
    lastResearchRows: null,
    researchTargetValidAtStart: freeCook && isValidResearchTarget(carry, carry.researchTargetId),
    lastTechniqueDiscovery: null,
    freeCook,
  };
}

/** Every free-play "start a new round" path (initial state, PLAY_AGAIN, exiting Mission to
 *  free) goes through here -- always `isMissionRound: false`.
 *
 *  Progression 2.0 W1 Discovery 2.0 (LK-8 / NF-1): the order is picked only from recipes a guided
 *  round may start for (`canStartGuidedRound`: DISCOVERED ∩ cookable). An empty pool (Dex 0, or
 *  nothing discovered is cookable) never falls back to an undiscovered order -- the round becomes
 *  a Free Cooking round at ORDER instead, the one discovery path. */
function nextOrderState(
  carry: ProgressionCarry,
  orderOptions: Omit<NextFreeOrderOptions, "guidedRecipeIds">,
): GameState {
  const order = getNextFreeOrder({ ...orderOptions, guidedRecipeIds: guidedRecipeIds(carry) });
  return order ? buildOrderState(order, carry, false) : buildOrderState(FREE_COOK_ORDER, carry, false, true);
}

/** P1-b: starter stock snapshot for orders / Dinner when `shopScaleEnabled` is ON, or `undefined` (= unlimited) when OFF. */
function orderStarterStockOf(
  state: Pick<GameState, "shopGrowth" | "shopScaleEnabled">,
): StarterStockMap | undefined {
  return state.shopScaleEnabled ? starterStockMapOf(state.shopGrowth) : undefined;
}

/** P1-b: starter stock snapshot for the current cooking round (finite in GUIDED / DINNER when ON, unlimited otherwise). */
function cookingStarterStockOf(
  state: Pick<GameState, "roundKind" | "shopGrowth" | "shopScaleEnabled">,
): StarterStockMap | undefined {
  return activeStarterStockForRound(state.roundKind, state.shopGrowth, state.shopScaleEnabled);
}

/** Recipe ids a guided round may start for right now (the menu ∩ cookable), in RECIPES order. B案 Phase 2a: the menu comes
 *  from the progression model (the shop menu -- the FREE service orders
 *  are the shop model's service orders). */
function guidedRecipeIds(
  carry: Pick<ProgressionCarry, "dex" | "ownedIngredientIds" | "inventory" | "shop" | "shopGrowth" | "shopScaleEnabled">,
): RecipeId[] {
  const starterStock = orderStarterStockOf(carry);
  const checkInputs = starterStock === undefined ? carry : { ...carry, starterStock };
  return activeProgressionModel()
    .menuRecipeIds(carry)
    .filter((id) => canStartGuidedRound(id, checkInputs)) as RecipeId[];
}

/** 注文ボードの文脈（`null` until the first order is served). */
function orderBoardContextOf(
  inputs: Pick<
    GameState,
    | "dex"
    | "shop"
    | "ownedIngredientIds"
    | "unlockedForShopIngredientIds"
    | "inventory"
    | "pitzBalance"
    | "shopGrowth"
    | "shopScaleEnabled"
    | "shopSetup"
  >,
  lastServedRecipeId: string | null,
): OrderBoardContext {
  const table = completeReputationTable();
  const starterStock = orderStarterStockOf(inputs);
  // 店の規模 P3: 抽選元は「メニュー枠の中で、いま作れる」レシピ。OFF は現行どおりメニュー全体。
  const menuSelection = boardMenuSelection(inputs);
  const supply = supplyRestriction(inputs);
  return {
    menuRecipeIds: menuSelection ?? activeProgressionModel().menuRecipeIds(inputs),
    inputs: {
      ...inputs,
      ...(starterStock === undefined ? {} : { starterStock }),
      ...(supply === null ? {} : { supplyIngredientIds: supply }),
    },
    ...(inputs.shopScaleEnabled ? { executableDrawsOnly: true } : {}),
    // #1002 (R-6): the board's stage follows the saved rank once the promotion is active (the reputation itself while off).
    playerStage: chapterForReputation(stageShopOf(inputs).reputation, table.chapterFloors),
    lastServedRecipeId,
  };
}

/** Picks a fresh Mission order (see ../mission/lunchRush.ts's `pickMissionOrder`) and builds
 *  the ORDER-phase state around it -- always `isMissionRound: true`. Shared by
 *  MISSION_NEXT_ORDER, MISSION_RESET_ORDER and MISSION_SKIP_ORDER so all three pick a Mission
 *  order the exact same way and mark the round as Mission's identically.
 *
 *  Issue #212 (H-R): an order is only picked while at least one discovered, not-SOLD-OUT recipe
 *  is cookable (`cookableMissionRecipeIds`) -- otherwise `null`, and the caller keeps its own
 *  state (fail-closed: never an undiscovered order, never a Free Cooking fallback). A normal pick
 *  (`cookableOnly: false`) draws from every discovered, owned, not-SOLD-OUT recipe, so a short
 *  order may still appear; the pick right after a skip (`cookableOnly: true`) draws only from the
 *  cookable ones, so a shortage is never followed by another shortage. */
function nextMissionOrderState(
  state: GameState,
  missionSoldOutRecipeIds: readonly string[],
  cookableOnly: boolean,
): GameState | null {
  const cookable = cookableMissionRecipeIds(state, missionSoldOutRecipeIds);
  if (cookable.length === 0) return null;
  const pool = cookableOnly ? cookable : missionOrderRecipeIds(state, missionSoldOutRecipeIds);
  // Discovery 2.0 (OD-DISC-5): both pools are discovered-only already, so the discovered filter
  // inside `pickMissionOrder` is the unchanged Issue #200 backstop.
  // B案 Phase 2a: the backstop reads the menu.
  const order = pickMissionOrder(pool, [...activeProgressionModel().menuRecipeIds(state)], state.recipe.id);
  if (!order) return null;
  return buildOrderState(
    order,
    carryOf(state),
    true,
    false,
    missionSoldOutRecipeIds,
  );
}

/** Issue #47 Finding C/D: builds a fresh PREPARE-phase state around an explicitly chosen
 *  recipe's order -- the ORDER-phase state `buildOrderState` produces, immediately advanced
 *  the same way BEGIN_PREPARE advances it (phase -> "PREPARE", hint built from the fresh
 *  empty pizza). Shared by SELECT_RECIPE (Pizza Select's own pick) and RETRY_SAME_RECIPE
 *  (RESULT/DISCOVERED's "もう一度つくる"), since both skip the now-redundant FREE-mode ORDER
 *  gate the same way. Returns `null` if `recipeId` has no order (SELECT_RECIPE additionally
 *  guards availability before calling this; RETRY_SAME_RECIPE's recipeId is always the one
 *  just played, so this should never actually miss for it).
 *
 * Cooking Time CT1: this path lands at PREPARE directly, without ever dispatching
 * `BEGIN_PREPARE` -- so it must start `cookingTiming` itself (`now` optional, same convention
 * as every other CT1 action) rather than relying on a BEGIN_PREPARE case that never runs here.
 * Always `false` for `isMissionRound` (see `buildOrderState` above), so this never needs an
 * `isMissionRound` check the way BEGIN_PREPARE's own reducer case does.
 */
function startPreparingRecipe(
  recipeId: RecipeId,
  carry: ProgressionCarry,
  now?: number,
): GameState | null {
  const order = findOrderForRecipe(recipeId);
  if (!order) return null;
  const round = buildOrderState(order, carry, false);
  // B案 Phase 2b (design §6 Q7): under the shop model a recipe the player picks themself (Pizza Select, a retry) is practice --
  // the same guided round, without Pitz or reputation. Only a service order (the FREE service order, `nextOrderState`) pays.
  const practice = { ...round, roundKind: "PRACTICE" as const };
  return startPreparing(practice, now);
}

/** Progression 2.0 Phase 3-2: the free-cook counterpart of `startPreparingRecipe` -- the same
 *  fresh round (`buildOrderState` resets pizza/score/lastDiscovery/...), with the inert
 *  `FREE_COOK_RECIPE` sentinel instead of a selected recipe. */
function startFreeCook(carry: ProgressionCarry, now?: number): GameState {
  return startPreparing(buildOrderState(FREE_COOK_ORDER, carry, false, true), now);
}

/** Issue #1375: after a sear, rebuild the order card's line -- only for a recipe that sear-gates that ingredient. */
function withSearHint(state: GameState, ingredientId: string): GameState {
  if (!recipeSearTarget(state.recipe, ingredientId)) return state;
  return {
    ...state,
    hint: buildHintLine(state.recipe, state.pizza, state.makingStep, false, state.preDiscoveryFreeCookAttempts, searHintJa(state, state.pizza)),
  };
}

function startPreparing(orderState: GameState, now?: number): GameState {
  return {
    ...orderState,
    phase: "PREPARE",
    hint: buildHintLine(
      orderState.recipe,
      orderState.pizza,
      orderState.makingStep,
      false,
      orderState.preDiscoveryFreeCookAttempts,
    ),
    cookingTiming: now !== undefined ? startCookingTiming(now, orderState.makingStep) : null,
  };
}

/** `dex` defaults to empty, `ownedIngredientIds` defaults to the Starter Set, and
 *  `pitzBalance` defaults to 0 for existing call sites (tests, a from-scratch player);
 *  App.tsx passes them all in from persistence.ts (plus the retired EP4 ledger
 *  `starterGrantClaimedRecipeIds`, carried through untouched, and I4b's Shop entitlement
 *  `unlockedForShopIngredientIds`, and HE-1's hint purchase ledger `discoveryHintPurchases`) so a reload hydrates progression while the round in progress
 *  starts fresh at ORDER regardless. Deliberately a pure passthrough -- this never itself resolves
 *  the Discovery Ladder (./materialEntitlement.ts), unlike REGISTER_TO_DEX/MISSION_NEXT_ORDER
 *  below, so a caller keeps getting back exactly the state it asked for. App.tsx's load path is
 *  the one place that resolves the entitlement explicitly, before calling this. */
export function createInitialGameState(
  dex: DexState = EMPTY_DEX,
  ownedIngredientIds: readonly string[] = STARTER_INGREDIENT_IDS,
  pitzBalance = 0,
  inventory: InventoryState = EMPTY_INVENTORY,
  starterGrantClaimedRecipeIds: readonly string[] = [],
  unlockedForShopIngredientIds: readonly string[] = [],
  discoveryHintPurchases: DiscoveryHintPurchases = {},
  discoveryHintFacts: Readonly<Record<string, readonly string[]>> = {},
  dinnerMissionRecordsState: DinnerMissionRecordsState = EMPTY_DINNER_MISSION_RECORDS_STATE,
  discoveredTechniqueIds: readonly TechniqueId[] = [],
  researchExclusions: ResearchExclusions = {},
  shop: ShopProgressState = EMPTY_SHOP_PROGRESS,
  orderBoard: OrderBoard | null = null,
  shopGrowth?: ShopGrowthSaveState,
  weeklyRewards?: WeeklyRewardsSaveState,
  shopScaleEnabled: boolean = isShopScaleEnabled(),
  lastStarterRefillSlot: number | null = null,
  /** 常連 1.0 PR-2: only while `REGULARS_ENABLED` is on (see `GameState.regulars`). */
  regulars?: RegularsSaveState,
  /** 店の規模 P3: only while `shopScaleEnabled` (see `GameState.shopSetup`). */
  shopSetup?: ShopSetupSaveState,
  /** 上級注文 1.0 PR-2: only while `ADVANCED_ORDERS_ENABLED` is on (see `GameState.advancedOrders`). */
  advancedOrders?: AdvancedOrdersSaveState,
): GameState {
  return nextOrderState(
    {
      missionMaterialUnlockIds: [],
      dex,
      ownedIngredientIds,
      pitzBalance,
      lastClaimedMissionRunId: null,
      inventory,
      starterGrantClaimedRecipeIds,
      unlockedForShopIngredientIds,
      preDiscoveryFreeCookAttempts: 0,
      hintSession: null,
      researchTargetId: null,
      discoveryHintPurchases,
      discoveryHintFacts,
      dinnerMissionRecordsState,
      discoveredTechniqueIds,
      trialNotebook: createTrialNotebook(),
      researchExclusions,
      shop,
      orderBoard,
      ...(shopGrowth ? { shopGrowth } : {}),
      ...(weeklyRewards ? { weeklyRewards } : {}),
      ...(regulars ? { regulars } : {}),
      ...(shopSetup ? { shopSetup } : {}),
      ...(advancedOrders ? { advancedOrders } : {}),
      shopScaleEnabled,
      lastStarterRefillSlot,
      lastStarterRefillNotice: null,
    },
    { preferFirst: true },
  );
}

let placedIdCounter = 0;
let placementTokenCounter = 0;

function baseGameReducer(state: GameState, action: GameAction, registrationModel?: ProgressionModel): GameState {
  switch (action.type) {
    case "BEGIN_PREPARE":
      // Issue #212: only an ORDER round can begin preparing. Without this, a BEGIN_PREPARE that
      // lands on a round sitting at RESULT/POST_BAKE/BAKE (e.g. MISSION_NEXT_ORDER finding no
      // next order) would drag an already-baked pizza back into PREPARE.
      if (state.phase !== "ORDER") return state;
      // LK-8 backstop (Discovery 2.0): a guided round (not Free Cooking) starts only for a
      // DISCOVERED, cookable recipe -- FREE and Lunch Rush alike (Issue #212: a short Lunch Rush
      // order stays at ORDER, where it can only be skipped). A stale ORDER stays at ORDER.
      if (
        !state.freeCook &&
        (state.isMissionRound
          ? !activeProgressionModel().isOnMenu(state.recipe.id, state) || !isRecipeCookable(state.recipe, state)
          : !canStartGuidedRound(
              state.recipe.id,
              state.roundKind === "GUIDED" && state.shopScaleEnabled
                ? { ...state, starterStock: orderStarterStockOf(state) }
                : state,
            ))
      ) {
        return state;
      }
      return {
        ...state,
        phase: "PREPARE",
        hint: buildHintLine(
          state.recipe,
          state.pizza,
          state.makingStep,
          false,
          state.preDiscoveryFreeCookAttempts,
        ),
        // Cooking Time CT1: FREE only -- this same action also fires for Lunch Rush's
        // continuous per-pizza flow (App.tsx's handleMissionServeNext, right after
        // MISSION_NEXT_ORDER, which already set `isMissionRound: true` before this case ever
        // runs), and Mission must never accumulate a Cooking Time of its own alongside its
        // existing MissionClock (../mission/lunchRush.ts, untouched).
        cookingTiming:
          !state.isMissionRound && action.now !== undefined
            ? startCookingTiming(action.now, state.makingStep)
            : null,
      };

    case "APPLY_SAUCE": {
      // Issue #32 Phase 2: sauce is only ever legal while PREPARE is still on the SAUCE
      // making step -- this also closes a pre-existing gap (this action previously had no
      // `phase` guard at all, let alone a step guard).
      if (state.phase !== "PREPARE" || state.makingStep !== "SAUCE") return state;
      // Ownership boundary (Phase 3C-6 follow-up): IngredientTray only ever offers owned
      // ingredients (src/components/IngredientTray.tsx filters by `ownedIngredientIds`), but
      // this guard makes that the UI's job, not its only safeguard -- a LOCKED/AVAILABLE_TO_BUY
      // ingredient id can never be applied even if it somehow reaches this action (a stray
      // dispatch, a future UI bug, ...). A no-op, same shape as PURCHASE_INGREDIENT's own
      // "unknown/invalid id -> return state unchanged" guard below.
      if (!state.ownedIngredientIds.includes(action.ingredientId)) return state;
      // Presence-dab sauces must always use the incremental dispenser. The legacy one-shot
      // path replaces every existing sauce and records zero deposits, violating I-7 both ways.
      if (isPresenceDabSauce(action.ingredientId)) return state;
      // EP3 Stock Gate: a reservation/limit check only (never a consumption -- CONFIRM_BAKE's
      // consumePizzaInventory remains the sole place stock is actually decremented).
      const sauceIngredient = getIngredient(action.ingredientId);
      if (!sauceIngredient || !canPlaceIngredient(sauceIngredient, state.inventory, state.pizza, cookingStarterStockOf(state))) {
        return state;
      }
      const pizza: PizzaState = {
        ...state.pizza,
        sauceIds: [action.ingredientId],
        sauceOrigin: { x: action.x, y: action.y },
        sauceToken: state.pizza.sauceToken + 1,
        // A single-commit APPLY_SAUCE always replaces whatever sauce was there, deposit
        // log included -- this is the one-shot path (every recipe but the Margherita
        // Reference prototype's tomato sauce, plus Mission play), so any stale Phase
        // 4A-1A deposits from a since-abandoned dispense session can never linger into it.
        sauceDeposits: [],
      };
      return {
        ...state,
        pizza,
        hint: buildHintLine(state.recipe, pizza, state.makingStep, false, state.preDiscoveryFreeCookAttempts),
      };
    }

    // Phase 4A-1A (Post-Codex-Fix, MUST FIX 2 -- Reducer Scope Guard): commits one complete
    // dispense gesture's worth of deposits as a single atomic batch. Every condition below
    // is independently enforced here, at the reducer/action boundary -- never trusted from
    // the UI alone -- so a stale, late, or malformed action can never mutate canonical pizza
    // state for BAKE/RESULT/ORDER or a non-sauce ingredient, whatever PizzaStage/App.tsx
    // intended to gate. FREE and Lunch Rush deliberately share this same boundary.
    //
    // Issue #32 sauce parity fix: this used to additionally require
    // `action.ingredientId === getRecipeSauceProfile(state.recipe.id).ingredientId`, rejecting
    // (silent no-op) any sauce that didn't match the current recipe -- PizzaStage's UI then
    // fell back to the legacy one-shot APPLY_SAUCE path for that case, so picking a sauce that
    // didn't match the recipe painted instantly at full coverage instead of gradually like the
    // recipe-correct one (Fresh Audit Finding 1-B). Recipe/Purity scoring already reacts to a
    // wrong `sauceIds[0]` normally either way (it never depended on this guard) -- so any of
    // the three sauce ingredients may now use this same incremental dispense path, matching
    // and required for the recipe or not.
    case "COMMIT_SAUCE_DISPENSE": {
      // Issue #32 Phase 2: same making-step gate as APPLY_SAUCE -- a dispense session that
      // straddles a step confirmation (or is dispatched after one) must never mutate the
      // pizza. PizzaStage's `makingStepToken`-keyed abort effect is what stops the gesture
      // itself from surviving long enough to dispatch this in the first place; this is the
      // reducer-boundary backstop that holds even if that abort somehow didn't fire.
      if (state.phase !== "PREPARE" || state.makingStep !== "SAUCE") return state;
      const dispenseIngredient = getIngredient(action.ingredientId);
      if (dispenseIngredient?.category !== "sauce") return state;
      if (!state.ownedIngredientIds.includes(action.ingredientId)) return state;
      if (!isValidSauceDepositBatch(action.deposits)) return state;
      // T25 I-7: yogurt-sauce is presence-only. The dispenser's headroom stops after its
      // starter tick, and this reducer guard independently rejects hold batches, a second
      // tap, fractional/oversized deposits, and direct forged actions.
      const alreadyUsed = sauceUsedByKind(state.pizza)[action.ingredientId] ?? 0;
      if (!isAllowedSauceDepositBatch(action.ingredientId, alreadyUsed, action.deposits)) return state;

      // Sauce B1 (per-kind ledger, Owner Decision on the #489 line): a switch no longer replaces the pizza's sauce
      // history. `sauceIds` collects every kind that was actually committed (first-use order) and `sauceDeposits` keeps
      // every stroke, stamped with its kind once a second kind exists (see ./sauceLedger.ts). One kind behaves exactly
      // as before. Stock is still consumed ONCE, at CONFIRM_BAKE, per kind in `sauceIds` (consumePizzaInventory).
      const plan = planSauceCommit(state.pizza, action.ingredientId, action.deposits);
      // EP3 Stock Gate: only a kind this pizza does not carry yet could consume a new unit at CONFIRM_BAKE -- going back
      // to a kind already on it is the same one unit, so it is never re-gated here.
      if (plan.isNewKind && !canPlaceIngredient(dispenseIngredient, state.inventory, state.pizza, cookingStarterStockOf(state))) {
        return state;
      }
      // Per-kind (100%) and total (provisional 200%) caps, enforced at the reducer boundary too -- but only once two
      // kinds are involved, so a one-sauce pizza keeps the old behaviour (its 100% is enforced by the dispenser alone).
      if (plan.multi && exceedsSauceCaps({ sauceIds: plan.sauceIds, sauceDeposits: plan.sauceDeposits })) {
        return state;
      }
      const firstPoint = action.deposits[0];
      const pizza: PizzaState = {
        ...state.pizza,
        sauceIds: plan.sauceIds,
        sauceOrigin: plan.changedActive ? { x: firstPoint.x, y: firstPoint.y } : state.pizza.sauceOrigin,
        sauceToken: plan.changedActive ? state.pizza.sauceToken + 1 : state.pizza.sauceToken,
        sauceDeposits: plan.sauceDeposits,
      };
      return {
        ...state,
        pizza,
        hint: buildHintLine(state.recipe, pizza, state.makingStep, false, state.preDiscoveryFreeCookAttempts),
      };
    }

    case "PLACE_TOPPING": {
      // Phase 4A-1B: a tray drag can finish after PREPARE was synchronously left by a
      // second pointer (BAKE/overlay/navigation). Reject the late commit at the canonical
      // boundary, independent of component cleanup.
      // Cooking Steps 2.0 FINISH engine (D1b): the one other place a piece may be placed is the FINISH step after the
      // bake, and only in a round that runs FINISH. Everything below is shared; `inFinish` swaps the step check, the
      // stock gate and the piece's `stage`.
      const inFinish = state.phase === "POST_BAKE" && state.makingStep === "FINISH" && roundRunsFinish(state);
      if (state.phase !== "PREPARE" && !inFinish) return state;
      if (!Number.isFinite(action.x) || !Number.isFinite(action.y)) return state;
      // Square-Pan Dough D1-b: the drop must lie on this round's pan (the round pan's `contains` is `isInsideDough` itself).
      const pan = getPanGeometry(effectivePanShape(state.recipe, state.pizza));
      // Expansion Batch 13 (#708, "案A"): a squeezable topping (mayo) may arrive with its stroke. The reducer is the boundary: it keeps the stroke only
      // for such an ingredient in a pre-bake round, thins and caps it (60% of the dough's diameter), clamps every point onto the pan, and anchors the
      // piece at the stroke's midpoint. Anything that is not a clean stroke is placed as the ordinary single drop at (x, y).
      const rawTrail = !inFinish && isSqueezeIngredientId(action.ingredientId) ? normalizeTrail(action.trail, (px, py) => pan.clamp(px, py)) : null;
      const anchor = rawTrail ? trailAnchor(rawTrail) : { x: action.x, y: action.y };
      if (!pan.contains(anchor.x, anchor.y)) return state;
      // Same ownership boundary as APPLY_SAUCE above.
      if (!state.ownedIngredientIds.includes(action.ingredientId)) return state;
      // Issue #32 Phase 2: PLACE_TOPPING is shared by both CHEESE and TOPPING ingredients
      // (see src/data/ingredients.ts) -- gate on the ingredient's own category against the
      // current making step, not merely `phase`, so cheese can't be placed during TOPPING (or
      // vice versa). An ingredient in neither making-flow category (or an unknown id) can
      // never be placed via this action.
      const placingIngredient = getIngredient(action.ingredientId);
      if (!placingIngredient) return state;
      if (inFinish) {
        // FINISH places toppings only (the same category the FINISH-only Undo rule takes back).
        if (placingIngredient.category !== "topping") return state;
      } else {
        if (placingIngredient.category === "cheese" && state.makingStep !== "CHEESE") return state;
        if (placingIngredient.category === "topping" && state.makingStep !== "TOPPING") return state;
        if (placingIngredient.category === "sauce") return state;
      }
      // EP3 Stock Gate: a reservation/limit check only -- placed count for a finite (owned,
      // `unlockCondition`-bearing) ingredient can never exceed its remaining stock this round.
      // Never decrements `state.inventory` itself (CONFIRM_BAKE's consumePizzaInventory remains
      // the sole consumption point) -- this only rejects the placement, exactly like the
      // "no open spot" case just below, reusing the same rejected-placement feedback.
      // In FINISH the stock is already the post-bake stock (CONFIRM_BAKE consumed the pre-bake pieces), so only the
      // FINISH pieces count against it.
      const starterStock = cookingStarterStockOf(state);
      const stockOk = inFinish
        ? canPlacePostBakeIngredient(placingIngredient, state.inventory, state.pizza, starterStock)
        : canPlaceIngredient(placingIngredient, state.inventory, state.pizza, starterStock);
      if (!stockOk) {
        placementTokenCounter += 1;
        return {
          ...state,
          placement: {
            status: "rejected",
            x: action.x,
            y: action.y,
            token: placementTokenCounter,
          },
        };
      }
      const openSpotNear = (px: number, py: number) =>
        pan.shape === "round"
          ? findOpenSpot(state.pizza.toppings, px, py)
          : findOpenSpotOnPan(pan, state.pizza.toppings, px, py, MIN_TOPPING_DISTANCE);
      let spot = openSpotNear(anchor.x, anchor.y);
      // A stroke whose midpoint is taken keeps its drawn line EXACTLY (what the finger drew is what stays) and slides its piece along that line to the
      // first free point (midpoint outward to both ends); only when no point of the line is free is the whole stroke nudged with the piece, as before.
      let slidOnLine = false;
      // (also when the search around the midpoint found nothing: `findOpenSpot` only looks ~22% around it, while the stroke may reach 58% across)
      if (rawTrail && (!spot || spot.x !== anchor.x || spot.y !== anchor.y)) {
        for (const candidate of anchorCandidates(rawTrail)) {
          const free = openSpotNear(candidate.x, candidate.y);
          if (free && free.x === candidate.x && free.y === candidate.y) {
            spot = free;
            slidOnLine = true;
            break;
          }
        }
      }
      placementTokenCounter += 1;

      if (!spot) {
        return {
          ...state,
          placement: {
            status: "rejected",
            x: action.x,
            y: action.y,
            token: placementTokenCounter,
          },
        };
      }

      placedIdCounter += 1;
      const pizza: PizzaState = {
        ...state.pizza,
        toppings: [
          ...state.pizza.toppings,
          {
            id: `topping-${placedIdCounter}`,
            ingredientId: action.ingredientId,
            x: spot.x,
            y: spot.y,
            ...(inFinish ? { stage: "post" as const } : {}),
            // The stroke moves with the piece when the open-spot search nudged its anchor.
            ...(rawTrail ? { trail: slidOnLine ? rawTrail : shiftTrail(rawTrail, spot.x - anchor.x, spot.y - anchor.y, (px, py) => pan.clamp(px, py)) } : {}),
          },
        ],
      };
      const wasAdjusted = !slidOnLine && (spot.x !== anchor.x || spot.y !== anchor.y);
      return {
        ...state,
        pizza,
        // FINISH has no hint yet (D2): the hint of the step before it is left as it was.
        hint: inFinish
          ? state.hint
          : buildHintLine(state.recipe, pizza, state.makingStep, false, state.preDiscoveryFreeCookAttempts, searHintJa(state, pizza)),
        placement: {
          status: wasAdjusted ? "adjusted" : "placed",
          x: spot.x,
          y: spot.y,
          token: placementTokenCounter,
        },
      };
    }

    case "PREP_INGREDIENT": {
      // Every refusal returns the SAME state reference. The reducer is the backstop (the UI will only offer the prep when this would pass):
      // flag OFF, Lunch Rush / Dinner (ranking fairness; Dinner has no fixed recipe until START_BAKE), any step but TOPPING, a non-target
      // ingredient (or one without its dedicated visual), an ingredient the player does not own, or one already prepped.
      // Nothing is consumed and nothing but `preparedIngredientIds` changes, so pizza / score / completion / inventory are untouched.
      if (!prepExperienceEnabled()) return state;
      if (state.phase !== "PREPARE" || state.makingStep !== "TOPPING") return state;
      if (!isCookingStepRound(state.roundKind)) return state;
      if (!canPrepIngredient(action.ingredientId)) return state;
      if (!state.ownedIngredientIds.includes(action.ingredientId)) return state;
      if (state.preparedIngredientIds?.includes(action.ingredientId)) return state;
      // Phase 1B: an optional `progress` (how long the player pan-fried it). A value that is not a finite number is refused outright (same state).
      if (action.progress !== undefined && !Number.isFinite(action.progress)) return state;
      const prepared = { ...state, preparedIngredientIds: [...(state.preparedIngredientIds ?? []), action.ingredientId] };
      if (action.progress === undefined) return prepared;
      return { ...prepared, preparedLook: { ...(state.preparedLook ?? {}), [action.ingredientId]: Math.min(1, Math.max(0, action.progress)) } };
    }

    case "SEAR_INGREDIENT": {
      // Every refusal returns the SAME state reference (the UI only offers it when this would pass). Nothing is consumed and nothing but `searedLook`
      // changes during PREPARE. Without `replace: true`, already-seared ingredients stay locked (Phase 1 contract); with `replace: true` (#941),
      // players can re-adjust the whole-pizza sear level (amount <= 0 removes the entry back to raw).
      if (!searExperienceEnabled()) return state;
      if (state.phase !== "PREPARE" || state.makingStep !== "TOPPING") return state;
      if (!isCookingStepRound(state.roundKind)) return state;
      if (!canSearIngredient(action.ingredientId)) return state;
      if (!state.ownedIngredientIds.includes(action.ingredientId)) return state;
      if (!action.replace && state.searedLook?.[action.ingredientId] !== undefined) return state;
      if (!Number.isFinite(action.amount)) return state;
      const clamped = Math.min(1, Math.max(0, action.amount));
      if (action.replace && clamped <= 0) {
        if (state.searedLook?.[action.ingredientId] === undefined) return state;
        const { [action.ingredientId]: _removed, ...restLook } = state.searedLook;
        if (Object.keys(restLook).length === 0) {
          const { searedLook: _dropped, ...restState } = state;
          return withSearHint(restState, action.ingredientId);
        }
        return withSearHint({ ...state, searedLook: restLook }, action.ingredientId);
      }
      return withSearHint({ ...state, searedLook: { ...(state.searedLook ?? {}), [action.ingredientId]: clamped } }, action.ingredientId);
    }

    case "STEAM_INGREDIENT": {
      // Same shape as SEAR_INGREDIENT, its own key: every refusal returns the SAME state reference; nothing is consumed and nothing but `steamedLook` changes.
      // The amount is only clamped here -- what it means (open / over) lives in ../logic/steam/steamPot.ts.
      if (!steamExperienceEnabled()) return state;
      if (state.phase !== "PREPARE" || state.makingStep !== "TOPPING") return state;
      if (!isCookingStepRound(state.roundKind)) return state;
      if (!canSteamIngredient(action.ingredientId)) return state;
      if (!state.ownedIngredientIds.includes(action.ingredientId)) return state;
      if (state.steamedLook?.[action.ingredientId] !== undefined) return state;
      if (!Number.isFinite(action.amount)) return state;
      return { ...state, steamedLook: { ...(state.steamedLook ?? {}), [action.ingredientId]: Math.min(1, Math.max(0, action.amount)) } };
    }

    case "UNDO_LAST_PLACEMENT": {
      // The reducer is the real backstop (the button's disabled state is only a hint): the rule lives in one
      // pure function shared with the UI. Nothing here touches inventory (consumed once at CONFIRM_BAKE),
      // cookingTiming (like RESET_PIZZA, the clock keeps running), score, completion, the Dex or the save.
      const index = undoablePlacementIndex(state);
      if (index < 0) return state;
      const pizza: PizzaState = {
        ...state.pizza,
        toppings: state.pizza.toppings.filter((_, i) => i !== index),
      };
      return {
        ...state,
        pizza,
        hint:
          state.makingStep === "FINISH"
            ? state.hint
            : buildHintLine(state.recipe, pizza, state.makingStep, false, state.preDiscoveryFreeCookAttempts, searHintJa(state, pizza)),
        placement: null,
      };
    }

    case "RESET_PIZZA": {
      // Issue #32 Phase 2: whole-pizza discard/restart is the explicit recovery path, but it
      // only ever makes sense while a round is still being made -- a stray/direct dispatch
      // during BAKE/RESULT/DISCOVERED must not silently blank a pizza those phases are
      // displaying/scored from (previously unguarded). A discarded pizza also re-enters the
      // making flow at its start, so `makingStep` resets to "DOUGH" alongside it (Issue #33
      // D1, D0 revalidation §R.4 item 2 -- this literal is independent of buildOrderState's
      // own, so both had to move together), bumping `makingStepToken` the same way
      // CONFIRM_MAKING_STEP does so any gesture from the pre-reset pizza is invalidated by
      // the same mechanism.
      if (state.phase !== "PREPARE") return state;
      // P3-a1: the discarded pizza restarts from the recipe's own dough kind (none for every shipped recipe and Free Cooking).
      const pizza = startingPizzaFor(state.recipe);
      // Square Dough F4-b: the discarded pizza takes its ○/□ choice with it, so the profile is the recipe's own again. Only a pizza
      // that had chosen the tray changes the profile / cut state; every other reset leaves both exactly as before.
      const panReset: Pick<GameState, "cookingProfile" | "cutState"> | null =
        state.pizza.pan == null
          ? null
          : (() => {
              const cookingProfile = roundCookingProfile(state.roundKind, state.recipe, effectivePanShape(state.recipe, pizza));
              return { cookingProfile, cutState: createCutState(cookingProfile.cutConfig) };
            })();
      // Cooking Prep Phase 1: a discarded pizza takes its prep with it -- the property is removed, never set to `undefined`.
      const { preparedIngredientIds: _discardedPrep, preparedLook: _discardedLook, searedLook: _discardedSear, steamedLook: _discardedSteam, ...stateWithoutPrep } = state;
      return {
        ...stateWithoutPrep,
        ...panReset,
        pizza,
        makingStep: "DOUGH",
        makingStepToken: state.makingStepToken + 1,
        hint: buildHintLine(state.recipe, pizza, "DOUGH", false, state.preDiscoveryFreeCookAttempts),
        placement: null,
        // Cooking Time CT2 (re-decided from CT1's original "fresh timer on reset"):
        // `cookingTiming` is deliberately absent from this returned object, so `...state` above
        // carries it through completely untouched -- not restarted, not paused/resumed. The
        // player is still mid-attempt on the same order, just discarding and redoing the
        // assembly, so the clock counts this exactly like any other few seconds of active
        // PREPARE time. This also means a reset mid-pause (an overlay open when RESET_PIZZA
        // fires) correctly stays paused across the reset with no special-casing needed here --
        // whatever PAUSE_COOKING_TIMING already set (`pausedAt`/`accumulatedPauseMs`) simply
        // isn't touched by this action at all.
      };
    }

    // Issue #33 D1: the DOUGH step's own commit action -- see its own GameAction doc comment
    // above for the full contract. Independently re-checks phase/makingStep here (never
    // trusted from PizzaStage alone), same belt-and-suspenders discipline as
    // COMMIT_SAUCE_DISPENSE, so a gesture that somehow survives past a step change can never
    // mutate canonical state for the wrong step.
    case "COMMIT_DOUGH_STRETCH": {
      if (state.phase !== "PREPARE" || state.makingStep !== "DOUGH") return state;
      if (!isValidDoughShape(action.shape)) return state;
      const pizza: PizzaState = { ...state.pizza, doughShape: action.shape };
      return { ...state, pizza };
    }

    // Square-Pan Dough B (Issue #535): the same belt-and-suspenders discipline as COMMIT_DOUGH_STRETCH above, plus the pan check.
    case "COMMIT_SQUARE_DOUGH": {
      if (state.phase !== "PREPARE" || state.makingStep !== "DOUGH") return state;
      if (effectivePanShape(state.recipe, state.pizza) !== "square") return state;
      if (!isValidSquareDough(action.dough)) return state;
      return { ...state, pizza: { ...state.pizza, squareDough: action.dough } };
    }

    case "SELECT_PAN": {
      if (
        !panSwitchOffered({
          phase: state.phase,
          makingStep: state.makingStep,
          isMissionRound: state.isMissionRound,
          isDinnerRound: isDinnerRound(state),
          freeCook: state.freeCook,
          recipe: state.recipe,
          dex: state.dex,
          shop: state.shop,
        })
      ) {
        return state;
      }
      const pizza = pizzaWithPan(state.pizza, action.pan);
      if (pizza === state.pizza) return state;
      const cookingProfile = roundCookingProfile(state.roundKind, state.recipe, effectivePanShape(state.recipe, pizza));
      return { ...state, pizza, cookingProfile, cutState: createCutState(cookingProfile.cutConfig) };
    }

    case "SELECT_DOUGH": {
      if (
        !doughSwitchOffered({
          phase: state.phase,
          makingStep: state.makingStep,
          isMissionRound: state.isMissionRound,
          isDinnerRound: isDinnerRound(state),
          freeCook: state.freeCook,
          recipe: state.recipe,
          dex: state.dex,
          shop: state.shop,
        })
      ) {
        return state;
      }
      const pizza = pizzaWithDough(state.pizza, action.dough);
      return pizza === state.pizza ? state : { ...state, pizza };
    }

    // Issue #32 Phase 2: the one reducer-authoritative transition for the making flow's
    // sub-steps. Forward-only (clamped at the active sub-sequence's last step -- reaching BAKE
    // is the pre-existing, separate START_BAKE transition) and a no-op outside PREPARE/
    // POST_BAKE, so a direct dispatch can never advance a step that isn't open yet or move a
    // round that has already left one of those two phases.
    //
    // Recipe Cooking Steps 1.0 Phase 1A (docs/design/TETO_RECIPE-COOKING-STEPS_1.0.md §8): now
    // also valid during POST_BAKE, walking `postBakeSteps(state.cookingProfile)` the same way
    // PREPARE walks `preBakeSteps` -- "same CONFIRM_MAKING_STEP mechanism, same one-way gate" per
    // that section. For every one of the 15 shipped recipes `postBakeSteps` is always empty, so
    // `state.phase` can never actually be "POST_BAKE" for them (see CONFIRM_BAKE below) and this
    // branch is unreachable in production; it exists so a future recipe's non-default profile
    // (none activated this phase) has a working transition to exercise once its own step ships.
    // Confirming the *last* POST_BAKE step is what finally leaves POST_BAKE for RESULT -- there
    // is no separate "START_RESULT" action the way START_BAKE exists for PREPARE, since no step
    // after the last one needs its own dedicated trigger.
    case "CONFIRM_MAKING_STEP": {
      if (state.phase !== "PREPARE" && state.phase !== "POST_BAKE") return state;
      const steps =
        state.phase === "PREPARE"
          ? preBakeSteps(state.cookingProfile)
          : postBakeSteps(state.cookingProfile);
      const currentIndex = steps.indexOf(state.makingStep);
      // Cooking Steps 2.0 FINISH engine (D1b): leaving FINISH is the one place the FINAL evaluation runs -- the full
      // recipe on the finished pizza, against the bake held since CONFIRM_BAKE, consuming only the FINISH pieces. It
      // runs once: `bakeValue` is cleared in the same transition, and the step it belongs to is left. A FINISH that
      // cannot be finalized (a round that does not run it, or no held bake) is not advanced at all (fail closed).
      let finalPatch: Partial<GameState> = {};
      if (state.phase === "POST_BAKE" && state.makingStep === "FINISH") {
        if (!roundRunsFinish(state) || state.bakeValue === null) return state;
        const finalized = finalizeRound({
          recipe: state.recipe,
          pizza: state.pizza,
          bakeValue: state.bakeValue,
          freeCook: state.freeCook,
          isMissionRound: state.isMissionRound,
          roundKind: state.roundKind,
          dex: state.dex,
          inventory: state.inventory,
          finalization: "FINAL",
          ...(state.searedLook ? { searedLook: state.searedLook } : {}),
        });
        if (finalized.kind === "UNMATCHED_FREE_COOK") {
          // FIN-E3a (UD-B): a Free round's FINISH confirmation that identified nothing -- the same one-time side effects the bake
          // used to apply (hint counter, failed Research trial), now on the finished pizza.
          if (!state.freeCook) return state;
          finalPatch = { ...unmatchedFreeCookPatch(state, finalized), bakeValue: null };
        } else {
          const shopGrowth =
            state.shopGrowth && roundConsumesStarters(state.roundKind, state.shopScaleEnabled)
              ? consumeStarterLedger(state.pizza, state.shopGrowth, { postBakeOnly: true })
              : state.shopGrowth;
          finalPatch = {
            // A Free round is identified only now: it continues as the matched recipe (a Guided round already is its recipe).
            ...(state.freeCook ? { recipe: finalized.recipe, pizza: finalized.pizza } : {}),
            score: finalized.score,
            bakeState: finalized.bakeState,
            scoringV2Result: finalized.scoringV2Result,
            scoringV3Result: finalized.scoringV3Result,
            completion: finalized.completion,
            inventory: finalized.inventory,
            ...(shopGrowth ? { shopGrowth } : {}),
            bakeValue: null,
          };
        }
      }
      // Pizza Cutting 1.0 Phase 2 (design doc §15.3): confirming CUT itself (whichever
      // POST_BAKE step this happens to be -- always the last one for Margherita's own profile,
      // §1.1's FINISH->CUT ordering means a future profile could still have a step after it)
      // is gated on `requiredCutCount` and computes `cutResult` exactly once, mirroring
      // `CONFIRM_BAKE`'s own "reducer-level guard is the real backstop, never trust the UI
      // alone" discipline for the CTA's disabled state (GameScreen). A no-op (state unchanged)
      // below `requiredCutCount` -- the CTA is already disabled then, this is the backstop.
      const isConfirmingCut = state.phase === "POST_BAKE" && state.makingStep === "CUT";
      if (isConfirmingCut) {
        const required = requiredCutCount(resolveRequestedSliceCount(state.cutState.config));
        if (state.cutState.lines.length < required) return state;
      }
      const cutState = isConfirmingCut ? evaluateCutState(state.cutState, state.pizza.doughShape) : state.cutState;
      // Scoring 3.0 O-10: the CUT deduction lands in the total (and so in ★, Pitz, reputation and the Dex) the moment CUT is
      // confirmed -- the axes computed at CONFIRM_BAKE / FINISH are re-combined with it, nothing is re-measured.
      const roundV3 = finalPatch.scoringV3Result !== undefined ? finalPatch.scoringV3Result : state.scoringV3Result;
      const roundBakeState = finalPatch.bakeState !== undefined ? finalPatch.bakeState : state.bakeState;
      if (isConfirmingCut && roundV3) {
        const deducted = withCutDeductionV3(roundV3, cutState.evaluation);
        finalPatch = { ...finalPatch, scoringV3Result: deducted, score: toScoreBreakdownV3(deducted, roundBakeState) };
      }
      if (state.phase === "POST_BAKE" && currentIndex === steps.length - 1) {
        return {
          ...state,
          ...finalPatch,
          phase: "RESULT",
          // R8: the round has its result; what the save must now hold is the registration (App commits it and drops the journal).
          pendingRound: null,
          makingStepToken: state.makingStepToken + 1,
          cutState,
          // Phase 1A-T (§22.2): finalizes the last POST_BAKE step's own elapsed ms; no next
          // step to start (RESULT has none). A no-op when `cookingTiming` is null (Mission
          // round) or `now` wasn't supplied (same back-compat convention as every other timing
          // dispatch).
          cookingTiming:
            state.cookingTiming && action.now !== undefined
              ? advanceStepTiming(state.cookingTiming, action.now, null)
              : state.cookingTiming,
        };
      }
      const makingStep = nextStepWithin(state.makingStep, steps);
      if (makingStep === state.makingStep) return state;
      // Issue #33 D1: recompute `hint` for the step actually being entered -- every other
      // step's hint already happened to stay accurate across a step confirm purely from
      // `pizza`'s own ingredient content (unchanged by this action), but DOUGH's new
      // step-only hint branch (buildHintLine, data/hints.ts) doesn't naturally "expire" that
      // way, so without this the SAUCE step could briefly show DOUGH's own hint text until
      // the player's first sauce action recomputed it. Zero behavior change for every other
      // transition (same recipe, same unchanged pizza -> same hint text as before).
      return {
        ...state,
        ...finalPatch,
        makingStep,
        makingStepToken: state.makingStepToken + 1,
        cutState,
        // R8: FINISH confirmed while CUT still follows -- the FINISH pieces are consumed now, so the journal is rewritten with the
        // finished pizza (otherwise a reload would register the pizza without the pieces whose stock is already gone).
        ...(state.pendingRound && state.phase === "POST_BAKE" && state.makingStep === "FINISH"
          ? { pendingRound: withJournalPizza(state.pendingRound, finalPatch.pizza ?? state.pizza) }
          : {}),
        hint: buildHintLine(state.recipe, state.pizza, makingStep, false, state.preDiscoveryFreeCookAttempts, searHintJa(state, state.pizza)),
        // Phase 1A-T (§22.2): finalizes the outgoing step's elapsed ms and starts the incoming
        // one's window. Same back-compat no-op convention as above.
        cookingTiming:
          state.cookingTiming && action.now !== undefined
            ? advanceStepTiming(state.cookingTiming, action.now, makingStep)
            : state.cookingTiming,
      };
    }

    // Pizza Cutting 1.0 Phase 2 (design doc §2.2/§15.3): the reducer-level backstop behind the
    // gesture layer's own `isInsideDough` (start) + drag-threshold (tap rejection) +
    // `buildRimToRimCutLine` (rim-to-rim construction) -- never trusts the UI alone, exactly
    // like COMMIT_SAUCE_DISPENSE/COMMIT_DOUGH_STRETCH's own independent re-checks. A line that
    // somehow isn't genuinely edge-to-edge (a stray/malformed dispatch) is rejected outright,
    // never partially accepted. The cut limit (`requiredCutCount + 2`, design doc §8.4) bounds
    // the interaction independent of the UI's own gesture gating.
    case "ADD_CUT_LINE": {
      if (state.phase !== "POST_BAKE" || state.makingStep !== "CUT") return state;
      if (!isEdgeToEdgeCutLine(action.line)) return state;
      const limit = requiredCutCount(resolveRequestedSliceCount(state.cutState.config)) + 2;
      if (state.cutState.lines.length >= limit) return state;
      // Issue #418: no duplicate/near-angle gate. #427: cuts are straight -- a longer path is reduced to its two ends.
      return { ...state, cutState: addCutLine(state.cutState, normalizeCutLine(action.line)) };
    }

    case "START_BAKE": {
      // Cooking Time CT1: finalizes `cookingTiming.completedMs` right here, before BAKE's own
      // needle-tap minigame ever starts -- see cookingTiming's own module header for why the
      // boundary ends exactly at this transition, not at CONFIRM_BAKE.
      const finishedRound =
        state.cookingTiming && action.now !== undefined
          ? finishCookingTiming(state.cookingTiming, action.now)
          : state.cookingTiming;
      // Phase 1A-T (§22.2/§22.3): finalizes the last PREPARE step's own elapsed ms into
      // `perStepElapsedMs` and closes step timing out (`activeStep`/`stepStartedAt` -> null) --
      // BAKE itself is never a `MakingStep` and never accumulates its own entry, matching
      // `completedMs`'s existing BAKE-exclusion exactly.
      const cookingTiming =
        finishedRound && action.now !== undefined
          ? advanceStepTiming(finishedRound, action.now, null)
          : finishedRound;
      return { ...state, phase: "BAKE", cookingTiming };
    }

    case "REBAKE": {
      if (!canRebake(state)) return state;
      // Back to BAKE with the pizza as it was: only the first bake's verdict is cleared. The clock stays finished (BAKE is
      // never timed) and the stock stays consumed (`bakeStockPaid`).
      return {
        ...state,
        phase: "BAKE",
        pizza: { ...state.pizza, bakeResult: null },
        score: null,
        bakeState: null,
        scoringV2Result: null,
        scoringV3Result: null,
        completion: null,
        bakeStockPaid: true,
      };
    }

    case "CONFIRM_BAKE": {
      // Economy & Progression 1.0 EP2: CONFIRM_BAKE is the sole inventory-consumption
      // transaction boundary (the SSOT's explicit decision -- PREPARE-time placement never
      // touches `inventory`). This guard makes that transaction exactly-once, the same
      // pattern REGISTER_TO_DEX already uses against its own phase ("RESULT"): only a round
      // still actually in "BAKE" may confirm. Without it, a duplicate/stray CONFIRM_BAKE
      // dispatched against the post-transition state (phase already "RESULT") would
      // recompute the bake and, worse, re-run inventory consumption a second time for a
      // pizza that was already baked -- this is the fix for that pre-existing gap (E1
      // Preflight/Fresh Audit both flagged CONFIRM_BAKE as having no `phase` guard at all).
      if (state.phase !== "BAKE") {
        return state;
      }
      // Cooking Steps 2.0 CS-1b (Issue #294): the finalization -- free-cook identification, Scoring 2.0, the
      // Completion Gate, the bake classification and the one inventory consumption -- is the pure
      // `finalizeRound` (./finalizeRound.ts). Everything below it (the next phase, the #256 post-BAKE skip,
      // cooking-timing and the non-MATCHED Free Cooking side effects) stays here, unchanged.
      // Cooking Steps 2.0 FINISH engine (D1b): a Guided round whose profile has FINISH is judged PROVISIONALLY here
      // (the late requirement is left out of the Completion Gate; the pre-bake pieces are consumed now). The FINAL
      // pass runs once, when FINISH is confirmed. Every other round -- including a profile with FINISH in a round that
      // does not run it -- finalizes in one pass, exactly as before.
      const finishInProfile = roundRunsFinish(state) && state.cookingProfile.steps.includes("FINISH");
      // FIN-E3a (UD-B): a Free Cooking round has no provisional pass -- its identification IS the finalization, so while it waits in
      // FINISH nothing is identified, scored or recorded (no recipe, score, hint counter, Research row or Notebook entry; the
      // sentinel recipe stays). Only a failed bake, which skips FINISH (OD-CS-7 = A), falls through and finalizes right here.
      if (finishInProfile && state.freeCook) {
        const deferred = deferFreeCookAtBake({
          recipe: state.recipe,
          pizza: state.pizza,
          bakeValue: action.value,
          dex: state.dex,
          inventory: state.inventory,
        });
        if (deferred.kind === "DEFERRED") {
          return {
            ...state,
            pizza: deferred.pizza,
            bakeState: deferred.bakeState,
            inventory: deferred.inventory,
            cookingTiming:
              state.cookingTiming && action.now !== undefined
                ? advanceStepTiming(state.cookingTiming, action.now, "FINISH")
                : state.cookingTiming,
            bakeValue: action.value,
            phase: "POST_BAKE",
            makingStep: "FINISH",
            // R8: the journal of this round -- the pizza as it was baked (the pieces placed in FINISH are not part of it).
            ...(action.roundId !== undefined && !state.isMissionRound
              ? { pendingRound: buildPendingRound(state, action.roundId, action.value, action.now ?? 0) }
              : {}),
          };
        }
      }
      // A Guided round's PROVISIONAL pass; a Free round (FINISH or not) finalizes in one pass here.
      const runsFinish = finishInProfile && !state.freeCook;
      const finalized = finalizeRound({
        recipe: state.recipe,
        pizza: state.pizza,
        bakeValue: action.value,
        freeCook: state.freeCook,
        isMissionRound: state.isMissionRound,
        roundKind: state.roundKind,
        dex: state.dex,
        inventory: state.inventory,
        ...(runsFinish ? { finalization: "PROVISIONAL" as const } : {}),
        ...(state.searedLook ? { searedLook: state.searedLook } : {}),
      });
      if (finalized.kind === "UNMATCHED_FREE_COOK") {
        return { ...state, ...unmatchedFreeCookPatch(state, finalized), phase: "RESULT" };
      }
      const { recipe, pizza, score, bakeState, scoringV2Result, scoringV3Result, completion } = finalized;
      const inventory = state.bakeStockPaid ? state.inventory : finalized.inventory;
      // Recipe Cooking Steps 1.0 Phase 1A (docs/design/TETO_RECIPE-COOKING-STEPS_1.0.md §8):
      // `postBake` is empty for every one of the 15 shipped recipes (`DEFAULT_COOKING_PROFILE`
      // has no post-BAKE steps), so `phase` below is always "RESULT" and `makingStep` is left
      // completely untouched (carried through by `...state`, exactly as before this phase) for
      // every real recipe today -- byte-identical to the pre-Phase-1A behavior. Only a future
      // recipe's non-default profile (none activated this phase) would ever land on "POST_BAKE"
      // here, entering it at that profile's own first post-BAKE step.
      //
      // Issue #256 (OD-CUT256-1..4): a pizza the Completion Gate has just failed for its bake
      // (UNDERBAKED / OVERBAKED anywhere in `failures`, e.g. MISSING + UNDERBAKED too) skips the
      // post-BAKE steps (CUT) and lands on RESULT -- its outcome is already certain and CUT never
      // changes it. The verdict is `completion` above, read through `bakeCompletionFailure`; no
      // band is computed here. A servable pizza (PASS, incl. a ★4 "生焼け / 焦げ" badge) and a
      // composition-only failure keep CUT. A Dinner round forwards the same verdict to Stage B
      // (`dinnerGuardedReducer`), so its CUT gate stays consistent.
      // A failed bake skips FINISH together with CUT (OD-CS-7 = A): the provisional result is then the final one. A
      // round that does not run FINISH never enters it.
      const postBake = bakeCompletionFailure(completion)
        ? []
        : postBakeSteps(state.cookingProfile).filter((step) => step !== "FINISH" || runsFinish);
      // Phase 1A-T (§22.2/§22.14): starts timing `postBake[0]` the instant the round actually
      // enters POST_BAKE -- `state.cookingTiming.activeStep` is already `null` here (closed out
      // by START_BAKE above), so this is purely a "start", never a re-finalize. No-op (byte-
      // identical `cookingTiming`) whenever `postBake` is empty, `cookingTiming` is null
      // (Mission round), or `now` wasn't supplied -- true for every one of the 15 shipped
      // recipes today.
      const cookingTiming =
        postBake.length > 0 && state.cookingTiming && action.now !== undefined
          ? advanceStepTiming(state.cookingTiming, action.now, postBake[0])
          : state.cookingTiming;
      const shopGrowth =
        state.shopGrowth && roundConsumesStarters(state.roundKind, state.shopScaleEnabled)
          ? consumeStarterLedger(pizza, state.shopGrowth)
          : state.shopGrowth;
      return {
        ...state,
        recipe,
        pizza,
        score,
        bakeState,
        scoringV2Result,
        scoringV3Result,
        completion,
        inventory,
        ...(shopGrowth ? { shopGrowth } : {}),
        cookingTiming,
        // Held only while the round waits in FINISH (see `GameState.bakeValue`).
        bakeValue: postBake.includes("FINISH") ? action.value : null,
        ...(postBake.length > 0
          ? { phase: "POST_BAKE" as const, makingStep: postBake[0] }
          : { phase: "RESULT" as const }),
        // R8: a Guided / Free round that still has post-BAKE steps gets its journal -- the pizza as it was baked (`state.pizza`,
        // not the finalized copy) -- so the save can hold the consumed stock AND the way to register it. Lunch Rush and Dinner never do.
        ...(postBake.length > 0 && action.roundId !== undefined && registersToDexAtResult(state)
          ? { pendingRound: buildPendingRound(state, action.roundId, action.value, action.now ?? 0) }
          : {}),
        // R8 (Lunch Rush L-1): the stock this bake took stays "unserved" until the pizza is served.
        ...(state.isMissionRound ? { unservedConsumption: consumedInventory(state.inventory, inventory) } : {}),
      };
    }

    case "REGISTER_TO_DEX": {
      // Only a RESULT with a score can register. This makes the Dex update atomic per
      // round: a stray or repeated dispatch (e.g. after the phase has already moved on to
      // DISCOVERED) can never double-count timesMade or re-evaluate BEST for the same round.
      // Issue #38 E-P1/E-P2: the same guard is what makes the Pitz credit below exactly-once
      // too -- a second dispatch against the post-transition state (phase already DISCOVERED)
      // is rejected here before either Dex or Pitz is touched a second time (Pattern A, see
      // docs/reports/TETO_ISSUE-38_PITZ-REWARD_Fresh-Audit.md sec. 3).
      if (state.phase !== "RESULT") {
        return state;
      }
      // Dinner Mission DM-2 (OD-DM-11): a Dinner pizza never registers -- no discovery, no Dex
      // timesMade / BEST, no FREE Pitz. (The Dinner guard in `gameReducer` already rejects this
      // action during a run; this is the per-case backstop.)
      if (isDinnerRound(state)) return state;
      const progression = registrationModel ?? activeProgressionModel();
      // Progression 2.0 Phase 3-2: an unmatched free-cook pizza (CONFIRM_BAKE left `score` null
      // and the sentinel recipe in place). A FAILED one stays parked exactly like any FAILED
      // round. A finished ORIGINAL pizza is a normal result, not a failure: it moves on to
      // DISCOVERED with its outcome recorded, but has no score, so nothing is written to the
      // Dex and no Pitz is credited (Phase-2 X-3: scoring and rewards only follow a match; an
      // original-pizza reward is Phase 3-3 economy work). Same RESULT guard => exactly once.
      if (state.freeCook && !state.score) {
        if (state.completion?.status !== "PASS") return state;
        const resolution = resolveMenuDevelopmentPizza(state.pizza, state.dex, state.searedLook);
        if (resolution.kind !== "ORIGINAL") return state;
        // TQ-1C: an original pizza can still reveal a technique it used (usage path, affordance-
        // gated). The Dex does not change, so the recipe path adds nothing here. An AMBIGUOUS or
        // INCOMPLETE_MATCH result is shown as an original pizza but discovers nothing, techniques
        // included (Codex review on #289; gate T7).
        const techniques =
          resolution.outcome.kind === "ORIGINAL"
            ? roundTechniques(state, state.dex, progression)
            : { ledger: state.discoveredTechniqueIds, newlyDiscovered: [] };
        // P3-3a (OD-P3-17): the exactly-once Trial Notebook commit. The RESULT guard above makes this transition
        // happen once per round; `recordTrialAttempt` records an ORIGINAL / AMBIGUOUS / INCOMPLETE_MATCH outcome
        // (OD-P3-16 as updated by OD-D3-23: an INCOMPLETE_MATCH must not stand out by being unrecorded).
        const research = researchAttemptResult(state, progression, resolution.outcome.kind);
        const trial = recordTrialAttempt(state, resolution.outcome, research.feedback);
        return {
          ...state,
          discoveryHintFacts: research.discoveryHintFacts,
          researchExclusions: research.researchExclusions,
          lastResearchRows: research.lastResearchRows,
          phase: "DISCOVERED",
          lastDiscovery: resolution.outcome,
          trialNotebook: trial.trialNotebook,
          lastTrialAttempt: trial.lastTrialAttempt,
          discoveredTechniqueIds: techniques.ledger,
          lastTechniqueDiscovery: techniques.newlyDiscovered,
        };
      }
      if (!state.score) {
        return state;
      }
      // Completion Gate Phase 1: a FAILED pizza never registers -- no Dex discovery/BEST/
      // timesMade update, no Starter Grant, no Pitz credit (see ../logic/completionGate.ts and
      // the Result Report's FAILED semantics section for the full rationale). `state` is
      // returned completely unchanged, so the round stays parked at "RESULT" with
      // `lastPitzCredit`/`lastMaterialUnlockNotice` still at their fresh-round `null` -- the
      // FAILED RESULT UI reads `state.completion` directly instead of any of the fields this
      // case would otherwise set.
      if (state.completion?.status === "FAILED") {
        return state;
      }
      // Progression 2.0 Phase 3-1: classify the pizza by its runtime signature against the Dex
      // as it was *before* this round (so the selected recipe's own first registration still
      // reads as NEW_DISCOVERY). FREE only, like the Pitz credit below.
      const evaluatedDiscovery = state.isMissionRound
        ? null
        : evaluateDiscovery(
            signatureOfPizza(state.pizza, state.searedLook),
            RECIPE_DISCOVERY_CATALOG,
            discoveredRecipeIds(state.dex),
          );
      // Progression 2.0 W1 Discovery 2.0: NEW discoveries come only from the matcher. A Free
      // Cooking round's recipe *is* the matcher's pick (CONFIRM_BAKE), so it registers as before;
      // a guided round only ever re-registers an already-discovered recipe. A guided round whose
      // recipe is undiscovered (unreachable behind SELECT_RECIPE/BEGIN_PREPARE/RETRY, kept as the
      // last backstop) writes nothing for that id -- only the matcher below may discover it.
      // B案 Phase 2a: "already discovered" is "on the menu". The shop model's first menu
      // (margherita, Q2) is on the menu before the Dex has it, so its first served order registers it.
      const guidedIdOnly = !state.freeCook && !progression.isOnMenu(state.recipe.id, state);
      // Scoring 3.0 O-12: ★ / BEST come only from a rated order; a menu-development round (no score) records the recipe unrated.
      const selectedRegistration = guidedIdOnly
        ? { dex: state.dex, wasNewDiscovery: false, isNewBest: false }
        : state.freeCook
          ? registerUnratedToDex(state.dex, state.recipe.id)
          : registerScoreToDex(state.dex, state.recipe.id, state.score);
      const { isNewBest } = selectedRegistration;
      // A first discovery is menu development, so it comes from Free Cooking only: serving a first-menu recipe
      // registers it in the Dex, but it is an order, not a discovery (no discovery bonus, no NEW_DISCOVERY banner).
      const developedNow = selectedRegistration.wasNewDiscovery && state.freeCook;
      // B案 Phase 3b (Owner 2026-11-27, shop model only): an exact match for an adopted recipe whose stage is not open yet is
      // identified (判明) -- recorded in the Dex, but it joins the menu, and pays the menu-development bonus, only once its stage
      // opens (`settleAwaitingMenu` below). A repeat while it still waits is shown the same way.
      const awaitingChapter =
        state.freeCook && !progression.isRecipeStageOpen(state.recipe.id, state)
          ? catalogChapterOf(state.recipe.id, activeShopCatalog())
          : null;
      const identifiedAwaiting: IdentifiedAwaiting | null =
        awaitingChapter !== null && (developedNow || isDiscovered(state.dex, state.recipe.id))
          ? { recipeId: state.recipe.id, chapter: awaitingChapter, firstTime: developedNow }
          : null;
      const wasNewDiscovery = developedNow && identifiedAwaiting === null;
      // The selected recipe is registered exactly as before; the discovery writer only adds a
      // recipe the pizza is an exact match for that the selected registration did not already
      // write (./discoveryRegistration.ts).
      const discoveryRegistration = evaluatedDiscovery
        ? registerDiscoveryToDex(
            selectedRegistration.dex,
            evaluatedDiscovery,
            guidedIdOnly ? null : state.recipe.id,
            state.pizza,
            // Issue #482: judged by the window the player saw -- the selected recipe's (Free Cooking: the generic one).
            state.freeCook ? FREE_COOK_BAKE_TARGET : state.recipe.bakeTarget,
            state.searedLook,
          )
        : null;
      const dex = discoveryRegistration ? discoveryRegistration.dex : selectedRegistration.dex;
      // TQ-1C: techniques in the same transition as the Dex -- the usage path (Free Cooking only)
      // and the recipe path (INV-TQ-1: every recipe discovered now implies its techniques). Lunch
      // Rush records nothing (`techniqueRoundEligibility`); Dinner never reaches this case.
      const techniques = roundTechniques(state, dex, progression);
      // Progression 2.0 W1 Integration I4b-3 (REC-04): this is one of the two places `dex` can
      // change (the other is MISSION_NEXT_ORDER below), so it is where the Discovery Ladder is
      // resolved -- atomically with the Dex update, exactly where EP4's Starter Grant used to be
      // applied. EP4 is retired: nothing is granted, `ownedIngredientIds`/`inventory`/
      // `starterGrantClaimedRecipeIds` are carried through untouched, and a newly unlocked
      // material starts at stock 0 (OD-REC04-2) until its first pack is bought.
      // B案 Phase 1a (#901): via the progression port (the shop model's entitlement).
      // B案 Phase 2a: the rewards read the evaluation only through the adapter (Scoring 3.0 / #176 changes only the adapter).
      // Scoring 3.0 S2: an order's quality is its Scoring 3.0 total (CUT deduction included); menu development has no score and
      // is paid by the fixed M-1 quality (O-11).
      const quality = state.freeCook ? menuDevelopmentServiceQuality() : serviceQualityOf(state.score, state.cutState.evaluation);
      // B案 Phase 2a (shop model only): a served order earns reputation by its stars, a menu development (first discovery) the
      // bonus. Lunch Rush keeps its own run reward and earns none (R7). The entitlement below reads the raised reputation, so
      // a chapter reached by this order opens its materials in this same transition (and RESULT announces them).
      // B案 Phase 2b (Q7): a practice round (shop model only) earns neither -- no reputation here, no Pitz below.
      const practice = isPracticeRound(state);
      // 注文ボード（Owner 2026-11-29, shop model only）: a served order (GUIDED, not practice / Lunch Rush / menu development)
      // pays its recipe stage's coefficient on the base Pitz, and -- for a board order with a condition -- the condition bonus
      // when met (bonus type: the base reward is paid either way). The stage bonus is filled in once the base credit exists.
      const serviceOrder = !state.isMissionRound && !practice && !state.freeCook;
      const boardCondition = serviceOrder ? (state.activeBoardOrder?.condition ?? null) : null;
      const orderRecipeStage = catalogChapterOf(state.recipe.id, activeShopCatalog()) ?? 1;
      const evaluatedOrderCredit = serviceOrder
        ? evaluateOrderCredit({
            recipeStage: orderRecipeStage,
            earnedPitz: 0,
            condition: boardCondition,
            stars: quality.stars,
            completedMs: state.cookingTiming?.completedMs ?? null,
          })
        : null;
      // 注文ボード: the board order this round served (`null` for the first guided order, practice, Lunch Rush, menu development
      // and an R8 journal completion, which never has `activeBoardOrder`).
      const servedBoardOrderId = serviceOrder ? (state.activeBoardOrder?.orderId ?? null) : null;
      // 上級注文 1.0 PR-2 (design §6.2 / §6.3): a served advanced board order pays its bonus once (★3+; below that it settles as a
      // normal order, no penalty). Only while the advanced orders are on and only for the order this round started from the board's
      // mark (`activeAdvanced`); an R8 journal completion never has one. Settled BEFORE the regulars (its achievement is their
      // `conditionMet`, A-16) and the reputation / Pitz below.
      const advancedSettle =
        state.advancedOrders &&
        state.activeAdvanced &&
        servedBoardOrderId &&
        state.activeAdvanced.orderId === servedBoardOrderId &&
        evaluatedOrderCredit &&
        !guidedIdOnly
          ? settleAdvancedServe(state.advancedOrders, { active: state.activeAdvanced, stars: quality.stars, recipeStage: orderRecipeStage })
          : null;
      const advancedCredit = advancedSettle?.credit ?? null;
      // 常連 1.0 PR-2 (design §4.3 / §4.4): only an order the player chose from the board moves the regulars, and only while they
      // are on (`regulars` held). Settled BEFORE the reputation and Pitz, so the milestone / request reputation goes through the
      // same `addReputation` (promotion and materials in this same transition) and the Pitz into this same balance.
      const regularService =
        state.regulars && servedBoardOrderId && evaluatedOrderCredit && !guidedIdOnly
          ? applyRegularService(state.regulars, {
              orderId: servedBoardOrderId,
              recipeId: state.recipe.id,
              recipeStage: orderRecipeStage,
              stars: quality.stars,
              conditionMet: evaluatedOrderCredit.conditionMet === true || advancedCredit?.satisfactionConditionMet === true,
            })
          : null;
      const regularCredit = regularService?.credit ?? null;
      // A request's condition replaces the board's condition bonus (design §4.4: no double pay). Whether it was met stays shown.
      const orderCreditBase =
        evaluatedOrderCredit && regularCredit?.request
          ? { ...evaluatedOrderCredit, conditionBonusPitz: 0, conditionReputation: 0 }
          : evaluatedOrderCredit;
      const reputationTable = !state.isMissionRound && !practice ? completeReputationTable() : null;
      const reputation = reputationTable
        ? addReputation(
            state.shop,
            (!state.freeCook && !guidedIdOnly
              ? orderReputationGain(quality, reputationTable) +
                (orderCreditBase?.conditionReputation ?? 0) +
                (regularCredit?.reputationTotal ?? 0) +
                (advancedCredit?.reputation ?? 0)
              : 0) +
              (wasNewDiscovery ? reputationTable.menuDevelopmentBonus : 0),
            reputationTable,
          )
        : null;
      const raisedShop = reputation ? reputation.shop : state.shop;
      // Phase 3b: the identified recipe waits; then every waiting recipe whose stage is open (this round's reputation may just have
      // opened it) joins the menu and pays its bonus, exactly once (the paid ledger is written in the same step).
      const waitingShop = identifiedAwaiting?.firstTime ? markAwaitingMenu(raisedShop, identifiedAwaiting.recipeId) : raisedShop;
      // #1002 (R-6): the stages follow the saved rank once the promotion is active (no cap while it is off).
      const stageCap = stageCapOf(state);
      const settlement = reputationTable ? settleAwaitingMenu(waitingShop, reputationTable, activeShopCatalog(), stageCap, menuChapterLimit()) : null;
      const shopBase = settlement ? settlement.shop : waitingShop;
      // Issue #945 (Owner Q4): the first advanced order met, per kind, pays one description reward in this same step.
      const advancedFirstMet =
        !!advancedCredit?.met && !!state.advancedOrders && !!state.activeAdvanced && state.advancedOrders.stats[state.activeAdvanced.kind].met === 0;
      const descriptionGrant = advancedFirstMet ? grantDescriptionOn({ dex, shopGrowth: state.shopGrowth }, shopBase, "ADVANCED_ORDER", state.recipe.id) : null;
      const shop = descriptionGrant ? descriptionGrant.shop : shopBase;
      const menuEntryBonusPitz = (settlement?.enteredRecipeIds.length ?? 0) * PITZ_FIRST_DISCOVERY_BONUS;
      const lastMenuEntries: MenuEntryNotice | null =
        settlement && settlement.enteredRecipeIds.length > 0
          ? { recipeIds: settlement.enteredRecipeIds, bonusPitz: menuEntryBonusPitz, reputation: settlement.reputationGained }
          : null;
      const uncappedGain: ReputationGain | null =
        reputation && settlement && reputationTable && settlement.reputationGained > 0
          ? addReputation(state.shop, shop.reputation - state.shop.reputation, reputationTable).gain
          : reputation
            ? reputation.gain
            : null;
      const reputationGain = uncappedGain && reputationTable ? cappedReputationGain(uncappedGain, stageCap, reputationTable) : uncappedGain;
      const entitlement = progression.resolveEntitlement({ ...state, dex, shop });
      // FREE only: Lunch Rush keeps its existing, unchanged per-run reward
      // (calculateMissionReward via CLAIM_MISSION_REWARD/MISSION_NEXT_ORDER) -- this per-pizza
      // credit must never also apply inside a Mission round, or a Lunch Rush pizza would earn
      // Pitz twice under two different formulas. Registration UI itself already never renders
      // during a Mission round (ResultPanel is gated on `!isMissionActive`), but this guard is
      // the reducer-level backstop, not just a UI convention.
      // OD-02 (Progression 2.0 Phase 2, reaffirmed for Phase 3-3): `wasNewDiscovery` also drives
      // the flat first-discovery Pitz bonus, additive inside `lastPitzCredit.balanceAfter`
      // itself (../logic/pitzReward.ts) -- unlike CT2's Efficiency bonus below, this one is
      // folded straight into the credit snapshot, since it is genuinely part of "what this
      // pizza's registration paid," not a separate cross-cutting system.
      const lastPitzCredit = state.isMissionRound || practice
        ? null
        : applyPitzCredit(
            state.recipe.baseRewardPitz,
            quality.total,
            state.pitzBalance,
            wasNewDiscovery,
          );
      // Cooking Time CT2: the additive Efficiency bonus, computed independently of
      // `lastPitzCredit` above and never folded into its own `multiplier`/`earnedPitz`
      // (pitzReward.ts is untouched by CT2 -- see efficiency.ts's own file header). FREE only,
      // same guard as `lastPitzCredit` (redundant with `cookingTiming` always being `null` for a
      // Mission round, but explicit here rather than relying on that alone), and additionally
      // requires `cookingTiming.completedMs` to have actually finalized (should always be true
      // for a FREE round that reached RESULT via START_BAKE, but a defensive `null` check all the
      // same rather than asserting).
      const evaluatedEfficiency =
        !state.isMissionRound && !practice && state.cookingTiming?.completedMs != null
          ? evaluateCookingEfficiency(
              state.recipe,
              state.cookingTiming.completedMs,
              quality.total,
              state.recipe.baseRewardPitz,
            )
          : null;
      // 注文ボード: a time-conditioned order pays the condition bonus instead of the 手際 bonus (no double pay). The cooking time
      // and its tier are still shown.
      const lastEfficiencyCredit: CookingEfficiencyCredit | null =
        evaluatedEfficiency && boardCondition?.kind === "TIME"
          ? { ...evaluatedEfficiency, bonusRate: 0, bonusPitz: 0, replacedByTimeCondition: true }
          : evaluatedEfficiency;
      const lastOrderCredit: OrderCredit | null =
        orderCreditBase && lastPitzCredit
          ? { ...orderCreditBase, stageBonusPitz: orderStageBonusPitz(lastPitzCredit.earnedPitz, orderCreditBase.recipeStage) }
          : null;
      const orderBonusPitz = lastOrderCredit ? lastOrderCredit.stageBonusPitz + lastOrderCredit.conditionBonusPitz : 0;
      const pitzBalanceAfterQuality = lastPitzCredit ? lastPitzCredit.balanceAfter : state.pitzBalance;
      // 常連 1.0 PR-2: the milestone and request Pitz are a separate addition (the `lastPitzCredit` formula is unchanged, §4.4).
      const pitzBalance =
        pitzBalanceAfterQuality +
        (lastEfficiencyCredit?.bonusPitz ?? 0) +
        menuEntryBonusPitz +
        orderBonusPitz +
        (regularCredit?.pitzTotal ?? 0) +
        (advancedCredit?.bonusPitz ?? 0);
      // 注文ボード: the served order's slot alone is refilled (the board reads this transition's stock, Pitz and menu).
      const boardInputs =
        servedBoardOrderId && state.orderBoard
          ? {
              dex,
              shop,
              ownedIngredientIds: state.ownedIngredientIds,
              unlockedForShopIngredientIds: entitlement.unlockedForShopIngredientIds,
              inventory: state.inventory,
              pitzBalance,
              shopGrowth: state.shopGrowth,
              shopScaleEnabled: state.shopScaleEnabled,
              shopSetup: state.shopSetup,
            }
          : null;
      // 店の規模 P3（Q-9c）: この遷移でメニューが枠を超えた（選び直し待ち）なら、補充もほかの注文の書き換えもしない。
      // 提供した注文だけを外し、残りは選んだあとの `OPEN_ORDER_BOARD` が埋める。
      const menuPending = boardInputs !== null && shopSlotView("menu", boardInputs)?.needsSelection === true;
      const boardCtx = boardInputs && !menuPending ? orderBoardContextOf(boardInputs, state.recipe.id) : null;
      const refilledBoard =
        boardCtx && servedBoardOrderId && state.orderBoard
          ? replaceServedOrder(state.orderBoard, servedBoardOrderId, boardCtx)
          : menuPending && state.orderBoard
            ? { ...state.orderBoard, orders: state.orderBoard.orders.filter((o) => o.id !== servedBoardOrderId) }
            : state.orderBoard;
      // 常連 1.0 PR-2 (§6.4 / §7.1): one request draw per refill, on the slot just refilled (H-2); then any request whose card is
      // gone is ended (H-4).
      const refill =
        regularService && boardCtx && servedBoardOrderId && state.orderBoard && refilledBoard
          ? drawRequestOnRefill({
              regulars: regularService.state,
              boardBefore: state.orderBoard,
              boardAfter: refilledBoard,
              replacedOrderId: servedBoardOrderId,
              ctx: boardCtx,
            })
          : null;
      const orderBoard = refill ? refill.board : refilledBoard;
      const regulars = refill
        ? reconcileRequestsWithBoard(refill.regulars, refill.board, null)
        : (regularService?.state ?? state.regulars);
      // 上級注文 1.0 PR-2 (§4.1 / §7.3): after the request draw, the refilled slot may be marked advanced (never a request slot or the
      // guarantee's forced slot); the served order's mark is gone with the card. Without a refill (R8 journal completion, ...) the
      // marks only follow the board.
      const advancedBoard =
        state.advancedOrders && orderBoard
          ? boardCtx && state.orderBoard
            ? applyAdvancedOnBoardChange({
                advancedOrders: advancedSettle?.state ?? state.advancedOrders,
                boardBefore: state.orderBoard,
                boardAfter: orderBoard,
                ctx: boardCtx,
                regulars,
              })
            : {
                advancedOrders: pruneOrphanAdvancedMarks(
                  advancedSettle?.state ?? state.advancedOrders,
                  orderBoard.orders.map((o) => o.id),
                ),
                board: orderBoard,
              }
          : null;
      // M2-2 (M2 design §4.3, M-9): a normal order served -- a board order, the first guided order, or one the R8 journal completed
      // (it runs this same case) -- records its recipe. Practice, Lunch Rush, menu development are not
      // `serviceOrder`; a FAILED pizza never gets here; the unreachable off-menu backstop (`guidedIdOnly`, no reputation) is left
      // out too. Never read from the Dex `timesMade` (I-5).
      const shopGrowth =
        serviceOrder && !guidedIdOnly && state.shopGrowth
          ? recordServedOrderRecipe(state.shopGrowth, state.recipe.id)
          : state.shopGrowth;
      return {
        ...state,
        dex,
        unlockedForShopIngredientIds: entitlement.unlockedForShopIngredientIds,
        justDiscovered: wasNewDiscovery,
        // Phase 3b: a first identification is not a NEW BEST (it is the recipe's first record, like a first discovery's).
        justGotNewBest: isNewBest && !identifiedAwaiting?.firstTime,
        phase: "DISCOVERED",
        // The Efficiency bonus is credited on top of the quality-based balance above -- additive,
        // never compounded into `lastPitzCredit.balanceAfter` itself (that field stays exactly
        // what `applyPitzCredit` computed, so its own display keeps meaning "quality reward
        // only"; ResultPanel adds `lastEfficiencyCredit.bonusPitz` back in for the final
        // displayed balance arrow -- see its own comment).
        pitzBalance,
        lastPitzCredit,
        lastEfficiencyCredit,
        lastOrderCredit,
        lastRegularCredit: regularCredit,
        lastAdvancedCredit: advancedCredit,
        orderBoard: advancedBoard ? advancedBoard.board : orderBoard,
        activeBoardOrder: servedBoardOrderId ? null : state.activeBoardOrder,
        activeAdvanced: servedBoardOrderId ? null : state.activeAdvanced,
        ...(regulars ? { regulars } : {}),
        ...(advancedBoard ? { advancedOrders: advancedBoard.advancedOrders } : {}),
        shop,
        ...(shopGrowth ? { shopGrowth } : {}),
        lastReputationGain: reputationGain,
        lastDescriptionReward: descriptionGrant?.notice ?? null,
        lastIdentifiedAwaiting: identifiedAwaiting,
        lastMenuEntries,
        lastMaterialUnlockNotice: buildMaterialUnlockNotice(entitlement.newlyUnlockedMaterialIds),
        lastDiscovery: discoveryRegistration?.outcome ?? null,
        discoveredTechniqueIds: techniques.ledger,
        lastTechniqueDiscovery: techniques.newlyDiscovered,
      };
    }

    case "ADOPT_STATE":
      return action.state;

    case "OPEN_ORDER_BOARD": {
      if (!isOrderBoardUnlocked(state.dex) || isDinnerRound(state)) return state;
      // P1-b (§4.13): opening the Order Board after a 3-hour JST boundary tops up starters before evaluating the board.
      let base = state;
      if (state.shopScaleEnabled && state.shopGrowth && action.now !== undefined) {
        const refill = applyStarterAutoRefill(state.shopGrowth, action.now, {
          sessionLastRefillSlot: state.lastStarterRefillSlot,
        });
        if (refill.shopGrowth !== state.shopGrowth || refill.appliedSlot !== null) {
          base = {
            ...state,
            shopGrowth: refill.shopGrowth,
            ...(refill.appliedSlot !== null ? { lastStarterRefillSlot: refill.appliedSlot } : {}),
            ...(refill.refilled ? { lastStarterRefillNotice: refill.refilledIds } : {}),
          };
        }
      }
      // 店の規模 P3（Q-9c）: メニューを決めるまで注文は出さない（並んでいた注文も書き換えない）。
      if (shopSlotView("menu", base)?.needsSelection) return base;
      // "Just served" only when this round is a served order sitting at DISCOVERED (the idle ORDER round a page load builds is not).
      const justServed = base.phase === "DISCOVERED" && base.roundKind === "GUIDED" && !base.isMissionRound ? base.recipe.id : null;
      const ctx = orderBoardContextOf(base, justServed);
      const ensured = ensureOrderBoardDetailed(base.orderBoard, ctx);
      const orderBoard = ensured.board;
      // 常連 1.0 PR-2: a request whose card the guarantee replaced did not happen (H-3); one whose card is otherwise gone ended (H-4).
      const regulars = base.regulars ? reconcileRequestsWithBoard(base.regulars, orderBoard, ensured.forcedOutOrderId) : undefined;
      // 上級注文 1.0 PR-2 (§4.1): the slots this opening filled are drawn like a refill (after the requests); a mark whose card is
      // gone is dropped (§10.2).
      const advanced = base.advancedOrders
        ? applyAdvancedOnBoardChange({
            advancedOrders: base.advancedOrders,
            boardBefore: base.orderBoard,
            boardAfter: orderBoard,
            ctx,
            regulars,
          })
        : null;
      if (orderBoard === base.orderBoard && regulars === base.regulars && (!advanced || advanced.advancedOrders === base.advancedOrders)) {
        return base;
      }
      return {
        ...base,
        orderBoard: advanced ? advanced.board : orderBoard,
        ...(regulars ? { regulars } : {}),
        ...(advanced ? { advancedOrders: advanced.advancedOrders } : {}),
      };
    }

    case "DECLINE_BOARD_ORDER": {
      // 常連 1.0 PR-2 (design §3.4 案 B / §4.5 / §6.5): only while the regulars are on, never for the order being cooked.
      if (!state.regulars || !state.orderBoard || isDinnerRound(state)) return state;
      if (state.activeBoardOrder?.orderId === action.orderId) return state;
      // 店の規模 P3（Q-9c）: メニューの選び直し待ちの間は、注文を入れ替えない。
      if (shopSlotView("menu", state)?.needsSelection) return state;
      const entry = state.orderBoard.orders.find((o) => o.id === action.orderId);
      if (!entry) return state;
      const declined = applyDecline(state.regulars, entry.id);
      // No right to decline a normal order now: nothing changes (the board screen tells how many orders until it comes back).
      if (declined.outcome.kind === "REFUSED") return state;
      // The declined slot alone is refilled like a served one (the declined recipe and the other slots' recipes left out), with the
      // request draw and the guarantee. Satisfaction, reputation, the serve counts and the clock do not move (P2 / P3).
      const ctx = orderBoardContextOf(state, entry.recipeId);
      const refilled = replaceServedOrder(state.orderBoard, entry.id, ctx);
      const drawn = drawRequestOnRefill({
        regulars: declined.state,
        boardBefore: state.orderBoard,
        boardAfter: refilled,
        replacedOrderId: entry.id,
        ctx,
      });
      const declinedRegulars = reconcileRequestsWithBoard(drawn.regulars, drawn.board, null);
      // 上級注文 1.0 PR-2 (§7.3): the declined card's mark goes with it; the refilled slot is drawn after the request.
      const advanced = state.advancedOrders
        ? applyAdvancedOnBoardChange({
            advancedOrders: state.advancedOrders,
            boardBefore: state.orderBoard,
            boardAfter: drawn.board,
            ctx,
            regulars: declinedRegulars,
          })
        : null;
      return {
        ...state,
        orderBoard: advanced ? advanced.board : drawn.board,
        regulars: declinedRegulars,
        ...(advanced ? { advancedOrders: advanced.advancedOrders } : {}),
      };
    }

    case "PRESET_REGULAR_REQUEST": {
      if (!state.regulars || !state.orderBoard || isDinnerRound(state)) return state;
      if (shopSlotView("menu", state)?.needsSelection) return state;
      const placed = presetRegularRequest({
        regulars: state.regulars,
        board: state.orderBoard,
        ctx: orderBoardContextOf(state, null),
        exceptOrderId: state.activeBoardOrder?.orderId ?? null,
      });
      if (!placed) return state;
      // 差し替えた枠に上級の印があれば外す（ボードに無い注文の印の掃除と同じ。リクエストと上級は排他、§4.5）。
      const advancedOrders = state.advancedOrders
        ? pruneOrphanAdvancedMarks(state.advancedOrders, placed.board.orders.map((o) => o.id))
        : undefined;
      return { ...state, orderBoard: placed.board, regulars: placed.regulars, ...(advancedOrders ? { advancedOrders } : {}) };
    }

    case "PRESET_ADVANCED_ORDER": {
      if (!state.advancedOrders || !state.orderBoard || isDinnerRound(state)) return state;
      const preset = presetAdvancedOrder(state.advancedOrders, state.orderBoard, action.kind, state.activeBoardOrder?.orderId ?? null);
      if (!preset) return state;
      return { ...state, orderBoard: preset.board, advancedOrders: preset.state };
    }

    case "DOWNGRADE_ADVANCED_ORDER": {
      // 上級注文 1.0 PR-2 (design §4.4 A / A-6): only while the advanced orders are on, only before cooking (never the order being
      // cooked), only a card that has the mark. The recipe, the slot and the id stay (no reroll); no condition is added.
      if (!state.advancedOrders || !state.orderBoard || isDinnerRound(state)) return state;
      if (state.activeBoardOrder?.orderId === action.orderId) return state;
      if (!state.orderBoard.orders.some((o) => o.id === action.orderId)) return state;
      const downgraded = downgradeAdvancedOrder(state.advancedOrders, action.orderId);
      if (downgraded.kind === null) return state;
      return { ...state, advancedOrders: downgraded.state };
    }

    case "TAKE_BOARD_ORDER": {
      // The board's own pick: only an order on the board whose recipe can be cooked right now (the same LK-8 authority as every
      // guided round). It starts like the order round it replaces -- a service order (GUIDED, paid), straight at PREPARE.
      if (!state.orderBoard || isDinnerRound(state)) return state;
      const entry = state.orderBoard.orders.find((o) => o.id === action.orderId);
      const starterStock = orderStarterStockOf(state);
      const checkInputs = starterStock === undefined ? state : { ...state, starterStock };
      if (!entry || !canStartGuidedRound(entry.recipeId, checkInputs)) return state;
      // 店の規模 P3: メニュー枠から外したレシピの注文は受けられない。
      const menuSelection = boardMenuSelection(state);
      if (menuSelection && !menuSelection.includes(entry.recipeId)) return state;
      const order = findOrderForRecipe(entry.recipeId);
      if (!order) return state;
      const round = buildOrderState(order, carryOf(state), false);
      // 上級注文 1.0 PR-2 (§10.2): an advanced card starts an advanced round (`taken` counted; the round's one-off `activeAdvanced`).
      const advancedStart = state.advancedOrders ? startAdvancedRound(state.advancedOrders, entry.id) : null;
      return startPreparing(
        {
          ...round,
          activeBoardOrder: { orderId: entry.id, condition: entry.condition },
          ...(advancedStart ? { activeAdvanced: advancedStart.active, advancedOrders: advancedStart.state } : {}),
        },
        action.now,
      );
    }

    case "PLAY_AGAIN":
      return nextOrderState(
        carryOf(state),
        { excludeRecipeId: state.recipe.id },
      );

    case "SELECT_RECIPE": {
      // Progression 2.0 W1 Discovery 2.0 (LK-8): the single guided-round authority. Only a
      // DISCOVERED recipe that is cookable right now (owned, finite stock for its own minimum)
      // can be selected -- at any Dex size. An undiscovered recipe is found only by Free
      // Cooking's matcher (START_FREE_COOK), never by holding its id. (Replaces Phase 3-3's
      // Dex-0-only guard, which this subsumes.)
      if (!canStartGuidedRound(action.recipeId, state)) return state;
      return (
        startPreparingRecipe(action.recipeId, carryOf(state), action.now) ?? state
      );
    }

    case "START_FREE_COOK": {
      // #346 S3: HOME / Dex-pin starts carry no target (an earlier one is cleared); a Research Entry
      // start keeps its target only while valid. Either way only the Hint subject changes -- never
      // what the matcher accepts.
      const researchTargetId = isValidResearchTarget(state, action.researchTargetId) ? action.researchTargetId! : null;
      const carry = { ...carryOf(state), researchTargetId };
      // #353: a fresh start with 2+ Research Entries and no target drops the carried Hint session, so an earlier
      // round's pick cannot act as this round's choice. (A retry keeps it: that is the same search.)
      const dropSession = needsResearchTargetChoice({ ...state, researchTargetId });
      return startFreeCook(dropSession ? { ...carry, hintSession: null } : carry, action.now);
    }

    case "SELECT_RESEARCH_TARGET": {
      if (state.phase !== "PREPARE" || !state.freeCook) return state;
      if (!isValidResearchTarget(state, action.recipeId)) return state;
      return {
        ...state,
        researchTargetId: action.recipeId,
        researchTargetValidAtStart: true,
        hintSession: state.hintSession?.targetId === action.recipeId ? state.hintSession : null,
        hintSheetOpen: false,
          };
    }

    // Progression 2.0 Phase 3-2: after a free-cook round (matched or not) "もう一度つくる" means
    // "cook freely again", never "make the recipe the matcher happened to name".
    case "RETRY_SAME_RECIPE":
      if (state.freeCook) {
        return startFreeCook(
          carryOf(state),
          action.now,
        );
      }
      // LK-8 backstop (NF-4): the guided retry follows the same authority as SELECT_RECIPE.
      if (!canStartGuidedRound(state.recipe.id, state)) return state;
      return (
        startPreparingRecipe(state.recipe.id, carryOf(state), action.now) ?? state
      );

    // Registers the current RESULT into the Dex (same rule as REGISTER_TO_DEX: BEST never
    // goes down, timesMade always increments once) and, in the same step, advances straight
    // to the next Mission order -- deliberately skipping DISCOVERED so Mission's serve flow
    // never pays the DISCOVERED overlay's pacing cost (SSOT section 11 / Phase 3C-4 scope).
    // Same atomicity guarantee as REGISTER_TO_DEX: only valid from a RESULT with a score, so
    // a stray/repeated dispatch can never double-register a round.
    case "MISSION_NEXT_ORDER": {
      if (state.phase !== "RESULT" || !state.score) {
        return state;
      }
      // `registerOnly` (the run ended on the serve panel): only a pizza not yet registered, and no new order.
      if (action.registerOnly && (!state.isMissionRound || state.unservedConsumption === null)) return state;
      // Only successful rounds of recipes already on the menu can update the Dex.
      const dex = state.completion?.status !== "FAILED" && activeProgressionModel().isOnMenu(state.recipe.id, state)
        ? registerScoreToDex(state.dex, state.recipe.id, state.score).dex
        : state.dex;
      // I4b-3: the second (and last) place `dex` changes -- resolved here too for symmetry with
      // REGISTER_TO_DEX. Lunch Rush only serves discovered recipes, so in practice the count
      // does not move here; nothing is granted either way (EP4 retired).
      const entitlement = activeProgressionModel().resolveEntitlement({ ...state, dex });
      const registered: GameState = {
        ...state,
        dex,
        unlockedForShopIngredientIds: entitlement.unlockedForShopIngredientIds,
        // R8 (L-1): the pizza is served, so its consumption stands (and is saved together with this registration).
        unservedConsumption: null,
      };
      // Issue #212 (OD-2): nothing cookable left -> the served round stays at RESULT (registered)
      // and App.tsx ends the run (END_EARLY); BEGIN_PREPARE's phase guard keeps it there.
      // Batch 6 PR-3 (OD-B6-PR3-1): a star gate crossed by this serve (a better BEST on a re-served recipe) is
      // announced on the run's result overlay. Only `newlyUnlockedMaterialIds` is recorded, so a material
      // already in the ledger can never be announced twice.
      const missionMaterialUnlockIds = [
        ...state.missionMaterialUnlockIds,
        ...entitlement.newlyUnlockedMaterialIds.filter((id) => !state.missionMaterialUnlockIds.includes(id)),
      ];
      const withUnlocks: GameState =
        missionMaterialUnlockIds.length === state.missionMaterialUnlockIds.length
          ? registered
          : { ...registered, missionMaterialUnlockIds };
      if (action.registerOnly) return withUnlocks;
      return nextMissionOrderState(withUnlocks, state.missionSoldOutRecipeIds, false) ?? withUnlocks;
    }

    // Forces a fresh Mission order regardless of the current phase -- used when a Mission run
    // starts or retries, since the underlying round could be sitting anywhere (idle at ORDER,
    // or frozen mid-PREPARE/BAKE/RESULT if the previous run's timer expired mid-round).
    // Issue #212: a new run starts with an empty SOLD OUT set. With nothing cookable the state is
    // returned unchanged (App.tsx never starts such a run -- `canStartLunchRush`).
    case "MISSION_RESET_ORDER":
      return nextMissionOrderState({ ...state, missionMaterialUnlockIds: [] }, [], false) ?? state;

    // Issue #212 (H-R): the only way past a short Lunch Rush order. Accepted only for the Mission
    // ORDER the player is looking at, and only while it really is short -- a cookable order can
    // never be skipped (no rerolling). The recipe becomes SOLD OUT for the rest of the run and the
    // next order comes from the cookable pool. Nothing else moves: Dex/BEST/timesMade, inventory,
    // Pitz, score and the Mission metrics/clock (a separate reducer) are untouched. With nothing
    // cookable left, only the SOLD OUT set changes and App.tsx ends the run (OD-2).
    case "MISSION_SKIP_ORDER": {
      if (
        !state.isMissionRound ||
        state.freeCook ||
        state.phase !== "ORDER" ||
        state.recipe.id !== action.recipeId ||
        isRecipeCookable(state.recipe, state)
      ) {
        return state;
      }
      const soldOut = state.missionSoldOutRecipeIds.includes(action.recipeId)
        ? state.missionSoldOutRecipeIds
        : [...state.missionSoldOutRecipeIds, action.recipeId];
      return nextMissionOrderState(state, soldOut, true) ?? { ...state, missionSoldOutRecipeIds: soldOut };
    }

    case "MISSION_SKIP_PREPARE_ORDER": {
      if (
        !state.isMissionRound ||
        state.freeCook ||
        state.phase !== "PREPARE" ||
        state.recipe.id !== action.recipeId ||
        isRecipeCookable(state.recipe, state)
      ) {
        return state;
      }
      const soldOut = state.missionSoldOutRecipeIds.includes(action.recipeId)
        ? state.missionSoldOutRecipeIds
        : [...state.missionSoldOutRecipeIds, action.recipeId];
      return nextMissionOrderState(state, soldOut, true) ?? { ...state, missionSoldOutRecipeIds: soldOut };
    }

    case "SHOW_HINT":
      // FINISH FIN-B: the explicit hint in FINISH is the FINISH hint line itself (the same words the order card shows, with
      // the count), never `buildHintLine` for a step it does not know.
      if (state.phase === "POST_BAKE" && state.makingStep === "FINISH") {
        return roundRunsFinish(state) ? { ...state, hint: buildFinishHintLine(state.recipe, state.pizza, true) } : state;
      }
      // Discovery Hint 2.0 (229-B): in Free Cooking the button opens the progressive hint sheet
      // (PREPARE only) and leaves the order-card line alone; guided / Lunch Rush rounds keep the
      // explicit operational line below.
      if (state.freeCook) {
        if (state.phase !== "PREPARE") return state;
        return { ...state, hintSession: resolveHintSession(state, action.pinnedRecipeId), hintSheetOpen: true };
      }
      return {
        ...state,
        hint: buildHintLine(
          state.recipe,
          state.pizza,
          state.makingStep,
          true,
          state.preDiscoveryFreeCookAttempts,
          searHintJa(state, state.pizza),
        ),
      };

    // B案 Phase 3d: the only place a research point hint is bought (shop model only). The pure authority re-checks the target
    // (adopted, stage open), the item, that it is not revealed yet, the price the board showed and the balance; a success adds the
    // item to `shop.hintRevealsByRecipe` and the price to `shop.researchPointsSpent` in this one step. Anything else: unchanged.
    case "PURCHASE_SHOP_HINT": {
      const result = purchaseShopHintFor(state, action);
      return result.ok ? { ...state, shop: result.shop } : state;
    }

    // Issue #945: record that a recipe's full description was acquired. Refused (state unchanged) for an unknown, mysteryLock, already
    // discovered or already acquired recipe, so it never changes discovery and a repeat is a no-op. Pure ledger write, no currency.
    case "ACQUIRE_RECIPE_DESCRIPTION": {
      const recipe = getRecipe(action.recipeId as RecipeId);
      if (!recipe || recipe.mysteryLock) return state;
      if (state.dex.some((e) => e.recipeId === recipe.id && e.discovered)) return state;
      const owned = acquiredDescriptionIdsOf(state.shop);
      if (owned.includes(recipe.id)) return state;
      return { ...state, shop: { ...state.shop, acquiredDescriptionIds: [...owned, recipe.id] } };
    }

    case "CLOSE_HINT":
      return state.hintSheetOpen ? { ...state, hintSheetOpen: false } : state;

    // I4b-3 (REC-04 OD-REC04-2/3): the first-pack purchase of a NEW (ladder-unlocked, not yet
    // owned) material -- ../logic/materialShop.ts's `purchaseFirstPack`, the only place the
    // LOCKED/NEW/OWNED, tier price and `10 x k` pack rules are evaluated. A failed purchase
    // (locked, already owned, starter, not for sale, insufficient Pitz) returns `state` unchanged.
    // A successful one updates `ownedIngredientIds`, `inventory` and `pitzBalance` together in
    // this one step, so a charge can never land without its stock, or vice versa. A second
    // dispatch sees the material OWNED and is rejected (ALREADY_OWNED): no double purchase.
    case "PURCHASE_INGREDIENT": {
      const ingredient = getIngredient(action.ingredientId);
      if (!ingredient || isOutsideSupply(ingredient.id, supplyRestriction(state))) return state;
      const result = purchaseFirstPack({
        ingredient,
        ownedIngredientIds: state.ownedIngredientIds,
        unlockedForShopIngredientIds: state.unlockedForShopIngredientIds,
        inventory: state.inventory,
        pitzBalance: state.pitzBalance,
      });
      if (!result.success) return state;
      return {
        ...state,
        ownedIngredientIds: result.nextOwnedIngredientIds,
        inventory: result.nextInventory,
        pitzBalance: result.nextPitzBalance,
      };
    }

    // Economy & Progression 1.0 EP3, repriced by I4b-3: applies one refill transaction
    // (../logic/materialShop.ts's `refillPack`: tier refill price, `+10 x k` stock -- the only
    // place NOT_OWNED/UNLIMITED/NOT_FOR_SALE/INSUFFICIENT_FUNDS are evaluated). A failed restock (not owned, unlimited/Starter, not for sale, insufficient
    // funds) returns `state` completely unchanged -- same "no partial-failure state" contract as
    // PURCHASE_INGREDIENT. A successful restock updates `pitzBalance` and `inventory` together in
    // the same step, so a charge can never land without its matching stock credit, or vice versa.
    // Repeatable by design (unlike PURCHASE_INGREDIENT): the same ingredient can be restocked
    // again immediately, each call its own independent, atomic transaction. Sequential dispatch
    // processing (the same reasoning `restockIngredient`'s own doc comment gives) is what keeps a
    // double-tap from double-crediting: a second RESTOCK_INGREDIENT sees the already-debited
    // `pitzBalance` from the first, so it either succeeds again at the new price (a real second
    // purchase) or fails on insufficient funds -- it can never apply the first tap's charge twice.
    case "RESTOCK_INGREDIENT": {
      const ingredient = getIngredient(action.ingredientId);
      if (!ingredient || isOutsideSupply(ingredient.id, supplyRestriction(state))) return state;
      // P1-b (Q-4a / §6.2): when `shopScaleEnabled`, starter packs (30 Pitz / 10 pizzas) credit `shopGrowth.starterLedger.in`
      // directly in the same atomic step, never touching `inventory`.
      if (state.shopScaleEnabled && isStarterIngredient(ingredient)) {
        const bought = purchaseStarterPack({
          ingredient,
          shopGrowth: state.shopGrowth,
          pitzBalance: state.pitzBalance,
        });
        if (!bought.success) return state;
        return {
          ...state,
          shopGrowth: bought.nextShopGrowth,
          pitzBalance: bought.nextPitzBalance,
        };
      }
      const result = refillPack({
        ingredient,
        ownedIngredientIds: state.ownedIngredientIds,
        inventory: state.inventory,
        pitzBalance: state.pitzBalance,
      });
      if (!result.success) return state;
      return {
        ...state,
        inventory: result.nextInventory,
        pitzBalance: result.nextPitzBalance,
      };
    }

    // P2 (§4.7): the market cart in ONE transaction. `applyMarketCart` (../logic/marketCart.ts) runs every line through the
    // same pure purchase rules as PURCHASE_INGREDIENT / RESTOCK_INGREDIENT and fails closed as a whole, so Pitz, stock,
    // ownership and the starter ledger land together or not at all. Only with `shopScaleEnabled` (OFF: no-op).
    case "PURCHASE_CART": {
      if (!state.shopScaleEnabled) return state;
      const supply = supplyRestriction(state);
      // 仕入れ枠の外の行が 1 つでもあれば、カート全体を受け付けない（確定は全部か無しか）。
      if (action.lines.some((l) => isOutsideSupply(l.ingredientId, supply))) return state;
      const result = applyMarketCart({
        lines: action.lines,
        ownedIngredientIds: state.ownedIngredientIds,
        unlockedForShopIngredientIds: state.unlockedForShopIngredientIds,
        starterForSale: true,
        inventory: state.inventory,
        shopGrowth: state.shopGrowth,
        pitzBalance: state.pitzBalance,
      });
      if (!result.success) return state;
      return {
        ...state,
        ownedIngredientIds: result.nextOwnedIngredientIds,
        inventory: result.nextInventory,
        ...(result.nextShopGrowth !== undefined ? { shopGrowth: result.nextShopGrowth } : {}),
        pitzBalance: result.nextPitzBalance,
      };
    }

    case "SET_SHOP_SELECTION": {
      if (state.dinner !== null || state.isMissionRound) return state;
      const shopSetup = decideShopSelection(action.kind, action.ids, state);
      return shopSetup ? { ...state, shopSetup } : state;
    }

    case "CHECK_STARTER_REFILL": {
      if (!state.shopScaleEnabled || !state.shopGrowth || state.dinner !== null || state.isMissionRound) return state;
      const refill = applyStarterAutoRefill(state.shopGrowth, action.now, {
        sessionLastRefillSlot: state.lastStarterRefillSlot,
      });
      if (refill.shopGrowth === state.shopGrowth && refill.appliedSlot === null) return state;
      return {
        ...state,
        shopGrowth: refill.shopGrowth,
        ...(refill.appliedSlot !== null ? { lastStarterRefillSlot: refill.appliedSlot } : {}),
        ...(refill.refilled ? { lastStarterRefillNotice: refill.refilledIds } : {}),
      };
    }

    case "DISMISS_STARTER_REFILL_NOTICE":
      return state.lastStarterRefillNotice === null ? state : { ...state, lastStarterRefillNotice: null };

    // Grants one Mission run's Pitz reward (../logic/economy.ts's `calculateMissionReward`,
    // computed by the caller and passed in as `action.amount` -- this reducer never computes
    // the amount itself). Idempotent per `runId`: once a given run's reward has been applied,
    // every subsequent CLAIM_MISSION_REWARD for that *same* runId is a no-op, no matter how
    // many times it's dispatched (a rerender, a StrictMode double effect invocation, opening/
    // closing the Dex, ...) -- this is what makes "grant exactly once per run" hold
    // structurally rather than depending on an effect only ever firing once. A fresh
    // `runId` (assigned by missionRunReducer's START, ../mission/lunchRush.ts, including on
    // retry) always gets its own grant.
    case "CLAIM_MISSION_REWARD": {
      if (state.lastClaimedMissionRunId === action.runId) return state;
      const amount = Math.max(0, action.amount);
      // M2-2 (§4.3): exactly once per run, like the reward, and in the same state step (so in the same save write).
      const shopGrowth =
        state.shopGrowth && action.servedCount !== undefined
          ? recordLunchRushServed(state.shopGrowth, action.servedCount)
          : state.shopGrowth;
      // Issue #945 (Owner Q4): the Lunch Rush orders served add to a lifetime total; each milestone it crosses pays one description
      // reward (once per run: the runId guard above), in this same step.
      const served = action.servedCount !== undefined && Number.isInteger(action.servedCount) && action.servedCount > 0 ? action.servedCount : 0;
      let shop = state.shop;
      let lastDescriptionReward: DescriptionRewardNotice | null = null;
      if (served > 0) {
        const before = lunchRushServedTotalOf(shop);
        const after = before + served;
        shop = { ...shop, lunchRushServedTotal: after };
        for (let i = milestonesCrossed(before, after); i > 0; i -= 1) {
          const granted = grantDescriptionOn({ dex: state.dex, shopGrowth: state.shopGrowth }, shop, "LUNCH_RUSH");
          shop = granted.shop;
          lastDescriptionReward = granted.notice;
        }
      }
      return {
        ...state,
        pitzBalance: state.pitzBalance + amount,
        lastClaimedMissionRunId: action.runId,
        shop,
        lastDescriptionReward,
        ...(shopGrowth ? { shopGrowth } : {}),
      };
    }

    case "CREDIT_WEEKLY_REWARDS": {
      if (state.dinner !== null || state.isMissionRound) return state;
      const settled = settleWeeklyRewards(state.weeklyRewards, action);
      return { ...state, pitzBalance: state.pitzBalance + settled.totalPitz, weeklyRewards: settled.weeklyRewards };
    }

    case "EXPAND_SHOP": {
      if (!state.shopGrowth || state.dinner !== null || state.isMissionRound) return state;
      // 本編購入 1.0 PR-2（設計書 §3）: 職人（level 4）より上への拡張は本編が要る。拡張費・条件は購入後も別に要る（D-1）。
      if (!canExpandToRankLevel(action.targetRank)) return state;
      const expanded = expandShopGrowth(state.shopGrowth, action.targetRank);
      if (!expanded || state.pitzBalance < expanded.fee) return state;
      // #1002 PR-B (design §6.3 / §8.1): the stages the new rank opens, in this same transition (so the same single write as the fee
      // and the promotion): the identified recipes waiting for them join the menu and pay their bonus once (Pitz +50, reputation
      // +3 each; the paid ledger makes a repeat a no-op), and the materials of the open stages arrive.
      const table = completeReputationTable();
      const capBefore = stageCapOf(state);
      const capAfter = stageCapOf({ shopGrowth: expanded.growth });
      const settlement = settleAwaitingMenu(state.shop, table, activeShopCatalog(), capAfter, menuChapterLimit());
      const bonusPitz = settlement.enteredRecipeIds.length * PITZ_FIRST_DISCOVERY_BONUS;
      const promoted: GameState = { ...state, shop: settlement.shop, shopGrowth: expanded.growth };
      const entitlement = activeProgressionModel().resolveEntitlement(promoted);
      // 店の規模 P4（§4.2 (a)・C-5）: 開いた材料に開店祝い。同じ遷移・同じ 1 回の書き込みで、台帳 `grants` に一度きりで載せる。
      // 評判がすでに 275 に届いていて途中入荷分も同時に開いたときは、`mid-275` も同じ支給で済ませる。
      const mids = midStageArrivalIds();
      const grant = state.shopScaleEnabled
        ? applyOpeningGrant({
            grantIds: [rankGrantId(action.targetRank), ...(entitlement.newlyUnlockedMaterialIds.some((id) => mids.has(id)) ? [MID_STAGE_GRANT_ID] : [])],
            materialIds: entitlement.newlyUnlockedMaterialIds,
            inventory: state.inventory,
            ownedIngredientIds: state.ownedIngredientIds,
            shopGrowth: expanded.growth,
          })
        : null;
      const scaleBefore = shopScaleForRank(state.shopGrowth.rank);
      const scaleAfter = shopScaleForRank(expanded.growth.rank);
      const stageBefore = Math.min(state.shop.reputation, capBefore);
      const stageAfter = Math.min(settlement.shop.reputation, capAfter);
      return {
        ...promoted,
        ...(grant ? { shopGrowth: grant.shopGrowth, inventory: grant.inventory, ownedIngredientIds: grant.ownedIngredientIds } : {}),
        pitzBalance: state.pitzBalance - expanded.fee + bonusPitz,
        unlockedForShopIngredientIds: entitlement.unlockedForShopIngredientIds,
        lastShopExpansion: {
          targetRank: action.targetRank,
          fee: expanded.fee,
          stageGain: {
            gained: settlement.reputationGained,
            before: stageBefore,
            after: stageAfter,
            chapterBefore: chapterForReputation(stageBefore, table.chapterFloors),
            chapterAfter: chapterForReputation(stageAfter, table.chapterFloors),
            nextFloor: null,
          },
          enteredRecipeIds: settlement.enteredRecipeIds,
          bonusPitz,
          reputationGained: settlement.reputationGained,
          newMaterialIds: entitlement.newlyUnlockedMaterialIds,
          ...(grant ? { openingGrant: { pizzas: OPENING_GRANT_PIZZAS, items: grant.items } } : {}),
          ...(grant
            ? {
                slotGain: {
                  menu: { from: scaleBefore.menuSlots, to: scaleAfter.menuSlots },
                  supply: { from: scaleBefore.supplySlots, to: scaleAfter.supplySlots },
                },
              }
            : {}),
        },
      };
    }

    case "DISMISS_SHOP_EXPANSION": {
      return state.lastShopExpansion ? { ...state, lastShopExpansion: null } : state;
    }

    // Cooking Time CT1 minimal pause boundary (see the GameAction doc comment above): a no-op
    // outside PREPARE or with no `cookingTiming` running (already finished, or a Mission round,
    // which never has one) -- so this can never affect BAKE/RESULT or leak into Lunch Rush.
    case "PAUSE_COOKING_TIMING": {
      if (state.phase !== "PREPARE" || !state.cookingTiming) return state;
      return { ...state, cookingTiming: pauseCookingTiming(state.cookingTiming, action.now) };
    }

    case "EXCLUDE_STEP_SPAN": {
      if (state.phase !== "POST_BAKE" || !state.cookingTiming) return state;
      const cookingTiming = excludeActiveStepSpan(state.cookingTiming, action.now, action.spanMs);
      return cookingTiming === state.cookingTiming ? state : { ...state, cookingTiming };
    }

    case "RESUME_COOKING_TIMING": {
      if (state.phase !== "PREPARE" || !state.cookingTiming) return state;
      return { ...state, cookingTiming: resumeCookingTiming(state.cookingTiming, action.now) };
    }

    default:
      return state;
  }
}

// ---------------------------------------------------------------------------------------------
// Dinner Mission DM-2 (Issue #239): runtime integration of the DM-1 pure core
// (../mission/dinner/, docs/reports/TETO_DINNER-MISSION_DM-2_Runtime-Integration_Result.md §3).
// ---------------------------------------------------------------------------------------------

/** TQ-1C: this round's technique step (../logic/techniques/runtime.ts), from REGISTER_TO_DEX only.
 *  `dexAfter` is the Dex this transition writes. The usage path needs a Completion Gate PASS; the
 *  recipe path follows `dexAfter`. The ledger keeps its identity when nothing was discovered, so
 *  App's persistence effect does not re-run for nothing. */
function roundTechniques(state: GameState, dexAfter: DexState, progression: ProgressionModel) {
  const result = resolveRoundTechniques({
    eligibility: techniqueRoundEligibility({
      isMissionRound: state.isMissionRound,
      isDinnerRound: isDinnerRound(state),
      freeCook: state.freeCook,
    }),
    ledger: state.discoveredTechniqueIds,
    signature: signatureOfPizza(state.pizza, state.searedLook),
    completionPassed: state.completion?.status === "PASS",
    dexBefore: state.dex,
    dexAfter,
    context: productionTechniqueContext(),
    shop: state.shop,
    progression,
  });
  return result.newlyDiscovered.length > 0 ? result : { ...result, ledger: state.discoveredTechniqueIds };
}

/**
 * What a Free Cooking pizza the matcher did not resolve to a recipe (FAILED / ORIGINAL / AMBIGUOUS / INCOMPLETE_MATCH) changes in
 * the state, finalized exactly once per round: at CONFIRM_BAKE for a one-pass round (or a failed bake that skips FINISH), at the
 * FINISH confirmation (CONFIRM_MAKING_STEP) for a round that ran FINISH (FIN-E3a). The caller sets `phase`.
 */
export function unmatchedFreeCookPatch(
  state: GameState,
  finalized: UnmatchedFreeCookFinalization,
  progression?: ProgressionModel,
): Partial<GameState> {
  const { pizza, freeCook } = finalized;
  // Progression 2.0 Phase 3-3 (Issue #198): a free-cook round that didn't match anything
  // new (ORIGINAL/AMBIGUOUS/INCOMPLETE_MATCH/FAILED, all folded into this one branch)
  // advances the hint-escalation counter, but only while the Dex is still completely
  // empty -- once any recipe has ever been discovered, escalation is over for good (the
  // counter simply stops moving; `buildHintLine` never reads it for a non-free-cook round
  // anyway).
  const preDiscoveryFreeCookAttempts =
    discoveredRecipeIds(state.dex).length === 0 ? state.preDiscoveryFreeCookAttempts + 1 : state.preDiscoveryFreeCookAttempts;
  // OD-R3-1..3 (Research 2.0 Phase 4): a bake-FAILED Research trial that used at least one ingredient joins the
  // same shared membership path as an ORIGINAL (`researchAttemptResult`) and is recorded in the Trial Notebook,
  // here (once per round) rather than in REGISTER_TO_DEX, where a FAILED round stays parked.
  // An empty pizza (no sauce, no piece) discloses and writes nothing. Dex / Technique / Pitz are untouched: FAILED
  // never reaches the registration branches, and the inventory is consumed exactly as before.
  const failedResearch = freeCook.kind === "FAILED" && hasPlacedIngredient(pizza)
    ? researchAttemptResult({ ...state, pizza }, progression, "FAILED")
    : null;
  const failedTrial =
    failedResearch && failedResearch.lastResearchRows ? recordFailedResearchAttempt({ ...state, pizza }, failedResearch.feedback) : null;
  return {
    pizza,
    score: null,
    bakeState: finalized.bakeState,
    scoringV2Result: null,
    scoringV3Result: null,
    completion: finalized.completion,
    inventory: finalized.inventory,
    preDiscoveryFreeCookAttempts,
    ...(failedResearch && failedTrial
      ? {
          discoveryHintFacts: failedResearch.discoveryHintFacts,
          researchExclusions: failedResearch.researchExclusions,
          lastResearchRows: failedResearch.lastResearchRows,
          trialNotebook: failedTrial.trialNotebook,
          lastTrialAttempt: failedTrial.lastTrialAttempt,
        }
      : {}),
  };
}

/**
 * Contract 2.1: the RESULT-based membership of a free-cook round that finished as a plain ORIGINAL / AMBIGUOUS /
 * INCOMPLETE_MATCH (REGISTER_TO_DEX's only call site, so exactly once per round; a MATCHED / cross-recipe round has a
 * score and never reaches it). The outcome kind is only the permission to be here: membership never reads it, the
 * matcher or the cooking quality (INV-D6).
 *
 * - Flag OFF, no explicit target, a target that was not VALID when this round began (`researchTargetValidAtStart`, a
 *   start-of-round snapshot: a retry that begins without the target's last stock gets no result), or a target that is
 *   not a REGISTERED entry (ownership, not stock: the attempt's own last-stock use must not drop the result) ->
 *   nothing changes.
 * - known(T) is taken once, here, from the state before this write; S1 judges only what is not yet known.
 * - Only S1's positive `ing:` ids are added to the target's ledger (deduplicated). A negative or an over-capped
 *   topping is never stored.
 * - The Notebook line is built from the same disclosed rows (S2); no rows -> `null`.
 */
function researchAttemptResult(
  state: GameState,
  progression: ProgressionModel | undefined,
  /** Only the permission for L1 (Contract 2.2 N-2); membership never reads it (INV-D6). */
  outcomeKind: string,
): {
  discoveryHintFacts: GameState["discoveryHintFacts"];
  researchExclusions: GameState["researchExclusions"];
  lastResearchRows: LastResearchRows | null;
  feedback: ReturnType<typeof researchRowsFeedback>;
} {
  const none = {
    discoveryHintFacts: state.discoveryHintFacts,
    researchExclusions: state.researchExclusions,
    lastResearchRows: null,
    feedback: null,
  };
  const targetId = state.researchTargetId;
  if (!RESEARCH_IDENTIFY_ENABLED || !targetId || !state.researchTargetValidAtStart) return none;
  const context = researchAttemptContext(state, progression);
  if (!context) return none;
  const result = researchResultRows({ targetRecipeId: targetId, pizza: state.pizza, knownIngredientIds: context.knownIngredientIds });
  // Issue #944 Phase 3 (Contract 2.2 §16): L1 reads the pizza, T and the panel's own over-cap flag only. It changes no
  // row, no stored fact and no research point (N-INV-7); the Notebook line gets its fixed note (F-10).
  const howLayer =
    howLayerNearMiss({
      targetRecipeId: targetId,
      pizza: state.pizza,
      searedLook: state.searedLook,
      outcomeKind,
      toppingOverCap: result.toppingOverCap,
    }) !== null;
  const feedback = researchRowsFeedback({ labelJa: context.labelJa, rows: result.rows, howLayer });
  // Phase 4 (L2): the stage reads the player's own session Notebook only, before this attempt is recorded.
  const howLayerStage: 1 | 2 | null = howLayer ? (isHowLayerLineFor(context.labelJa, lastShownLineOf(state)) ? 2 : 1) : null;
  // `knownIngredientIds` is the known(T) snapshot this evaluation used (taken before this attempt's own write), so the
  // RESULT can mark prior knowledge without re-reading the ledger (which already holds this attempt's new positives).
  const lastResearchRows: LastResearchRows = {
    labelJa: context.labelJa,
    rows: result.rows,
    toppingOverCap: result.toppingOverCap,
    knownIngredientIds: [...context.knownIngredientIds],
    ...(howLayerStage ? { howLayer: howLayerStage } : {}),
  };
  // Phase 2 (INV-B1): the NEGATIVE rows this RESULT discloses, and only those, join the separate ledger -- never
  // `discoveryHintFacts` (INV-B9). Same rows as the RESULT panel and the Notebook line; same reference when nothing is new.
  const researchExclusions = addResearchExclusions(state.researchExclusions, targetId, result.persistExclusionIds);
  const own = Object.prototype.hasOwnProperty.call(state.discoveryHintFacts, targetId) ? state.discoveryHintFacts[targetId] : [];
  const added = result.persistFactIds.filter((id) => !own.includes(id));
  if (added.length === 0) return { discoveryHintFacts: state.discoveryHintFacts, researchExclusions, lastResearchRows, feedback };
  const ledger: Record<string, readonly string[]> = Object.create(null) as Record<string, readonly string[]>;
  for (const [id, facts] of Object.entries(state.discoveryHintFacts)) ledger[id] = facts;
  ledger[targetId] = [...own, ...added];
  return { discoveryHintFacts: ledger, researchExclusions, lastResearchRows, feedback };
}

/** True when the pizza carries at least one sauce or placed piece (the ingredients a Research trial can judge). */
function hasPlacedIngredient(pizza: PizzaState): boolean {
  return sanitizeStringArray(pizza.sauceIds).length > 0 || sanitizeToppings(pizza.toppings).length > 0;
}

function carryOf(state: GameState): ProgressionCarry {
  return {
    missionMaterialUnlockIds: state.missionMaterialUnlockIds,
    dex: state.dex,
    ownedIngredientIds: state.ownedIngredientIds,
    pitzBalance: state.pitzBalance,
    lastClaimedMissionRunId: state.lastClaimedMissionRunId,
    // R8 (L-1): a Lunch Rush pizza that was never served did not happen -- leaving it puts its stock back. (A served pizza has
    // `unservedConsumption: null` by then, see MISSION_NEXT_ORDER.)
    inventory: state.unservedConsumption ? addInventory(state.inventory, state.unservedConsumption) : state.inventory,
    starterGrantClaimedRecipeIds: state.starterGrantClaimedRecipeIds,
    unlockedForShopIngredientIds: state.unlockedForShopIngredientIds,
    preDiscoveryFreeCookAttempts: state.preDiscoveryFreeCookAttempts,
    hintSession: state.hintSession,
    researchTargetId: state.researchTargetId,
    discoveryHintPurchases: state.discoveryHintPurchases,
    discoveryHintFacts: state.discoveryHintFacts,
    dinnerMissionRecordsState: state.dinnerMissionRecordsState,
    discoveredTechniqueIds: state.discoveredTechniqueIds,
    trialNotebook: state.trialNotebook,
    researchExclusions: state.researchExclusions,
    shop: state.shop,
    orderBoard: state.orderBoard,
    ...(state.shopGrowth ? { shopGrowth: state.shopGrowth } : {}),
    ...(state.weeklyRewards ? { weeklyRewards: state.weeklyRewards } : {}),
    ...(state.shopSetup ? { shopSetup: state.shopSetup } : {}),
    ...(state.regulars ? { regulars: state.regulars } : {}),
    ...(state.advancedOrders ? { advancedOrders: state.advancedOrders } : {}),
    shopScaleEnabled: state.shopScaleEnabled,
    lastStarterRefillSlot: state.lastStarterRefillSlot,
    lastStarterRefillNotice: state.lastStarterRefillNotice,
  };
}

/**
 * DM-3R-2 (Issue #250): a fresh DINNER-kind round -- recipe-free, straight at PREPARE. No target is
 * chosen: the round carries the inert Free Cooking sentinel recipe (every OWNED ingredient on the
 * tray, OD-R5, no recipe hint or reference) and what the pizza *is* is decided from its composition
 * at START_BAKE / its result (../mission/dinner/dinnerResultDetection.ts). Always
 * `isMissionRound: false`, `freeCook: false` (Dinner is neither Lunch Rush nor Discovery); no
 * Cooking Time (CT1 / CT2 are FREE-only, so `startPreparing` gets no `now`).
 */
function dinnerFreeRound(state: GameState, session: DinnerSession): GameState {
  const next: DinnerSession = { ...session, roundSeq: session.roundSeq + 1, pending: null, lastResult: null };
  return startPreparing(buildOrderState(FREE_COOK_ORDER, carryOf(state), false, false, [], next));
}

function withRun(state: GameState, session: DinnerSession, run: DinnerRunState): GameState {
  return run === session.run ? state : { ...state, dinner: { ...session, run } };
}

/** The Dinner run after a deadline check at `now` (a TICK). */
function tickedRun(session: DinnerSession, now: number): DinnerRunState {
  return dinnerRunReducer(session.run, { type: "TICK", now });
}

function isValidMinimumStars(value: unknown): value is QualityStars {
  return typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= 5;
}

function dinnerActionReducer(state: GameState, action: DinnerAction): GameState {
  if (action.type === "DINNER_RECORDS_REFUSED") return dinnerRecordsRefused(state, action.missionIds);
  if (action.type === "DINNER_START") {
    // One run at a time, never on top of a Lunch Rush round.
    if (state.dinner !== null || state.isMissionRound) return state;
    const definition = getDinnerMission(action.missionId);
    if (!definition) return state;
    const isOnMenu = dinnerMenuMembership(state);
    const mission = definition;
    const minimumStars = mission.quality.minimumStars ?? action.minimumStars;
    if (!isValidMinimumStars(minimumStars)) return state;
    const starterStock = orderStarterStockOf(state);
    const started = startDinnerRun(
      mission,
      {
        dex: state.dex,
        isOnMenu,
        ownedIngredientIds: state.ownedIngredientIds,
        inventory: state.inventory,
        ...(starterStock !== undefined ? { starterStock } : {}),
      },
      action.now,
      undefined,
    );
    if (!started.ok) return state;
    const session: DinnerSession = {
      run: started.state,
      // DM-4-3: the reward authority is captured once for the run.
      rewardTable: getDinnerRewardTable(mission.reward.tableId) ?? null,
      settlement: null,
      abandonRequested: false,
      minimumStars,
      roundSeq: 0,
      pending: null,
      lastResult: null,
    };
    return dinnerFreeRound(state, session);
  }

  const session = state.dinner;
  if (session === null) return state;

  switch (action.type) {
    case "DINNER_TICK":
      return withRun(state, session, tickedRun(session, action.now));

    case "DINNER_NEXT_PIZZA": {
      // Only from a resolved pizza's RESULT while the run is still going.
      if (state.phase !== "RESULT" || session.pending !== null) return state;
      const run = tickedRun(session, action.now);
      if (run.status !== "PLAYING") return withRun(state, session, run);
      return dinnerFreeRound(state, { ...session, run });
    }

    case "DINNER_REQUEST_ABANDON":
      if (session.run.status !== "PLAYING" || session.abandonRequested) return state;
      return { ...state, dinner: { ...session, abandonRequested: true } };

    case "DINNER_CANCEL_ABANDON":
      if (!session.abandonRequested) return state;
      return { ...state, dinner: { ...session, abandonRequested: false } };

    case "DINNER_CONFIRM_ABANDON": {
      if (!session.abandonRequested) return state;
      const run = dinnerRunReducer(session.run, { type: "ABANDON", now: action.now });
      return { ...state, dinner: { ...session, run, abandonRequested: false } };
    }

    case "DINNER_EXIT":
      // A PLAYING run is left only through the abandon confirmation (or the clock).
      if (session.run.status === "PLAYING") return state;
      return nextOrderState(carryOf(state), { excludeRecipeId: state.recipe.id });

    default:
      return state;
  }
}

/** While a Dinner session exists: actions that would start another round, register to the Dex,
 *  open a hint, or move Pitz / stock outside the Dinner rules (the Shop is closed during Dinner,
 *  OD-DM-8). DM-3R-2 adds SHOW_HINT: a Dinner round has no hint sheet or explicit hint line. */
const DINNER_BLOCKED_ACTIONS: ReadonlySet<GameAction["type"]> = new Set<GameAction["type"]>([
  "BEGIN_PREPARE",
  "OPEN_ORDER_BOARD",
  "TAKE_BOARD_ORDER",
  "DECLINE_BOARD_ORDER",
  "DOWNGRADE_ADVANCED_ORDER",
  "SELECT_RECIPE",
  "START_FREE_COOK",
  "SELECT_RESEARCH_TARGET",
  "RETRY_SAME_RECIPE",
  "PLAY_AGAIN",
  "MISSION_NEXT_ORDER",
  "MISSION_RESET_ORDER",
  "MISSION_SKIP_ORDER",
  "MISSION_SKIP_PREPARE_ORDER",
  "REGISTER_TO_DEX",
  "PURCHASE_INGREDIENT",
  "RESTOCK_INGREDIENT",
  "PURCHASE_CART",
  "SET_SHOP_SELECTION",
  "SHOW_HINT",
  "CLAIM_MISSION_REWARD",
]);

/** Actions that change the pizza's composition: PREPARE only. After START_BAKE the composition --
 *  and with it the Stage A identity, bake window and CUT step -- can no longer change. */
const DINNER_COMPOSITION_ACTIONS: ReadonlySet<GameAction["type"]> = new Set<GameAction["type"]>([
  "APPLY_SAUCE",
  "COMMIT_SAUCE_DISPENSE",
  "PLACE_TOPPING",
  "UNDO_LAST_PLACEMENT",
  "RESET_PIZZA",
  "COMMIT_DOUGH_STRETCH",
]);

/** Pizza-changing actions: in a Dinner round only while the run is PLAYING. */
const DINNER_COOKING_ACTIONS: ReadonlySet<GameAction["type"]> = new Set<GameAction["type"]>([
  ...DINNER_COMPOSITION_ACTIONS,
  "CONFIRM_MAKING_STEP",
  "START_BAKE",
  "CONFIRM_BAKE",
  "ADD_CUT_LINE",
]);

function isDinnerAction(action: GameAction): action is DinnerAction {
  return action.type.startsWith("DINNER_");
}

/**
 * DM-3R-2 Stage A at START_BAKE: the composition is final, so its identity picks the BAKE window
 * and the steps after BAKE (CUT for a CUT recipe). The round keeps the anonymous sentinel recipe --
 * only its bake window changes -- so nothing on the BAKE / CUT screen names the identity (OD-R6);
 * the plan itself stays in `dinner.pending`, read by the UI only through `dinnerBakePlanView`.
 */
function dinnerStartBake(state: GameState, session: DinnerSession, action: Extract<GameAction, { type: "START_BAKE" }>): GameState {
  if (state.phase !== "PREPARE") return state;
  const plan = planDinnerBake(state.pizza, undefined, dinnerMenuMembership(state));
  const view = dinnerBakePlanView(plan);
  const baked = baseGameReducer(state, action);
  const cookingProfile: CookingProfile = {
    steps: [...preBakeSteps(state.cookingProfile), ...view.postBakeSteps],
    ...(view.cutConfig ? { cutConfig: view.cutConfig } : {}),
  };
  return {
    ...baked,
    recipe: { ...FREE_COOK_RECIPE, bakeTarget: view.bakeTarget },
    cookingProfile,
    cutState: createCutState(cookingProfile.cutConfig),
    dinner: { ...session, pending: { plan, preConsumptionInventory: null } },
  };
}

/**
 * DM-3R-2 Stage B: resolves the finished pizza through the DM-3R-1 authority and adopts its run.
 * `preConsumptionInventory` is the stock captured at CONFIRM_BAKE, *before* its consumption --
 * never `next.inventory`, which CONFIRM_BAKE has already reduced (that would consume the pizza
 * twice). The stock itself is not touched here: CONFIRM_BAKE's single consumption stays the one
 * decrement, and the resolver's own `postConsumptionInventory` is only what it judges the remaining
 * targets against (pinned equal to `next.inventory` in the tests).
 */
function dinnerResolve(
  state: GameState,
  next: GameState,
  session: DinnerSession,
  preConsumptionInventory: InventoryState,
  preConsumptionStarterStock: StarterStockMap | undefined,
  cut: { completed: boolean; waivedFor: BakeCompletionFailure | null },
  now: number,
): GameState {
  const isOnMenu = dinnerMenuMembership(next);
  const result = resolveDinnerAttempt({
    run: session.run,
    pizza: next.pizza,
    cutCompleted: cut.completed,
    cutEvaluation: cut.completed ? next.cutState.evaluation : null,
    cutWaivedFor: cut.waivedFor,
    preConsumptionInventory,
    ...(preConsumptionStarterStock !== undefined ? { preConsumptionStarterStock } : {}),
    ownedIngredientIds: next.ownedIngredientIds,
    dex: next.dex,
    isOnMenu,
    minimumStars: session.minimumStars,
    now,
  });
  if (result.status === "REJECTED") return state;
  if (result.status === "TIME_UP") return withRun(state, session, result.run);
  const resolved: GameState = {
    ...next,
    dinner: {
      ...session,
      run: result.run,
      pending: null,
      lastResult: dinnerAttemptView(result.classification, next.dex, isOnMenu),
    },
  };
  // DM-4-3: the one authoritative settlement point -- the transition that turns this run CLEARED.
  // No other transition can produce CLEARED (TICK only reaches TIME_UP, ABANDON only ABANDONED), so
  // FAILED / TIME_UP / ABANDONED never reach it and pay 0 (OD-DM4-2).
  if (session.run.status === "PLAYING" && result.run.status === "CLEARED") return dinnerSettle(resolved);
  return resolved;
}

/** DM-4-3: see `DINNER_RECORDS_REFUSED`. Idempotent: an already-blocked mission changes nothing. */
function dinnerRecordsRefused(state: GameState, missionIds: readonly string[]): GameState {
  const recs = state.dinnerMissionRecordsState;
  const ids = [...new Set(missionIds)].filter((id) => typeof id === "string" && !recs.blockedMissionIds.includes(id));
  if (ids.length === 0) return state;
  const records = Object.fromEntries(Object.entries(recs.records).filter(([id]) => !ids.includes(id)));
  let { pitzBalance, dinner, shop } = state;
  const settlement = dinner?.settlement;
  if (dinner && settlement?.kind === "SETTLED" && ids.includes(dinner.run.missionId)) {
    pitzBalance = Math.max(0, pitzBalance - settlement.pitz);
    if (settlement.reputation) {
      shop = { ...shop, reputation: Math.max(0, shop.reputation - settlement.reputation) };
    }
    // Issue #945: the description reward of the same settlement goes back with it.
    if (settlement.descriptionReward) shop = revokeDescriptionReward(shop, settlement.descriptionReward);
    dinner = { ...dinner, settlement: { kind: "BLOCKED", runKey: settlement.runKey, pitz: 0 } };
  }
  return {
    ...state,
    pitzBalance,
    shop,
    dinner,
    dinnerMissionRecordsState: { ...recs, records, blockedMissionIds: [...recs.blockedMissionIds, ...ids] },
  };
}

/**
 * DM-4-3 (OD-DM4-3): settles a run's CLEAR exactly once, entirely through the approved authorities --
 * DM-4-1 `decideDinnerSettlement` (reward, first-clear vs repeat, tier, record update, replay
 * refusal) and DM-4-2 `dinnerRecordForSettlement` (a broken saved record blocks its mission; it is
 * never read as "no record"). Pitz, the record and any first-clear shop reputation
 * change in one state step. The shop flow verifies their save before applying that step.
 */
function dinnerSettle(state: GameState): GameState {
  const session = state.dinner;
  if (session === null || session.run.status !== "CLEARED") return state;
  const run = session.run;
  const runKey = dinnerRunKey(run);
  // Backstop: this session already settled this run (a replayed transition changes nothing).
  const settledRunKey = session.settlement?.runKey ?? null;
  if (settledRunKey === runKey) return state;
  const withSettlement = (settlement: DinnerSettlementView, extra: Partial<GameState> = {}): GameState => ({
    ...state,
    ...extra,
    dinner: { ...session, settlement },
  });

  const access = dinnerRecordForSettlement(state.dinnerMissionRecordsState, run.missionId);
  if (access.blocked) return withSettlement({ kind: "BLOCKED", runKey, pitz: 0 });

  const decision = decideDinnerSettlement({
    run,
    mission: getDinnerMission(run.missionId),
    record: access.record,
    table: session.rewardTable,
    settledRunKey,
  });
  if (decision.kind === "NO_SETTLEMENT" && decision.reason === "ALREADY_SETTLED") return state;
  if (decision.kind !== "SETTLE") {
    return withSettlement({ kind: "REFUSED", runKey, pitz: 0, problems: [decision.reason, ...decision.problems] });
  }
  const records = state.dinnerMissionRecordsState;
  const reputation = decision.schedule === "FIRST_CLEAR"
    ? SHOP_DINNER_FIRST_CLEAR_REPUTATION : 0;
  // Issue #945 (Owner Q4): the first clear of a special order pays one description reward, in this same state step.
  const shopAfterReputation = reputation ? { ...state.shop, reputation: state.shop.reputation + reputation } : state.shop;
  const descriptionGrant = decision.schedule === "FIRST_CLEAR" ? grantDescriptionOn(state, shopAfterReputation, "SPECIAL_ORDER") : null;
  return withSettlement(
    {
      kind: "SETTLED",
      runKey: decision.runKey,
      pitz: decision.pitz,
      ...(reputation ? { reputation } : {}),
      schedule: decision.schedule,
      tier: decision.tier,
      clearMs: decision.clearMs,
      newBestTime: decision.newBestTime,
      newBestTier: decision.newBestTier,
      ...(descriptionGrant ? { descriptionReward: descriptionGrant.notice } : {}),
    },
    {
      pitzBalance: state.pitzBalance + decision.pitz,
      ...(descriptionGrant ? { shop: descriptionGrant.shop, lastDescriptionReward: descriptionGrant.notice } : reputation ? { shop: shopAfterReputation } : {}),
      dinnerMissionRecordsState: { ...records, records: { ...records.records, [decision.missionId]: decision.record } },
    },
  );
}

/**
 * A normal action during a Dinner session (DM-3R-2, recipe-free rounds):
 * - composition actions only in PREPARE while PLAYING, and nothing while the HOME confirmation is open;
 * - START_BAKE runs Stage A (window + CUT);
 * - CONFIRM_BAKE captures the pre-consumption stock, consumes exactly once (the base reducer's
 *   `consumePizzaInventory`), and resolves at once when no CUT follows -- including a CUT recipe
 *   whose bake the Completion Gate failed (Issue #256: the base skipped CUT; the verdict goes on
 *   as `cutWaivedFor`);
 * - the last CONFIRM_MAKING_STEP (CUT) resolves with the stock captured at CONFIRM_BAKE.
 * The clock is checked on every step that bakes or resolves: past the deadline nothing is baked,
 * consumed or completed.
 */
function dinnerGuardedReducer(state: GameState, action: GameAction, session: DinnerSession): GameState {
  if (DINNER_BLOCKED_ACTIONS.has(action.type)) return state;
  if (!DINNER_COOKING_ACTIONS.has(action.type)) return baseGameReducer(state, action);
  if (session.run.status !== "PLAYING") return state;
  // The HOME confirmation is open: nothing cooks, bakes or consumes behind it (the clock still runs).
  if (session.abandonRequested) return state;
  // Cooking Steps 2.0 FINISH engine (D1b, Owner Decision 7): Dinner has no FINISH (UD-I). A profile that carries one is
  // refused for every cooking action, fail closed; no shipped Dinner profile has it, so the normal flow is untouched.
  if (state.cookingProfile.steps.includes("FINISH")) return state;
  if (DINNER_COMPOSITION_ACTIONS.has(action.type) && state.phase !== "PREPARE") return state;

  if (action.type === "START_BAKE") return dinnerStartBake(state, session, action);

  if (action.type === "CONFIRM_BAKE") {
    if (state.phase !== "BAKE" || session.pending === null || action.now === undefined) return state;
    const run = tickedRun(session, action.now);
    if (run.status !== "PLAYING") return withRun(state, session, run); // time is up: nothing baked
    const preConsumptionInventory = state.inventory;
    const preConsumptionStarterStock = orderStarterStockOf(state);
    // The base CONFIRM_BAKE bakes and consumes (once). Its score / completion are computed against
    // the anonymous sentinel and mean nothing for Dinner -- the result is the resolver's -- so they
    // are cleared rather than left for any screen to misread.
    const baked = baseGameReducer(state, action);
    // Issue #256: read the base Completion Gate's bake verdict before it is cleared. With the
    // sentinel recipe carrying the Stage A window, that verdict is the bake check against the same
    // window Stage B judges. When it made the base reducer skip CUT, it is forwarded as the CUT
    // waiver; Stage B only accepts it if its own classification agrees (fail closed otherwise).
    const cutWaivedFor = bakeCompletionFailure(baked.completion);
    const next: GameState = { ...baked, score: null, scoringV2Result: null, scoringV3Result: null, completion: null };
    if (next.phase === "RESULT") {
      return dinnerResolve(
        state,
        next,
        session,
        preConsumptionInventory,
        preConsumptionStarterStock,
        { completed: false, waivedFor: cutWaivedFor },
        action.now,
      );
    }
    return {
      ...next,
      dinner: {
        ...session,
        pending: {
          ...session.pending,
          preConsumptionInventory,
          ...(preConsumptionStarterStock !== undefined ? { preConsumptionStarterStock } : {}),
        },
      },
    };
  }

  if (action.type === "CONFIRM_MAKING_STEP") {
    const next = baseGameReducer(state, action);
    const reachesResult = next.phase === "RESULT" && state.phase !== "RESULT";
    if (!reachesResult) return next;
    const pre = session.pending?.preConsumptionInventory;
    if (action.now === undefined || pre == null) return state;
    const run = tickedRun(session, action.now);
    if (run.status !== "PLAYING") return withRun(state, session, run);
    return dinnerResolve(
      state,
      next,
      session,
      pre,
      session.pending?.preConsumptionStarterStock,
      { completed: true, waivedFor: null },
      action.now,
    );
  }

  return baseGameReducer(state, action);
}

/** Register a result using the selected rules, including the once-per-trial research credit. */
export function registerRoundResult(state: GameState, progression = activeProgressionModel()): GameState {
  const next = baseGameReducer(state, { type: "REGISTER_TO_DEX" }, progression);
  return withKakedashi(registerToDexWithResearch(state, next));
}

/**
 * M2-3 / M-12: 駆け出し is saved as rank 2 in the same state step that brings the reputation to it (so in the same save write as
 * that reputation). The same object when nothing changes.
 */
function withKakedashi(state: GameState): GameState {
  if (!state.shopGrowth) return state;
  const shopGrowth = recordKakedashi(state.shopGrowth, state.shop.reputation);
  return shopGrowth === state.shopGrowth ? state : { ...state, shopGrowth };
}

export function gameReducer(state: GameState, action: GameAction): GameState {
  const next = withRankUpReady(state, withAdvancedGateFailure(state, withKakedashi(reduceGame(state, action))));
  return action.type === "ADOPT_STATE" ? next : withShopSlotAutoAdd(state, withMidStageGrant(state, next));
}

/**
 * 店の規模 P4（C-5）: 評判 275 で入荷する有名店の後半の材料に、入荷した時点で開店祝いを渡す（一度きり、台帳 `mid-275`）。
 * 入荷は店の段階の読み（保存したランクで頭打ち）から決まるので、「達人に昇格済み かつ 評判 275」は既存の仕組みのまま。
 * 既に入荷済みのセーブ（この遷移で新しく開いた材料が無い）には渡さない。拡張と同時に開いたときは `EXPAND_SHOP` が渡して台帳に載せる。
 */
export function withMidStageGrant(before: GameState, after: GameState): GameState {
  if (after === before || !after.shopScaleEnabled || !after.shopGrowth) return after;
  if (after.unlockedForShopIngredientIds === before.unlockedForShopIngredientIds) return after;
  if (after.shopGrowth.grants?.includes(MID_STAGE_GRANT_ID)) return after;
  const mids = midStageArrivalIds();
  const had = new Set(before.unlockedForShopIngredientIds);
  const arrived = after.unlockedForShopIngredientIds.filter((id) => !had.has(id) && mids.has(id));
  if (arrived.length === 0) return after;
  const grant = applyOpeningGrant({
    grantIds: [MID_STAGE_GRANT_ID],
    materialIds: arrived,
    inventory: after.inventory,
    ownedIngredientIds: after.ownedIngredientIds,
    shopGrowth: after.shopGrowth,
  });
  return {
    ...after,
    shopGrowth: grant.shopGrowth,
    inventory: grant.inventory,
    ownedIngredientIds: grant.ownedIngredientIds,
    lastMidStageGrant: { pizzas: OPENING_GRANT_PIZZAS, items: grant.items },
  };
}

/**
 * 上級注文 1.0 PR-2 (§5.2.4・A-11): an advanced round whose pizza just failed the Completion Gate counts `stats.failed` once (the
 * step that sets the FAILED verdict). The mark stays on the card (the card stays on the board, like any failed order). Nothing
 * while the advanced orders are off, or for a round that is not advanced.
 */
function withAdvancedGateFailure(before: GameState, after: GameState): GameState {
  if (after === before || !after.advancedOrders || !after.activeAdvanced) return after;
  if (after.completion?.status !== "FAILED" || before.completion?.status === "FAILED") return after;
  return { ...after, advancedOrders: noteAdvancedGateFailure(after.advancedOrders, after.activeAdvanced) };
}

/** 店の規模 P3（M-6）: 新しく増えたレシピ・食材は、空き枠があれば同じ遷移で選択に入れる。 */
function withShopSlotAutoAdd(before: GameState, after: GameState): GameState {
  if (!after.shopScaleEnabled || !after.shopSetup) return after;
  if (
    before.dex === after.dex &&
    before.shop === after.shop &&
    before.shopGrowth === after.shopGrowth &&
    before.unlockedForShopIngredientIds === after.unlockedForShopIngredientIds &&
    before.ownedIngredientIds === after.ownedIngredientIds
  ) {
    return after;
  }
  const shopSetup = autoAddNewCandidates(before, after);
  return shopSetup === after.shopSetup ? after : { ...after, shopSetup };
}

/** #1002 PR-B: `lastRankUpReady` (./rankUpState.ts). Nothing while the promotion is off (N-5), or when the state did not change. */
function withRankUpReady(before: GameState, after: GameState): GameState {
  if (after === before || !isShopPromotionActive()) return after;
  const ready = rankUpReadyAfter(before, after);
  if (ready === (after.lastRankUpReady ?? null)) return after;
  return { ...after, lastRankUpReady: ready };
}

function reduceGame(state: GameState, action: GameAction): GameState {
  if (action.type === "APPLY_HOME_MENU_SETTLEMENT") {
    return state.dinner === null ? { ...state, ...action.progress } : state;
  }
  if (isDinnerAction(action)) return dinnerActionReducer(state, action);
  if (state.dinner !== null) return dinnerGuardedReducer(state, action, state.dinner);
  return action.type === "REGISTER_TO_DEX" ? registerRoundResult(state) : baseGameReducer(state, action);
}
