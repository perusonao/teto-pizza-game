import type { ReactNode } from "react";
import { CHANGELOG, type ChangelogEntry } from "../data/changelog";
import { isBackdropTap, useModalEscape } from "./modalDismiss";
import { ModalCloseButton } from "./ModalSheet";
import { UiIcon } from "./UiIcon";
import { t } from "../i18n";

/**
 * 更新情報 screen / overlay (Issue #1038):
 * - `variant="screen"` (shop mode, default in production): full-screen tab view with bottom `HomeTabBar`.
 * - `variant="modal"` (legacy mode / isolated callers): dismissible info sheet with `×` close,
 *   backdrop tap dismissal, Escape key dismissal, and fixed header.
 * Purely presentational over static data -- no state, no persistence, no read/unread tracking.
 * `entries` defaults to the real `CHANGELOG` (newest first); tests inject fixtures.
 */
interface ChangelogOverlayProps {
  onClose: () => void;
  entries?: readonly ChangelogEntry[];
  variant?: "modal" | "screen";
  tabBar?: ReactNode;
}

export function ChangelogOverlay({
  onClose,
  entries = CHANGELOG,
  variant = "modal",
  tabBar = null,
}: ChangelogOverlayProps) {
  useModalEscape(onClose, variant === "modal");

  const list = (
    <ol className="changelog-list">
      {entries.map((entry, i) => (
        <li key={`${entry.version ?? ""}|${entry.date ?? ""}|${entry.title}|${i}`} className="changelog-entry">
          <h3 className="changelog-entry__title">{entry.title}</h3>
          {(entry.version || entry.date) && (
            <p className="changelog-entry__meta">{[entry.version, entry.date].filter(Boolean).join(t("commonUi.changelog.metaSeparator"))}</p>
          )}
          <ul className="changelog-entry__changes">
            {entry.changes.map((c) => (
              <li key={c}>{c}</li>
            ))}
          </ul>
        </li>
      ))}
    </ol>
  );

  if (variant === "screen") {
    return (
      <div className="tab-screen changelog-screen changelog-overlay__panel" data-testid="changelog-screen">
        <header className="tab-screen__header dex-overlay__header">
          <h1 className="tab-screen__title"><UiIcon name="megaphone" size="status" /> {t("commonUi.changelog.title")}</h1>
        </header>
        <div className="tab-screen__body dex-overlay__body">{list}</div>
        {tabBar}
      </div>
    );
  }

  return (
    <div
      className="dex-overlay"
      data-modal-kind="info"
      onClick={(event) => {
        if (isBackdropTap(event)) onClose();
      }}
    >
      <div className="dex-overlay__panel changelog-overlay__panel" role="dialog" aria-modal="true" aria-label={t("commonUi.changelog.title")}>
        <div className="dex-overlay__header">
          <h2><UiIcon name="megaphone" size="status" /> {t("commonUi.changelog.title")}</h2>
          <ModalCloseButton className="dex-overlay__close dex-overlay__close--tap44" onClick={onClose} />
        </div>
        <div className="dex-overlay__body">{list}</div>
      </div>
    </div>
  );
}
