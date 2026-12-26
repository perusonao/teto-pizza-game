import { useEffect, useRef } from "react";
import type { BreakdownSection } from "../logic/resultBreakdownSections";
import { ModalCloseButton } from "./ModalSheet";
import { t } from "../i18n";

const FOCUSABLE = 'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Makes everything outside `el` inert (no focus, no clicks, hidden from assistive tech) while the modal is open, so a
 * keyboard user can never reach the result's own CTAs behind it. Returns the undo: only the attributes set here are
 * removed again.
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
 * P10: the 「点数の内訳」 modal. Renders the given sections (../logic/resultBreakdownSections.ts) in order -- bars, rows and
 * notes, every note always visible (no nested disclosure). It owns no scoring knowledge, so Scoring 3.0 changes the
 * sections, not this component. Closes on × (閉じる), Escape or a tap on the backdrop; focus moves to 閉じる on open
 * and the opener takes it back on close (its caller's job, via `onClose`). While open, Tab / Shift+Tab stay inside the
 * dialog and everything outside it is `inert`, so the result's CTAs behind it can be neither focused nor pressed.
 */
export function ScoreBreakdownModal({ sections, onClose }: { sections: readonly BreakdownSection[]; onClose: () => void }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    const undoInert = rootRef.current ? makeOutsideInert(rootRef.current) : () => {};
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (e.defaultPrevented) return;
        e.preventDefault();
        onCloseRef.current();
        return;
      }
      // Focus trap: Tab / Shift+Tab cycle inside the dialog.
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
    };
  }, []);

  return (
    <div
      ref={rootRef}
      className="score-breakdown"
      data-testid="score-breakdown"
      data-modal-kind="info"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div ref={panelRef} className="score-breakdown__panel" role="dialog" aria-modal="true" aria-labelledby="score-breakdown-title">
        <div className="score-breakdown__header">
          <h2 id="score-breakdown-title" className="score-breakdown__title">
            {t("commonUi.scoreBreakdown.title")}
          </h2>
          <ModalCloseButton buttonRef={closeRef} className="score-breakdown__close" onClick={onClose} />
        </div>
        {/* Codex review (PR #947): the scrolling body is focusable (and in the Tab cycle), so a keyboard user can reach and
            scroll to the last section when the content is taller than the screen. */}
        <div className="score-breakdown__body" tabIndex={0} role="region" aria-labelledby="score-breakdown-title" data-testid="score-breakdown-body">
          {sections.map((section) => (
            <section
              key={section.id}
              className={`score-breakdown__section score-breakdown__section--${section.id}`}
              data-breakdown-section={section.id}
              aria-labelledby={`score-breakdown-${section.id}`}
            >
              <h3 id={`score-breakdown-${section.id}`} className="score-breakdown__section-title">
                <span>{section.titleJa}</span>
                {section.headlineJa && <strong className="score-breakdown__section-headline">{section.headlineJa}</strong>}
              </h3>
              {section.bars && section.bars.length > 0 && (
                <div className="score-breakdown__bars">
                  {section.bars.map((bar) => (
                    <div key={bar.key} className="score-bar" data-bar={bar.key}>
                      <span className="score-bar__label">{bar.labelJa}</span>
                      <div className="score-bar__track">
                        <div className="score-bar__fill" style={{ width: `${Math.max(0, Math.min(100, bar.value))}%` }} />
                      </div>
                      <span className="score-bar__value">{bar.maxPoints !== undefined ? `${bar.points}/${bar.maxPoints}` : bar.value}</span>
                    </div>
                  ))}
                </div>
              )}
              {section.rows && section.rows.length > 0 && (
                <dl className="score-breakdown__rows">
                  {section.rows.map((row) => (
                    <div
                      key={row.key}
                      className={`score-breakdown__row${row.emphasis ? " score-breakdown__row--emphasis" : ""}${row.sub ? " score-breakdown__row--sub" : ""}`}
                      data-row={row.key}
                      data-testid={row.testId}
                    >
                      <dt>{row.labelJa}</dt>
                      <dd>{row.valueJa}</dd>
                      {row.noteJa && <p className="score-breakdown__row-note">{row.noteJa}</p>}
                    </div>
                  ))}
                </dl>
              )}
              {section.notesJa?.map((note) => (
                <p key={note} className="score-breakdown__note">
                  {note}
                </p>
              ))}
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}
