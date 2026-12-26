import { useEffect, useRef } from "react";
import { t } from "../i18n";

const FOCUSABLE =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Makes every sibling outside `el` inert while the confirmation is open, so focus and taps stay inside the dialog
 * (the same pattern as LeaveHomeConfirmDialog / ScoreBreakdownModal).
 */
function makeOutsideInert(el: HTMLElement): () => void {
  const touched: Element[] = [];
  for (let node: HTMLElement | null = el; node && node !== document.body; node = node.parentElement) {
    const parent: HTMLElement | null = node.parentElement;
    if (!parent) break;
    for (const sibling of Array.from(parent.children) as Element[]) {
      if (sibling === node || sibling.hasAttribute("inert")) continue;
      sibling.setAttribute("inert", "");
      touched.push(sibling);
    }
  }
  return () => touched.forEach((t) => t.removeAttribute("inert"));
}

/**
 * 常連 1.0 — 注文ボードの「断る」確認ダイアログ（D-20: 1 回確認する）。PR-3 #1152 の Codex 指摘（P2）への対応:
 * 開いたらフォーカスを「やめる」（安全な既定）へ移し、ボードの他の部分を inert にして Tab をダイアログ内で巡回させる。
 * Escape は「やめる」と同じ。閉じたら、開く前にフォーカスがあった要素（カードの「断る」）へ戻す（消えていれば戻さない）。
 * 見た目・文言・data-testid は PR-3 のまま。
 */
export function DeclineConfirmDialog({
  messageJa,
  onCancel,
  onConfirm,
}: {
  messageJa: string;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const rootRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const onCancelRef = useRef(onCancel);
  useEffect(() => {
    onCancelRef.current = onCancel;
  });

  useEffect(() => {
    const previouslyFocused = document.activeElement;
    const root = rootRef.current;
    const undoInert = root ? makeOutsideInert(root) : () => {};
    cancelRef.current?.focus();

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (e.defaultPrevented) return;
        e.preventDefault();
        onCancelRef.current();
        return;
      }
      if (e.key !== "Tab" || !panelRef.current) return;
      const focusables = Array.from(panelRef.current.querySelectorAll<HTMLElement>(FOCUSABLE));
      if (focusables.length === 0) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const active = document.activeElement;
      const inside = active instanceof Node && panelRef.current.contains(active);
      if (e.shiftKey && (active === first || !inside)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && (active === last || !inside)) {
        e.preventDefault();
        first.focus();
      }
    };

    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      undoInert();
      const active = document.activeElement;
      const shouldRestoreFocus =
        !active ||
        active === document.body ||
        (root !== null && root.contains(active));
      if (shouldRestoreFocus && previouslyFocused instanceof HTMLElement && previouslyFocused.isConnected) {
        previouslyFocused.focus();
      }
    };
  }, []);

  return (
    <div ref={rootRef} className="order-board__dialog-backdrop" data-testid="decline-dialog-backdrop">
      <div ref={panelRef} className="order-board__dialog" role="dialog" aria-modal="true" aria-label={t("orderBoard.decline.aria")} data-testid="decline-dialog">
        <p className="order-board__dialog-text">{messageJa}</p>
        <div className="order-board__dialog-actions">
          <button ref={cancelRef} type="button" className="cta-button cta-button--secondary" data-testid="decline-cancel" onClick={onCancel}>
            {t("orderBoard.decline.cancel")}
          </button>
          <button type="button" className="cta-button cta-button--primary" data-testid="decline-confirm" onClick={onConfirm}>
            {t("orderBoard.decline.confirm")}
          </button>
        </div>
      </div>
    </div>
  );
}
