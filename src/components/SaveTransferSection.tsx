import { useId, useRef, useState } from "react";
import type { SaveImportResult, SaveImportRefusal, ParsedSaveImport } from "../state/saveExport";
import { buildSaveExport, MAX_SAVE_IMPORT_TEXT_LENGTH, parseSaveImport } from "../state/saveExport";
import { getDefaultStorage } from "../state/persistence";
import { copyExportText, deliverExportFile, readPickedFile } from "./saveFileTransfer";
import "./SaveTransferSection.css";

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
      return "ファイルを読み込めませんでした。書き出したセーブデータのファイル（.json）を選んでください。";
    case "not-export":
      return "このゲームのセーブデータのファイルではありません。";
    case "newer-format":
    case "newer-save":
      return "新しいバージョンのゲームで書き出したデータのため、このバージョンでは読み込めません。最新版で読み込んでください。";
    case "unreadable-save":
      return "ファイルの中のセーブデータが壊れているため、読み込めません。";
    case "too-large":
      return "データが大きすぎるため、読み込めません。";
  }
}

export function importFailureMessage(outcome: Exclude<ImportSaveOutcome, { ok: true }>): string {
  switch (outcome.reason) {
    case "backup-failed":
      return "今のデータを退避できなかったため、置き換えませんでした。データはそのままです。";
    case "backup-too-large":
      return "今のデータが大きすぎて退避できないため、置き換えませんでした。データはそのままです。";
    case "write-failed":
      return "保存できなかったため、置き換えませんでした。データはそのままです。";
    case "storage-error":
      return "保存先を読み取れないため、置き換えませんでした。";
    case "not-durable":
      return "端末への保存を確認できませんでした。アプリを閉じずに、もう一度「置き換える」を押してください。";
  }
}

function exportErrorMessage(reason: "empty" | "unreadable" | "storage-error"): string {
  switch (reason) {
    case "empty":
      return "まだ保存データがありません。";
    case "unreadable":
      return "保存データが壊れているため、書き出せません。";
    case "storage-error":
      return "保存先を読み取れないため、書き出せません。";
  }
}

