import { useEffect, useRef, type MouseEvent } from "react";

/**
 * Dismissible modal interaction helpers for Issue #1038.
 *
 * Only attach `isBackdropTap` / `useModalEscape` to dismissible info sheets/modals
 * (`data-modal-kind="info"`). Never attach them to confirmation dialogs (`role="alertdialog"`,
 * `data-modal-kind="confirm"`).
 */

export function isBackdropTap(event: MouseEvent<HTMLElement>): boolean {
  return event.target === event.currentTarget;
}

/**
 * Registers a window Escape key handler to close a dismissible info modal.
 * Pass `enabled = false` while a nested confirmation dialog is stacked on top.
 */
export function useModalEscape(onClose: () => void, enabled = true): void {
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    if (!enabled) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      event.preventDefault();
      onCloseRef.current();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [enabled]);
}
