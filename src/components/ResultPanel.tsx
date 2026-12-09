import { useCallback, useEffect, useRef, useState } from "react";
import type { ScoreBreakdown } from "../logic/scoring";
import type { BakeLevel5, BakeState } from "../logic/bake";
import type { PitzCredit } from "../logic/pitzReward";
import { EFFICIENCY_TIER_LABEL_JA, formatCookingTime, type CookingEfficiencyCredit } from "../logic/efficiency";
import { orderConditionLabelJa, type OrderCredit } from "../state/orderBoard";
import type { StepTimingRow } from "../logic/cookingTimingDisplay";
import { MATERIAL_UNLOCK_NOTICE_LEAD_JA, type MaterialUnlockNotice } from "../state/materialEntitlement";
import type { PizzaCompletionResult } from "../logic/completionGate";
import { buildCompletionFailureMessage } from "../data/completionMessages";
import type { CutEvaluation } from "../logic/cut/types";
import { STEP_LABEL } from "../data/makingStepLabels";
import type { DiscoveryOutcome } from "../logic/discovery/matcher";
import { getIngredient } from "../data/ingredients";
import { IngredientGlyph } from "./IngredientGlyph";
import { duplicateTrialNoticeJa, ORIGINAL_LEAD_COPY, originalResultKind, TARGETLESS_ORIGINAL_NOTE } from "../state/originalResultCopy";
import type { ResultNearMissLine } from "../state/resultNearMiss";
import type { PostDiscoveryPrimary } from "../logic/discovery/postDiscoveryPrimary";
import type { ResearchResultCategory, ResearchResultRow } from "../logic/discovery/researchResultRows";
import { RESEARCH_UX_COPY } from "./researchUxCopy";
import { ResearchLabel } from "./ResearchLabel";
import type { TechniqueId } from "../data/techniques";
import { TechniqueReveal } from "./TechniqueReveal";
import { useRevealOpenedResultDetail } from "./revealOpenedResultDetail";
import type { ReputationGain } from "../logic/progression/shopProgression";
import type { ResearchPointGain } from "../state/gameReducer";
import { RESEARCH_POINTS_COPY, ResearchPointsResultLine } from "./ResearchPointsNote";
import { SHOP_RANKS, nextRankAbove, rankForReputation, rankLabel, type ShopRank } from "../logic/progression/shopRank";
import { buildResultBreakdownSections, ingredientFeedbackScore, orderStageBonusLabelJa, resultTotalPitz } from "../logic/resultBreakdownSections";
import { BakeBadge, ResultBadges, ResultStarsScore, ResultTetoLine, ScoreBreakdownButton } from "./ResultSummaryParts";
import { ScoreBreakdownModal } from "./ScoreBreakdownModal";
import { ScoreBreakdownPanel } from "./ScoreBreakdownPanel";
import { identifiedAwaitingCopy, type StageOpeningView } from "../logic/progression/shopStageView";
import type { ResultRankUpLine } from "../state/rankUpView";
import type { MenuEntryNotice } from "../state/gameReducer";
import "./ResultDiscovery.css";
import "./ResultService.css";

interface ResultPanelProps {
  /** Completion Gate Phase 1: when this is `{ status: "FAILED" }`, every prop below except
   *  `bakeState`/`onRetrySameRecipe`/`onBackToPizzaSelect` is ignored -- a FAILED round never
   *  has a real score/stars/Pitz/Dex outcome to show (see ../logic/completionGate.ts and the
   *  Result Report's RESULT UI section). `null` only for a Mission round (which never renders
   *  this component -- GameScreen's own `!isMissionActive` gate), same as `pitzCredit`. */
  completion: PizzaCompletionResult | null;
  /** `null` only for an unmatched free-cook pizza (Progression 2.0 Phase 3-2): an ORIGINAL pizza
   *  is never scored, so it renders the original-pizza card instead of stars/score. */
  score: ScoreBreakdown | null;
  bakeState: BakeState | null;
  /** Issue #469: display-only 5-level bake label for the 焼き加減 badge (`classifyBake5` of the
   *  committed needle). Optional/`null` falls back to the 3-level `bakeState` label. */
  bakeLevel5?: BakeLevel5 | null;
  /** A1 Authority Cutover: Scoring 2.0's Sauce component score (0-100), Scoring 2.0's single
   *  heaviest component (52/100) and the one dimension `ScoreBreakdown` itself has no field
   *  for (see ../logic/scoringV2/toLegacyScoreBreakdown.ts's file header). Read straight from
   *  `state.scoringV2Result.components.sauce` at the call site rather than folded into any of
   *  `score`'s four legacy fields, so it is never silently discarded from player-facing
   *  feedback. `null` only when Scoring 2.0 itself came back unavailable (should not happen
   *  for any of the 7 shipped recipes -- see the adapter's own fallback contract) -- the row is
   *  simply omitted in that case rather than showing a fabricated number. */
  sauceScore: number | null;
  /** RESULT 2.0 Slice 1: a single short verdict line (GameScreen's own `buildTetoResultLine`
   *  output, textJa only -- no portrait/bubble chrome here) shown directly under the
   *  completed-pizza hero, replacing the two-portrait DialogueBox stack that used to sit
   *  above the pizza. Kept as a plain prop (not computed in here) so this component stays a
   *  presentation-only reader of already-derived state, same discipline as `score`/`bakeState`. */
  headingJa: string;
  recipeNameJa: string;
  /** True when REGISTER_TO_DEX (now auto-applied at CONFIRM_BAKE time, see App.tsx's
   *  `handleConfirmBake`) just discovered this recipe for the first time. Mutually exclusive
   *  with `justGotNewBest` (../state/gameReducer.ts), so at most one banner ever renders. */
  justDiscovered: boolean;
  justGotNewBest: boolean;
  /** Issue #38 E-P1/E-P2's per-pizza Pitz credit snapshot (`state.lastPitzCredit`) -- `null`
   *  only for a Mission round, which never renders this component at all (see GameScreen's
   *  `!isMissionActive` gate), so in practice this is always non-null here. */
  pitzCredit: PitzCredit | null;
  /** Cooking Time CT2 (`state.lastEfficiencyCredit`): the "手際" (Efficiency) secondary
   *  evaluation snapshot -- `null`/omitted under the exact same conditions as `pitzCredit`
   *  (Mission round; never both null/non-null independently in practice for a FREE round that
   *  reached RESULT). Optional (unlike `pitzCredit`) purely so this component's existing test
   *  call sites that predate CT2 keep compiling unchanged -- omitting it behaves exactly like
   *  `null`, no efficiency rows rendered. Deliberately rendered as a smaller, secondary block
   *  below the quality-driven headline/`pitzCredit` summary -- quality stays the visual lead,
   *  per the task's own "品質が主役、手際は副評価" instruction. */
  efficiencyCredit?: CookingEfficiencyCredit | null;
  /** Gameplay UX PR-C (Timing Transparency, see
   *  docs/reports/TETO_GAMEPLAY-UX_SCORING-3.0_Fresh-Audit.md Audit C): already-derived
   *  (`../logic/cookingTimingDisplay.ts`'s `stepTimingRows`) per-step elapsed-time rows for the
   *  RESULT Timing Detail table -- this component stays a presentation-only reader, same
   *  discipline as `sauceScore`/`cutEvaluation` above. Empty array (the default) or omitted
   *  renders no Timing Detail `<details>` at all -- never a fabricated empty table. Only ever
   *  non-empty alongside a non-null `efficiencyCredit` (both come from the same FREE-round
   *  `cookingTiming`/`cookingProfile` state; Mission rounds have neither and never render this
   *  component). */
  stepTimingRows?: readonly StepTimingRow[];
  /** Progression 2.0 I4b-4 (`state.lastMaterialUnlockNotice`, REC-04 OD-REC04-2): non-null only
   *  the instant this round's REGISTER_TO_DEX unlocked new Discovery Ladder materials for the
   *  Shop. Transient (reset every fresh round), never re-shown on reload/replay. Replaces EP4's
   *  retired Starter Grant notice: nothing is given for free -- the material is now buyable. */
  materialUnlockNotice?: MaterialUnlockNotice | null;
  /** Opens the Shop overlay from the NEW MATERIAL notice (App.tsx's own `setShopOpen`, the same
   *  global overlay HOME opens). The notice renders no CTA when this is absent. */
  onOpenShop?: () => void;
  /** Pizza Cutting 1.0 Phase 3 (docs/design/TETO_PIZZA-CUTTING_1.0.md §14 Option D): the CUT
   *  step's own standalone evaluation preview, read directly from `state.cutState.evaluation`
   *  (GameScreen.tsx). `null`/`undefined` for every one of the 14 recipes whose profile never
   *  includes CUT, and for any round that hasn't confirmed CUT yet -- this block simply omits
   *  itself in either case (never a fabricated/zero CUT row), matching `sauceScore`'s own
   *  "omit, don't fabricate" convention above. Optional purely so this component's existing
   *  test call sites that predate Phase 3 keep compiling unchanged, same discipline as
   *  `efficiencyCredit`. Never folded into `score.total` -- standalone display only, per the
   *  design doc's own explicit non-goal for CUT Phase 1-3. */
  cutEvaluation?: CutEvaluation | null;
  /** Progression 2.0 Phase 3-2 (Issue #194): set for a free-cook round. Changes the CTA copy
   *  (retry = cook freely again) and, together with `discovery`, what the card says the pizza
   *  turned out to be: NEW (first match of a registered recipe), KNOWN (already discovered) or
   *  ORIGINAL (no registered recipe; `score` is null). */
  freeCook?: boolean;
  /** `state.lastDiscovery` -- read only when `freeCook` is set. */
  discovery?: DiscoveryOutcome | null;
  /** Distinct ingredient ids on the finished pizza (sauce first), shown on the ORIGINAL card. */
  usedIngredientIds?: readonly string[];
  /** Issue #215: ../data/quantityMessages.ts's `buildQuantityNote` line ("…がお手本より少なめ
   *  （2個／お手本3個）"), shown under the score when Scoring 2.0's quantity factor applied.
   *  Omitted/null renders nothing. */
  quantityNoteJa?: string | null;
  /** Issue #47 Finding D: retries this exact recipe (RETRY_SAME_RECIPE). */
  onRetrySameRecipe: () => void;
  /** Issue #47 Finding D: returns to Pizza Select so the player can choose a different recipe. */
  onBackToPizzaSelect: () => void;
  /** B案 Phase 2a (shop model only): what this round added to the reputation (`state.lastReputationGain`). A zero gain or
   *  `null` renders nothing, so the legacy model's RESULT is unchanged. */
  reputationGain?: ReputationGain | null;
  /** 注文ボード（shop の注文のみ、`state.lastOrderCredit`）: 段階係数の上乗せと、条件の達成／未達・条件ボーナス。`null` /
   *  省略なら何も描かない（legacy・練習・メニュー開発・ランチラッシュは従来どおり）。 */
  orderCredit?: OrderCredit | null;
  /** B案 Phase 3c (shop model only): the research points this Free Cooking trial earned (`state.lastResearchPointGain`), shown
   *  on every Free Cooking card (matched, original, failed). `null` / absent: nothing renders (legacy, orders, practice). */
  researchPointGain?: ResearchPointGain | null;
  /** B案 Phase 3b (shop model only): this pizza is an exact match for a recipe whose stage is not open yet (`state.lastIdentifiedAwaiting`)
   *  -- identified, not developed. RESULT says the shop is not ready for it and when it joins the menu, instead of 「NEW MENU!」. */
  identifiedAwaiting?: { recipeNameJa: string; chapter: number; firstTime: boolean } | null;
  /** B案 Phase 3b (shop model only): identified recipes that joined the menu now (`state.lastMenuEntries`); their Pitz bonus is part
   *  of the Pitz total and balance shown here. */
  menuEntries?: MenuEntryNotice | null;
  /** B案 Phase 3b (shop model only): what the stage this round opened brings (`stageOpeningView`), listed under the promotion line. */
  stageOpening?: StageOpeningView | null;
  /** #1002 PR-C (design §6.4): only while the promotion is active -- the order result's rank-up line (`resultRankUpLine`). READY /
   *  REPUTATION_REACHED take the event slot when no promotion / material event does; REMAINING adds no row (the order result shows
   *  no countdown). Absent: unchanged (N-5). */
  rankUpLine?: ResultRankUpLine | null;
  /** #1002 PR-C (design §6.4): the promotion is active, so a rank above 駆け出し comes only by the home's expansion -- RESULT
   *  announces no 「◯◯に昇格！」 for it (the reputation alone promotes only to 駆け出し). Absent / false: as before (N-5). */
  rankUpByExpansion?: boolean;
  /** B案 Phase 2a (shop model only): 「次の注文へ」 -- the primary CTA on service order results when wired. */
  onNextOrder?: () => void;
  /** B案 Phase 2b (shop model only, design §6 Q7): this round was practice (Pizza Select / a retry) -- it earned no Pitz and no
   *  reputation. RESULT says so, offers no 「次の注文へ」, and shows no reputation line. Absent / `false`: as before. */
  practice?: boolean;
  /** Progression 2.0 W1-d: where the just-discovered recipe landed in the Dex (canonical
   *  chapter, fixed No. inside it, chapter progress after this discovery). Shown only on a
   *  NEW_DISCOVERY result. */
  dexRegistration?: { slot: number; chapterTitleJa: string; discovered: number; total: number } | null;
  /** Progression 2.0 W1-d: opens the Dex (on the registration row, never in the bottom bar). */
  onOpenDex?: () => void;
  /** Discovery Hint 2.0 (#229 229-C): the one generic "おしい" line (../state/resultNearMiss.ts),
   *  already decided for this result -- never a recipe or an ingredient. */
  nearMiss?: ResultNearMissLine | null;
  /** P3-3b (OD-P3-19): the stable attempt number of an earlier identical ORIGINAL attempt (the P3-3a record result),
   *  or `null`. Shown only on the ORIGINAL card, after the P2 line; never the retry count. */
  trialNoticeNumber?: number | null;
  /** Discovery 3.0 PR-1: recipe-independent execution advice (../state/executionAdvice.ts), ORIGINAL card only. */
  executionAdviceJa?: string | null;
  /** Square Dough F3: the neutral dough-shape line (../state/panShapeNotice.ts), a function of the cooked pan only --
   *  identical for ORIGINAL / AMBIGUOUS / INCOMPLETE_MATCH. ORIGINAL card, Free Cooking only. */
  panShapeNoticeJa?: string | null;
  /** Issue #941: recipe-independent cooking-method notice on Free Cooking ORIGINAL cards when a searable ingredient was used. */
  searNoticeJa?: string | null;
  /** 229-C: 「💡 ヒントを見る」 -- cook freely again with the hint sheet open (App.tsx). Offered on
   *  an ORIGINAL result, and on a known pizza only next to a near-miss line. */
  onShowHint?: () => void;
  /** #346 S4: the valid Research Target's anonymous label (「？？？ピザ B（たまねぎ）」), or `null`/omitted without one. Only
   *  with it does an ORIGINAL result use the Research copy, 「📓 試作ノート」 and the retry wording; the label is
   *  never a recipe name or id. */
  researchLabelJa?: string | null;
  /** Contract 2.1 S5: the disclosed RESULT membership rows of this attempt (`state.lastResearchRows`, flag-gated by the
   *  caller). Rendered as is, in the order given, and only on the Research ORIGINAL card; this component never judges
   *  membership or regenerates a known check-mark. `knownIngredientIds` (known before this attempt) only marks an
   *  already-used ingredient with a small ✓ in the used-ingredients list: ○ = learned now, ✓ = known before. Omitted / null / nothing to disclose renders nothing. */
  researchRows?: { rows: readonly ResearchResultRow[]; toppingOverCap: boolean; knownIngredientIds?: readonly string[] } | null;
  /** #346 S4: opens the 「📓 試作ノート」 sheet (GameScreen owns it) from the Research ORIGINAL result. */
  onOpenAttemptLog?: () => void;
  /** Ref for that button, so GameScreen can hand focus back when the sheet closes. */
  attemptLogEntryRef?: React.Ref<HTMLButtonElement>;
  /** #346 S4 / OD-RX-4: the state-aware primary CTA of a NEW_DISCOVERY result. Omitted = the plain Dex link. */
  postDiscovery?: PostDiscoveryPrimary | null;
  /** 「🔎 次のピザを研究する」: the entry id when exactly one is left (start it), else `null` (back to the Dex's
   *  anonymous Research cards). */
  onResearchNext?: (recipeId: string | null) => void;
  /** Cooking Techniques TQ-1D (SSOT P5): the techniques discovered in this round (handed over by the screen),
   *  shown before the recipe on a finished pizza. Omitted / null / empty renders nothing. */
  techniqueReveal?: readonly TechniqueId[] | null;
  /** P10: this round's cooking time (`cookingTiming.completedMs`), shown as a small chip beside the bake badge on the
   *  order / practice result. `efficiencyCredit.cookingTimeMs` wins when present (the same number on an order). */
  cookingTimeMs?: number | null;
}

