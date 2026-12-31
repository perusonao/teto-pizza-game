/**
 * Issue #967 + Issue #900 (shop model only):
 * - `MenuDevTargetCard`: permanent compact target card at the top of the Menu Development (メニュー開発)
 *   PREPARE screen showing the target recipe silhouette (？？？), revealed condition chips, research point
 *   balance, and an optional target switch button when 2+ cookable Research Entries exist.
 * - `ResearchTargetPicker`: dedicated modal at the Menu Development entrance (or opened via 「変更」)
 *   so a player can never start cooking without selecting a research target when cookable entries exist.
 *
 * Anti-spoiler: reads only `MenuDevTargetView`, never renders `recipeId` or undiscovered recipe names.
 */
import { useEffect, useId, useRef } from "react";
import { getIngredient } from "../data/ingredients";
import type {
  MenuDevConditionChip,
  MenuDevEmptyKind,
  MenuDevTargetView,
} from "../state/menuDevTargetView";
import { IngredientGlyph } from "./IngredientGlyph";
import { ModalCloseButton } from "./ModalSheet";
import { useModalEscape } from "./modalDismiss";
import { ResearchLabel } from "./ResearchLabel";
import { RESEARCH_POINTS_COPY } from "./ResearchPointsNote";
import { UiIcon } from "./UiIcon";
import { IconText } from "./IconText";
import { t } from "../i18n";

const EMPTY_CARD_COPY: Record<MenuDevEmptyKind, { titleJa: string; chipJa: string }> = {
  SHOP_NEW: {
    titleJa: t("menuDev.none.title"),
    chipJa: t("menuDev.none.hint"),
  },
  REFILL: {
    titleJa: t("menuDev.short.title"),
    chipJa: t("menuDev.short.hint"),
  },
  STAGE_LOCKED: {
    titleJa: t("menuDev.stageLocked.title"),
    chipJa: t("menuDev.stageLocked.hint"),
  },
  COMPLETE: {
    titleJa: t("menuDev.complete.title"),
    chipJa: t("menuDev.complete.hint"),
  },
};

/** Decorative ？？？ recipe silhouette matching the Menu Development target card mock. */
function MenuDevSilhouette({ complete = false, compact = false }: { complete?: boolean; compact?: boolean }) {
  return (
    <span
      className={`dev-target-silhouette${compact ? " dev-target-silhouette--compact" : ""}${complete ? " dev-target-silhouette--complete" : ""}`}
      aria-hidden="true"
    >
      <svg viewBox="0 0 64 64" width="100%" height="100%" focusable="false">
        {/* Tilted pizza base shadow silhouette */}
        <ellipse cx="32" cy="49" rx="23" ry="9" fill={complete ? "#d97706" : "#241d19"} opacity={complete ? 0.28 : 0.92} />
        <ellipse cx="32" cy="48" rx="18" ry="6.5" fill={complete ? "#f59e0b" : "#3a312c"} opacity={complete ? 0.35 : 0.85} />
        {!complete && (
          <>
            <circle cx="24" cy="48" r="2.2" fill="#1b1512" />
            <circle cx="33" cy="46.5" r="2.5" fill="#1b1512" />
            <circle cx="40" cy="49" r="2" fill="#1b1512" />
            <circle cx="29" cy="51" r="1.8" fill="#1b1512" />
          </>
        )}
        {/* Floating dashed badge */}
        <circle
          cx="32"
          cy="25"
          r="17"
          fill={complete ? "#fff7ed" : "#26211e"}
          stroke={complete ? "#d97706" : "#5c4a3d"}
          strokeWidth="2"
          strokeDasharray="3.5 2.5"
        />
        <text
          x="32"
          y={complete ? "31" : "30"}
          textAnchor="middle"
          fontSize={complete ? "19" : "13"}
          fontWeight="900"
          fill={complete ? "#b45309" : "#facc15"}
          letterSpacing={complete ? "0" : "0.5"}
        >
          {complete ? <UiIcon name="trophy" size="button" /> : "???"}
        </text>
        {!complete && (
          <>
            <text x="8" y="21" fontSize="11" fontWeight="900" fill="#4e2c15" transform="rotate(-14 8 21)">
              ?
            </text>
            <text x="53" y="24" fontSize="10" fontWeight="900" fill="#4e2c15" transform="rotate(14 53 24)">
              ?
            </text>
            <text x="7" y="40" fontSize="10" fontWeight="900" fill="#4e2c15" transform="rotate(-18 7 40)">
              ?
            </text>
            <text x="54" y="41" fontSize="11" fontWeight="900" fill="#4e2c15" transform="rotate(16 54 41)">
              ?
            </text>
          </>
        )}
      </svg>
    </span>
  );
}

