import { useEffect, useRef } from "react";
import type { BreakdownSection } from "../logic/resultBreakdownSections";

/**
 * P10: the 「点数の内訳」 modal. Renders the given sections (../logic/resultBreakdownSections.ts) in order -- bars, rows and
 * notes, every note always visible (no nested disclosure). It owns no scoring knowledge, so Scoring 3.0 changes the
 * sections, not this component. Closes on 「閉じる」, Escape or a tap on the backdrop; focus moves to 「閉じる」 on open
 * and the opener takes it back on close (its caller's job, via `onClose`).
 */
export function ScoreBreakdownModal({ sections, onClose }: { sections: readonly BreakdownSection[]; onClose: () => void }) {
  const closeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div
      className="score-breakdown"
      data-testid="score-breakdown"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="score-breakdown__panel" role="dialog" aria-modal="true" aria-labelledby="score-breakdown-title">
        <div className="score-breakdown__header">
          <h2 id="score-breakdown-title" className="score-breakdown__title">
            点数の内訳
          </h2>
          <button ref={closeRef} type="button" className="score-breakdown__close" onClick={onClose}>
            閉じる
          </button>
        </div>
        <div className="score-breakdown__body">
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
                      <span className="score-bar__value">{bar.value}</span>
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