/** 「2026年12月7日 10:05」 (local time), or null for a missing / unreadable time. */
function formatExportedAt(iso: string | null): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  const p = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}年${date.getMonth() + 1}月${date.getDate()}日 ${p(date.getHours())}:${p(date.getMinutes())}`;
}

export function SaveTransferSection({ onImportSave }: SaveTransferSectionProps) {
  const [exportStatus, setExportStatus] = useState<ExportStatus>(null);
  const [step, setStep] = useState<ImportStep>({ kind: "closed" });
  const [pasted, setPasted] = useState("");
  const fileInput = useRef<HTMLInputElement>(null);
  const importInFlight = useRef(false);
  const titleId = useId();
  const bodyId = useId();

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
    const outcome = await deliverExportFile(built.text, built.fileName);
    if (outcome === "downloaded") setExportStatus({ tone: "ok", message: `「${built.fileName}」を書き出しました。` });
    else if (outcome === "shared") setExportStatus({ tone: "ok", message: "セーブデータを書き出しました。" });
    else if (outcome === "cancelled") setExportStatus(null);
    else setExportStatus({ tone: "error", message: "この端末ではファイルを書き出せません。「テキストをコピー」を使ってください。" });
  }

  async function handleCopy() {
    const text = exportNow();
    if (text === null) return;
    setExportStatus(
      (await copyExportText(text))
        ? { tone: "ok", message: "セーブデータをテキストでコピーしました。メモなどに貼り付けて保管してください。" }
        : { tone: "error", message: "コピーできませんでした。" },
    );
  }

  function openImport() {
    setPasted("");
    setStep({ kind: "pick", error: null, reading: false });
  }

  function closeImport() {
    if (step.kind === "confirm" && step.importing) return;
    setStep({ kind: "closed" });
  }

  function check(text: string) {
    const parsed = parseSaveImport(text.trim());
    if (!parsed.ok) setStep({ kind: "pick", error: refusalMessage(parsed.reason), reading: false });
    else setStep({ kind: "confirm", parsed, acknowledged: false, importing: false, error: null });
  }

  async function handleFile(file: File | undefined) {
    if (!file) return;
    setStep({ kind: "pick", error: null, reading: true });
    const text = await readPickedFile(file, MAX_SAVE_IMPORT_TEXT_LENGTH * 2);
    if (fileInput.current) fileInput.current.value = "";
    if (text === null) setStep({ kind: "pick", error: refusalMessage("unreadable-file"), reading: false });
    else check(text);
  }

  async function confirmImport() {
    if (step.kind !== "confirm" || !step.acknowledged || importInFlight.current) return;
    importInFlight.current = true;
    setStep({ ...step, importing: true, error: null });
    const outcome = await onImportSave(step.parsed.raw);
    importInFlight.current = false;
    // On success the page is reloading; nothing more to show.
    if (!outcome.ok) setStep({ ...step, importing: false, error: importFailureMessage(outcome) });
  }

  const summary = step.kind === "confirm" ? step.parsed.summary : null;
  const exportedAt = summary ? formatExportedAt(summary.exportedAt) : null;

  return (
    <section className="settings-overlay__section" data-testid="settings-save-transfer">
      <h3 className="settings-overlay__section-title">データの書き出し・読み込み</h3>
      <p className="settings-overlay__section-desc">
        今の保存データをファイルに書き出して、バックアップや機種変更に使えます。読み込むと、今のデータはファイルのデータに置き換わります。
      </p>
      <div className="save-transfer__actions">
        <button type="button" className="save-transfer__button" onClick={() => void handleExport()}>
          データを書き出す
        </button>
        <button type="button" className="save-transfer__button save-transfer__button--quiet" onClick={() => void handleCopy()}>
          テキストをコピー
        </button>
        <button type="button" className="save-transfer__button" onClick={openImport}>
          データを読み込む…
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
                  データを読み込む
                </h2>
                <p id={bodyId} className="settings-reset-confirm__body">
                  書き出したセーブデータのファイルを選んでください。まだ何も置き換えません（次の画面で内容を確認できます）。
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
                  {step.reading ? "読み込み中…" : "ファイルを選ぶ"}
                </button>
                <details className="save-transfer__paste">
                  <summary>テキストを貼り付ける</summary>
                  <textarea
                    className="save-transfer__textarea"
                    aria-label="セーブデータのテキスト"
                    value={pasted}
                    onChange={(event) => setPasted(event.target.value)}
                    rows={4}
                  />
                  <button type="button" className="save-transfer__button save-transfer__button--quiet" onClick={() => check(pasted)} disabled={pasted.trim() === ""}>
                    この内容を確認する
                  </button>
                </details>
                {step.error && (
                  <p className="settings-reset-confirm__error" role="alert" data-testid="save-import-error">
                    {step.error}
                    <br />
                    今のデータはそのままです。
                  </p>
                )}
                <div className="settings-reset-confirm__actions">
                  <button type="button" className="settings-reset-confirm__cancel" onClick={closeImport}>
                    キャンセル
                  </button>
                </div>
              </>
            ) : (
              <>
                <h2 id={titleId} className="settings-reset-confirm__title">
                  今のデータを置き換えますか？
                </h2>
                <p id={bodyId} className="settings-reset-confirm__body">
                  今のゲームデータを、このファイルのデータに置き換えます。置き換える前のデータは、端末内に退避してから置き換えます。
                </p>
                <dl className="save-transfer__summary" data-testid="save-import-summary">
                  {exportedAt && (
                    <>
                      <dt>書き出した日時</dt>
                      <dd>{exportedAt}</dd>
                    </>
                  )}
                  <dt>Pitz</dt>
                  <dd>{summary!.pitzBalance.toLocaleString("ja-JP")}</dd>
                  <dt>評判</dt>
                  <dd>
                    {summary!.reputation}（{summary!.rankTitle}）
                  </dd>
                  <dt>図鑑</dt>
                  <dd>{summary!.discoveredRecipes} 種類</dd>
                </dl>
                {(summary!.unreadItems.length > 0 || summary!.droppedEntries > 0) && (
                  <p className="save-transfer__warning" data-testid="save-import-unread">
                    {summary!.unreadItems.length > 0 && <>このバージョンでは読み込めない項目があります（{summary!.unreadItems.join("・")}）。その項目は最初の状態から始まります。</>}
                    {summary!.droppedEntries > 0 && <>壊れている記録 {summary!.droppedEntries} 件は読み込みません。</>}
                  </p>
                )}
                <label className="settings-reset-confirm__check">
                  <input
                    type="checkbox"
                    checked={step.acknowledged}
                    disabled={step.importing}
                    onChange={(event) => setStep({ ...step, acknowledged: event.target.checked })}
                  />
                  <span>今のデータが置き換わることを理解しました</span>
                </label>
                {step.error && (
                  <p className="settings-reset-confirm__error" role="alert" data-testid="save-import-error">
                    {step.error}
                  </p>
                )}
                <div className="settings-reset-confirm__actions">
                  <button type="button" className="settings-reset-confirm__cancel" onClick={closeImport} disabled={step.importing}>
                    キャンセル
                  </button>
                  <button type="button" className="settings-reset-confirm__confirm" onClick={() => void confirmImport()} disabled={!step.acknowledged || step.importing}>
                    {step.importing ? "置き換え中…" : "置き換える"}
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