function ConditionChipItem({ chip }: { chip: MenuDevConditionChip }) {
  const ingredient = chip.ingredientId ? getIngredient(chip.ingredientId) : undefined;
  return (
    <li className="dev-target-chip">
      {ingredient ? (
        <span className="dev-target-chip__icon" aria-hidden="true">
          <IngredientGlyph ingredient={ingredient} />
        </span>
      ) : chip.icon ? (
        <span className="dev-target-chip__icon" aria-hidden="true">
          <UiIcon name={chip.icon} size="text" />
        </span>
      ) : null}
      <span className="dev-target-chip__label">{chip.labelJa}</span>
    </li>
  );
}

export function MenuDevTargetCard({
  view,
  onChangeTarget,
  onOpenShop,
  onGoHome,
}: {
  view: MenuDevTargetView;
  /** Opens the Research Target Picker when 2+ cookable Research Entries exist. */
  onChangeTarget?: () => void;
  /** Issue #1444: opens the Market when ingredients need to be bought or refilled. */
  onOpenShop?: () => void;
  /** Issue #1444: returns to Home when next step is shop promotion / earning reputation. */
  onGoHome?: () => void;
}) {
  const { status, researchPointBalance, canChangeTarget, nextStep = null } = view;
  const isComplete = status.kind === "EMPTY" && status.emptyKind === "COMPLETE";

  const chips = status.kind === "TARGET" ? status.chips : [];
  const ariaChipsSummary = chips.map((c) => c.labelJa).join("、");

  const nextActionButton =
    nextStep?.action === "SHOP" && onOpenShop ? (
      <button
        type="button"
        className="dev-target-card__change dev-target-card__action dev-target-card__action--market"
        data-testid="dev-target-market-button"
        onClick={onOpenShop}
      >
        <UiIcon name="cart" size="text" /> {t("menuDev.actionGoMarket")}
      </button>
    ) : (nextStep?.action === "PROMOTE" || nextStep?.action === "HOME") && onGoHome ? (
      <button
        type="button"
        className="dev-target-card__change dev-target-card__action"
        data-testid="dev-target-next-action-button"
        onClick={onGoHome}
      >
        {nextStep.action === "PROMOTE" ? t("menuDev.actionPromoteAtHome") : t("menuDev.actionGoHome")}
      </button>
    ) : null;

  return (
    <section className="order-card dev-target-card" data-testid="dev-target-card" aria-label={t("menuDev.aria")}>
      <div className="order-card__text dev-target-card__info">
        <p className="order-card__recipe-name dev-target-card__title" data-testid="dev-target-title">
          {status.kind === "TARGET" ? (
            <>
              <span className="sr-only">{t("menuDev.current")}</span>
              <ResearchLabel labelJa={status.targetLabelJa} />
            </>
          ) : status.kind === "NEEDS_SELECTION" ? (
            t("menuDev.unselected")
          ) : (
            EMPTY_CARD_COPY[status.emptyKind].titleJa
          )}
        </p>
        <div className="dev-target-card__summary">
          <div className="dev-target-card__meta">
            {canChangeTarget && onChangeTarget && (
              <button
                type="button"
                className="dev-target-card__change"
                data-testid="dev-target-change-button"
                onClick={onChangeTarget}
              >
                {t("menuDev.change")}
              </button>
            )}
            {nextActionButton}
            <span
              className="dev-target-card__rp"
              data-testid="dev-target-research-points"
              aria-label={`${RESEARCH_POINTS_COPY.label} ${researchPointBalance}`}
            >
              <span className="dev-target-card__rp-icon" aria-hidden="true">
                <IconText text={RESEARCH_POINTS_COPY.icon} />
              </span>
              <span className="dev-target-card__rp-label">{RESEARCH_POINTS_COPY.label}</span>
              <strong className="dev-target-card__rp-value">{researchPointBalance}</strong>
            </span>
          </div>

          {status.kind === "TARGET" && chips.length > 0 ? (
            <div className="dev-target-card__chips-row">
              <ul
                className="dev-target-card__chips"
                data-testid="shop-hint-strip"
                aria-label={t("menuDev.knownAria", { summary: ariaChipsSummary })}
              >
                {chips.map((chip, i) => (
                  <ConditionChipItem key={`${chip.kind}-${i}`} chip={chip} />
                ))}
              </ul>
              {status.stockShortage && (
                <span className="dev-target-chip dev-target-chip--warn" data-testid="dev-target-shortage">
                  <UiIcon name="box" size="text" /> {t("menuDev.shortBadge")}
                </span>
              )}
            </div>
          ) : status.kind === "TARGET" ? (
            <p className="dev-target-card__prompt" data-testid="dev-target-empty-chips">
              <IconText text={status.stockShortage
                ? t("menuDev.noJudgement")
                : t("menuDev.hintTip")} />
            </p>
          ) : status.kind === "NEEDS_SELECTION" ? (
            <p className="dev-target-card__prompt">{t("menuDev.pickFirst")}</p>
          ) : (
            <p className="dev-target-card__prompt" data-testid="dev-target-empty-status">
              <IconText text={nextStep?.hintJa ?? EMPTY_CARD_COPY[status.emptyKind].chipJa} />
            </p>
          )}
        </div>
      </div>
      <MenuDevSilhouette complete={isComplete} compact />
    </section>
  );
}

