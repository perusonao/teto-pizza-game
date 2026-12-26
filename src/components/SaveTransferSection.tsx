import { useEffect, useId, useRef, useState } from "react";
import type { SaveImportResult, SaveImportRefusal, ParsedSaveImport } from "../state/saveExport";
import { buildSaveExport, MAX_SAVE_IMPORT_TEXT_LENGTH, parseSaveImport } from "../state/saveExport";
import { getDefaultStorage } from "../state/persistence";
import { copyExportText, deliverExportFile, readPickedFile } from "./saveFileTransfer";
import "./SaveTransferSection.css";
import { t } from "../i18n";

/**
 * M2-4 (M2 design §7.1 / §7.2, M-11 / M-13 / M-14): the Settings section that writes the save to a file and reads one back.
 *
 * - 書き出す: the stored save as an export file (download in the browser, the share sheet in the app); the text can be copied too.
 * - 読み込む: a confirmation dialog (`role="alertdialog"`, `data-modal-kind="confirm"`, no backdrop close -- the same structure as
 *   Full Game Reset) with two steps: pick a file (or paste the text) -> the file is checked and described -> the player confirms
 *   the replacement with an explicit acknowledgement. A refused file says why and changes nothing.
 * - The replacement itself (`onImportSave`) is App's: quarantine copy, one verified write, `flush()` in the app (M-13), reload.
 */

export type ImportSaveOutcome = SaveImportResult | { ok: false; reason: "not-durable" };

interface SaveTransferSectionProps {
  /** Replaces the save with `raw` (from `parseSaveImport`). On success the page reloads; the promise then never matters. */
  onImportSave: (raw: string) => Promise<ImportSaveOutcome>;
}

type ExportStatus = { tone: "ok" | "error"; message: string } | null;

type ImportStep =
  | { kind: "closed" }
  | { kind: "pick"; error: string | null; reading: boolean }
  | { kind: "confirm"; parsed: Extract<ParsedSaveImport, { ok: true }>; acknowledged: boolean; importing: boolean; error: string | null };

export function refusalMessage(reason: SaveImportRefusal | "unreadable-file"): string {
  switch (reason) {
    case "unreadable-file":
    case "not-json":
      return t("settings.transfer.err.readFile");
    case "not-export":
      return t("settings.transfer.err.notSave");
    case "newer-format":
    case "newer-save":
      return t("settings.transfer.err.newer");
    case "unreadable-save":
      return t("settings.transfer.err.corrupt");
    case "too-large":
      return t("settings.transfer.err.tooLarge");
  }
}

export function importFailureMessage(outcome: Exclude<ImportSaveOutcome, { ok: true }>): string {
  switch (outcome.reason) {
    case "backup-failed":
      return t("settings.transfer.fail.backup");
    case "backup-too-large":
      return t("settings.transfer.fail.tooLarge");
    case "write-failed":
      return t("settings.transfer.fail.save");
    case "storage-error":
      return t("settings.transfer.fail.unreadable");
    case "not-durable":
      return t("settings.transfer.fail.unverified");
  }
}

function exportErrorMessage(reason: "empty" | "unreadable" | "storage-error"): string {
  switch (reason) {
    case "empty":
      return t("settings.transfer.export.none");
    case "unreadable":
      return t("settings.transfer.export.corrupt");
    case "storage-error":
      return t("settings.transfer.export.unreadable");
  }
}

/** 「2026年12月7日 10:05」 (local time), or null for a missing / unreadable time. */
function formatExportedAt(iso: string | null): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  const p = (n: number) => String(n).padStart(2, "0");
  return t("settings.transfer.dateTime", { year: date.getFullYear(), month: date.getMonth() + 1, day: date.getDate(), hour: p(date.getHours()), minute: p(date.getMinutes()) });
}

