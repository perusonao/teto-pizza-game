import { getIngredient } from "../data/ingredients";
import { getRecipe, type RecipeId } from "../data/recipes";
import type { ShopProgressState } from "../logic/progression/shopProgress";
import { stageTitle } from "../logic/progression/shopStageView";
import type { QualityStars } from "../logic/scoring";
import type { CompletionFailureReason } from "../logic/completionGate";
import { dinnerMissionUnlock, resolveDinnerTargets, type DinnerMenuMembership, type DinnerMissionDefinition } from "../mission/dinner/dinnerMission";
import type { DinnerAttemptView } from "../mission/dinner/dinnerResultDetection";
import { dinnerStartBlock, remainingTargetIds, type DinnerRunState, type DinnerStartInputs } from "../mission/dinner/dinnerRun";
import type { DexState } from "./dex";
import { recipeSetTightStock } from "./recipeSetFeasibility";
import { buildRecipeChapters, type RecipeChapter, chapterProgress, menuCountableDex } from "./recipeChapters";
import { t } from "../i18n";

/**
 * Dinner Mission DM-3 (Issue #242, ported from PR #243) / DM-3R-2 (Issue #250): pure view models
 * for the Dinner screens. Everything the UI shows is derived here from the DM-1 / DM-3R-1
 * authorities -- the screens never re-decide unlock, readiness, run state or a pizza's result.
 */

/**
 * The run duration a START may use (OD-DM3-1): the mission's own time limit when it has one
 * (none until DM-5), else a `?dinnerDuration=<seconds>` override -- which the caller passes only
 * in DEV / Preview builds (`overrideSearch` is `""` in production). `null` = START unavailable.
 */
export function resolveDinnerDurationMs(mission: DinnerMissionDefinition, overrideSearch: string): number | null {
  if (mission.timeLimit.seconds !== null) return mission.timeLimit.seconds * 1000;
  if (!overrideSearch) return null;
  const seconds = Number(new URLSearchParams(overrideSearch).get("dinnerDuration"));
  if (!Number.isFinite(seconds) || seconds <= 0) return null;
  // Validate the converted value too: `0.0001` rounds to 0 ms and `1e306` overflows to Infinity,
  // and `startDinnerRun` would reject either after START had already been offered.
  const ms = Math.round(seconds * 1000);
  return Number.isFinite(ms) && ms > 0 ? ms : null;
}

/**
 * DM-3R-2: the explicit, Preview-only stand-in for the quality gate S (OD-R2). NOT a balance value:
 * S is DM-5's decision, every shipped mission keeps `quality.minimumStars: null`, and production
 * never reads this (the caller passes `previewAllowed: false`). It only lets DEV / Preview builds
 * run the loop for Human Verification; `?dinnerMinStars=<1..5>` overrides it there.
 */
export const DINNER_PREVIEW_MINIMUM_STARS_PLACEHOLDER: QualityStars = 3;

/**
 * The quality gate S a START may use: the mission's own value once DM-5 sets one; otherwise, in
 * DEV / Preview only, the `?dinnerMinStars` override or the explicit placeholder above. `null` =
 * START unavailable (production today).
 */
export function resolveDinnerMinimumStars(
  mission: DinnerMissionDefinition,
  overrideSearch: string,
  previewAllowed: boolean,
): QualityStars | null {
  if (mission.quality.minimumStars !== null) return mission.quality.minimumStars;
  if (!previewAllowed) return null;
  const raw = new URLSearchParams(overrideSearch).get("dinnerMinStars");
  if (raw === null) return DINNER_PREVIEW_MINIMUM_STARS_PLACEHOLDER;
  const value = Number(raw);
  return Number.isInteger(value) && value >= 1 && value <= 5 ? (value as QualityStars) : null;
}

