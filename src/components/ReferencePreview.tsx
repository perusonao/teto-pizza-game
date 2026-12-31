import type { CSSProperties } from "react";
import type { ReferencePizza } from "../data/referencePizza";
import { buildIdealSauceFixture } from "../data/referencePizza";
import { getIngredient } from "../data/ingredients";
import { getRecipe } from "../data/recipes";
import { doughOutlineOf } from "../logic/dough/doughOutline";
import { createIdealDoughShape } from "../logic/doughShape";
import { SauceHeatmapCanvas } from "./SauceHeatmapCanvas";
import { isLightSauceId } from "../logic/sauceDisplay";
import { buildPieceCountLabels, renderPizzaVisualPieces } from "./PizzaVisualPieces";
import { SAUCE_TARGET_RADIUS } from "../logic/sauceField";
import { SQUARE_TARGET_HALF_SIDE } from "../logic/pan/panGeometry";
import type { PanShape } from "../logic/pan/panShape";
import { buildIdealSquareSauceFixture, sauceTargetForPan } from "../logic/pan/squareReference";
import { useModalEscape } from "./modalDismiss";
import { ModalCloseButton } from "./ModalSheet";
import { MemorizeNote, MemorizeStartButton, type MemorizeConfig } from "./MemorizePreviewParts";
import "./square/squarePanStage.css";
import { UiIcon } from "./UiIcon";
import { t } from "../i18n";

interface ReferencePreviewProps {
  reference: ReferencePizza;
  /** B2 (Reference coverage 7/7): this popover now renders for every recipe with a Scoring
   *  2.0 Reference, not just Margherita -- the recipe's own display name, so the title/aria
   *  label never reads "マルゲリータの見本" while making a different recipe. */
  recipeNameJa: string;
  isOpen: boolean;
  /** Phase 4A-1A (Post-Codex-Fix): controlled, not local state -- App.tsx folds `isOpen`
   *  into PizzaStage's `interactive` prop so opening this popover aborts any in-progress
   *  tomato-sauce dispense session exactly like BAKE does (Codex Broad Review MUST FIX 1/9).
   *  A component-local `useState` here could never reach that effect. */
  onOpenChange: (isOpen: boolean) => void;
  /** Issue #47 Slice B Finding H: false when a separate always-visible mini thumbnail
   *  already serves as this popover's trigger, so this component only owns the popover
   *  panel itself. Defaults to true (unchanged existing behavior) so every pre-existing
   *  caller/test that doesn't pass this prop keeps rendering its own inline 見本 button. */
  renderTrigger?: boolean;
  /** 上級注文 1.0 PR-3（記憶注文・設計書 §9.2）: 指定すると「覚える」画面になる。閉じるボタン・背景タップ・Esc では閉じず、
   *  「覚えたら始める」を押したときだけ `onStart` を呼ぶ（時間制限なし）。省略は従来どおり。 */
  memorize?: MemorizeConfig;
  /** Square Dough E-1: the pan the round is cooked on, so the sample and its targets match what Scoring 2.0 now measures. Absent / `"round"` is unchanged. */
  pan?: PanShape;
}

const IDEAL_DOUGH_SHAPE = createIdealDoughShape();
const IDEAL_SAUCE_FIXTURE = buildIdealSauceFixture();
const IDEAL_SQUARE_SAUCE_FIXTURE = buildIdealSquareSauceFixture();

/**
 * Phase 4A-1A: "見本" (Reference) button + compact popover. Shown during FREE PREPARE for any
 * recipe with a Scoring 2.0 Reference fixture (see App.tsx's `referenceModeEnabled` gating --
 * originally Margherita-only, now every recipe B2 has covered) so the player can check what
 * they're aiming for without a permanent on-screen image crowding the 390x844 layout.
 *
 * The popover renders a small static illustration, not the real interactive PizzaStage --
 * it never accepts pointer input itself, and its full-screen backdrop intercepts every tap
 * while open so a mis-tap can never reach the dough underneath (requirement: "Reference
 * 表示中でも誤操作しないこと"). Opening it also ends any active dispense session outright
 * (see `isOpen`'s doc comment) rather than merely blocking taps on top of a live one.
 *
 * Issue #167 PR-B (Reference Truth): the sauce circle used to be a flat color scaled/faded by
 * `reference.sauce.coverage` alone (`transform: scale(0.55 + coverage*0.4)`) -- a single number
 * standing in for "how much sauce", with no shape/spread information at all, and visually
 * nothing like PizzaStage's own real painted heatmap. It now renders the exact same
 * deterministic `buildIdealSauceFixture()` deposit sequence `reference.sauce.quantity`/
 * `.coverage` are themselves derived from (see referencePizza.ts's own header comment), through
 * the same `SauceHeatmapCanvas` pipeline PizzaStage's live gesture uses -- the popover's sauce
 * patch is now a real "painted this way" picture, not a proxy shape, and can never silently
 * drift from the numeric bars still shown below it (both read the same fixture/metrics).
 */
