import type { PlayerPizzaReference } from "../data/playerReference";
import { buildIdealSauceFixture } from "../data/referencePizza";
import { getIngredient } from "../data/ingredients";
import { getRecipe } from "../data/recipes";
import { createIdealDoughShape } from "../logic/doughShape";
import { doughOutlineOf } from "../logic/dough/doughOutline";
import { buildIdealSquareSauceFixture } from "../logic/pan/squareReference";
import { activePanShape } from "../preview/panShapePreview";
import "./square/squarePanStage.css";
import { SauceHeatmapCanvas } from "./SauceHeatmapCanvas";
import { isLightSauceId } from "../logic/sauceDisplay";
import { buildPieceCountLabels, renderPizzaVisualPieces } from "./PizzaVisualPieces";
import { useModalEscape } from "./modalDismiss";
import { ModalCloseButton } from "./ModalSheet";
import { MemorizeNote, MemorizeStartButton, type MemorizeConfig } from "./MemorizePreviewParts";
import { UiIcon } from "./UiIcon";
import { t } from "../i18n";

interface PlayerReferencePreviewProps {
  reference: PlayerPizzaReference;
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  /** Mirrors `ReferencePreview`'s own flag: false when a separate always-visible mini
   *  thumbnail (Issue #47 Finding H) already serves as this popover's trigger. */
  renderTrigger?: boolean;
  /** 上級注文 1.0 PR-3（記憶注文・設計書 §9.2）: 指定すると「覚える」画面になる。閉じるボタン・背景タップ・Esc では閉じず、
   *  「覚えたら始める」を押したときだけ `onStart` を呼ぶ（時間制限なし）。省略は従来どおり。 */
  memorize?: MemorizeConfig;
}

const IDEAL_DOUGH_SHAPE = createIdealDoughShape();
const IDEAL_SAUCE_FIXTURE = buildIdealSauceFixture();
const IDEAL_SQUARE_SAUCE_FIXTURE = buildIdealSquareSauceFixture();

/**
 * Issue #47 Slice B Finding F: player-facing completed-pizza reference for every recipe that
 * has no Scoring 2.0 Reference fixture (`../data/referencePizza.ts` stays Margherita-only --
 * see that file's own scope guard, unchanged by this component). Built purely from
 * `../data/playerReference.ts`, itself derived only from Recipe/Ingredient data -- this
 * component never reads Scoring 2.0 data and nothing in Scoring 2.0 reads it. Unlike
 * `ReferencePreview`'s Margherita panel, this one shows no numeric quantity/coverage bars and
 * carries an explicit disclaimer, so a generated placement guide can never read as a real
 * scoring target.
 *
 * Issue #167 PR-B (Reference Truth): as of B2's own full 15/15 recipe coverage, every shipped
 * recipe now has a `getReferencePizza` fixture, so `GameScreen.tsx` never actually falls back to
 * this component in production today -- it is kept as the deliberate defensive path for any
 * future recipe added without one (rather than crashing on a null Reference), and is still
 * fully exercised by this component's own tests. The sauce swatch used to be a flat, ingredient-
 * color-only circle with no coverage/shape signal at all; it now renders through the same
 * `SauceHeatmapCanvas` pipeline PizzaStage/`ReferencePreview` share, fed the same generic
 * `buildIdealSauceFixture()` geometry (ingredient-agnostic "painted evenly, rim left bare" --
 * see referencePizza.ts's own header comment) -- a real painted-coverage picture instead of an
 * unrelated flat fill, while the disclaimer below still makes clear this placement itself is
 * generated, not an exact scoring target.
 */
export function PlayerReferencePreview({
  reference,
  isOpen,
  onOpenChange,
  renderTrigger = true,
  memorize,
}: PlayerReferencePreviewProps) {
  useModalEscape(() => onOpenChange(false), isOpen && !memorize);
  const recipe = getRecipe(reference.recipeId);
  const recipeName = recipe?.nameJa ?? "";
  // Square Dough E-1: a square-pan recipe's sample is drawn on the square pan; every other recipe is the round sample, unchanged.
  const pan = activePanShape(recipe);
  // Pinsa Romana (#577): the recipe's own dough outline (a square tray stays square).
  const oval = pan !== "square" && doughOutlineOf(null, recipe) === "oval";
  const sauceIngredient = reference.sauceIngredientId ? getIngredient(reference.sauceIngredientId) : null;

  const pieceCaption = buildPieceCountLabels(reference.pieceGroups).join("、");

  return (
    <>
      {renderTrigger && (
        <button
          type="button"
          className="reference-preview__button"
          onClick={() => onOpenChange(true)}
          aria-haspopup="dialog"
        >
          <UiIcon name="ruler" size="text" /> {t("playerReference.title")}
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
            aria-label={t("playerReference.aria", { recipeName })}
            onClick={(event) => event.stopPropagation()}
          >
            {memorize && <MemorizeNote config={memorize} />}
            <div className="reference-preview__header">
              <h2>{recipeName} {t("playerReference.title")}</h2>
              {!memorize && <ModalCloseButton className="reference-preview__close" onClick={() => onOpenChange(false)} />}
            </div>

            <div className={`player-reference-mini-pizza${pan === "square" ? " player-reference-mini-pizza--square" : ""}${oval ? " player-reference-mini-pizza--oval" : ""}`} aria-hidden="true">
              {sauceIngredient && (
                <SauceHeatmapCanvas
                  deposits={pan === "square" ? IDEAL_SQUARE_SAUCE_FIXTURE : IDEAL_SAUCE_FIXTURE}
                  pan={pan}
                  doughShape={IDEAL_DOUGH_SHAPE}
                  {...(sauceIngredient.id === "yuzu-kosho" ? { ingredientId: sauceIngredient.id } : {})}
                  color={sauceIngredient.color}
                  className={`player-reference-mini-pizza__sauce ${sauceIngredient.id === "olive-oil" ? "pizza-sauce-heatmap--oil" : ""} ${isLightSauceId(sauceIngredient.id) ? "pizza-sauce-heatmap--light" : ""}`}
                />
              )}
              {renderPizzaVisualPieces({
                recipeId: reference.recipeId,
                pieceGroups: reference.pieceGroups,
                wrapperClassName: () => "player-reference-mini-pizza__piece",
              })}
            </div>

            <p className="reference-preview__caption">
              {sauceIngredient
                ? t("playerReference.caption", { sauce: sauceIngredient.nameJa, pieces: pieceCaption })
                : t("playerReference.captionNoSauce", { pieces: pieceCaption })}
            </p>
            <p className="player-reference-preview__disclaimer">
              {t("playerReference.disclaimer")}
            </p>
            {memorize && <MemorizeStartButton config={memorize} />}
          </div>
        </div>
      )}
    </>
  );
}