/** `m:ss` (or `mm:ss`), rounded up to the whole second like the Lunch Rush HUD; never negative. */
export function formatDinnerClock(ms: number): string {
  const total = Math.max(0, Math.ceil((Number.isFinite(ms) ? ms : 0) / 1000));
  const minutes = Math.floor(total / 60);
  return `${String(minutes).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

export interface DinnerTargetView {
  recipeId: string;
  nameJa: string;
}

/**
 * One Mission Select card. A locked card carries NO target identity at all -- no ids, names or
 * images of any target, discovered or not -- only the counts ("あと N 種類"). Targets are listed
 * only once the mission is unlocked (every target discovered, so nothing is secret any more).
 */
export type DinnerMissionCardView =
  | { missionId: string; titleJa: string; totalTargets: number; unlocked: false; undiscoveredCount: number }
  | { missionId: string; titleJa: string; totalTargets: number; unlocked: true; targets: DinnerTargetView[] };

function targetView(recipeId: string): DinnerTargetView {
  return { recipeId, nameJa: getRecipe(recipeId as RecipeId)?.nameJa ?? recipeId };
}

export function dinnerMissionCardView(
  mission: DinnerMissionDefinition,
  dex: DexState,
  isOnMenu?: DinnerMenuMembership,
): DinnerMissionCardView {
  const unlock = dinnerMissionUnlock(mission, dex, isOnMenu);
  const base = { missionId: mission.missionId, titleJa: mission.display.titleJa, totalTargets: unlock.totalTargets };
  if (!unlock.unlocked) return { ...base, unlocked: false, undiscoveredCount: unlock.undiscoveredCount };
  return { ...base, unlocked: true, targets: mission.targetRecipeIds.map(targetView) };
}

/**
 * Issue #982: per-mission unlock progress for a locked card, derived solely from the card's
 * privacy-safe counts (`totalTargets`, `undiscoveredCount`). Because `dinnerMissionCardView`
 * computes `undiscoveredCount` via `dinnerMissionUnlock` (`isOnMenu` in shop mode, `isDiscovered`
 * in legacy), `completedTargets + remainingTargets === totalTargets` always holds and matches the
 * real unlock condition without carrying any target recipe id or name.
 */
export interface DinnerLockedCardProgressView {
  completedTargets: number;
  totalTargets: number;
  remainingTargets: number;
}

export function dinnerLockedCardProgress(
  card: Extract<DinnerMissionCardView, { unlocked: false }>,
): DinnerLockedCardProgressView {
  const remainingTargets = Math.max(0, Math.min(card.totalTargets, card.undiscoveredCount));
  return {
    completedTargets: card.totalTargets - remainingTargets,
    totalTargets: card.totalTargets,
    remainingTargets,
  };
}

/**
 * Issue #965: goal / menu-development progress summary shown below locked Special Order cards.
 * Purely derived from the stage's menu-development counts (same authority as the Dex) and the
 * already privacy-safe locked cards -- carries no target recipe id, name or description.
 */
export interface DinnerLockedProgressView {
  /** Stage / chapter label (e.g. "見習い"). */
  stageTitleJa: string;
  /** Developed recipes in that stage. */
  developedCount: number;
  /** Total recipes in that stage (shop: 12). */
  stageTotal: number;
  /** Remaining undeveloped recipes in that stage (>= 0). */
  stageRemaining: number;
  /** Clamped 0..100 integer percentage for the progress bar. */
  progressPercent: number;
  /** Closest locked mission (fewest remaining targets; preserves card order on ties). */
  nextUnlock: {
    missionId: string;
    titleJa: string;
    totalTargets: number;
    undiscoveredCount: number;
  };
}

export function dinnerLockedProgressView(
  cards: readonly DinnerMissionCardView[],
  dex: DexState,
  shop?: ShopProgressState,
  isOnMenu?: DinnerMenuMembership,
): DinnerLockedProgressView | null {
  let closest: Extract<DinnerMissionCardView, { unlocked: false }> | null = null;
  for (const card of cards) {
    if (card.unlocked) continue;
    if (closest === null || card.undiscoveredCount < closest.undiscoveredCount) {
      closest = card;
    }
  }
  if (!closest) return null;

  const chapters = buildRecipeChapters();
  if (chapters.length === 0) return null;
  const countDex = menuCountableDex(dex, shop);
  // The cards above count what is ON the menu (a new shop's first recipe is on it before any Dex entry), so the stage panel counts the
  // same way -- otherwise a card reads 1/4 while the panel says 0 / 12 for one and the same menu.
  const progressOf = (chapter: RecipeChapter) =>
    isOnMenu
      ? { discovered: chapter.recipes.filter((r) => isOnMenu(r.id)).length, total: chapter.recipes.length }
      : chapterProgress(chapter, countDex);
  // Focus on the first stage/chapter that still has undeveloped menus (in shop mode all DM-A / DM-B targets sit in stage 1 見習い).
  const targetChapter =
    chapters.find((ch) => {
      const p = progressOf(ch);
      return p.discovered < p.total;
    }) ?? chapters[0];
  const progress = progressOf(targetChapter);
  const stageRemaining = Math.max(0, progress.total - progress.discovered);
  const progressPercent = progress.total > 0 ? Math.min(100, Math.round((progress.discovered / progress.total) * 100)) : 0;

  return {
    stageTitleJa: stageTitle(targetChapter.chapter),
    developedCount: progress.discovered,
    stageTotal: progress.total,
    stageRemaining,
    progressPercent,
    nextUnlock: {
      missionId: closest.missionId,
      titleJa: closest.titleJa,
      totalTargets: closest.totalTargets,
      undiscoveredCount: closest.undiscoveredCount,
    },
  };
}

export interface DinnerShortageView {
  ingredientId: string;
  nameJa: string;
  need: number;
  have: number;
}

/** START readiness for an unlocked mission (DM-1 aggregate feasibility + the duration and quality
 *  gate rules). `NOT_TUNED` = the time limit or S is still undecided (DM-5). */
export type DinnerReadinessView =
  | { kind: "READY"; durationMs: number; minimumStars: QualityStars }
  | { kind: "SHORTAGE"; shortages: DinnerShortageView[] }
  | { kind: "NOT_TUNED" }
  | { kind: "UNAVAILABLE" };

export function dinnerReadiness(
  mission: DinnerMissionDefinition,
  inputs: DinnerStartInputs,
  durationMs: number | null,
  minimumStars: QualityStars | null,
): DinnerReadinessView {
  const block = dinnerStartBlock(mission, inputs);
  if (block?.reason === "INSUFFICIENT_STOCK") {
    return {
      kind: "SHORTAGE",
      shortages: block.shortages.map((s) => ({
        ingredientId: s.ingredientId,
        nameJa: getIngredient(s.ingredientId)?.nameJa ?? s.ingredientId,
        need: s.need,
        have: s.have,
      })),
    };
  }
  if (block) return { kind: "UNAVAILABLE" };
  if (durationMs === null || minimumStars === null) return { kind: "NOT_TUNED" };
  return { kind: "READY", durationMs, minimumStars };
}

/**
 * Issue #1458: finite ingredients with zero spare stock (`have === need`) for an unlocked mission.
 * Returns empty when the mission is locked or already has a hard shortage (never leaks locked targets).
 */
export function dinnerTightStock(
  mission: DinnerMissionDefinition,
  inputs: DinnerStartInputs,
): DinnerShortageView[] {
  if (dinnerStartBlock(mission, inputs) !== null) return [];
  const targets = resolveDinnerTargets(mission);
  if (!targets) return [];
  return recipeSetTightStock(targets, inputs).map((s) => ({
    ingredientId: s.ingredientId,
    nameJa: getIngredient(s.ingredientId)?.nameJa ?? s.ingredientId,
    need: s.need,
    have: s.have,
  }));
}

/**
 * DM-3R-2: the compact target row, in definition order -- every target is a mission target and
 * therefore discovered (the unlock rule), so its name may show. `completed` marks ✓. Nothing in a
 * row is "selected": tapping one only opens its reference (OD-R7), and no row state reaches the
 * result detection.
 */
export function dinnerTargetRowItems(run: DinnerRunState): (DinnerTargetView & { completed: boolean })[] {
  const remaining = new Set(remainingTargetIds(run));
  return run.targetRecipeIds.map((id) => ({ ...targetView(id), completed: !remaining.has(id) }));
}

/** How a result reads: the headline, one supporting line, and whether it was progress. */
export interface DinnerAttemptCopy {
  tone: "success" | "neutral" | "fail";
  titleJa: string;
  lineJa: string;
  /** OD-DUI-5a: 「あと★N」 for a QUALITY_FAIL below the injected S; absent otherwise. */
  gapJa?: string;
}

/**
 * OD-DUI-5a: how many ★ a QUALITY_FAIL was short of the run's injected `minimumStars` (the view
 * carries both, from Stage B). Null for every other result, and for a gap of 0 or less -- which a
 * BELOW_MINIMUM_STARS result cannot have, so this is only a guard. No production S is defined here.
 */
export function dinnerStarGap(view: DinnerAttemptView): number | null {
  if (view.category !== "QUALITY_FAIL" || view.failure.kind !== "BELOW_MINIMUM_STARS") return null;
  const gap = view.failure.minimumStars - view.failure.stars;
  return gap > 0 ? gap : null;
}

/**
 * OD-DUI-3a: the 「最後のピザ」 line of the CLEAR / INFEASIBLE overlay -- the pizza itself, never a
 * headline. A named result shows its (discovered, view-authorised) name, with ★N when the result
 * has one; a result with no identity uses a privacy-safe fallback (OD-R4: no recipe name).
 */
export function dinnerLastPizzaLabel(view: DinnerAttemptView): string {
  switch (view.category) {
    case "TARGET_PASS":
      return `${view.nameJa} ★${view.stars}`;
    case "QUALITY_FAIL":
      return view.failure.kind === "BELOW_MINIMUM_STARS" ? `${view.nameJa} ★${view.failure.stars}` : view.nameJa;
    case "DUPLICATE_TARGET":
    case "NON_TARGET":
      return view.nameJa;
    case "ORIGINAL":
      return t("dinner.label.original");
    case "INVALID_PIZZA":
      return view.reason === "UNDERBAKED"
        ? t("dinner.label.underbaked")
        : view.reason === "OVERBAKED"
          ? t("dinner.label.burnt")
          : t("dinner.label.failed");
  }
}

function ingredientNameJa(id: string | undefined): string {
  return (id && getIngredient(id)?.nameJa) || t("dinner.label.ingredients");
}

/**
 * Issue #1207: one line per Completion Gate reason, so the player is told what actually failed. Before, every reason other than
 * the amount / sauce ones fell through to 「◯◯が入っていません」 -- which told a player who had added an ingredient the recipe does
 * not use (UNEXPECTED_INGREDIENT) that it was *missing*. Exhaustive on purpose: a new reason is a compile error here.
 */
function gateFailureDetailJa(reason: CompletionFailureReason, ingredientId: string | undefined): string {
  const name = ingredientNameJa(ingredientId);
  switch (reason) {
    case "MISSING_REQUIRED_INGREDIENT":
      return t("dinner.attempt.missing", { name });
    case "INSUFFICIENT_REQUIRED_AMOUNT":
      return t("dinner.attempt.insufficientAmount", { name });
    case "INSUFFICIENT_SAUCE":
      return t("dinner.attempt.insufficientSauce", { name });
    case "UNEXPECTED_INGREDIENT":
      return t("dinner.attempt.unexpected", { name });
    case "UNDERSEARED":
      return t("dinner.attempt.underseared", { name });
    case "OVERSEARED":
      return t("dinner.attempt.overseared", { name });
    case "UNDERBAKED":
      return t("dinner.attempt.gateUnderbaked");
    case "OVERBAKED":
      return t("dinner.attempt.gateOverbaked");
    default: {
      const exhaustive: never = reason;
      return exhaustive;
    }
  }
}

/**
 * DM-3R-2: the player-facing wording of one result, from the presentation-safe view only
 * (`dinnerAttemptView`) -- so an anonymous ORIGINAL can never be worded with a name, reason or
 * near miss. Tone follows the existing result copy (short, encouraging, no blame).
 */
export function dinnerAttemptCopy(view: DinnerAttemptView): DinnerAttemptCopy {
  switch (view.category) {
    case "TARGET_PASS":
      return { tone: "success", titleJa: t("dinner.attempt.passTitle", { nameJa: view.nameJa }), lineJa: t("dinner.attempt.passLine", { stars: view.stars }) };
    case "QUALITY_FAIL": {
      const f = view.failure;
      if (f.kind === "BELOW_MINIMUM_STARS") {
        const gap = dinnerStarGap(view);
        return {
          tone: "fail",
          titleJa: t("dinner.attempt.carefulTitle"),
          lineJa: t("dinner.attempt.qualityLine", { nameJa: view.nameJa, stars: f.stars, minimumStars: f.minimumStars }),
          ...(gap !== null ? { gapJa: t("dinner.attempt.gap", { gap }) } : {}),
        };
      }
      return { tone: "fail", titleJa: t("dinner.attempt.carefulTitle"), lineJa: `${view.nameJa}：${gateFailureDetailJa(f.reason, f.ingredientId)}` };
    }
    case "DUPLICATE_TARGET":
      return { tone: "neutral", titleJa: t("dinner.attempt.duplicateTitle"), lineJa: t("dinner.attempt.duplicateLine", { nameJa: view.nameJa }) };
    case "NON_TARGET":
      return { tone: "neutral", titleJa: t("dinner.attempt.nonTargetTitle", { nameJa: view.nameJa }), lineJa: t("dinner.attempt.notTarget") };
    case "ORIGINAL":
      return { tone: "neutral", titleJa: t("dinner.attempt.originalTitle"), lineJa: t("dinner.attempt.notTarget") };
    case "INVALID_PIZZA":
      return {
        tone: "fail",
        titleJa: t("dinner.attempt.invalid"),
        lineJa:
          view.reason === "UNDERBAKED"
            ? t("dinner.attempt.underbaked")
            : view.reason === "OVERBAKED"
              ? t("dinner.attempt.burnt")
              : view.reason === "UNDERSEARED"
                ? t("dinner.attempt.invalidUnderseared")
                : view.reason === "OVERSEARED"
                  ? t("dinner.attempt.invalidOverseared")
                  : t("dinner.attempt.empty"),
      };
  }
}
