import { isBackdropTap, useModalEscape } from "./modalDismiss";
import { ModalCloseButton } from "./ModalSheet";
import { useWeeklyLeaderboard } from "./weeklyRanking";
import { WeeklyRankingBody } from "./WeeklyRankingBody";
import { UiIcon } from "./UiIcon";
import { t } from "../i18n";

interface WeeklyRankingOverlayProps {
  onClose: () => void;
}

/**
 * Firebase Ranking 1.0 Phase 2A (Issue #87). Weekly TOP 10 modal sheet -- used from Lunch Rush
 * RESULT ("ランキングを見る") and legacy HOME. Reads exclusively through `useWeeklyLeaderboard()`
 * (`./WeeklyRankingBody.tsx` -> `../firebase`'s `getWeeklyLeaderboard()`).
 *
 * Issue #1070 integrated the Lunch Rush entry + weekly ranking into the dedicated
 * `LunchRushScreen`; RESULT's ranking sheet remains intact here (explicitly out of scope).
 *
 * Visual Polish 2.0B (Fresh Audit P1-3): shares `.dex-overlay`/`.dex-overlay__panel` bottom-sheet
 * shell (App.css); `.ranking-overlay` only overrides z-index back up to 25, matching
 * `.mission-overlay`, so it stays in front when opened on top of `MissionResultOverlay`.
 */
export function WeeklyRankingOverlay({ onClose }: WeeklyRankingOverlayProps) {
  useModalEscape(onClose);
  const { state, retry } = useWeeklyLeaderboard();

  return (
    <div
      className="dex-overlay ranking-overlay"
      data-modal-kind="info"
      onClick={(event) => {
        if (isBackdropTap(event)) onClose();
      }}
    >
      <div className="dex-overlay__panel ranking-overlay__panel" role="dialog" aria-modal="true" aria-label={t("commonUi.weeklyRanking.title")}>
        <div className="dex-overlay__header">
          <h2><UiIcon name="trophy" size="status" /> {t("commonUi.weeklyRanking.title")}</h2>
          <ModalCloseButton className="dex-overlay__close dex-overlay__close--tap44" onClick={onClose} />
        </div>

        <div className="dex-overlay__body ranking-overlay__body">
          <WeeklyRankingBody state={state} onRetry={retry} />
        </div>
      </div>
    </div>
  );
}
