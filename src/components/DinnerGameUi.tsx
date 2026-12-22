import { getIngredient } from "../data/ingredients";
import { getPlayerReferencePizza } from "../data/playerReference";
import { getRecipe, type RecipeId } from "../data/recipes";
import { getReferencePizza } from "../data/referencePizza";
import type { DinnerAttemptView } from "../mission/dinner/dinnerResultDetection";
import type { DinnerRunState } from "../mission/dinner/dinnerRun";
import type { DinnerSettlementView } from "../mission/dinner/dinnerSession";
import { dinnerAttemptCopy, dinnerLastPizzaLabel, dinnerTargetRowItems, formatDinnerClock } from "../state/dinnerView";
import { ReferenceThumbnail } from "./ReferenceThumbnail";
import tetoImg from "../assets/characters/teto.webp";
import type { BakeLevel5, BakeState } from "../logic/bake";
import type { ScoreBreakdown } from "../logic/scoring";
import type { BreakdownSection } from "../logic/resultBreakdownSections";
import { ResultBadges, ResultStarsScore, ScoreBreakdownButton } from "./ResultSummaryParts";
import { UiIcon } from "./UiIcon";
import { t } from "../i18n";
import { DescriptionRewardLine } from "./DescriptionRewardLine";

/**
 * Dinner Mission DM-3 (Issue #242, ported from PR #243) / DM-3R-2 (Issue #250): the in-game Dinner
 * UI. Every component here only *renders* the run (`GameState.dinner`) and reports taps; none of
 * them decides run state or a pizza's result. The visual skeletons are the existing ones
 * (`mission-hud`, `mission-serve-panel`, `mission-overlay`) with a Dinner modifier.
 */

function remainingMs(run: DinnerRunState, now: number): number {
  return Math.max(0, run.clock.endsAt - now);
}

const URGENT_MS = 10_000;

/** BAKE / CUT / RESULT HUD: one 33px row, like Lunch Rush's -- 🌙 DINNER, time left, completed / total. */
export function DinnerHud({ run, now }: { run: DinnerRunState; now: number }) {
  const left = remainingMs(run, now);
  return (
    <div className={`mission-hud dinner-hud${left <= URGENT_MS ? " mission-hud--urgent" : ""}`} data-testid="dinner-hud">
      <span className="dinner-hud__label"><UiIcon name="moon" size="text" /> {t("dinner.title")}</span>
      <span className="mission-hud__timer" aria-label={t("dinner.timeLeftAria")}>
        <UiIcon name="stopwatch" size="text" /> {formatDinnerClock(left)}
      </span>
      <span className="mission-hud__served" aria-label={t("dinner.doneCountAria")}>
        {run.completedRecipeIds.length} / {run.targetRecipeIds.length}
      </span>
    </div>
  );
}

/** The target's thumbnail from the same resolved reference its popover shows. */
function TargetThumbnail({ recipeId }: { recipeId: string }) {
  const reference = getReferencePizza(recipeId);
  const recipe = getRecipe(recipeId as RecipeId);
  if (reference) {
    return <ReferenceThumbnail recipeId={recipeId} sauceIngredientId={reference.sauce?.ingredientId ?? null} pieceGroups={reference.pieceGroups} />;
  }
  if (!recipe) return null;
  const player = getPlayerReferencePizza(recipe);
  return <ReferenceThumbnail recipeId={recipeId} sauceIngredientId={player.sauceIngredientId} pieceGroups={player.pieceGroups} />;
}

/**
 * DM-3R-2 (OD-R7): the PREPARE-time Dinner bar -- time left and progress, then one compact chip
 * per mission target (thumbnail + name, ✓ when done). It takes the place of the order card, so the
 * pizza stage keeps the height it had there (the separate HUD row is folded in, too).
 *
 * A thumbnail tap only opens that target's reference. It is NOT a selection: no action is dispatched,
 * nothing is stored, and the result detection never learns which chip was looked at (OD-R1 / R3).
 */
