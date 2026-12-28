import { useEffect, useRef, type ReactNode } from "react";
import { t } from "../i18n";

const FOCUSABLE =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Makes every sibling outside `el` inert while the confirmation modal is open, so focus and taps
 * stay strictly inside the dialog (same pattern as ScoreBreakdownModal).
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

const LEAVE_HOME_CONFIRM_COPY = {
  unbaked: {
    title: t("leaveHome.abort.title"),
    body: t("leaveHome.abort.body"),
  },
  baked: {
    title: t("leaveHome.bake.title"),
    body: t("leaveHome.bake.body"),
  },
} as const;

/**
 * Issue #939: in-app confirmation modal for leaving an in-progress round via 🏠ホーム, replacing
 * browser-native `window.confirm` (which headless/automated browsers and restricted WebViews can
 * auto-dismiss silently). Preserves the exact unbaked vs baked (R8 #617) copy split and matches
 * DinnerAbandonDialog's layout and safe-default button hierarchy.
 */
export function LeaveHomeConfirmDialog({
  baked,
  onContinue,
  onConfirm,
}: {
  baked: boolean;
  onContinue: () => void;
  onConfirm: () => void;
}) {
  const copy = baked ? LEAVE_HOME_CONFIRM_COPY.baked : LEAVE_HOME_CONFIRM_COPY.unbaked;
  return (
    <ConfirmDialog
      id="leave-home-confirm"
      title={copy.title}
      body={copy.body}
      continueLabel={t("leaveHome.continue")}
      confirmLabel={t("leaveHome.leave")}
      onContinue={onContinue}
      onConfirm={onConfirm}
      leaveKind={baked ? "baked" : "unbaked"}
    />
  );
}

export function ConfirmDialog({
  id, title, body, continueLabel, confirmLabel, onContinue, onConfirm, leaveKind, panelClassName = "leave-home-confirm",
}: {
  id: string;
  title: string;
  body: ReactNode;
  continueLabel: string;
  confirmLabel: string;
  onContinue: () => void;
  onConfirm: () => void;
  leaveKind?: "baked" | "unbaked";
  panelClassName?: string;
}) {
  const rootRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const continueRef = useRef<HTMLButtonElement>(null);
  const onContinueRef = useRef(onContinue);
  useEffect(() => {
    onContinueRef.current = onContinue;
  });

  useEffect(() => {
    const previouslyFocused = document.activeElement;
    const root = rootRef.current;
    const undoInert = root ? makeOutsideInert(root) : () => {};
    continueRef.current?.focus();

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (e.defaultPrevented) return;
        e.preventDefault();
        onContinueRef.current();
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
    <div
      ref={rootRef}
      className="mission-overlay"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby={`${id}-title`}
      aria-describedby={`${id}-body`}
      data-testid={`${id}-dialog`}
      data-modal-kind="confirm"
      data-leave-kind={leaveKind}
    >
      <div ref={panelRef} className={`mission-overlay__panel ${panelClassName}`}>
        <h2 id={`${id}-title`} className="mission-overlay__title">
          {title}
        </h2>
        <p id={`${id}-body`} className="mission-overlay__body">
          {body}
        </p>
        <div className="action-row action-row--column">
          <button
            ref={continueRef}
            type="button"
            className="cta-button cta-button--primary"
            onClick={onContinue}
          >
            {continueLabel}
          </button>
          <button type="button" className="secondary-button" onClick={onConfirm}>
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