const MAX_STARS = 5;

/** Issue #956 PR-4 (Owner O-2): the order / practice result's practice buttons (shop model; wording only). */
export const ORDER_RETRY_PRACTICE_LABEL_JA = "\u{1F501} 同じピザを練習";
export const ORDER_OTHER_PRACTICE_LABEL_JA = "\u{1F4CB} ほかのピザを練習";

/** Issue #956 §3.5: the one-line summary of what a promotion opened (「新メニュー 3品・入荷 2品」). Details stay in the modal. */
function promotionSummaryParts(stageOpening: StageOpeningView | null): string[] {
  if (!stageOpening) return [];
  const parts: string[] = [];
  if (stageOpening.newRecipeCount > 0) parts.push(`新メニュー ${stageOpening.newRecipeCount}品`);
  if (stageOpening.materialNamesJa.length > 0) parts.push(`入荷 ${stageOpening.materialNamesJa.length}品`);
  if (stageOpening.enteredRecipeNamesJa.length > 0) parts.push(`メニュー追加 ${stageOpening.enteredRecipeNamesJa.length}品`);
  return parts;
}

/**
 * The title this settlement's reputation promoted to, or null. #1002 PR-C (design §6.4): with `byExpansion` (the promotion is
 * active) the reputation alone reaches 駆け出し at most -- every higher rank comes by the home's expansion.
 */
function promotedRankOf(before: number, after: number, byExpansion: boolean): ShopRank | null {
  const ceiling = byExpansion ? (SHOP_RANKS.find((r) => r.level === 2) ?? SHOP_RANKS[0]) : null;
  const to = rankForReputation(ceiling ? Math.min(after, ceiling.floor) : after);
  return to.level > rankForReputation(before).level ? to : null;
}

/** #346 S4: the Research ORIGINAL lead. One string for every original kind; says only that no new recipe was found. */
export const RESEARCH_ORIGINAL_LEAD_COPY = "まだ新しいレシピは見つかっていません";

/**
 * Small feedback rows shown under the headline stars/score. "具材" blends recipe-required-
 * ingredient presence and purity (the two ingredient-related legacy fields) into one number
 * for display purposes only — ScoreBreakdown itself keeps them separate for scoring and
 * testing. "ソース" (Sauce) is intentionally not part of this table -- `ScoreBreakdown` has no
 * field for it (see `sauceScore` prop above), so it is rendered as its own row below instead.
 */

const FEEDBACK_ROWS: Array<{ key: string; label: string; value: (score: ScoreBreakdown) => number }> = [
  { key: "ingredients", label: "具材", value: ingredientFeedbackScore },
  { key: "placement", label: "配置", value: (score) => score.placementScore },
  { key: "bake", label: "焼き", value: (score) => score.bakeScore },
];

/**
 * RESULT 2.0 Slice 1: the merged RESULT+DISCOVERED screen for a FREE round (Lunch Rush is
 * unaffected -- see MissionServePanel/MissionResultOverlay). Used to be two components
 * (`ResultPanel`'s score/stars-only card, then a separate DISCOVERED-only JSX block in
 * GameScreen.tsx behind a "レシピ図鑑に登録する" tap) -- REGISTER_TO_DEX's Dex/BEST/Pitz side
 * effects now apply automatically the instant CONFIRM_BAKE lands (App.tsx's
 * `handleConfirmBake`, reducer guard/atomicity unchanged), so there is no longer a
 * player-visible intermediate "score only, not yet registered" screen to render separately.
 * Rendered below the always-present `PizzaStage` hero (GameScreen.tsx), so the player's own
 * completed pizza is already the first thing on screen before any of this.
 */