export function DinnerTargetRow({
  run,
  now,
  onOpenReference,
}: {
  run: DinnerRunState;
  now: number;
  onOpenReference: (recipeId: string) => void;
}) {
  const left = remainingMs(run, now);
  const items = dinnerTargetRowItems(run);
  return (
    <div className="dinner-bar" data-testid="dinner-target-row">
      <div
        className={`dinner-bar__status${left <= URGENT_MS ? " dinner-bar__status--urgent" : ""}`}
        data-testid="dinner-hud"
      >
        <span className="dinner-bar__timer" aria-label={t("dinner.timeLeftAria")}>
          <UiIcon name="stopwatch" size="text" /> {formatDinnerClock(left)}
        </span>
        <span className="dinner-bar__count" aria-label={t("dinner.doneCountAria")}>
          <UiIcon name="moon" size="text" /> {run.completedRecipeIds.length}/{run.targetRecipeIds.length}
        </span>
      </div>
      <ul className="dinner-bar__targets" aria-label={t("dinner.pizzasAria")}>
        {items.map((item) => (
          <li key={item.recipeId} className="dinner-bar__item">
            <button
              type="button"
              className={`dinner-chip${item.completed ? " dinner-chip--done" : ""}`}
              onClick={() => onOpenReference(item.recipeId)}
              aria-haspopup="dialog"
              aria-label={t("dinner.chipAria", { name: item.nameJa, done: item.completed ? t("dinner.chipDone") : "" })}
              data-testid={`dinner-chip-${item.recipeId}`}
            >
              <span className="dinner-chip__lens" aria-hidden="true" data-testid="dinner-chip-lens">
                <UiIcon name="search" size="text" />
              </span>
              <span className="dinner-chip__thumb" aria-hidden="true">
                <TargetThumbnail recipeId={item.recipeId} />
                {item.completed && (
                  <span className="dinner-chip__check">
                    <UiIcon name="check" size="text" />
                  </span>
                )}
              </span>
            </button>
            <span className="dinner-chip__name">{item.nameJa}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * DM-3R-2: one finished pizza's result (run still PLAYING), then on to the next pizza. Reads only
 * the presentation-safe `DinnerAttemptView` -- an anonymous ORIGINAL has nothing to name.
 *
 * P10: the same hierarchy as the order result -- small Teto with the verdict line, the big ★ + total, a chip row (the
 * run's progress), the small bake badge with the cooking time, then 「次のピザを作る」. ★ / total / 「点数の内訳」 are shown
 * only for a pizza the view itself rates (a target that passed, or one below the ★ minimum); an ORIGINAL / non-target /
 * invalid pizza shows none, so nothing about an unnamed pizza is disclosed. There is no per-pizza reward (the run settles
 * at its end), so the modal has no 報酬 section here.
 */
export function DinnerAttemptResultPanel({
  view,
  completed,
  total,
  onNext,
  score = null,
  breakdownSections = [],
  bakeState = null,
  bakeLevel5 = null,
  cookingTimeMs = null,
}: {
  view: DinnerAttemptView;
  completed: number;
  total: number;
  onNext: () => void;
  /** P10: `state.score` of this pizza (display only). */
  score?: ScoreBreakdown | null;
  /** P10: the 「点数の内訳」 sections (総合 / カット) for a rated pizza. */
  breakdownSections?: readonly BreakdownSection[];
  bakeState?: BakeState | null;
  bakeLevel5?: BakeLevel5 | null;
  cookingTimeMs?: number | null;
}) {
  const copy = dinnerAttemptCopy(view);
  const ratedStars =
    view.category === "TARGET_PASS"
      ? view.stars
      : view.category === "QUALITY_FAIL" && view.failure.kind === "BELOW_MINIMUM_STARS"
        ? view.failure.stars
        : null;
  return (
    <div
      className={`mission-serve-panel dinner-attempt dinner-attempt--${copy.tone}${copy.tone === "fail" ? " mission-serve-panel--failed" : ""}`}
      data-testid="dinner-attempt-result"
      data-category={view.category}
    >
      <div className="result-teto dinner-attempt__teto" data-testid="result-teto">
        <img className="result-teto__portrait" src={tetoImg} alt={t("dinner.tetoAlt")} />
        <p className="result-teto__bubble dinner-attempt__title" role="status">
          {copy.tone === "success" && (
            <>
              <UiIcon name="check" size="text" />{" "}
            </>
          )}
          {copy.titleJa}
        </p>
      </div>
      {ratedStars !== null && <ResultStarsScore stars={ratedStars} total={score ? score.total : null} />}
      <p className="dinner-attempt__line">{copy.lineJa}</p>
      {copy.gapJa && (
        <p className="dinner-attempt__gap" data-testid="dinner-attempt-gap">
          {copy.gapJa}
        </p>
      )}
      <div className="result-chips">
        <p className="result-chip dinner-attempt__progress">
          {t("dinner.done")} {completed} / {total}
        </p>
      </div>
      <ResultBadges bakeState={bakeState} bakeLevel5={bakeLevel5} cookingTimeMs={cookingTimeMs} />
      {ratedStars !== null && <ScoreBreakdownButton sections={breakdownSections} />}
      <button type="button" className="cta-button cta-button--primary" onClick={onNext}>
        {t("dinner.nextPizza")} <UiIcon name="arrowRight" size="text" />
      </button>
    </div>
  );
}

/** CLEAR / FAILED (TIME_UP, INFEASIBLE). The shop passes the completed settlement for display. */
export function DinnerResultOverlay({
  run,
  titleJa,
  lastResult,
  settlement,
  retryBlocked,
  onRetry,
  onHome,
  onOpenShop,
}: {
  run: DinnerRunState;
  titleJa: string;
  /** The pizza that ended the run, when one did (CLEAR / INFEASIBLE): shown as one line. TIME_UP
   *  never shows it -- the clock, not a pizza, ended the run. */
  lastResult: DinnerAttemptView | null;
  settlement?: DinnerSettlementView | null;
  retryBlocked: boolean;
  onRetry: () => void;
  onHome: () => void;
  onOpenShop: () => void;
}) {
  const outcome = run.outcome;
  if (!outcome) return null;
  const done = run.completedRecipeIds.length;
  const total = run.targetRecipeIds.length;
  const cleared = outcome.kind === "CLEAR";
  return (
    <div className="mission-overlay" role="dialog" aria-modal="true" aria-label={t("dinner.resultAria")}>
      <div className={`mission-overlay__panel dinner-result${cleared ? " dinner-result--clear" : " dinner-result--failed"}`}>
        <p className="dinner-result__mission">{titleJa}</p>
        {cleared ? (
          <>
            <h2 className="mission-overlay__title dinner-result__title"><UiIcon name="sparkle" size="status" /> {t("dinner.cleared")}</h2>
            <p className="dinner-result__row">
              {t("dinner.made")} <strong>{done} / {total}</strong>
            </p>
            <p className="dinner-result__row">
              {t("dinner.clearTime")} <strong>{formatDinnerClock(outcome.clearMs)}</strong>
            </p>
            {settlement?.kind === "SETTLED" && (
              <p className="dinner-result__row">
                {t("dinner.reward")} <strong>{settlement.tier}　+{settlement.pitz} Pitz</strong>
                {settlement.reputation ? <>　{t("dinner.reputation")} <strong>+{settlement.reputation}</strong></> : null}
              </p>
            )}
            {settlement?.kind === "SETTLED" && <DescriptionRewardLine notice={settlement.descriptionReward} />}
            {lastResult && (
              <p className="dinner-result__last" data-testid="dinner-result-last">
                {t("dinner.lastPizza", { label: dinnerLastPizzaLabel(lastResult) })}
              </p>
            )}
          </>
        ) : outcome.reason === "TIME_UP" ? (
          <>
            <h2 className="mission-overlay__title dinner-result__title"><UiIcon name="clock" size="status" /> {t("dinner.timeUp")}</h2>
            <p className="dinner-result__row">
              <strong>{done} / {total}</strong> {t("dinner.done")}
            </p>
          </>
        ) : (
          <>
            <h2 className="mission-overlay__title dinner-result__title">{t("dinner.outOfIngredients")}</h2>
            <p className="dinner-result__row">
              <strong>{done} / {total}</strong> {t("dinner.done")}
            </p>
            {lastResult && (
              <p className="dinner-result__last" data-testid="dinner-result-last">
                {t("dinner.lastPizza", { label: dinnerLastPizzaLabel(lastResult) })}
              </p>
            )}
            {outcome.reason === "INFEASIBLE" && outcome.shortages.length > 0 && (
              <ul className="dinner-result__shortages">
                {outcome.shortages.map((s) => (
                  <li key={s.ingredientId}>
                    {t("dinner.shortage", { name: getIngredient(s.ingredientId)?.nameJa ?? s.ingredientId, need: s.need, have: s.have })}
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
        <div className="action-row action-row--column">
          <button
            type="button"
            className="cta-button cta-button--primary"
            onClick={onRetry}
            disabled={retryBlocked}
            aria-disabled={retryBlocked}
          >
            {t("dinner.again")}
          </button>
          {retryBlocked && (
            <>
              <p className="dinner-result__blocked"><UiIcon name="cart" size="text" /> {t("dinner.refillToRetry")}</p>
              <button type="button" className="secondary-button" onClick={onOpenShop}>
                {t("dinner.toShop")}
              </button>
            </>
          )}
          <button type="button" className="secondary-button" onClick={onHome}>
            <UiIcon name="home" size="status" /> {t("dinner.home")}
          </button>
        </div>
      </div>
    </div>
  );
}

/** HOME during a PLAYING run (replaces `window.confirm`). */
export function DinnerAbandonDialog({ onContinue, onQuit }: { onContinue: () => void; onQuit: () => void }) {
  return (
    <div className="mission-overlay" role="alertdialog" aria-modal="true" aria-labelledby="dinner-abandon-title" data-modal-kind="confirm">
      <div className="mission-overlay__panel dinner-abandon">
        <h2 id="dinner-abandon-title" className="mission-overlay__title">
          {t("dinner.quitTitle")}
        </h2>
        <p className="mission-overlay__body">
          {t("dinner.quitIngredients")}
          <br />
          {t("dinner.quitNoReward")}
        </p>
        <div className="action-row action-row--column">
          <button type="button" className="cta-button cta-button--primary" onClick={onContinue}>
            {t("dinner.continue")}
          </button>
          <button type="button" className="secondary-button" onClick={onQuit}>
            {t("dinner.quit")}
          </button>
        </div>
      </div>
    </div>
  );
}
