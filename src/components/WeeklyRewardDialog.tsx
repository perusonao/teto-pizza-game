import { t } from "../i18n";
import { useEffect, useRef } from "react";
import { weeklyPeriodRange } from "../shared/lunchRushWeeklyRewards";
import type { WeeklyRewardDialogState } from "../state/useWeeklyRewardClaim";
import { formatWeekRangeLabel, rankLabel } from "./weeklyRanking";
import { useModalEscape } from "./modalDismiss";
import { UiIcon } from "./UiIcon";
import { IconText } from "./IconText";

/**
 * Lunch Rush weekly ranking rewards (Issue #1080 P3, design §3.6 A): 「先週のランチラッシュ結果」 -- one screen, no scrolling, one
 * button. The Pitz are already in the wallet when this shows (`runWeeklyRewardClaim` wrote them); the button only closes it. Up to
 * four rows (newest week first, R-8) and a large total; no name is shown (R-13). An info dialog: the backdrop does not close it, so a
 * stray tap cannot hide the one place the player sees what they got.
 */
export function WeeklyRewardDialog({ credited, totalPitz, onClose }: WeeklyRewardDialogState & { onClose: () => void }) {
  const buttonRef = useRef<HTMLButtonElement>(null);
  useEffect(() => buttonRef.current?.focus(), []);
  // An info dialog closes on Escape like the others (#1221). The Pitz are already in the wallet, so nothing is lost.
  useModalEscape(onClose);
  return (
    <div className="settings-reset-confirm weekly-reward" data-testid="weekly-reward-dialog" data-modal-kind="info">
      <div className="settings-reset-confirm__panel weekly-reward__panel" role="dialog" aria-modal="true" aria-labelledby="weekly-reward-title">
        <h2 id="weekly-reward-title" className="settings-reset-confirm__title weekly-reward__title">
          <UiIcon name="trophy" size="text" /> {t("smallPanels.weeklyReward.title")}
        </h2>
        <ul className="weekly-reward__rows">
          {credited.map((reward) => {
            const range = weeklyPeriodRange(reward.periodId);
            return (
              <li key={reward.periodId} className="weekly-reward__row" data-period-id={reward.periodId}>
                <span className="weekly-reward__week">{range ? formatWeekRangeLabel(range) : reward.periodId}</span>
                <span className="weekly-reward__rank">{reward.rank <= 3 ? <><IconText text={rankLabel(reward.rank)} size="status" /> {t("smallPanels.weeklyReward.rank", { rank: reward.rank })}</> : t("smallPanels.weeklyReward.rank", { rank: reward.rank })}</span>
                <strong className="weekly-reward__pitz">+{reward.pitz} Pitz</strong>
              </li>
            );
          })}
        </ul>
        <p className="weekly-reward__total" data-testid="weekly-reward-total">
          {t("smallPanels.weeklyReward.total")} <strong>+{totalPitz.toLocaleString("ja-JP")}</strong> Pitz
        </p>
        <p className="settings-reset-confirm__body weekly-reward__note">{t("smallPanels.weeklyReward.note")}</p>
        <button ref={buttonRef} type="button" className="cta-button cta-button--primary weekly-reward__button" onClick={onClose}>
          {t("smallPanels.weeklyReward.receive")}
        </button>
      </div>
    </div>
  );
}