export function ResultPanel({
  completion,
  score,
  bakeState,
  bakeLevel5,
  sauceScore,
  headingJa,
  recipeNameJa,
  justDiscovered,
  justGotNewBest,
  pitzCredit,
  efficiencyCredit,
  orderCredit = null,
  stepTimingRows = [],
  materialUnlockNotice = null,
  onOpenShop,
  cutEvaluation,
  freeCook = false,
  discovery = null,
  usedIngredientIds = [],
  quantityNoteJa = null,
  onRetrySameRecipe,
  onBackToPizzaSelect,
  reputationGain = null,
  researchPointGain = null,
  identifiedAwaiting = null,
  menuEntries = null,
  stageOpening = null,
  rankUpLine = null,
  rankUpByExpansion = false,
  onNextOrder: onNextOrderProp,
  practice = false,
  dexRegistration = null,
  onOpenDex,
  nearMiss: nearMissLine = null,
  trialNoticeNumber = null,
  executionAdviceJa = null,
  panShapeNoticeJa = null,
  searNoticeJa = null,
  onShowHint,
  researchLabelJa = null,
  researchRows = null,
  onOpenAttemptLog,
  attemptLogEntryRef,
  postDiscovery = null,
  onResearchNext,
  techniqueReveal = null,
  cookingTimeMs = null,
}: ResultPanelProps) {
  useRevealOpenedResultDetail();
  const [discoveryModalOpen, setDiscoveryModalOpen] = useState(false);
  const [originalHelpOpen, setOriginalHelpOpen] = useState(false);
  const discoveryDetailsBtnRef = useRef<HTMLButtonElement>(null);
  const discoveryEventBtnRef = useRef<HTMLButtonElement>(null);
  const discoveryModalOpenerRef = useRef<"details" | "event">("details");
  const openDiscoveryModalFromDetails = useCallback(() => {
    discoveryModalOpenerRef.current = "details";
    setDiscoveryModalOpen(true);
  }, []);
  const openDiscoveryModalFromEvent = useCallback(() => {
    discoveryModalOpenerRef.current = "event";
    setDiscoveryModalOpen(true);
  }, []);
  const closeDiscoveryModal = useCallback(() => {
    setDiscoveryModalOpen(false);
    const target =
      discoveryModalOpenerRef.current === "event"
        ? discoveryEventBtnRef.current
        : discoveryDetailsBtnRef.current;
    queueMicrotask(() => target?.focus());
  }, []);
  useEffect(() => {
    if (!originalHelpOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOriginalHelpOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [originalHelpOpen]);
  // #346 S4: with a valid Research Target no near/far line is ever shown (Research ORIGINAL contract).
  const nearMiss = researchLabelJa !== null ? null : nearMissLine;
  // 229-C: a secondary row under the result itself -- the line (if any) and the hint CTA.
  const hintRow = (line: ResultNearMissLine | null, withCta: boolean) =>
    line || (withCta && onShowHint) ? (
      <div className="result-near-miss">
        {line && (
          <p className="result-near-miss__text" aria-live="polite">
            {line.textJa}
          </p>
        )}
        {withCta && onShowHint && (
          <button type="button" className="result-near-miss__cta" onClick={onShowHint}>
            {"\u{1F4A1}"} ヒントを見る
          </button>
        )}
      </div>
    ) : null;

  // B案 Phase 2b: a practice RESULT never offers the next order (Q7). Under the shop model a retry and Pizza Select are practice,
  // so their labels say so; the legacy labels are unchanged.
  const onNextOrder = practice ? undefined : onNextOrderProp;
  // Issue #956 PR-4 (Owner O-2, design §7.1 case X): the two practice buttons are told apart by their verb --
  // 「同じピザを練習」 / 「ほかのピザを練習」. Wording only: each button still calls the same handler as before.
  const retryLabel = freeCook
    ? "もう一度試す"
    : practice || onNextOrder
      ? ORDER_RETRY_PRACTICE_LABEL_JA
      : "もう一度つくる";
  const backLabel = freeCook ? "レシピを選んで作る" : ORDER_OTHER_PRACTICE_LABEL_JA;
  const actions = (
    <div className="action-row action-row--column result-panel__actions">
      {!freeCook && onNextOrder && (
        <button type="button" className="cta-button cta-button--primary" onClick={onNextOrder}>
          {"\u{1F9FE}"} 次の注文へ
        </button>
      )}
      <button
        type="button"
        className={`cta-button ${!freeCook && onNextOrder ? "cta-button--secondary" : "cta-button--primary"}`}
        onClick={onRetrySameRecipe}
      >
        {retryLabel}
      </button>
      <button type="button" className="cta-button cta-button--secondary" onClick={onBackToPizzaSelect}>
        {backLabel}
      </button>
    </div>
  );

  // Completion Gate Phase 1 / Issue #956 (§3.4): a FAILED round gets its own small, distinct card --
  // never the stars/score/Dex/Pitz-credit markup, so a FAILED pizza can never be misread as a normal ★1 result.
  // For freeCook (menu development), §3.4 aligns layout only to S2 (1-line header + research context, findings frame,
  // 1-row chips, 2-row bottom CTA bar) without altering any copy; non-freeCook FAILED stays untouched.
  if (completion?.status === "FAILED") {
    const failureMessage = buildCompletionFailureMessage(completion);
    // OD-R3-1: a bake-FAILED Research trial that used an ingredient discloses the same ○× panel as the ORIGINAL card
    // (rows are only ever set by the reducer for such a trial); nothing else about the failed card changes.
    const failedResearch = freeCook && researchLabelJa !== null && researchRows !== null;
    const hasFailedResearchRows =
      failedResearch && researchRows !== null && (researchRows.rows.length > 0 || researchRows.toppingOverCap);
    const failedTrialNoticeText = failedResearch ? duplicateTrialNoticeJa(trialNoticeNumber) : null;

    if (freeCook) {
      const failedClasses = [
        "result-panel",
        "result-panel--failed",
        "result-panel--failed-free",
        onShowHint ? "result-panel--failed-hint" : "",
        hasFailedResearchRows ? "result-panel--failed-has-rows" : "",
      ]
        .filter(Boolean)
        .join(" ");

      return (
        <div className={failedClasses}>
          {/* §3.4: S2-aligned 1-line header + Research target context paired with fixed failure reason (copy unchanged) */}
          <div className="result-panel__headline result-failed-intro">
            <div className="result-failed-header">
              <p className="result-panel__heading result-panel__heading--failed">失敗</p>
              {failedResearch && (
                <p className="result-panel__research-context" data-research-context="">
                  {"\u{1F50E}"} 研究中 <ResearchLabel labelJa={researchLabelJa} />
                </p>
              )}
            </div>
            <p className="result-panel__failed-reason" role="alert">
              {failureMessage}
            </p>
          </div>

          {/* S2-aligned findings frame when Research ○× rows or topping-cap note exist (copy unchanged) */}
          {hasFailedResearchRows && researchRows && (
            <section
              className="result-findings-panel"
              data-testid="result-findings-panel"
              aria-label="今回の試作結果"
            >
              <div className="result-findings-panel__header">
                <h3 className="result-findings-panel__title">{"\u{1F9EA}"} 今回の試作結果</h3>
              </div>
              <ResearchRowsPanel rows={researchRows.rows} toppingOverCap={researchRows.toppingOverCap} embedded />
              {researchRowsHaveChips(researchRows.rows) && (
                <p className="result-panel__research-kept" data-testid="research-failed-kept">
                  {RESEARCH_UX_COPY.failedKept}
                </p>
              )}
            </section>
          )}

          {failedTrialNoticeText && <p className="original-pizza__trial-notice">{failedTrialNoticeText}</p>}

          {/* Issue #676 (C1): the same 「💡 ヒントを見る」 row an ORIGINAL card has (same condition: Free Cook with a hint
              handler, so Guided / Lunch Rush / Dinner never show it). */}
          {hintRow(null, true)}

          {/* S2-aligned 1-row chips: 🔬 研究 +N + compact bake badge */}
          {(researchPointGain || bakeState) && (
            <div className="result-chips" data-testid="result-chips">
              {researchPointGain && (
                <p
                  className="result-chip result-chip--research"
                  data-testid="result-research-points"
                  aria-label={`${RESEARCH_POINTS_COPY.label} +${researchPointGain.earned}（所持 ${researchPointGain.balanceAfter}）`}
                >
                  <span aria-hidden="true">{RESEARCH_POINTS_COPY.icon}</span> 研究{" "}
                  <strong>+{researchPointGain.earned}</strong>
                </p>
              )}
              {bakeState && <BakeBadge bakeState={bakeState} level={bakeLevel5} />}
            </div>
          )}

          <div className="pitz-credit-summary pitz-credit-summary--failed">
            <p className="pitz-credit-summary__headline">
              今回の獲得 <strong>+0 Pitz</strong>
            </p>
            <p className="pitz-credit-summary__zero-note">
              今回は料理として成立しなかったため、提供できませんでした。
            </p>
          </div>

          {/* §3.4: S2-aligned 2-row fixed bottom action bar */}
          {failedResearch && onOpenAttemptLog ? (
            <div className="action-row action-row--column result-panel__actions">
              <button type="button" className="cta-button cta-button--primary" onClick={onRetrySameRecipe}>
                もう一度試す
              </button>
              <div className="result-panel__secondary-row">
                <button
                  ref={attemptLogEntryRef}
                  type="button"
                  className="cta-button cta-button--secondary result-panel__secondary-btn"
                  aria-haspopup="dialog"
                  onClick={onOpenAttemptLog}
                >
                  {"\u{1F4D3}"} 試作ノート
                </button>
                <button
                  type="button"
                  className="cta-button cta-button--secondary result-panel__secondary-btn"
                  onClick={onBackToPizzaSelect}
                >
                  レシピを選んで作る
                </button>
              </div>
            </div>
          ) : (
            actions
          )}
        </div>
      );
    }

    return (
      <div className="result-panel result-panel--failed">
        <p className="result-panel__heading result-panel__heading--failed">失敗</p>
        <div className="result-panel__headline">
          <p className="result-panel__failed-reason" role="alert">
            {failureMessage}
          </p>
          {bakeState && (
            <BakeBadge bakeState={bakeState} level={bakeLevel5} />
          )}
        </div>

        {researchPointGain && <ResearchPointsResultLine gain={researchPointGain} />}

        <div className="pitz-credit-summary pitz-credit-summary--failed">
          <p className="pitz-credit-summary__headline">
            今回の獲得 <strong>+0 Pitz</strong>
          </p>
          <p className="pitz-credit-summary__zero-note">
            今回は料理として成立しなかったため、提供できませんでした。
          </p>
        </div>

        {actions}
      </div>
    );
  }

  // Progression 2.0 Phase 3-2 / Issue #956 PR-3 (S2): an unmatched free-cook pizza. A finished, normal result -- never
  // styled or worded as a failure -- with no stars/score (nothing to score it against) and no Dex/Pitz change.
  if (!score) {
    // 229-C (H-U4): the set already matches a recipe, so the fix is the sauce *amount* or the bake
    // -- never the sauce type, which would break the match.
    // P2-A: the kind picks the lead from one table; it is never rendered as a class or attribute.
    const leadJa = ORIGINAL_LEAD_COPY[originalResultKind(discovery)];
    // P3-3b: a static paragraph (no live region: the P2 line above already announces the result).
    const trialNoticeText = duplicateTrialNoticeJa(trialNoticeNumber);
    // #346 S4 / S0: every Recipe Discovery ORIGINAL (with or without a Research Target) is the same contract. The
    // wording is one fixed string for every original kind (ORDINARY / AMBIGUOUS / INCOMPLETE_MATCH): no right/wrong,
    // no near/far line, no count. Only the 研究中 context line and the research CTA row depend on the target.
    const research = freeCook && researchLabelJa !== null;
    const hasResearchRows = research && researchRows !== null && (researchRows.rows.length > 0 || researchRows.toppingOverCap);

    // Single IngredientGlyph render site shared by both S2 (freeCook) and the non-freeCook fallback.
    const usedIngredientsList =
      usedIngredientIds.length > 0 ? (
        <ul className="original-pizza__ingredients" aria-label="使った材料">
          {usedIngredientIds.map((id) => {
            const ingredient = getIngredient(id);
            const known = research && !!ingredient && !!researchRows?.knownIngredientIds?.includes(id);
            return (
              <li
                key={id}
                className={`original-pizza__ingredient${known ? " original-pizza__ingredient--known" : ""}`}
                aria-label={known ? `${ingredient!.nameJa}、すでにわかっている材料` : undefined}
              >
                {ingredient ? (
                  <>
                    <IngredientGlyph ingredient={ingredient} /> {ingredient.nameJa}
                    {known && (
                      <span className="original-pizza__known-mark" aria-hidden="true" data-known-mark="">
                        {" "}
                        ✓
                      </span>
                    )}
                  </>
                ) : (
                  id
                )}
              </li>
            );
          })}
        </ul>
      ) : null;

    if (freeCook) {
      const s2Classes = [
        "result-panel",
        "result-panel--original",
        "result-panel--s2",
        research ? "result-panel--research" : "",
        hasResearchRows ? "result-panel--s2-has-rows" : "",
      ]
        .filter(Boolean)
        .join(" ");

      return (
        <div className={s2Classes}>
          <TechniqueReveal techniqueIds={techniqueReveal} />

          {/* §3.2 #3–#4: 1-line heading + Research target context, paired tightly with the neutral lead */}
          <div className="result-s2-intro">
            <div className="result-s2-header">
              <p className="result-panel__heading result-panel__heading--original">{"\u{1F9EA}"} 試作の結果</p>
              {research && (
                <p className="result-panel__research-context" data-research-context="">
                  {"\u{1F50E}"} 研究中 <ResearchLabel labelJa={researchLabelJa} />
                </p>
              )}
            </div>
            <p className="original-pizza__lead">{RESEARCH_ORIGINAL_LEAD_COPY}</p>
          </div>

          {/* §3.2 #5 & O-6: Findings panel in the ScoreBreakdownPanel frame + ? help popover */}
          <section
            className="result-findings-panel"
            data-testid="result-findings-panel"
            aria-label={research ? "研究で分かったこと" : "使った材料"}
          >
            <div className="result-findings-panel__header">
              <h3 className="result-findings-panel__title">
                {research ? "\u{1F9EA} 研究で分かったこと" : "\u{1F355} 使った材料"}
              </h3>
              <button
                type="button"
                className="result-help-btn"
                data-testid="original-help-btn"
                aria-label="試作結果の説明"
                aria-expanded={originalHelpOpen}
                onClick={() => setOriginalHelpOpen((open) => !open)}
              >
                ？
              </button>
              {originalHelpOpen && (
                <div className="result-help-popover" data-testid="original-help-popover">
                  <p className="original-pizza__note">
                    {research ? RESEARCH_UX_COPY.resultNote : TARGETLESS_ORIGINAL_NOTE}
                  </p>
                  {researchPointGain && (
                    <p className="result-help-popover__rp" data-testid="original-help-rp">
                      {RESEARCH_POINTS_COPY.icon} {RESEARCH_POINTS_COPY.label} +{researchPointGain.earned}（所持{" "}
                      {researchPointGain.balanceAfter}）— {RESEARCH_POINTS_COPY.usable}
                    </p>
                  )}
                </div>
              )}
            </div>

            {hasResearchRows && researchRows && (
              <ResearchRowsPanel rows={researchRows.rows} toppingOverCap={researchRows.toppingOverCap} embedded />
            )}

            {usedIngredientsList && (
              <div className={hasResearchRows ? "result-findings-panel__used" : "result-findings-panel__body"}>
                {usedIngredientsList}
              </div>
            )}
          </section>

          {/* §3.2 #6: Shortcut / advice zone */}
          {freeCook && hintRow(null, true)}
          {/* Discovery 3.0 PR-1: a static, recipe-independent line about the player's own sauce. It never depends on
              `discovery` (the lead above and this card are byte-identical for every original outcome). */}
          {freeCook && executionAdviceJa && <p className="original-pizza__advice">{executionAdviceJa}</p>}
          {freeCook && panShapeNoticeJa && <p className="original-pizza__advice original-pizza__pan-notice">{panShapeNoticeJa}</p>}
          {freeCook && searNoticeJa && (
            <p className="original-pizza__advice original-pizza__sear-notice" data-testid="sear-trial-notice">
              {searNoticeJa}
            </p>
          )}
          {freeCook && trialNoticeText && <p className="original-pizza__trial-notice">{trialNoticeText}</p>}

          {/* §3.2 #7: 1-row chips (🔬 研究 +N + compact bake badge) */}
          {(researchPointGain || bakeState) && (
            <div className="result-chips" data-testid="result-chips">
              {researchPointGain && (
                <p
                  className="result-chip result-chip--research"
                  data-testid="result-research-points"
                  aria-label={`${RESEARCH_POINTS_COPY.label} +${researchPointGain.earned}（所持 ${researchPointGain.balanceAfter}）`}
                >
                  <span aria-hidden="true">{RESEARCH_POINTS_COPY.icon}</span> 研究{" "}
                  <strong>+{researchPointGain.earned}</strong>
                </p>
              )}
              {bakeState && <BakeBadge bakeState={bakeState} level={bakeLevel5} />}
            </div>
          )}

          {/* §3.2 #8: 2-row fixed bottom action bar (3 rows -> 2 rows for Research) */}
          {research && onOpenAttemptLog ? (
            <div className="action-row action-row--column result-panel__actions">
              <button type="button" className="cta-button cta-button--primary" onClick={onRetrySameRecipe}>
                もう一度試す
              </button>
              <div className="result-panel__secondary-row">
                <button
                  ref={attemptLogEntryRef}
                  type="button"
                  className="cta-button cta-button--secondary result-panel__secondary-btn"
                  aria-haspopup="dialog"
                  onClick={onOpenAttemptLog}
                >
                  {"\u{1F4D3}"} 試作ノート
                </button>
                <button
                  type="button"
                  className="cta-button cta-button--secondary result-panel__secondary-btn"
                  onClick={onBackToPizzaSelect}
                >
                  レシピを選んで作る
                </button>
              </div>
            </div>
          ) : (
            actions
          )}
        </div>
      );
    }

    return (
      <div className="result-panel result-panel--original">
        <p className="result-panel__heading result-panel__heading--original">{"\u{1F3A8}"} オリジナルピザ完成！</p>
        <TechniqueReveal techniqueIds={techniqueReveal} />
        <div className="result-panel__headline">
          <p className="original-pizza__lead">{leadJa}</p>
          {usedIngredientsList}
          {bakeState && <BakeBadge bakeState={bakeState} level={bakeLevel5} />}
        </div>
        {researchPointGain && <ResearchPointsResultLine gain={researchPointGain} />}
        <p className="original-pizza__note">
          {"ピザ図鑑のピザと同じ組み合わせで作ると「メニュー開発」＆Pitzがもらえるよ。"}
        </p>
        {actions}
      </div>
    );
  }

  // P10 (UI review §5.4, Owner-approved direction 2026-11-29): the order / practice result (and legacy's guided result,
  // which shares the common parts) is one screen without scrolling. Every detail (CUT, reward math, condition bonus, step
  // times, what a promotion opened) lives in the 「点数の内訳」 modal. Display only: no number is recomputed.
  //
  // Issue #956 PR-4 (Owner O-2 / O-8 / O-10, design §6 / §7.1 / §3.5): aligned with the menu-development screens (PR-1..3) --
  // small Teto + one bubble line -> ★ + total -> one chip row -> the bake badge (+ cooking time) -> NEW BEST! -> at most one
  // event-slot line (promotion > material arrival; its details are in the modal's お店 section) -> the always-visible 4-axis
  // 「点数の内訳」 panel (2.0 labels, 「各 100 点満点」; its 「📊 くわしく」 opens the modal without the duplicate 総合 section) ->
  // the fixed CTA bar: 「次の注文へ」 on its own row, the two practice buttons side by side below it.
  if (!freeCook) {
    const serviceMenuEntryBonusPitz = menuEntries?.bonusPitz ?? 0;
    const reputationShown = !practice && reputationGain && reputationGain.gained > 0 ? reputationGain : null;
    const promotedRank =
      reputationShown !== null ? promotedRankOf(reputationShown.before, reputationShown.after, rankUpByExpansion) : null;
    const promotedRankLabelJa = promotedRank ? rankLabel(promotedRank) : null;
    const breakdownInput = {
      score,
      sauceScore,
      quantityNoteJa,
      cutEvaluation,
      pitzCredit,
      efficiencyCredit,
      orderCredit,
      reputationGain: practice ? null : reputationGain,
      researchPointGain,
      researchPointNoteJa: RESEARCH_POINTS_COPY.usable,
      stepTimingRows,
      menuEntryBonusPitz: serviceMenuEntryBonusPitz,
      discoveryBonusLabelJa: "メニュー開発ボーナス",
      stageOpening: promotedRank ? stageOpening : null,
      menuEntries: promotedRank ? menuEntries : null,
      promotedRankLabelJa,
    };
    const sections = buildResultBreakdownSections(breakdownInput);
    const totalBreakdown = sections.find((s) => s.id === "total") ?? null;
    // §6.1: the panel shows 総合 on screen, so the modal leaves that section out (filtered by id only).
    const modalSections = sections.filter((s) => s.id !== "total");
    const hasShopSection = modalSections.some((s) => s.id === "shop");
    const servicePitz = practice ? null : resultTotalPitz(breakdownInput);
    const shownTimeMs = efficiencyCredit?.cookingTimeMs ?? cookingTimeMs;
    // Owner 2026-11-30: an order with a board condition says met / missed on the main screen too (a small chip; the
    // condition bonus row itself stays in the 内訳). No condition, practice, special order: no chip.
    const conditionChip = !practice && orderCredit?.condition ? orderCredit : null;

    // §3.5: one event at most -- a promotion first, else a material arrival (legacy's discovery ladder).
    const promotionParts = promotedRank ? promotionSummaryParts(stageOpening) : [];
    const showPromotionEvent = promotedRankLabelJa !== null;
    const showMaterialEvent = !showPromotionEvent && materialUnlockNotice !== null;
    // #1002 PR-C (§6.4): the rank-up line is the lowest-priority event (a promotion or a material arrival says more this round).
    const showRankUpEvent =
      !practice && !showPromotionEvent && !showMaterialEvent && rankUpLine !== null && rankUpLine.kind !== "REMAINING";
    const promotionMaterialShopCta =
      showPromotionEvent && !!onOpenShop && materialUnlockNotice !== null && (stageOpening?.materialNamesJa.length ?? 0) > 0;

    const panelClasses = [
      "result-panel",
      "result-panel--service",
      onNextOrder ? "" : "result-panel--service-no-next",
      showPromotionEvent || showMaterialEvent || showRankUpEvent ? "result-panel--service-has-event" : "",
    ]
      .filter(Boolean)
      .join(" ");

    return (
      <div className={panelClasses} data-testid="result-service">
        <TechniqueReveal techniqueIds={techniqueReveal} />
        <ResultTetoLine textJa={headingJa} />
        <ResultStarsScore stars={score.stars} total={score.total} />

        {practice ? (
          <div className="result-practice" data-testid="result-practice">
            <p className="result-practice__text">{"\u{1F9D1}\u{200D}\u{1F373}"} 練習なので、Pitz・評判は入りません</p>
            <p className="result-practice__sub">Pitz と評判は「注文を受ける」から入ります</p>
          </div>
        ) : (
          (reputationShown || servicePitz !== null || conditionChip || researchPointGain) && (
            <div className="result-chips" data-testid="result-chips">
              {reputationShown && (
                <p className="result-chip result-chip--reputation" data-testid="result-reputation" aria-live="polite">
                  <span aria-hidden="true">{"\u{2B50}"}</span> 評判 <strong>+{reputationShown.gained}</strong>
                </p>
              )}
              {servicePitz !== null && (
                <p className="result-chip result-chip--pitz" data-testid="result-pitz">
                  <strong>+{servicePitz}</strong> Pitz
                </p>
              )}
              {conditionChip && (
                <p
                  className={`result-chip result-chip--condition result-chip--condition-${conditionChip.conditionMet ? "met" : "missed"}`}
                  data-testid="result-condition-chip"
                  data-condition-met={conditionChip.conditionMet ? "true" : "false"}
                >
                  <span aria-hidden="true">{"\u{1F3AF}"}</span> {conditionChip.conditionMet ? "条件達成" : "条件 未達"}
                </p>
              )}
              {researchPointGain && (
                <p className="result-chip result-chip--research" data-testid="result-research-points" aria-live="polite">
                  <span aria-hidden="true">{RESEARCH_POINTS_COPY.icon}</span> 研究 <strong>+{researchPointGain.earned}</strong>
                </p>
              )}
            </div>
          )
        )}

        <ResultBadges bakeState={bakeState} bakeLevel5={bakeLevel5} cookingTimeMs={shownTimeMs} />

        {(justDiscovered || justGotNewBest) && (
          <p className={`discovered-banner${justGotNewBest ? " discovered-banner--best" : ""}`} aria-live="polite">
            {justDiscovered
              ? `✨ ${recipeNameJa}を新メニューとして開発しました！`
              : `\u{1F31F} NEW BEST!`}
          </p>
        )}

        {/* §3.5 event slot: a promotion is an event of its own -- one line on the main screen, what it opened in the modal. When
            it brought new materials, the existing 「お店へ」 shortcut stays beside it (the modal has no Shop button). */}
        {showPromotionEvent && (
          <div className="result-event-row" data-testid="result-event-row">
            {hasShopSection ? (
              <button
                ref={discoveryEventBtnRef}
                type="button"
                className="result-event-slot result-event-slot--promotion result-event-slot--action"
                data-testid="result-event-slot"
                aria-haspopup="dialog"
                onClick={openDiscoveryModalFromEvent}
              >
                <span className="result-event-slot__text" data-testid="result-rank-up">
                  <span aria-hidden="true">{"\u{1F389}"}</span> {promotedRankLabelJa}に昇格！
                  {promotionParts.length > 0 ? ` ${promotionParts.join("・")}` : ""}
                </span>
                <span className="result-event-slot__chevron" aria-hidden="true">
                  ›
                </span>
              </button>
            ) : (
              <p className="result-event-slot result-event-slot--promotion" data-testid="result-event-slot" aria-live="polite">
                <span className="result-event-slot__text" data-testid="result-rank-up">
                  <span aria-hidden="true">{"\u{1F389}"}</span> {promotedRankLabelJa}に昇格！
                </span>
              </p>
            )}
            {promotionMaterialShopCta && (
              <button type="button" className="result-event-row__shop" onClick={onOpenShop}>
                {"\u{1F6D2}"} お店へ
              </button>
            )}
          </div>
        )}

        {/* A material arrival without a promotion (legacy's discovery ladder): the existing notice, unchanged (its own
            「お店へ」 button). Under the shop model materials open with a promotion, which the event slot above covers. */}
        {showMaterialEvent && materialUnlockNotice && (
          <div className="material-unlock-notice" aria-live="polite">
            <p className="material-unlock-notice__message">
              {MATERIAL_UNLOCK_NOTICE_LEAD_JA}
              {materialUnlockNotice.namesJa.map((name, i) => (
                <span key={materialUnlockNotice.ingredientIds[i]} className="material-unlock-notice__name">
                  {name}
                  {i < materialUnlockNotice.namesJa.length - 1 ? "・" : ""}
                </span>
              ))}
            </p>
            {onOpenShop && (
              <button type="button" className="material-unlock-notice__cta" onClick={onOpenShop}>
                {"\u{1F6D2}"} お店へ
              </button>
            )}
          </div>
        )}

        {showRankUpEvent && rankUpLine && (
          <div className="result-event-row" data-testid="result-event-row">
            <p
              className={`result-event-slot result-event-slot--rank-up result-event-slot--rank-up-${rankUpLine.kind === "READY" ? "ready" : "reputation"}`}
              data-testid="result-rank-up-line"
              data-rank-up-line={rankUpLine.kind}
              aria-live="polite"
            >
              <span className="result-event-slot__text">{rankUpLine.textJa}</span>
            </p>
          </div>
        )}

        {/* O-8: the 4-axis panel is always on screen (PR-1 ScoreBreakdownPanel, Scoring 2.0 display per §6.2 / O-10). */}
        {totalBreakdown?.bars && totalBreakdown.bars.length > 0 ? (
          <ScoreBreakdownPanel
            bars={totalBreakdown.bars}
            notesJa={totalBreakdown.notesJa}
            onOpenDetails={modalSections.length > 0 ? openDiscoveryModalFromDetails : undefined}
            detailsButtonRef={discoveryDetailsBtnRef}
          />
        ) : (
          <ScoreBreakdownButton sections={sections} />
        )}

        {/* §7.1 case X: 「次の注文へ」 alone on the first row; the two practice buttons side by side below it. A practice result
            (no next order) keeps the S1 two-CTA shape: 「同じピザを練習」 (primary) over 「ほかのピザを練習」. */}
        <div className="action-row action-row--column result-panel__actions">
          {onNextOrder ? (
            <>
              <button type="button" className="cta-button cta-button--primary" onClick={onNextOrder}>
                {"\u{1F9FE}"} 次の注文へ
              </button>
              <div className="result-panel__secondary-row">
                <button
                  type="button"
                  className="cta-button cta-button--secondary result-panel__secondary-btn"
                  onClick={onRetrySameRecipe}
                >
                  {retryLabel}
                </button>
                <button
                  type="button"
                  className="cta-button cta-button--secondary result-panel__secondary-btn"
                  onClick={onBackToPizzaSelect}
                >
                  {backLabel}
                </button>
              </div>
            </>
          ) : (
            <>
              <button type="button" className="cta-button cta-button--primary" onClick={onRetrySameRecipe}>
                {retryLabel}
              </button>
              <button type="button" className="cta-button cta-button--secondary" onClick={onBackToPizzaSelect}>
                {backLabel}
              </button>
            </>
          )}
        </div>

        {discoveryModalOpen && modalSections.length > 0 && (
          <ScoreBreakdownModal sections={modalSections} onClose={closeDiscoveryModal} />
        )}
      </div>
    );
  }

  const freeCookMatch =
    freeCook && (discovery?.kind === "NEW_DISCOVERY" || discovery?.kind === "ALREADY_DISCOVERED")
      ? discovery.kind
      : null;

  const filledStars = "★".repeat(score.stars);
  const emptyStars = "☆".repeat(MAX_STARS - score.stars);

  // Progression 2.0 W1-d (Discovery 2.0 design §18.2 variant b, Integration Gate §7): a round
  // that just discovered a recipe (the Free Cooking matcher's NEW_DISCOVERY -- the only source of
  // new discoveries since W1-a2) reads discovery-first: 1. NEW PIZZA + the name (revealed here for
  // the first time, OD-DISC-3) 2. the Dex registration row with 「📖 図鑑を見る」 3. ★ / score /
  // Pitz on one line 4. the material arrival 5. the existing bottom CTA bar (unchanged; the Dex
  // link is never added to it). Teto's heading and the bake badge are left out of this variant
  // only. Known / guided / ORIGINAL / FAILED results keep their quality-first layout.
  // B案 Phase 3b: an identified recipe waiting for its stage is not a development -- no NEW MENU layout.
  const isDiscoveryResult = freeCookMatch === "NEW_DISCOVERY" && !identifiedAwaiting;
  const awaitingCopy = identifiedAwaiting
    ? identifiedAwaitingCopy(identifiedAwaiting.recipeNameJa, identifiedAwaiting.chapter, identifiedAwaiting.firstTime)
    : null;
  const menuEntryBonusPitz = menuEntries?.bonusPitz ?? 0;
  // The registration row's primary CTA is 研究 / Shop (not the Dex link itself) -> the Dex link is added beside it.
  const primaryLeadsElsewhere =
    (postDiscovery?.kind === "RESEARCH_NEXT" && !!onResearchNext) ||
    (postDiscovery?.kind === "SHOP_NEW_MATERIAL" && !!onOpenShop);
  const orderBonusPitz = orderCredit ? orderCredit.stageBonusPitz + orderCredit.conditionBonusPitz : 0;
  const totalPitz = pitzCredit
    ? pitzCredit.earnedPitz + pitzCredit.discoveryBonusPitz + (efficiencyCredit?.bonusPitz ?? 0) + menuEntryBonusPitz + orderBonusPitz
    : null;

  // Issue #956 PR-2: NEW MENU (S1, development success) 1-screen hierarchy.
  // Scoped strictly to S1 (`isDiscoveryResult`); S2 (ORIGINAL), S3 (identifiedAwaiting), FAILED, ALREADY_DISCOVERED, and
  // order results (!freeCook) are untouched. Display only: every value is read from existing snapshots without recomputation.
  if (isDiscoveryResult) {
    const reputationShown = !practice && reputationGain && reputationGain.gained > 0 ? reputationGain : null;
    const promotedRank =
      reputationShown !== null ? promotedRankOf(reputationShown.before, reputationShown.after, rankUpByExpansion) : null;
    const promotedRankLabelJa = promotedRank ? rankLabel(promotedRank) : null;

    const breakdownInput = {
      score,
      sauceScore,
      quantityNoteJa,
      cutEvaluation,
      pitzCredit,
      efficiencyCredit,
      orderCredit,
      reputationGain: practice ? null : reputationGain,
      researchPointGain,
      researchPointNoteJa: RESEARCH_POINTS_COPY.usable,
      stepTimingRows,
      menuEntryBonusPitz,
      discoveryBonusLabelJa: "メニュー開発ボーナス",
      stageOpening: promotedRank ? stageOpening : null,
      menuEntries: promotedRank ? menuEntries : null,
      promotedRankLabelJa,
    };
    const sections = buildResultBreakdownSections(breakdownInput);
    const totalBreakdown = sections.find((s) => s.id === "total") ?? null;
    // §6.1: omit the "total" section inside the modal when ScoreBreakdownPanel is already on screen.
    const modalSections = sections.filter((s) => s.id !== "total");
    const hasShopSection = modalSections.some((s) => s.id === "shop");

    const hasChips = totalPitz !== null || reputationShown !== null || researchPointGain !== null;

    const promotionParts: string[] = [];
    if (promotedRank && stageOpening) {
      if (stageOpening.newRecipeCount > 0) promotionParts.push(`新メニュー ${stageOpening.newRecipeCount}品`);
      if (stageOpening.materialNamesJa.length > 0) promotionParts.push(`入荷 ${stageOpening.materialNamesJa.length}品`);
      if (stageOpening.enteredRecipeNamesJa.length > 0) promotionParts.push(`メニュー追加 ${stageOpening.enteredRecipeNamesJa.length}品`);
    }
    const showPromotionEvent = promotedRankLabelJa !== null;
    const showMaterialEvent = !showPromotionEvent && materialUnlockNotice !== null;
    const hasEventSlot = showPromotionEvent || showMaterialEvent;

    // §7.2 + O-4: bottom action bar keeps at most 2 CTAs (primary + secondary) and removes 「もう一度試す」 from S1.
    const hasResearchPrimary = postDiscovery?.kind === "RESEARCH_NEXT" && !!onResearchNext;
    const hasShopPrimary = !hasResearchPrimary && postDiscovery?.kind === "SHOP_NEW_MATERIAL" && !!onOpenShop;
    const hasPrimaryAction = hasResearchPrimary || hasShopPrimary;
    const materialEventInteractive = showMaterialEvent && !!onOpenShop && !hasShopPrimary;

    const dexRowContent = (
      <>
        <span className="dex-registration-row__text">
          <span aria-hidden="true">{"\u{1F4D6}"}</span>{" "}
          {dexRegistration ? (
            <>
              図鑑{" "}
              <span className="dex-registration-row__slot">
                No.{String(dexRegistration.slot).padStart(2, "0")}
              </span>{" "}
              に登録（{dexRegistration.chapterTitleJa} {dexRegistration.discovered}/{dexRegistration.total}）
            </>
          ) : (
            "ピザ図鑑に登録！"
          )}
        </span>
        {onOpenDex && (
          <span className="dex-registration-row__chevron" aria-hidden="true">
            ›
          </span>
        )}
      </>
    );

    const panelClasses = [
      "result-panel",
      "result-panel--discovery",
      hasEventSlot ? "result-panel--discovery-has-event" : "",
    ]
      .filter(Boolean)
      .join(" ");

    return (
      <div className={panelClasses}>
        <TechniqueReveal techniqueIds={techniqueReveal} />

        {/* P0 Hero: Blessing (NEW MENU stamp + big recipe name >= 22px + 1-line subtitle). */}
        <p className="discovered-banner discovered-banner--new-pizza" aria-live="polite">
          <span className="discovered-banner__stamp">
            {"NEW MENU!"} {"✨"}
          </span>{" "}
          <span className="discovered-banner__name">{recipeNameJa}</span>
          <span className="discovered-banner__sub">
            {"を新メニューとして開発しました！"}
          </span>
        </p>

        {/* P1: ★ + total score (1 row, smaller than the blessing recipe name per §2 & O-1 Plan A). */}
        <div className="result-panel__headline result-panel__headline--discovery">
          <div className="result-panel__stars" role="img" aria-label={`星${score.stars}個 / 5個`}>
            {filledStars}
            <span className="result-panel__stars-empty" aria-hidden="true">
              {emptyStars}
            </span>
          </div>
          <div className="result-panel__score">{Math.round(score.total)}点</div>
        </div>

        {/* P2: Unified numeric chip row (1 row, fixed order: Pitz -> 評判 -> 研究; §3.1 / §4.3). */}
        {hasChips && (
          <div className="result-chips" data-testid="result-chips">
            {totalPitz !== null && (
              <p className="result-chip result-chip--pitz" data-testid="result-pitz">
                <strong>+{totalPitz}</strong> Pitz
              </p>
            )}
            {reputationShown && (
              <p className="result-chip result-chip--reputation" data-testid="result-reputation" aria-live="polite">
                <span aria-hidden="true">{"\u{2B50}"}</span> 評判 <strong>+{reputationShown.gained}</strong>
              </p>
            )}
            {researchPointGain && (
              <p className="result-chip result-chip--research" data-testid="result-research-points" aria-live="polite">
                <span aria-hidden="true">{RESEARCH_POINTS_COPY.icon}</span> 研究 <strong>+{researchPointGain.earned}</strong>
              </p>
            )}
          </div>
        )}

        {/* P2: Dex registration row — whole row taps to open the Dex (O-3 title notation, O-4). */}
        {onOpenDex ? (
          <button
            type="button"
            className="dex-registration-row dex-registration-row--link"
            data-testid="dex-registration-row"
            onClick={onOpenDex}
          >
            {dexRowContent}
          </button>
        ) : (
          <div className="dex-registration-row" data-testid="dex-registration-row">
            {dexRowContent}
          </div>
        )}

        {/* P3: Event slot — at most 1 event (promotion > material arrival), max 2 lines (§3.5). */}
        {showPromotionEvent &&
          (hasShopSection ? (
            <button
              ref={discoveryEventBtnRef}
              type="button"
              className="result-event-slot result-event-slot--promotion result-event-slot--action"
              data-testid="result-event-slot"
              aria-haspopup="dialog"
              onClick={openDiscoveryModalFromEvent}
            >
              <span className="result-event-slot__text" data-testid="result-rank-up">
                <span aria-hidden="true">{"\u{1F389}"}</span> {promotedRankLabelJa}に昇格！
                {promotionParts.length > 0 ? ` ${promotionParts.join("・")}` : ""}
              </span>
              <span className="result-event-slot__chevron" aria-hidden="true">
                ›
              </span>
            </button>
          ) : (
            <p className="result-event-slot result-event-slot--promotion" data-testid="result-event-slot" aria-live="polite">
              <span className="result-event-slot__text" data-testid="result-rank-up">
                <span aria-hidden="true">{"\u{1F389}"}</span> {promotedRankLabelJa}に昇格！
              </span>
            </p>
          ))}

        {showMaterialEvent &&
          materialUnlockNotice &&
          (materialEventInteractive ? (
            <button
              type="button"
              className="result-event-slot result-event-slot--material result-event-slot--action material-unlock-notice"
              data-testid="result-event-slot"
              onClick={onOpenShop}
            >
              <span className="result-event-slot__text material-unlock-notice__message">
                <span aria-hidden="true">{"\u{1F9FA}"}</span> 新しい材料が入荷：
                {materialUnlockNotice.namesJa.map((name, i) => (
                  <span key={materialUnlockNotice.ingredientIds[i]} className="material-unlock-notice__name">
                    {name}
                    {i < materialUnlockNotice.namesJa.length - 1 ? "・" : ""}
                  </span>
                ))}
              </span>
              <span className="result-event-slot__chevron" aria-hidden="true">
                ›
              </span>
            </button>
          ) : (
            <div
              className="result-event-slot result-event-slot--material material-unlock-notice"
              data-testid="result-event-slot"
              aria-live="polite"
            >
              <span className="result-event-slot__text material-unlock-notice__message">
                <span aria-hidden="true">{"\u{1F9FA}"}</span> 新しい材料が入荷：
                {materialUnlockNotice.namesJa.map((name, i) => (
                  <span key={materialUnlockNotice.ingredientIds[i]} className="material-unlock-notice__name">
                    {name}
                    {i < materialUnlockNotice.namesJa.length - 1 ? "・" : ""}
                  </span>
                ))}
              </span>
            </div>
          ))}

        {/* P1: Always-visible 4-axis breakdown panel (PR-1 ScoreBreakdownPanel, reused directly). */}
        {totalBreakdown?.bars && totalBreakdown.bars.length > 0 && (
          <ScoreBreakdownPanel
            bars={totalBreakdown.bars}
            notesJa={totalBreakdown.notesJa}
            onOpenDetails={modalSections.length > 0 ? openDiscoveryModalFromDetails : undefined}
            detailsButtonRef={discoveryDetailsBtnRef}
          />
        )}

        {/* The S1 footer reserves its own space beneath the breakdown. */}
        <div className="action-row action-row--column result-panel__actions">
          {hasResearchPrimary && postDiscovery && onResearchNext && (
            <button
              type="button"
              className="cta-button cta-button--primary"
              onClick={() => onResearchNext(postDiscovery.directResearchId)}
            >
              {postDiscovery.labelJa}
            </button>
          )}
          {hasShopPrimary && postDiscovery && onOpenShop && (
            <button type="button" className="cta-button cta-button--primary" onClick={onOpenShop}>
              {postDiscovery.labelJa}
            </button>
          )}
          <button
            type="button"
            className={`cta-button ${hasPrimaryAction ? "cta-button--secondary" : "cta-button--primary"}`}
            onClick={onBackToPizzaSelect}
          >
            {backLabel}
          </button>
        </div>

        {discoveryModalOpen && modalSections.length > 0 && (
          <ScoreBreakdownModal sections={modalSections} onClose={closeDiscoveryModal} />
        )}
      </div>
    );
  }

  // Issue #956 PR-3: S3 (identifiedAwaiting — exact match before stage opens) 1-screen hierarchy.
  // No NEW MENU celebration; shows calm 「判明した！」 heading + O-5 shortened body, ★/score, 1-row chips,
  // ScoreBreakdownPanel + modal (without duplicate total section), and §3.3 / §7.2 2-row CTAs.
  if (identifiedAwaiting && awaitingCopy) {
    const reputationShown = !practice && reputationGain && reputationGain.gained > 0 ? reputationGain : null;
    const promotedRank =
      reputationShown !== null ? promotedRankOf(reputationShown.before, reputationShown.after, rankUpByExpansion) : null;
    const promotedRankLabelJa = promotedRank ? rankLabel(promotedRank) : null;

    const breakdownInput = {
      score,
      sauceScore,
      quantityNoteJa,
      cutEvaluation,
      pitzCredit,
      efficiencyCredit,
      orderCredit,
      reputationGain: practice ? null : reputationGain,
      researchPointGain,
      researchPointNoteJa: RESEARCH_POINTS_COPY.usable,
      stepTimingRows,
      menuEntryBonusPitz,
      discoveryBonusLabelJa: "メニュー開発ボーナス",
      stageOpening: promotedRank ? stageOpening : null,
      menuEntries: promotedRank ? menuEntries : null,
      promotedRankLabelJa,
    };
    const sections = buildResultBreakdownSections(breakdownInput);
    const totalBreakdown = sections.find((s) => s.id === "total") ?? null;
    const modalSections = sections.filter((s) => s.id !== "total");
    const hasShopSection = modalSections.some((s) => s.id === "shop");

    const shownPitz = totalPitz !== null && totalPitz > 0 ? totalPitz : null;
    const hasChips = shownPitz !== null || reputationShown !== null || researchPointGain !== null;

    const promotionParts: string[] = [];
    if (promotedRank && stageOpening) {
      if (stageOpening.newRecipeCount > 0) promotionParts.push(`新メニュー ${stageOpening.newRecipeCount}品`);
      if (stageOpening.materialNamesJa.length > 0) promotionParts.push(`入荷 ${stageOpening.materialNamesJa.length}品`);
      if (stageOpening.enteredRecipeNamesJa.length > 0) promotionParts.push(`メニュー追加 ${stageOpening.enteredRecipeNamesJa.length}品`);
    }
    const showPromotionEvent = promotedRankLabelJa !== null;
    const showMaterialEvent = !showPromotionEvent && materialUnlockNotice !== null;
    const hasEventSlot = showPromotionEvent || showMaterialEvent;
    const showDexPrimary = identifiedAwaiting.firstTime && !!onOpenDex;

    const s3Classes = [
      "result-panel",
      "result-panel--identified",
      hasEventSlot ? "result-panel--identified-has-event" : "",
    ]
      .filter(Boolean)
      .join(" ");

    return (
      <div className={s3Classes}>
        <TechniqueReveal techniqueIds={techniqueReveal} />

        {/* §3.3 #3–#4 & O-5: Calm heading (1 tier smaller than S1 blessing) + shortened 1-line body */}
        <div className="result-identified result-identified--compact" data-testid="result-identified" aria-live="polite">
          <p className="result-identified__title">
            {identifiedAwaiting.firstTime ? "\u{1F50D} " : ""}
            {awaitingCopy.titleJa}
          </p>
          <p className="result-identified__body">{awaitingCopy.bodyJa}</p>
        </div>

        {/* §3.3 #5: ★ + total score (same 1-row treatment as S1) */}
        <div className="result-panel__headline result-panel__headline--discovery">
          <div className="result-panel__stars" role="img" aria-label={`星${score.stars}個 / 5個`}>
            {filledStars}
            <span className="result-panel__stars-empty" aria-hidden="true">
              {emptyStars}
            </span>
          </div>
          <div className="result-panel__score">{Math.round(score.total)}点</div>
        </div>

        {/* §3.3 #6: 1-row chips (+N Pitz only when > 0 / ⭐ 評判 +N / 🔬 研究 +N) */}
        {hasChips && (
          <div className="result-chips" data-testid="result-chips">
            {shownPitz !== null && (
              <p className="result-chip result-chip--pitz" data-testid="result-pitz">
                <strong>+{shownPitz}</strong> Pitz
              </p>
            )}
            {reputationShown && (
              <p className="result-chip result-chip--reputation" data-testid="result-reputation" aria-live="polite">
                <span aria-hidden="true">{"\u{2B50}"}</span> 評判 <strong>+{reputationShown.gained}</strong>
              </p>
            )}
            {researchPointGain && (
              <p className="result-chip result-chip--research" data-testid="result-research-points" aria-live="polite">
                <span aria-hidden="true">{RESEARCH_POINTS_COPY.icon}</span> 研究 <strong>+{researchPointGain.earned}</strong>
              </p>
            )}
          </div>
        )}

        {/* §3.5: Shared event slot (renders only when promotion / material unlock occurred) */}
        {showPromotionEvent &&
          (hasShopSection ? (
            <button
              ref={discoveryEventBtnRef}
              type="button"
              className="result-event-slot result-event-slot--promotion result-event-slot--action"
              data-testid="result-event-slot"
              aria-haspopup="dialog"
              onClick={openDiscoveryModalFromEvent}
            >
              <span className="result-event-slot__text" data-testid="result-rank-up">
                <span aria-hidden="true">{"\u{1F389}"}</span> {promotedRankLabelJa}に昇格！
                {promotionParts.length > 0 ? ` ${promotionParts.join("・")}` : ""}
              </span>
              <span className="result-event-slot__chevron" aria-hidden="true">
                ›
              </span>
            </button>
          ) : (
            <p className="result-event-slot result-event-slot--promotion" data-testid="result-event-slot" aria-live="polite">
              <span className="result-event-slot__text" data-testid="result-rank-up">
                <span aria-hidden="true">{"\u{1F389}"}</span> {promotedRankLabelJa}に昇格！
              </span>
            </p>
          ))}

        {showMaterialEvent &&
          materialUnlockNotice &&
          (onOpenShop ? (
            <button
              type="button"
              className="result-event-slot result-event-slot--material result-event-slot--action material-unlock-notice"
              data-testid="result-event-slot"
              onClick={onOpenShop}
            >
              <span className="result-event-slot__text material-unlock-notice__message">
                <span aria-hidden="true">{"\u{1F9FA}"}</span> 新しい材料が入荷：
                {materialUnlockNotice.namesJa.map((name, i) => (
                  <span key={materialUnlockNotice.ingredientIds[i]} className="material-unlock-notice__name">
                    {name}
                    {i < materialUnlockNotice.namesJa.length - 1 ? "・" : ""}
                  </span>
                ))}
              </span>
              <span className="result-event-slot__chevron" aria-hidden="true">
                ›
              </span>
            </button>
          ) : (
            <div
              className="result-event-slot result-event-slot--material material-unlock-notice"
              data-testid="result-event-slot"
              aria-live="polite"
            >
              <span className="result-event-slot__text material-unlock-notice__message">
                <span aria-hidden="true">{"\u{1F9FA}"}</span> 新しい材料が入荷：
                {materialUnlockNotice.namesJa.map((name, i) => (
                  <span key={materialUnlockNotice.ingredientIds[i]} className="material-unlock-notice__name">
                    {name}
                    {i < materialUnlockNotice.namesJa.length - 1 ? "・" : ""}
                  </span>
                ))}
              </span>
            </div>
          ))}

        {/* §3.3 #7: Always-visible 4-axis breakdown panel (PR-1 ScoreBreakdownPanel) */}
        {totalBreakdown?.bars && totalBreakdown.bars.length > 0 && (
          <ScoreBreakdownPanel
            bars={totalBreakdown.bars}
            notesJa={totalBreakdown.notesJa}
            onOpenDetails={modalSections.length > 0 ? openDiscoveryModalFromDetails : undefined}
            detailsButtonRef={discoveryDetailsBtnRef}
          />
        )}

        {/* §3.3 #8 & §7.2: Primary = 📖 図鑑を見る (1st time) / レシピを選んで作る (2nd+); Secondary = もう一度試す */}
        <div className="action-row action-row--column result-panel__actions">
          {showDexPrimary ? (
            <button type="button" className="cta-button cta-button--primary" onClick={onOpenDex}>
              {"\u{1F4D6}"} 図鑑を見る
            </button>
          ) : (
            <button type="button" className="cta-button cta-button--primary" onClick={onBackToPizzaSelect}>
              {backLabel}
            </button>
          )}
          <button type="button" className="cta-button cta-button--secondary" onClick={onRetrySameRecipe}>
            もう一度試す
          </button>
        </div>

        {discoveryModalOpen && modalSections.length > 0 && (
          <ScoreBreakdownModal sections={modalSections} onClose={closeDiscoveryModal} />
        )}
      </div>
    );
  }

  // Issue #956 (§3.4): ALREADY_DISCOVERED (既知) 1-screen hierarchy aligned with PR-1..PR-3 (S1/S3).
  // Replaces S1 #3 with 「📖 ○○ができた！（メニューにあります）」 (+ optional 🌟 NEW BEST!), places the optional
  // near-miss row at slot #6, unifies numeric gains into 1-row chips, wires always-visible ScoreBreakdownPanel + modal
  // without duplicating 「総合」, and keeps the 2-row bottom CTA bar. Display only: no score or reward recomputation.
  const isKnownResult = freeCookMatch === "ALREADY_DISCOVERED" && !identifiedAwaiting;
  if (isKnownResult) {
    const reputationShown = !practice && reputationGain && reputationGain.gained > 0 ? reputationGain : null;
    const promotedRank =
      reputationShown !== null ? promotedRankOf(reputationShown.before, reputationShown.after, rankUpByExpansion) : null;
    const promotedRankLabelJa = promotedRank ? rankLabel(promotedRank) : null;

    const breakdownInput = {
      score,
      sauceScore,
      quantityNoteJa,
      cutEvaluation,
      pitzCredit,
      efficiencyCredit,
      orderCredit,
      reputationGain: practice ? null : reputationGain,
      researchPointGain,
      researchPointNoteJa: RESEARCH_POINTS_COPY.usable,
      stepTimingRows,
      menuEntryBonusPitz,
      discoveryBonusLabelJa: "メニュー開発ボーナス",
      stageOpening: promotedRank ? stageOpening : null,
      menuEntries: promotedRank ? menuEntries : null,
      promotedRankLabelJa,
    };
    const sections = buildResultBreakdownSections(breakdownInput);
    const totalBreakdown = sections.find((s) => s.id === "total") ?? null;
    const modalSections = sections.filter((s) => s.id !== "total");
    const hasShopSection = modalSections.some((s) => s.id === "shop");

    const hasChips = totalPitz !== null || reputationShown !== null || researchPointGain !== null;

    const promotionParts: string[] = [];
    if (promotedRank && stageOpening) {
      if (stageOpening.newRecipeCount > 0) promotionParts.push(`新メニュー ${stageOpening.newRecipeCount}品`);
      if (stageOpening.materialNamesJa.length > 0) promotionParts.push(`入荷 ${stageOpening.materialNamesJa.length}品`);
      if (stageOpening.enteredRecipeNamesJa.length > 0) promotionParts.push(`メニュー追加 ${stageOpening.enteredRecipeNamesJa.length}品`);
    }
    const showPromotionEvent = promotedRankLabelJa !== null;
    const showMaterialEvent = !showPromotionEvent && materialUnlockNotice !== null;
    const hasEventSlot = showPromotionEvent || showMaterialEvent;
    const hasCompactExtra = hasEventSlot || nearMiss !== null;

    const knownClasses = [
      "result-panel",
      "result-panel--known",
      hasCompactExtra ? "result-panel--known-has-event" : "",
      justGotNewBest ? "result-panel--known-has-best" : "",
    ]
      .filter(Boolean)
      .join(" ");

    return (
      <div className={knownClasses}>
        <TechniqueReveal techniqueIds={techniqueReveal} />

        {/* §3.4 #3: Calm known-recipe heading + optional 🌟 NEW BEST! (replaces S1 blessing) */}
        <div className="result-known-header" data-testid="result-known">
          <p className="free-cook-known" aria-live="polite">
            {"\u{1F4D6}"} {recipeNameJa}ができた！{"（メニューにあります）"}
          </p>
          {justGotNewBest && (
            <p className="discovered-banner discovered-banner--best" aria-live="polite">
              {"\u{1F31F}"} NEW BEST!
            </p>
          )}
        </div>

        {/* §3.4 #4: ★ + total score (same 1-row treatment as S1/S3) */}
        <div className="result-panel__headline result-panel__headline--discovery">
          <div className="result-panel__stars" role="img" aria-label={`星${score.stars}個 / 5個`}>
            {filledStars}
            <span className="result-panel__stars-empty" aria-hidden="true">
              {emptyStars}
            </span>
          </div>
          <div className="result-panel__score">{Math.round(score.total)}点</div>
        </div>

        {/* §3.4 #5: Unified 1-row numeric chips (Pitz -> 評判 -> 研究) */}
        {hasChips && (
          <div className="result-chips" data-testid="result-chips">
            {totalPitz !== null && (
              <p className="result-chip result-chip--pitz" data-testid="result-pitz">
                <strong>+{totalPitz}</strong> Pitz
              </p>
            )}
            {reputationShown && (
              <p className="result-chip result-chip--reputation" data-testid="result-reputation" aria-live="polite">
                <span aria-hidden="true">{"\u{2B50}"}</span> 評判 <strong>+{reputationShown.gained}</strong>
              </p>
            )}
            {researchPointGain && (
              <p className="result-chip result-chip--research" data-testid="result-research-points" aria-live="polite">
                <span aria-hidden="true">{RESEARCH_POINTS_COPY.icon}</span> 研究 <strong>+{researchPointGain.earned}</strong>
              </p>
            )}
          </div>
        )}

        {/* §3.4 #6: Optional d=1 near-miss row (1 compact row at slot #6) */}
        {nearMiss && hintRow(nearMiss, true)}

        {/* §3.5: Shared event slot (renders only when promotion / material unlock occurred) */}
        {showPromotionEvent &&
          (hasShopSection ? (
            <button
              ref={discoveryEventBtnRef}
              type="button"
              className="result-event-slot result-event-slot--promotion result-event-slot--action"
              data-testid="result-event-slot"
              aria-haspopup="dialog"
              onClick={openDiscoveryModalFromEvent}
            >
              <span className="result-event-slot__text" data-testid="result-rank-up">
                <span aria-hidden="true">{"\u{1F389}"}</span> {promotedRankLabelJa}に昇格！
                {promotionParts.length > 0 ? ` ${promotionParts.join("・")}` : ""}
              </span>
              <span className="result-event-slot__chevron" aria-hidden="true">
                ›
              </span>
            </button>
          ) : (
            <p className="result-event-slot result-event-slot--promotion" data-testid="result-event-slot" aria-live="polite">
              <span className="result-event-slot__text" data-testid="result-rank-up">
                <span aria-hidden="true">{"\u{1F389}"}</span> {promotedRankLabelJa}に昇格！
              </span>
            </p>
          ))}

        {showMaterialEvent &&
          materialUnlockNotice &&
          (onOpenShop ? (
            <button
              type="button"
              className="result-event-slot result-event-slot--material result-event-slot--action material-unlock-notice"
              data-testid="result-event-slot"
              onClick={onOpenShop}
            >
              <span className="result-event-slot__text material-unlock-notice__message">
                <span aria-hidden="true">{"\u{1F9FA}"}</span> 新しい材料が入荷：
                {materialUnlockNotice.namesJa.map((name, i) => (
                  <span key={materialUnlockNotice.ingredientIds[i]} className="material-unlock-notice__name">
                    {name}
                    {i < materialUnlockNotice.namesJa.length - 1 ? "・" : ""}
                  </span>
                ))}
              </span>
              <span className="result-event-slot__chevron" aria-hidden="true">
                ›
              </span>
            </button>
          ) : (
            <div
              className="result-event-slot result-event-slot--material material-unlock-notice"
              data-testid="result-event-slot"
              aria-live="polite"
            >
              <span className="result-event-slot__text material-unlock-notice__message">
                <span aria-hidden="true">{"\u{1F9FA}"}</span> 新しい材料が入荷：
                {materialUnlockNotice.namesJa.map((name, i) => (
                  <span key={materialUnlockNotice.ingredientIds[i]} className="material-unlock-notice__name">
                    {name}
                    {i < materialUnlockNotice.namesJa.length - 1 ? "・" : ""}
                  </span>
                ))}
              </span>
            </div>
          ))}

        {/* §6: Always-visible 4-axis breakdown panel (PR-1 ScoreBreakdownPanel) */}
        {totalBreakdown?.bars && totalBreakdown.bars.length > 0 && (
          <ScoreBreakdownPanel
            bars={totalBreakdown.bars}
            notesJa={totalBreakdown.notesJa}
            onOpenDetails={modalSections.length > 0 ? openDiscoveryModalFromDetails : undefined}
            detailsButtonRef={discoveryDetailsBtnRef}
          />
        )}

        {/* 2-row fixed bottom CTA bar (もう一度試す / レシピを選んで作る) */}
        {actions}

        {discoveryModalOpen && modalSections.length > 0 && (
          <ScoreBreakdownModal sections={modalSections} onClose={closeDiscoveryModal} />
        )}
      </div>
    );
  }

  return (
    <div className={`result-panel${isDiscoveryResult ? " result-panel--discovery" : ""}`}>
      <TechniqueReveal techniqueIds={techniqueReveal} />
      {isDiscoveryResult ? (
        <>
          <p className="discovered-banner discovered-banner--new-pizza" aria-live="polite">
            <span className="discovered-banner__stamp">{"NEW MENU!"} {"✨"}</span>{" "}
            <span className="discovered-banner__name">{recipeNameJa}</span>
            {"を新メニューとして開発しました！"}
          </p>
          <div className="dex-registration-row">
            <p className="dex-registration-row__text">
              {"\u{1F4D6}"} ピザ図鑑に登録！
              {dexRegistration && (
                <span className="dex-registration-row__slot">
                  {" "}
                  No.{String(dexRegistration.slot).padStart(2, "0")}（{dexRegistration.chapterTitleJa}{" "}
                  {dexRegistration.discovered}/{dexRegistration.total}）
                </span>
              )}
            </p>
            {postDiscovery?.kind === "RESEARCH_NEXT" && onResearchNext ? (
              <button
                type="button"
                className="dex-registration-row__cta dex-registration-row__cta--primary"
                onClick={() => onResearchNext(postDiscovery.directResearchId)}
              >
                {postDiscovery.labelJa}
              </button>
            ) : postDiscovery?.kind === "SHOP_NEW_MATERIAL" && onOpenShop ? (
              <button type="button" className="dex-registration-row__cta dex-registration-row__cta--primary" onClick={onOpenShop}>
                {postDiscovery.labelJa}
              </button>
            ) : (
              onOpenDex && (
                <button type="button" className="dex-registration-row__cta" onClick={onOpenDex}>
                  {"\u{1F4D6}"} ピザ図鑑を見る
                </button>
              )
            )}
            {/* Phase A (#457, Owner): the Dex stays one tap away when the primary CTA leads elsewhere (研究 / Shop). The
                Dex opens as an overlay over this result, so closing it returns here. The primary CTA is unchanged. */}
            {onOpenDex && primaryLeadsElsewhere && (
              <button type="button" className="dex-registration-row__cta" onClick={onOpenDex}>
                {"\u{1F4D6}"} ピザ図鑑を見る
              </button>
            )}
          </div>
        </>
      ) : (
        <p className="result-panel__heading">{headingJa}</p>
      )}

      <div className={`result-panel__headline${isDiscoveryResult ? " result-panel__headline--inline" : ""}`}>
        <div
          className="result-panel__stars"
          role="img"
          aria-label={`星${score.stars}個 / 5個`}
        >
          {filledStars}
          <span className="result-panel__stars-empty" aria-hidden="true">
            {emptyStars}
          </span>
        </div>
        <div className="result-panel__score">{Math.round(score.total)}点</div>
        {isDiscoveryResult && totalPitz !== null && (
          <p className="result-panel__pitz-inline">
            +{totalPitz} Pitz
            {pitzCredit && pitzCredit.discoveryBonusPitz > 0 && (
              <span className="result-panel__pitz-bonus">
                （{"メニュー開発"} +{pitzCredit.discoveryBonusPitz}）
              </span>
            )}
          </p>
        )}
        {bakeState && !isDiscoveryResult && (
          <BakeBadge bakeState={bakeState} level={bakeLevel5} />
        )}
        {quantityNoteJa && <p className="result-panel__quantity-note">{quantityNoteJa}</p>}
      </div>
      {awaitingCopy && (
        <div className="result-identified" data-testid="result-identified" aria-live="polite">
          <p className="result-identified__title">
            {"\u{1F50D}"} {awaitingCopy.titleJa}
          </p>
          <p className="result-identified__body">{awaitingCopy.bodyJa}</p>
          {identifiedAwaiting?.firstTime && onOpenDex && (
            <button type="button" className="dex-registration-row__cta" onClick={onOpenDex}>
              {"\u{1F4D6}"} ピザ図鑑を見る
            </button>
          )}
        </div>
      )}
      {freeCookMatch === "ALREADY_DISCOVERED" && !identifiedAwaiting && (
        <p className="free-cook-known" aria-live="polite">
          {"\u{1F4D6}"} {recipeNameJa}ができた！{"（メニューにあります）"}
        </p>
      )}
      {freeCookMatch === "ALREADY_DISCOVERED" && nearMiss && hintRow(nearMiss, true)}

      {freeCookMatch !== "NEW_DISCOVERY" && (justDiscovered || justGotNewBest) && (
        <p
          className={`discovered-banner${justGotNewBest ? " discovered-banner--best" : ""}`}
          aria-live="polite"
        >
          {justDiscovered
            ? `✨ ${recipeNameJa}を新メニューとして開発しました！`
            : `\u{1F31F} NEW BEST!`}
        </p>
      )}

      {practice && (
        <div className="result-practice" data-testid="result-practice">
          <p className="result-practice__text">{"\u{1F9D1}\u{200D}\u{1F373}"} 練習なので、Pitz・評判は入りません</p>
          <p className="result-practice__sub">Pitz と評判は「注文を受ける」から入ります</p>
        </div>
      )}

      {!practice && reputationGain && reputationGain.gained > 0 && (
        <div className="result-reputation" data-testid="result-reputation" aria-live="polite">
          <p className="result-reputation__gain">
            {"\u{2B50}"} 評判 <strong>+{reputationGain.gained}</strong>
            <span className="result-reputation__total">
              （{reputationGain.before} → {reputationGain.after}）
            </span>
          </p>
          {/* B案 Phase 2b (Owner 2026-11-26): the owner's title replaces 「第○章」 (../logic/progression/shopRank.ts). 駆け出し is
              a title-only promotion; the materials still open on the chapter floors (the notice below says when). */}
          {promotedRankOf(reputationGain.before, reputationGain.after, rankUpByExpansion) ? (
            <>
              <p className="result-reputation__chapter-up" data-testid="result-rank-up">
                {"\u{1F389}"} {rankLabel(promotedRankOf(reputationGain.before, reputationGain.after, rankUpByExpansion)!)}に昇格しました！
              </p>
              {/* B案 Phase 3b: a promotion that opens a stage lists what it opened (駆け出し opens nothing: one line only). */}
              {stageOpening && (
                <ul className="result-stage-opening" data-testid="result-stage-opening">
                  {(stageOpening.newRecipeCount > 0 || stageOpening.waitingRecipeCount > 0) && (
                    <li className="result-stage-opening__item" data-stage-opening="recipes">
                      {"\u{1F355}"} 新しいメニューを開発できるようになった：<strong>{stageOpening.newRecipeCount}品</strong>
                      {/* Owner 2026-11-27: the recipes still waiting for a material are counted apart, with when it arrives. */}
                      {stageOpening.waitingRecipeCount > 0 && (
                        <span className="result-stage-opening__waiting" data-stage-opening="waiting">
                          ／あと<strong>{stageOpening.waitingRecipeCount}品</strong>は材料の入荷待ち
                          {stageOpening.waitingArrivalReputations.length > 0 &&
                            `（評判${stageOpening.waitingArrivalReputations.join("・")}で入荷）`}
                        </span>
                      )}
                    </li>
                  )}
                  {stageOpening.materialNamesJa.length > 0 && (
                    <li className="result-stage-opening__item" data-stage-opening="materials">
                      {"\u{1F9FA}"} 新しい材料が入荷：
                      {stageOpening.materialNamesJa.map((name, i) => (
                        <span key={name} className="material-unlock-notice__name">
                          {name}
                          {i < stageOpening.materialNamesJa.length - 1 ? "・" : ""}
                        </span>
                      ))}
                    </li>
                  )}
                  {stageOpening.enteredRecipeNamesJa.length > 0 && (
                    <li className="result-stage-opening__item" data-stage-opening="entered">
                      {"\u{1F4CB}"} お店が大きくなって、メニューに追加：{stageOpening.enteredRecipeNamesJa.join("・")}
                      {menuEntries && (
                        <span className="result-stage-opening__bonus">
                          （メニュー開発ボーナス +{menuEntries.bonusPitz} Pitz・評判 +{menuEntries.reputation}）
                        </span>
                      )}
                    </li>
                  )}
                </ul>
              )}
            </>
          ) : (
            nextRankAbove(reputationGain.after) !== null && (
              <p className="result-reputation__next">
                次のランクまで あと {nextRankAbove(reputationGain.after)!.floor - reputationGain.after}
              </p>
            )
          )}
        </div>
      )}

      {/* 注文ボード: the order's condition, met or not (bonus type: the base reward is paid either way). */}
      {orderCredit?.condition && (
        <p
          className={`result-order-condition result-order-condition--${orderCredit.conditionMet ? "met" : "missed"}`}
          data-testid="result-order-condition"
          data-condition-met={orderCredit.conditionMet ? "true" : "false"}
        >
          {"\u{1F3AF}"} 条件「{orderConditionLabelJa(orderCredit.condition)}」
          {orderCredit.conditionMet ? (
            <>
              ：<strong>達成！</strong> +{orderCredit.conditionBonusPitz} Pitz・評判 +{orderCredit.conditionReputation}
            </>
          ) : (
            <>：未達（基本報酬は入りました）</>
          )}
        </p>
      )}

      {researchPointGain && <ResearchPointsResultLine gain={researchPointGain} />}

      {/* B案 Phase 3b: when a stage opened, the promotion banner above already lists the materials; only the Shop CTA stays. */}
      {materialUnlockNotice && stageOpening && stageOpening.materialNamesJa.length > 0 && onOpenShop && (
        <div className="material-unlock-notice material-unlock-notice--cta-only">
          <button type="button" className="material-unlock-notice__cta" onClick={onOpenShop}>
            {"\u{1F6D2}"} お店へ
          </button>
        </div>
      )}
      {materialUnlockNotice && !(stageOpening && stageOpening.materialNamesJa.length > 0) && (
        <div className="material-unlock-notice" aria-live="polite">
          {/* Each name is its own non-breaking run, so lines break only between names. The "・"
              separator ends the *previous* run: a line may break after "・" but never before it
              (UAX #14), so a leading separator would glue every name into one unbreakable run. */}
          <p className="material-unlock-notice__message">
            {MATERIAL_UNLOCK_NOTICE_LEAD_JA}
            {materialUnlockNotice.namesJa.map((name, i) => (
              <span key={materialUnlockNotice.ingredientIds[i]} className="material-unlock-notice__name">
                {name}
                {i < materialUnlockNotice.namesJa.length - 1 ? "・" : ""}
              </span>
            ))}
          </p>
          {/* #358 OD-358-4: when the discovery's primary CTA already opens the Shop (「新しい食材を見る」), the notice is
              a message only -- one Shop CTA, not two with the same destination. */}
          {onOpenShop && !(isDiscoveryResult && postDiscovery?.kind === "SHOP_NEW_MATERIAL") && (
            <button type="button" className="material-unlock-notice__cta" onClick={onOpenShop}>
              {"\u{1F6D2}"} お店へ
            </button>
          )}
        </div>
      )}

      {/* Gameplay UX PR-D (RESULT 1-Screen 2.0, Fresh Audit §6): the Pitz breakdown `<dl>` used
          to render unconditionally expanded -- real Chromium measurement found it RESULT's own
          largest single always-visible content block (~156px). Tier 1 keeps only the headline
          number (already the player's main payoff for this card); the itemized breakdown moves
          into a native `<details>`, mirroring the exact convention `.result-panel__details`/
          `.cut-evaluation-summary` already use elsewhere on this same screen. No reward
          calculation touched -- display only. */}
      {pitzCredit && (
        <div className="pitz-credit-summary">
          {/* W1-d: on a discovery result the total already sits on the ★ line above; only the
              breakdown stays here. */}
          {!isDiscoveryResult && (
            <p className="pitz-credit-summary__headline">
              今回の獲得 <strong>+{totalPitz} Pitz</strong>
            </p>
          )}
          <details className="pitz-credit-summary__breakdown">
            <summary className="pitz-credit-summary__breakdown-summary">内訳を見る</summary>
            <dl className="pitz-credit-summary__details">
              <div className="pitz-credit-summary__row">
                <dt>基本報酬</dt>
                <dd>{pitzCredit.baseReward} Pitz</dd>
              </div>
              <div className="pitz-credit-summary__row">
                <dt>出来栄え倍率</dt>
                <dd>×{pitzCredit.multiplier.toFixed(2)}</dd>
              </div>
              {/* Gameplay UX PR-C (Timing Transparency): 調理時間/手際 used to be duplicated here
                  and in the new `.cooking-timing-summary` block below -- moved out entirely (this
                  breakdown now only covers Pitz math) to avoid showing the same two facts twice
                  on one screen. 手際ボーナス (a Pitz amount, not a timing fact) stays here. */}
              {pitzCredit.discoveryBonusPitz > 0 && (
                <div className="pitz-credit-summary__row">
                  <dt>{"メニュー開発ボーナス"}</dt>
                  <dd>+{pitzCredit.discoveryBonusPitz} Pitz</dd>
                </div>
              )}
              {menuEntryBonusPitz > 0 && (
                <div className="pitz-credit-summary__row">
                  <dt>メニュー入りボーナス</dt>
                  <dd>+{menuEntryBonusPitz} Pitz</dd>
                </div>
              )}
              {orderCredit && orderCredit.stageBonusPitz > 0 && (
                <div className="pitz-credit-summary__row" data-testid="pitz-row-stage">
                  <dt>
                    {orderStageBonusLabelJa(orderCredit.recipeStage, orderCredit.stageMultiplier)}
                  </dt>
                  <dd>+{orderCredit.stageBonusPitz} Pitz</dd>
                </div>
              )}
              {efficiencyCredit && efficiencyCredit.bonusPitz > 0 && (
                <div className="pitz-credit-summary__row">
                  <dt>手際ボーナス</dt>
                  <dd>+{efficiencyCredit.bonusPitz} Pitz</dd>
                </div>
              )}
              {efficiencyCredit?.replacedByTimeCondition && (
                <div className="pitz-credit-summary__row" data-testid="pitz-row-efficiency-replaced">
                  <dt>手際ボーナス</dt>
                  <dd>時間条件に置き換え</dd>
                </div>
              )}
              {orderCredit?.condition && (
                <div className="pitz-credit-summary__row" data-testid="pitz-row-condition">
                  <dt>条件ボーナス（{orderCredit.conditionMet ? "達成" : "未達"}）</dt>
                  <dd>+{orderCredit.conditionBonusPitz} Pitz</dd>
                </div>
              )}
              <div className="pitz-credit-summary__row">
                <dt>所持Pitz</dt>
                <dd>
                  {pitzCredit.balanceBefore} {"→"}{" "}
                  {pitzCredit.balanceAfter + (efficiencyCredit?.bonusPitz ?? 0) + menuEntryBonusPitz + orderBonusPitz}
                </dd>
              </div>
            </dl>
          </details>
          {pitzCredit.earnedPitz === 0 && (
            <p className="pitz-credit-summary__zero-note">
              出来栄えが基準に届かず、今回はPitzを獲得できませんでした。
            </p>
          )}
        </div>
      )}

      {/* Visual Polish 2.0C P1-5 Option B (Fresh Audit §10): collapsed behind native <details>,
          mirroring `.result-panel__details` below -- previously rendered unconditionally
          expanded, the single largest content-driven contributor to RESULT's primary CTA
          sitting below the fold on every CUT round (Fresh Audit §5). The headline (score) stays
          on the always-visible <summary> so the player's main payoff number needs no tap;
          slices/disclaimer/per-metric breakdown move into the collapsed body. No score/CUT
          calculation touched -- display only. */}
      {cutEvaluation && (
        <details className="cut-evaluation-summary">
          <summary className="cut-evaluation-summary__summary">
            {"✂️"} カット <strong>{Math.round(cutEvaluation.cutScore)}点</strong>
          </summary>
          <div className="cut-evaluation-summary__content">
            <p className="cut-evaluation-summary__slices">
              {cutEvaluation.actualPieceCount}等分
              {cutEvaluation.actualPieceCount !== cutEvaluation.requestedSliceCount
                ? `（目標 ${cutEvaluation.requestedSliceCount}等分）`
                : ""}
            </p>
            {/* Pizza Cutting 1.0 Phase 4A (Phase 4 Fresh Audit §11): a one-line disclaimer so a
                high CUT score sitting next to a lower overall score (e.g. "カット100点" beside
                "総合59点") never reads as a bug -- CUT is still its own standalone evaluation
                (design doc §14 Option D), not yet folded into `score.total`. Copy-only, no
                score/star/weight change. */}
            <p className="cut-evaluation-summary__note">※総合スコアとは別の評価です</p>
            <dl className="cut-evaluation-summary__details">
              <div className="cut-evaluation-summary__row">
                <dt>均等さ</dt>
                <dd>{Math.round(cutEvaluation.uniformity * 100)}</dd>
              </div>
              <div className="cut-evaluation-summary__row">
                <dt>中心</dt>
                <dd>{Math.round(cutEvaluation.centerAccuracy * 100)}</dd>
              </div>
              <div className="cut-evaluation-summary__row">
                <dt>切り分け</dt>
                <dd>{Math.round(cutEvaluation.completeness * 100)}</dd>
              </div>
            </dl>
          </div>
        </details>
      )}

      {/* Gameplay UX PR-C (Timing Transparency, Fresh Audit §5/§6): a short, low-emphasis
          headline (no countdown/alarm styling, per the task's own anti-speed-pressure
          instruction), mirroring the exact single-`<summary>`-line CUT/Pitz `<details>`
          convention above (the headline itself *is* the summary, not a separate line above a
          nested `<details>` -- RESULT 1-Screen 2.0's fixed vertical budget has no room for a
          second header line here). `efficiencyCredit`/`stepTimingRows` are both `null`/empty for
          a Mission round, which never renders this component at all -- FREE-only by
          construction, not a new gate. No new target/threshold number invented here -- only
          already-measured elapsed time (`cookingTiming.ts`'s own `completedMs`/
          `perStepElapsedMs`) and the pre-existing 手際 tier label. `stepTimingRows` is empty only
          in a defensive/test scenario (a real FREE round with a finalized `efficiencyCredit` --
          i.e. PREPARE fully completed -- always has at least one finalized step); that case
          renders a plain, non-interactive line instead of an emptily-expandable `<details>`. */}
      {efficiencyCredit &&
        (stepTimingRows.length > 0 ? (
          <details className="cooking-timing-summary">
            <summary className="cooking-timing-summary__summary">
              {"⏱️"} 調理時間 <strong>{formatCookingTime(efficiencyCredit.cookingTimeMs)}</strong>
              <span className="cooking-timing-summary__tier">
                （手際: {EFFICIENCY_TIER_LABEL_JA[efficiencyCredit.tier]}）
              </span>
            </summary>
            <dl className="cooking-timing-summary__details">
              {stepTimingRows.map((row) => (
                <div key={row.step} className="cooking-timing-summary__row">
                  <dt>{STEP_LABEL[row.step]}</dt>
                  <dd>{formatCookingTime(row.elapsedMs)}</dd>
                </div>
              ))}
            </dl>
            {/* Audit §8: CUT time is measured per-step but deliberately excluded from the
                whole-round `調理時間` total (cookingTiming.ts's own `completedMs` finalizes at
                START_BAKE, never re-touched for CUT) -- this note prevents the CUT row here from
                being misread as already summed into the headline above. Only rendered when a
                CUT row is actually present (a round with no CUT step never has one at all). */}
            {stepTimingRows.some((row) => row.step === "CUT") && (
              <p className="cooking-timing-summary__note">
                ※「調理時間」にカットの時間は含みません
              </p>
            )}
          </details>
        ) : (
          <p className="cooking-timing-summary cooking-timing-summary--flat">
            {"⏱️"} 調理時間 <strong>{formatCookingTime(efficiencyCredit.cookingTimeMs)}</strong>
            <span className="cooking-timing-summary__tier">
              （手際: {EFFICIENCY_TIER_LABEL_JA[efficiencyCredit.tier]}）
            </span>
          </p>
        ))}

      <details className="result-panel__details">
        <summary className="result-panel__details-summary">くわしいスコアを見る</summary>
        <div className="result-panel__bars">
          {sauceScore !== null && (
            <div className="score-bar">
              <span className="score-bar__label">ソース</span>
              <div className="score-bar__track">
                <div className="score-bar__fill" style={{ width: `${Math.round(sauceScore)}%` }} />
              </div>
              <span className="score-bar__value">{Math.round(sauceScore)}</span>
            </div>
          )}
          {FEEDBACK_ROWS.map((row) => (
            <div key={row.key} className="score-bar">
              <span className="score-bar__label">{row.label}</span>
              <div className="score-bar__track">
                <div
                  className="score-bar__fill"
                  style={{ width: `${Math.round(row.value(score))}%` }}
                />
              </div>
              <span className="score-bar__value">{Math.round(row.value(score))}</span>
            </div>
          ))}
        </div>
      </details>

      {/* #358 OD-358-2/3: a NEW PIZZA result is "discovered -> next": no 「もう一度試す」 / 「レシピを選んで作る」 here
          (the primary CTA above leads on; Pizza Select / HOME / Dex stay reachable from their own entries). */}
      {!isDiscoveryResult && actions}
    </div>
  );
}

/** Contract 2.1 §3: the one fixed explanation when 4+ unknown toppings were used (no individual topping row then). */
export const RESEARCH_TOPPING_CAP_COPY = "トッピングは一度に3種類まで調べられるよ";

const RESEARCH_ROW_CATEGORIES: readonly { category: ResearchResultCategory; labelJa: string }[] = [
  { category: "sauce", labelJa: "ソース" },
  { category: "cheese", labelJa: "チーズ" },
  { category: "topping", labelJa: "トッピング" },
];

/**
 * Contract 2.1 S5: 「今回の試作結果」. Category groups (ソース / チーズ / トッピング), one compact chip per disclosed
 * judgment: the ingredient name + ○ (a member of the researched pizza) or × (not a member). A category without a row is
 * not rendered at all, and nothing says "なし" / counts / totals / a verdict on the whole pizza. The same markup for every
 * original outcome. The symbol, not the colour, carries the meaning; the accessible name states it in words.
 */
/** True when `ResearchRowsPanel` will draw at least one ○× chip (a topping-cap note alone is not a ○× result). */
function researchRowsHaveChips(rows: readonly ResearchResultRow[]): boolean {
  return rows.some((r) => RESEARCH_ROW_CATEGORIES.some((g) => g.category === r.category) && !!getIngredient(r.ingredientId)?.nameJa);
}

function ResearchRowsPanel({
  rows,
  toppingOverCap,
  embedded = false,
}: {
  rows: readonly ResearchResultRow[];
  toppingOverCap: boolean;
  embedded?: boolean;
}) {
  const groups = RESEARCH_ROW_CATEGORIES.map((g) => ({ ...g, rows: rows.filter((r) => r.category === g.category) }));
  const hasRows = groups.some((g) => g.rows.length > 0);
  if (!hasRows && !toppingOverCap) return null;
  const inner = (
    <>
      {!embedded && <p className="research-rows__heading">{"\u{1F9EA}"} 今回の試作結果</p>}
      {groups.map((g) => {
        const showCap = g.category === "topping" && toppingOverCap;
        if (g.rows.length === 0 && !showCap) return null;
        return (
          <div key={g.category} className="research-rows__group" data-research-category={g.category}>
            <span className="research-rows__category">{g.labelJa}</span>
            {showCap ? (
              <p className="research-rows__note">{RESEARCH_TOPPING_CAP_COPY}</p>
            ) : (
              <ul className="research-rows__chips">
                {g.rows.map((row) => {
                  const name = getIngredient(row.ingredientId)?.nameJa;
                  if (!name) return null;
                  const positive = row.verdict === "POSITIVE";
                  return (
                    <li
                      key={row.ingredientId}
                      className={`research-rows__chip research-rows__chip--${positive ? "positive" : "negative"}`}
                      aria-label={`${name}、研究中ピザの材料${positive ? "" : "ではない"}`}
                    >
                      <span aria-hidden="true">{name}</span>
                      <span className="research-rows__mark" aria-hidden="true">
                        {positive ? "○" : "×"}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        );
      })}
    </>
  );
  if (embedded) {
    return (
      <div className="research-rows research-rows--embedded" data-testid="research-rows" aria-label="今回の試作結果">
        {inner}
      </div>
    );
  }
  return (
    <section className="research-rows" data-testid="research-rows" aria-label="今回の試作結果">
      {inner}
    </section>
  );
}