export function ResearchTargetPicker({
  view,
  mandatory,
  onSelectTarget,
  onGoHome,
  onOpenShop,
  onClose,
}: {
  view: MenuDevTargetView;
  /** True when no valid target is selected yet: cannot dismiss without choosing or returning HOME (Issue #900). */
  mandatory: boolean;
  onSelectTarget: (recipeId: string) => void;
  onGoHome: () => void;
  /** Issue #1444: opens the Market when any candidate in the picker is short on stock. */
  onOpenShop?: () => void;
  onClose?: () => void;
}) {
  const titleId = useId();
  const firstOptionRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    firstOptionRef.current?.focus();
  }, []);

  useModalEscape(() => onClose?.(), !mandatory && Boolean(onClose));

  const handleBackdropClick = () => {
    if (!mandatory && onClose) onClose();
  };

  return (
    <div
      className="research-picker__backdrop"
      role="presentation"
      data-modal-kind={mandatory ? "confirm" : "info"}
      onClick={handleBackdropClick}
    >
      <section
        className="research-picker"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        data-testid="research-target-picker"
        data-mandatory={mandatory ? "true" : "false"}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="research-picker__header">
          <div className="research-picker__header-main">
            <h2 id={titleId} className="research-picker__title">
              <UiIcon name="flask" size="text" /> {t("menuDev.pick")}
            </h2>
            <span
              className="dev-target-card__rp research-picker__rp"
              aria-label={`${RESEARCH_POINTS_COPY.label} ${view.researchPointBalance}`}
            >
              <span className="dev-target-card__rp-icon" aria-hidden="true">
                <IconText text={RESEARCH_POINTS_COPY.icon} />
              </span>
              <span className="dev-target-card__rp-label">{RESEARCH_POINTS_COPY.label}</span>
              <strong className="dev-target-card__rp-value">{view.researchPointBalance}</strong>
            </span>
          </div>
          {mandatory ? (
            <button type="button" className="research-picker__close" onClick={onGoHome}>
              {t("menuDev.backHome")}
            </button>
          ) : (
            onClose && <ModalCloseButton className="research-picker__close" onClick={onClose} />
          )}
        </div>

        <p className="research-picker__lead">
          {t("menuDev.pickNote")}
        </p>

        <ul className="research-picker__list">
          {(() => {
            const firstSelectableIndex = view.pickerOptions.findIndex((o) => !o.stockShortage);
            return view.pickerOptions.map((option, index) => {
              const isShortage = Boolean(option.stockShortage);
              const isFirstFocus = index === (firstSelectableIndex >= 0 ? firstSelectableIndex : 0);
              return (
                <li key={option.recipeId} className="research-picker__item">
                  <button
                    ref={isFirstFocus ? firstOptionRef : undefined}
                    type="button"
                    className={`research-picker__card${option.selected ? " research-picker__card--selected" : ""}${isShortage ? " research-picker__card--shortage" : ""}`}
                    disabled={isShortage}
                    aria-label={
                      isShortage
                        ? t("menuDev.pickerShortageAria", { labelJa: option.labelJa })
                        : t("menuDev.research", { labelJa: option.labelJa })
                    }
                    onClick={() => {
                      if (!isShortage) onSelectTarget(option.recipeId);
                    }}
                  >
                    <MenuDevSilhouette compact />
                    <span className="research-picker__card-body">
                      <span className="research-picker__card-head">
                        <span className="research-picker__card-title">
                          <ResearchLabel labelJa={option.labelJa} />
                        </span>
                        {option.selected && <span className="research-picker__selected-badge">{t("menuDev.selected")}</span>}
                        {isShortage && (
                          <span className="research-picker__shortage-badge" data-testid="research-picker-shortage-badge">
                            {t("menuDev.pickerShortage")}
                          </span>
                        )}
                      </span>
                      {option.chips.length > 0 && (
                        <span className="research-picker__chips" aria-hidden="true">
                          {option.chips.map((chip, chipIndex) => {
                            const ingredient = chip.ingredientId ? getIngredient(chip.ingredientId) : undefined;
                            return (
                              <span key={`${chip.kind}-${chipIndex}`} className="dev-target-chip">
                                {ingredient ? (
                                  <span className="dev-target-chip__icon" aria-hidden="true">
                                    <IngredientGlyph ingredient={ingredient} />
                                  </span>
                                ) : chip.icon ? (
                                  <span className="dev-target-chip__icon" aria-hidden="true">
                                    <UiIcon name={chip.icon} size="text" />
                                  </span>
                                ) : null}
                                <span className="dev-target-chip__label">{chip.labelJa}</span>
                              </span>
                            );
                          })}
                        </span>
                      )}
                      {option.maskedDescription && (
                        <span className="research-picker__desc">{option.maskedDescription}</span>
                      )}
                    </span>
                    <span className="research-picker__cta" aria-hidden="true">
                      {isShortage ? (
                        t("menuDev.refillInMarket")
                      ) : option.selected ? (
                        t("menuDev.continue")
                      ) : (
                        <>
                          {t("menuDev.develop")} <UiIcon name="arrowRight" size="text" />
                        </>
                      )}
                    </span>
                  </button>
                </li>
              );
            });
          })()}
        </ul>
        {onOpenShop && view.pickerOptions.some((o) => o.stockShortage) && (
          <div className="research-picker__market-footer">
            <button
              type="button"
              className="cta-button cta-button--secondary research-picker__market-button"
              data-testid="research-picker-market-button"
              onClick={onOpenShop}
            >
              <UiIcon name="cart" size="status" /> {t("menuDev.actionGoMarket")}
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