export function ReferencePreview({
  reference,
  recipeNameJa,
  isOpen,
  onOpenChange,
  renderTrigger = true,
  memorize,
  pan = "round",
}: ReferencePreviewProps) {
  useModalEscape(() => onOpenChange(false), isOpen && !memorize);
  // TQ-1D: a recipe made without a sauce (`reference.sauce === null`) shows no sauce caption, bars or heatmap.
  const referenceSauce = reference.sauce ? sauceTargetForPan(pan, reference.sauce) : null;
  const sauceIngredient = referenceSauce ? getIngredient(referenceSauce.ingredientId) : undefined;
  const pieceCaption = buildPieceCountLabels(reference.pieceGroups).join(t("referencePreview.pieceJoin"));
  // Pinsa Romana (#577): the recipe's own dough outline (a square tray stays square).
  const oval = pan !== "square" && doughOutlineOf(null, getRecipe(reference.recipeId)) === "oval";

  return (
    <>
      {renderTrigger && (
        <button
          type="button"
          className="reference-preview__button"
          onClick={() => onOpenChange(true)}
          aria-haspopup="dialog"
        >
          <UiIcon name="ruler" size="text" /> {t("referencePreview.button")}
        </button>
      )}

      {isOpen && (
        <div
          className="reference-preview__backdrop"
          role="presentation"
          data-modal-kind="info"
          data-memorize={memorize ? "true" : undefined}
          onClick={memorize ? undefined : () => onOpenChange(false)}
        >
          <div
            className="reference-preview__panel"
            role="dialog"
            aria-modal="true"
            aria-label={t("referencePreview.panelAria", { name: recipeNameJa })}
            onClick={(event) => event.stopPropagation()}
          >
            {memorize && <MemorizeNote config={memorize} />}
            <div className="reference-preview__header">
              <h2>{recipeNameJa} {t("referencePreview.heading")}</h2>
              {!memorize && <ModalCloseButton className="reference-preview__close" onClick={() => onOpenChange(false)} />}
            </div>

            <div className={`reference-mini-pizza${pan === "square" ? " reference-mini-pizza--square" : ""}${oval ? " reference-mini-pizza--oval" : ""}`} aria-hidden="true">
              {/* Human Feel Fix 2 (Target Area Guide, brief section 2): the same
                  SAUCE_TARGET_RADIUS boundary PizzaStage's own guide ring uses, so the
                  Reference popover never shows a different "leave the ear" area than the
                  one the player's own dough guide (and edgeAmount/edgeRatio scoring) uses. */}
              <div
                className="reference-mini-pizza__target-guide"
                style={{ "--target-radius": `${pan === "square" ? SQUARE_TARGET_HALF_SIDE : SAUCE_TARGET_RADIUS}%` } as CSSProperties}
              />
              {sauceIngredient && (
                <SauceHeatmapCanvas
                  deposits={pan === "square" ? IDEAL_SQUARE_SAUCE_FIXTURE : IDEAL_SAUCE_FIXTURE}
                  pan={pan}
                  doughShape={IDEAL_DOUGH_SHAPE}
                  {...(sauceIngredient.id === "yuzu-kosho" ? { ingredientId: sauceIngredient.id } : {})}
                  color={sauceIngredient.color}
                  className={`reference-mini-pizza__sauce ${sauceIngredient.id === "olive-oil" ? "pizza-sauce-heatmap--oil" : ""} ${isLightSauceId(sauceIngredient.id) ? "pizza-sauce-heatmap--light" : ""}`}
                />
              )}
              {renderPizzaVisualPieces({
                recipeId: reference.recipeId,
                pieceGroups: reference.pieceGroups,
                wrapperClassName: (ingredientId) =>
                  `reference-mini-pizza__topping reference-mini-pizza__topping--${ingredientId}`,
              })}
            </div>

            <p className="reference-preview__caption">
              {referenceSauce ? t("referencePreview.captionSauce", { sauce: sauceIngredient?.nameJa ?? t("referencePreview.sauceFallback") }) : ""}
              {pieceCaption}
              {t("referencePreview.captionTail")}
            </p>

            {referenceSauce && (
              <>
                <div className="reference-preview__bar-row">
                  <span className="reference-preview__bar-label">{t("referencePreview.sauceAmount")}</span>
                  <div className="reference-preview__bar">
                    <div
                      className="reference-preview__bar-fill"
                      style={{ width: `${referenceSauce.quantity * 100}%` }}
                    />
                  </div>
                </div>
                <div className="reference-preview__bar-row">
                  <span className="reference-preview__bar-label">{t("referencePreview.sauceSpread")}</span>
                  <div className="reference-preview__bar">
                    <div
                      className="reference-preview__bar-fill"
                      style={{ width: `${referenceSauce.coverage * 100}%` }}
                    />
                  </div>
                </div>
              </>
            )}
            {memorize && <MemorizeStartButton config={memorize} />}
          </div>
        </div>
      )}
    </>
  );
}