export function SaveTransferSection({ onImportSave }: SaveTransferSectionProps) {
  const [exportStatus, setExportStatus] = useState<ExportStatus>(null);
  const [step, setStep] = useState<ImportStep>({ kind: "closed" });
  const [pasted, setPasted] = useState("");
  const fileInput = useRef<HTMLInputElement>(null);
  const importInFlight = useRef(false);
  const mountedRef = useRef(true);
  const importSessionGenRef = useRef(0);
  const titleId = useId();
  const bodyId = useId();

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      importSessionGenRef.current += 1;
    };
  }, []);

  function exportNow(): string | null {
    const built = buildSaveExport(getDefaultStorage(), new Date());
    if (!built.ok) {
      setExportStatus({ tone: "error", message: exportErrorMessage(built.reason) });
      return null;
    }
    return built.ok ? built.text : null;
  }

  async function handleExport() {
    const built = buildSaveExport(getDefaultStorage(), new Date());
    if (!built.ok) {
      setExportStatus({ tone: "error", message: exportErrorMessage(built.reason) });
      return;
    }
    let outcome: Awaited<ReturnType<typeof deliverExportFile>>;
    try {
      outcome = await deliverExportFile(built.text, built.fileName);
    } catch {
      outcome = "unavailable";
    }
    if (!mountedRef.current) return;
    if (outcome === "downloaded") setExportStatus({ tone: "ok", message: t("settings.transfer.export.doneNamed", { fileName: built.fileName }) });
    else if (outcome === "shared") setExportStatus({ tone: "ok", message: t("settings.transfer.export.done") });
    else if (outcome === "cancelled") setExportStatus(null);
    else setExportStatus({ tone: "error", message: t("settings.transfer.export.noFile") });
  }

  async function handleCopy() {
    const text = exportNow();
    if (text === null) return;
    let copied = false;
    try {
      copied = await copyExportText(text);
    } catch {
      copied = false;
    }
    if (!mountedRef.current) return;
    setExportStatus(
      copied
        ? { tone: "ok", message: t("settings.transfer.copy.done") }
        : { tone: "error", message: t("settings.transfer.copy.failed") },
    );
  }

  function openImport() {
    importSessionGenRef.current += 1;
    setPasted("");
    setStep({ kind: "pick", error: null, reading: false });
  }

  function closeImport() {
    if (step.kind === "confirm" && step.importing) return;
    importSessionGenRef.current += 1;
    setStep({ kind: "closed" });
  }

  function check(text: string) {
    const parsed = parseSaveImport(text.trim());
    if (!parsed.ok) setStep({ kind: "pick", error: refusalMessage(parsed.reason), reading: false });
    else setStep({ kind: "confirm", parsed, acknowledged: false, importing: false, error: null });
  }

  async function handleFile(file: File | undefined) {
    if (!file) return;
    const gen = importSessionGenRef.current;
    setStep({ kind: "pick", error: null, reading: true });
    let text: string | null = null;
    try {
      text = await readPickedFile(file, MAX_SAVE_IMPORT_TEXT_LENGTH * 2);
    } catch {
      text = null;
    }
    if (fileInput.current) fileInput.current.value = "";
    if (!mountedRef.current || importSessionGenRef.current !== gen) return;
    if (text === null) setStep({ kind: "pick", error: refusalMessage("unreadable-file"), reading: false });
    else check(text);
  }

  async function confirmImport() {
    if (step.kind !== "confirm" || !step.acknowledged || importInFlight.current) return;
    const confirmedStep = step;
    importInFlight.current = true;
    setStep({ ...confirmedStep, importing: true, error: null });
    let outcome: ImportSaveOutcome;
    try {
      outcome = await onImportSave(confirmedStep.parsed.raw);
    } catch {
      outcome = { ok: false, reason: "write-failed" };
    } finally {
      importInFlight.current = false;
    }
    // On success the page is reloading; nothing more to show.
    if (!outcome.ok && mountedRef.current) {
      setStep({ ...confirmedStep, importing: false, error: importFailureMessage(outcome) });
    }
  }

  const summary = step.kind === "confirm" ? step.parsed.summary : null;
  const exportedAt = summary ? formatExportedAt(summary.exportedAt) : null;

  return (
    <section className="settings-overlay__section" data-testid="settings-save-transfer">
      <h3 className="settings-overlay__section-title">{t("settings.transfer.title")}</h3>
      <p className="settings-overlay__section-desc">
        {t("settings.transfer.desc")}
      </p>
      <div className="save-transfer__actions">
        <button type="button" className="save-transfer__button" onClick={() => void handleExport()}>
          {t("settings.transfer.exportButton")}
        </button>
        <button type="button" className="save-transfer__button save-transfer__button--quiet" onClick={() => void handleCopy()}>
          {t("settings.transfer.copyButton")}
        </button>
        <button type="button" className="save-transfer__button" onClick={openImport}>
          {t("settings.transfer.importOpen")}
        </button>
      </div>
      {exportStatus && (
        <p
          className={`save-transfer__status save-transfer__status--${exportStatus.tone}`}
          role={exportStatus.tone === "error" ? "alert" : "status"}
          data-testid="save-export-status"
        >
          {exportStatus.message}
        </p>
      )}

      {step.kind !== "closed" && (
        <div className="settings-reset-confirm" data-modal-kind="confirm" data-testid="save-import-dialog">
          <div className="settings-reset-confirm__panel save-transfer__panel" role="alertdialog" aria-modal="true" aria-labelledby={titleId} aria-describedby={bodyId}>
            {step.kind === "pick" ? (
              <>
                <h2 id={titleId} className="settings-reset-confirm__title">
                  {t("settings.transfer.importTitle")}
                </h2>
                <p id={bodyId} className="settings-reset-confirm__body">
                  {t("settings.transfer.importDesc")}
                </p>
                <input
                  ref={fileInput}
                  type="file"
                  accept=".json,application/json,text/plain"
                  className="save-transfer__file-input"
                  data-testid="save-import-file"
                  onChange={(event) => void handleFile(event.target.files?.[0])}
                />
                <button type="button" className="save-transfer__button" onClick={() => fileInput.current?.click()} disabled={step.reading}>
                  {step.reading ? t("settings.transfer.reading") : t("settings.transfer.pickFile")}
                </button>
                <details className="save-transfer__paste">
                  <summary>{t("settings.transfer.pasteLabel")}</summary>
                  <textarea
                    className="save-transfer__textarea"
                    aria-label={t("settings.transfer.pasteAria")}
                    value={pasted}
                    onChange={(event) => setPasted(event.target.value)}
                    rows={4}
                  />
                  <button type="button" className="save-transfer__button save-transfer__button--quiet" onClick={() => check(pasted)} disabled={pasted.trim() === ""}>
                    {t("settings.transfer.review")}
                  </button>
                </details>
                {step.error && (
                  <p className="settings-reset-confirm__error" role="alert" data-testid="save-import-error">
                    {step.error}
                    <br />
                    {t("settings.transfer.unchanged")}
                  </p>
                )}
                <div className="settings-reset-confirm__actions">
                  <button type="button" className="settings-reset-confirm__cancel" onClick={closeImport}>
                    {t("settings.common.cancel")}
                  </button>
                </div>
              </>
            ) : (
              <>
                <h2 id={titleId} className="settings-reset-confirm__title">
                  {t("settings.transfer.confirmTitle")}
                </h2>
                <p id={bodyId} className="settings-reset-confirm__body">
                  {t("settings.transfer.confirmDesc")}
                </p>
                <dl className="save-transfer__summary" data-testid="save-import-summary">
                  {exportedAt && (
                    <>
                      <dt>{t("settings.transfer.exportedAt")}</dt>
                      <dd>{exportedAt}</dd>
                    </>
                  )}
                  <dt>Pitz</dt>
                  <dd>{summary!.pitzBalance.toLocaleString("ja-JP")}</dd>
                  <dt>{t("settings.transfer.reputation")}</dt>
                  <dd>
                    {summary!.reputation}（{summary!.rankTitle}）
                  </dd>
                  <dt>{t("settings.transfer.dex")}</dt>
                  <dd>{summary!.discoveredRecipes} {t("settings.transfer.kinds")}</dd>
                </dl>
                {(summary!.unreadItems.length > 0 || summary!.droppedEntries > 0) && (
                  <p className="save-transfer__warning" data-testid="save-import-unread">
                    {summary!.unreadItems.length > 0 && <>{t("settings.transfer.unreadItems", { items: summary!.unreadItems.join(t("settings.transfer.separator")) })}</>}
                    {summary!.droppedEntries > 0 && <>{t("settings.transfer.droppedEntries", { n: summary!.droppedEntries })}</>}
                  </p>
                )}
                <label className="settings-reset-confirm__check">
                  <input
                    type="checkbox"
                    checked={step.acknowledged}
                    disabled={step.importing}
                    onChange={(event) => setStep({ ...step, acknowledged: event.target.checked })}
                  />
                  <span>{t("settings.transfer.ack")}</span>
                </label>
                {step.error && (
                  <p className="settings-reset-confirm__error" role="alert" data-testid="save-import-error">
                    {step.error}
                  </p>
                )}
                <div className="settings-reset-confirm__actions">
                  <button type="button" className="settings-reset-confirm__cancel" onClick={closeImport} disabled={step.importing}>
                    {t("settings.common.cancel")}
                  </button>
                  <button type="button" className="settings-reset-confirm__confirm" onClick={() => void confirmImport()} disabled={!step.acknowledged || step.importing}>
                    {step.importing ? t("settings.transfer.replacing") : t("settings.transfer.replace")}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
