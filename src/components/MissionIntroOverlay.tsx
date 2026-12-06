import { isBackdropTap, useModalEscape } from "./modalDismiss";
import { ModalCloseButton } from "./ModalSheet";

interface MissionIntroOverlayProps {
  durationSeconds: number;
  onStart: () => void;
  onClose: () => void;
  /** Phase 4 UI P5 (Owner 2026-12-01): the weekly ranking moved here from HOME (it ranks Lunch Rush). Absent: no button. */
  onShowRanking?: () => void;
}

/** Production's duration is always a round number of minutes (180s), so "N分" is exact
 *  there; a dev-only shortened `?missionDuration=` override (see App.tsx) can be any number
 *  of seconds though, so this falls back to seconds instead of a misleading rounded "N分". */
function formatDuration(durationSeconds: number): string {
  return durationSeconds % 60 === 0 ? `${durationSeconds / 60}分` : `${durationSeconds}秒`;
}

/** Mission entry explanation, shown before a Lunch Rush run starts (Phase 3C-4 section 3 +
 *  Issue #1038 dismissible info modal: × button, backdrop tap, Escape key). */
export function MissionIntroOverlay({ durationSeconds, onStart, onClose, onShowRanking }: MissionIntroOverlayProps) {
  useModalEscape(onClose);
  const duration = formatDuration(durationSeconds);
  return (
    <div
      className="mission-overlay mission-overlay--lunch"
      data-modal-kind="info"
      data-testid="lunch-rush-intro-overlay"
      onClick={(event) => {
        if (isBackdropTap(event)) onClose();
      }}
    >
      <div className="mission-overlay__panel" role="dialog" aria-modal="true" aria-label="ランチラッシュ">
        <ModalCloseButton className="mission-overlay__close" onClick={onClose} />
        <h2 className="mission-overlay__title">{"⏱"} ランチラッシュ</h2>
        <p className="mission-overlay__body">
          制限時間{duration}以内に
          <br />
          できるだけ多くのピザを提供しよう！
        </p>
        <button type="button" className="cta-button cta-button--primary" onClick={onStart}>
          スタート
        </button>
        {onShowRanking && (
          <button type="button" className="cta-button cta-button--secondary mission-overlay__ranking" onClick={onShowRanking}>
            {"\u{1F3C6}"} ランキングを見る
          </button>
        )}
      </div>
    </div>
  );
}
