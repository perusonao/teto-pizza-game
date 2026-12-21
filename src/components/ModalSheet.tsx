import type { RefObject } from "react";
import { t } from "../i18n";
import { UiIcon } from "./UiIcon";

interface ModalCloseButtonProps {
  onClick: () => void;
  className?: string;
  label?: string;
  buttonRef?: RefObject<HTMLButtonElement | null>;
}

/**
 * Consistent 44x44 `×` close button for dismissible info sheets/modals (Issue #1038).
 * Never used on confirmation dialogs (`role="alertdialog"`, `data-modal-kind="confirm"`).
 * The visible `×` is drawn via `<UiIcon name="close" size="button" />` (Issue #1134) while the inner
 * `.sr-only` text carries the Japanese accessible name ("閉じる"), preserving screen-reader clarity and existing test selectors.
 */
export function ModalCloseButton({
  onClick,
  className = "dex-overlay__close",
  label = t("commonUi.modal.close"),
  buttonRef,
}: ModalCloseButtonProps) {
  return (
    <button
      ref={buttonRef}
      type="button"
      className={`${className} modal-close-x`}
      aria-label={label}
      data-modal-close="x"
      onClick={onClick}
    >
      <UiIcon name="close" size="button" />
      <span className="sr-only">{label}</span>
    </button>
  );
}
