import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import type { ResetSaveResult } from "../state/persistence";
import type { SaveHealth, SaveNotice } from "../state/saveHealth";
import {
  getM2ReadReports,
  getSaveAttempts,
  getShopGrowthSubKeyReports,
  subscribeSaveAttempts,
} from "../state/saveDiagnostics";
import { describeM2ReadReports, describeSaveAttempt } from "../state/saveDiagnosticsCopy";
import { DevEditorLink } from "../devtools/DevEditorLink";
import { getMyProfile, FALLBACK_DISPLAY_NAME, setDisplayName as callSetDisplayName } from "../firebase";
import {
  DisplayNameValidationError,
  normalizeAndValidateDisplayName,
} from "../shared/displayNameValidation";
import { isBackdropTap, useModalEscape } from "./modalDismiss";
import { ModalCloseButton } from "./ModalSheet";
import { SaveTransferSection, type ImportSaveOutcome } from "./SaveTransferSection";
import { UiIcon } from "./UiIcon";
import { t } from "../i18n";

/**
 * Settings screen / overlay (Issue #89 Reset 1A; Player Profile 1.0 Phase 1A, Issue #129;
 * Issue #1038 tabbed screen transition).
 *
 * - `variant="screen"` (shop mode): full-screen view with bottom `HomeTabBar`.
 * - `variant="modal"` (legacy / isolated callers): dismissible info sheet (`data-modal-kind="info"`).
 *
 * The reset and backup-discard flows are two-stage confirmation dialogs (`role="alertdialog"`,
 * `data-modal-kind="confirm"`) with NO backdrop click handler and NO `×` button so an outside tap
 * can neither close nor confirm a destructive action.
 */

interface SettingsOverlayProps {
  onClose: () => void;
  /** Performs the real reset (clearSave + verify + reload) and reports success. A `false`
   *  return means storage removal could not be verified -- the overlay shows an error and
   *  lets the player retry instead of pretending the reset (and the reload that would follow
   *  it) happened. */
  onResetGameData: () => boolean | ResetSaveResult;
  /** Save Protection PR-2 (#560): the state of the save, read from storage by App. Absent = a healthy save and no backup
   *  (every pre-PR-2 call site). */
  saveHealth?: SaveHealth;
  /** Deletes the quarantined (backed-up) data and reports whether it is verifiably gone. Wired ONLY to the separate
   *  「バックアップを削除」 confirmation below; Full Game Reset never calls it. */
  onDiscardQuarantine?: () => boolean;
  /** M2-4: replaces the save with an imported one (quarantine copy, verified write, native flush, reload). Absent = no
   *  export / import section (callers that do not offer it). */
  onImportSave?: (raw: string) => Promise<ImportSaveOutcome>;
  /** Issue #1038: `"screen"` renders a full tabbed screen with `tabBar`; `"modal"` (default) keeps the legacy overlay sheet. */
  variant?: "modal" | "screen";
  /** Issue #1038: bottom tab bar shown when `variant="screen"`. */
  tabBar?: ReactNode;
  /** 本編購入 1.0 PR-4: 購入の機能が ON のときだけ App が渡す、購入画面の手動の入口。無ければ「本編」の欄を出さない。 */
  purchase?: { owned: boolean; onOpen: () => void } | null;
}

type ResetFailureReason = Extract<ResetSaveResult, { ok: false }>["reason"];

/** The reset dialog's lead paragraph: what happens to the player's CURRENT data, which depends on what the save is. */
function resetBody(notice: SaveNotice | null): string {
  if (notice?.kind === "future-version") {
    return t("settings.reset.descNewer");
  }
  if (notice?.kind === "corrupt") {
    return t("settings.reset.descCorrupt");
  }
  return t("settings.reset.descDefault");
}

function resetFailureMessage(reason: ResetFailureReason | null): string {
  switch (reason) {
    case "quarantine-failed":
      return t("settings.reset.failBackup");
    case "quarantine-too-large":
      return t("settings.reset.failTooLarge");
    case "storage-error":
      return t("settings.reset.failUnreadable");
    default:
      return t("settings.reset.failGeneric");
  }
}

/** How long the name row waits for the profile read before it gives up (same bound as the weekly ranking read). */
const PROFILE_LOAD_TIMEOUT_MS = 10_000;

type ProfileLoadState =
  | { phase: "loading" }
  | { phase: "unavailable" }
  | { phase: "error" }
  /** `displayName: null` means no `users/{uid}` document exists yet -- a normal, permanent
   *  state (design doc section 2.3), rendered with the fallback name as placeholder text. */
  | { phase: "loaded"; displayName: string | null };

type SaveState =
  | { phase: "idle" }
  | { phase: "saving" }
  | { phase: "success" }
  | { phase: "validation-error"; message: string }
  | { phase: "cooldown" }
  | { phase: "error" };

/** Client-side pre-check only, for immediate feedback -- the server (`setDisplayName` Cloud
 *  Function) independently re-validates every call and is the sole security authority (design
 *  doc section 4's own "client validationを追加してもよいが、security authorityにはしない").
 *  Each code maps to its own Japanese message, mirroring the validation module's own
 *  "distinct, deterministic branch per rejection" contract. */
function describeValidationError(code: DisplayNameValidationError["code"]): string {
  switch (code) {
    case "not-a-string":
    case "too-long-raw":
      return t("settings.name.err.tooLong");
    case "empty":
      return t("settings.name.err.empty");
    case "too-long":
      return t("settings.name.err.max20");
    case "control-characters":
    case "invisible-characters":
      return t("settings.name.err.badChars");
    case "emoji":
      return t("settings.name.err.noEmoji");
    case "reserved":
      return t("settings.name.err.forbidden");
    default:
      return t("settings.name.err.check");
  }
}

/** #1035: the recent save attempts (step / outcome / reason / round / phase / length -- never the save text). */
function SaveDiagnosticsSection() {
  const attempts = useSyncExternalStore(subscribeSaveAttempts, getSaveAttempts, getSaveAttempts);
  // M2 §7.4 (shown from M2-4): how the startup read the M2 items -- outcome and count only, never save text.
  const m2Reports = useSyncExternalStore(subscribeSaveAttempts, getM2ReadReports, getM2ReadReports);
  const shopGrowthSubKeys = useSyncExternalStore(
    subscribeSaveAttempts,
    getShopGrowthSubKeyReports,
    getShopGrowthSubKeyReports,
  );
  const m2Lines = describeM2ReadReports(m2Reports, shopGrowthSubKeys);
  return (
    <section className="settings-overlay__section" data-testid="settings-save-diagnostics">
      <h3 className="settings-overlay__section-title">{t("settings.diag.title")}</h3>
      <p className="settings-overlay__section-desc">
        {t("settings.diag.desc")}
      </p>
      {attempts.length === 0 ? (
        <p className="settings-overlay__section-desc">{t("settings.diag.empty")}</p>
      ) : (
        <ol className="settings-overlay__save-attempts" data-testid="save-attempt-list">
          {[...attempts].reverse().map((attempt) => (
            <li key={attempt.seq} data-save-attempt-outcome={attempt.outcome}>
              {describeSaveAttempt(attempt)}
            </li>
          ))}
        </ol>
      )}
      {m2Lines.length > 0 && (
        <ul className="settings-overlay__save-attempts" data-testid="save-m2-report-list">
          {m2Lines.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function SettingsOverlay({
  onClose,
  onResetGameData,
  saveHealth,
  onDiscardQuarantine,
  onImportSave,
  variant = "modal",
  tabBar = null,
  purchase = null,
}: SettingsOverlayProps) {
  const [isConfirmOpen, setConfirmOpen] = useState(false);
  const [isResetting, setResetting] = useState(false);
  const [resetFailed, setResetFailed] = useState(false);
  const [resetFailureReason, setResetFailureReason] = useState<ResetFailureReason | null>(null);
  const notice = saveHealth?.notice ?? null;
  const hasBackup = (saveHealth?.quarantineCount ?? 0) > 0;
  // Deleting the backup: its own two-step confirmation (dialog + an explicit acknowledgement), never part of Reset.
  const [isDiscardOpen, setDiscardOpen] = useState(false);
  const [discardAcknowledged, setDiscardAcknowledged] = useState(false);
  const [discardFailed, setDiscardFailed] = useState(false);
  const [discardDone, setDiscardDone] = useState(false);
  useModalEscape(onClose, variant === "modal" && !isConfirmOpen && !isDiscardOpen);
  // Synchronous double-tap guard: two rapid clicks can both fire before React re-renders with
  // `isResetting`/`disabled` applied, so a plain state check alone isn't enough.
  const resetInFlightRef = useRef(false);

  const [profileState, setProfileState] = useState<ProfileLoadState>({ phase: "loading" });
  const [draftName, setDraftName] = useState<string | null>(null);
  const nameInput = draftName ?? (profileState.phase === "loaded" ? profileState.displayName ?? "" : "");
  const [saveState, setSaveState] = useState<SaveState>({ phase: "idle" });
  // Same synchronous double-tap guard pattern as `resetInFlightRef` above.
  const saveInFlightRef = useRef(false);
  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    // #971 / #1115: the read has no bound of its own (an anonymous sign-in or a Firestore read that never answers), which left the name row on
    // 読み込み中… with the save button disabled for good. Same 10 s bound as the weekly ranking read: past it the row shows the load-failed note and saving is allowed.
    const timeout = window.setTimeout(() => {
      if (cancelled) return;
      cancelled = true;
      setProfileState({ phase: "error" });
    }, PROFILE_LOAD_TIMEOUT_MS);
    void getMyProfile().then(
      (result) => {
        if (cancelled) return;
        cancelled = true;
        window.clearTimeout(timeout);
        if (result.status === "unavailable") {
          setProfileState({ phase: "unavailable" });
        } else if (result.status === "error") {
          setProfileState({ phase: "error" });
        } else {
          const displayName = result.profile?.displayName ?? null;
          setProfileState({ phase: "loaded", displayName });
        }
      },
      () => {
        if (cancelled) return;
        cancelled = true;
        window.clearTimeout(timeout);
        setProfileState({ phase: "error" });
      },
    );
    return () => {
      cancelled = true;
      window.clearTimeout(timeout);
    };
  }, []);

  const handleNameInputChange = useCallback((value: string) => {
    setDraftName(value);
    setSaveState((current) => (current.phase === "idle" ? current : { phase: "idle" }));
  }, []);

  const handleSaveName = useCallback(async () => {
    if (saveInFlightRef.current) return;

    let normalized: string;
    try {
      normalized = normalizeAndValidateDisplayName(nameInput);
    } catch (error) {
      if (error instanceof DisplayNameValidationError) {
        setSaveState({ phase: "validation-error", message: describeValidationError(error.code) });
        return;
      }
      throw error;
    }

    saveInFlightRef.current = true;
    setSaveState({ phase: "saving" });
    let result: Awaited<ReturnType<typeof callSetDisplayName>>;
    try {
      result = await callSetDisplayName({ displayName: normalized });
    } catch {
      if (mountedRef.current) setSaveState({ phase: "error" });
      return;
    } finally {
      saveInFlightRef.current = false;
    }
    if (!mountedRef.current) return;

    if (result.status === "success") {
      setDraftName(null);
      setProfileState({ phase: "loaded", displayName: result.displayName });
      setSaveState({ phase: "success" });
    } else if (result.status === "invalid-argument") {
      // The server independently re-validated and rejected -- shown generically (its own
      // message is English/debug-oriented, never surfaced verbatim to the player) since the
      // client-side pre-check above already covers every Phase 1A rejection case.
      setSaveState({ phase: "validation-error", message: t("settings.name.err.check") });
    } else if (result.status === "cooldown") {
      setSaveState({ phase: "cooldown" });
    } else {
      setSaveState({ phase: "error" });
    }
  }, [nameInput]);

  function openDiscard() {
    setDiscardAcknowledged(false);
    setDiscardFailed(false);
    setDiscardOpen(true);
  }

  function cancelDiscard() {
    setDiscardOpen(false);
  }

  function confirmDiscard() {
    if (!discardAcknowledged || !onDiscardQuarantine) return;
    if (onDiscardQuarantine()) {
      setDiscardOpen(false);
      setDiscardDone(true);
    } else {
      setDiscardFailed(true);
    }
  }

  function openConfirm() {
    setResetFailed(false);
    setConfirmOpen(true);
  }

  function cancelConfirm() {
    if (isResetting) return;
    setConfirmOpen(false);
    setResetFailed(false);
  }

  function confirmReset() {
    if (resetInFlightRef.current) return;
    resetInFlightRef.current = true;
    setResetting(true);
    setResetFailed(false);
    const outcome = onResetGameData();
    const succeeded = typeof outcome === "boolean" ? outcome : outcome.ok;
    if (!succeeded) {
      resetInFlightRef.current = false;
      setResetting(false);
      setResetFailureReason(typeof outcome === "boolean" || outcome.ok ? null : outcome.reason);
      setResetFailed(true);
    }
    // On success a full reload is already in flight (App.tsx's onResetGameData), so this
    // component is about to be torn down -- no further local state change is needed.
  }

  const bodyContent = (
    <>
      <section className="settings-overlay__section">
        <h3 className="settings-overlay__section-title">{t("settings.name.title")}</h3>
        {profileState.phase === "unavailable" ? (
          // Only claim "offline" when the device really is. Firebase being unconfigured or the sign-in being refused while online is a
          // different (neutral) situation, not the red offline warning.
          typeof navigator !== "undefined" && navigator.onLine === false ? (
            <p className="settings-overlay__profile-status" role="status">
              {t("settings.name.offline")}
            </p>
          ) : (
            <p className="settings-overlay__section-desc" role="status">
              {t("settings.name.unavailable")}
            </p>
          )
        ) : (
          <>
            <p className="settings-overlay__section-desc">
              {t("settings.name.desc")}
            </p>
            <label className="settings-overlay__profile-label" htmlFor="settings-profile-name-input">
              {t("settings.name.current")}
            </label>
            <div className="settings-overlay__profile-row">
              <input
                id="settings-profile-name-input"
                type="text"
                className="settings-overlay__profile-input"
                value={nameInput}
                placeholder={
                  profileState.phase === "loaded" && profileState.displayName === null
                    ? FALLBACK_DISPLAY_NAME
                    : undefined
                }
                onChange={(event) => handleNameInputChange(event.target.value)}
                onKeyDown={(event) => {
                  // Enter は保存ボタンと同じ（#1221）。IME の変換確定の Enter（229 は Safari）では保存しない。
                  if (event.key !== "Enter" || event.nativeEvent.isComposing || event.keyCode === 229) return;
                  event.preventDefault();
                  if (profileState.phase !== "loading") void handleSaveName();
                }}
                enterKeyHint="done"
                disabled={saveState.phase === "saving"}
              />
              <button
                type="button"
                className="settings-overlay__profile-save"
                onClick={() => void handleSaveName()}
                disabled={profileState.phase === "loading" || saveState.phase === "saving"}
              >
                {saveState.phase === "saving" ? t("settings.name.saving") : t("settings.name.save")}
              </button>
            </div>

            {profileState.phase === "loading" && (
              <p className="settings-overlay__profile-status" role="status">{t("settings.name.loading")}</p>
            )}
            {profileState.phase === "error" && (
              <p className="settings-overlay__profile-status" role="alert">
                {t("settings.name.loadFailed")}
              </p>
            )}
            {saveState.phase === "success" && (
              <p
                className="settings-overlay__profile-status settings-overlay__profile-status--success"
                role="status"
              >
                {t("settings.name.saved")}
              </p>
            )}
            {saveState.phase === "validation-error" && (
              <p className="settings-overlay__profile-status" role="alert">
                {saveState.message}
              </p>
            )}
            {saveState.phase === "cooldown" && (
              <p className="settings-overlay__profile-status" role="alert">
                {t("settings.name.rateLimited")}
              </p>
            )}
            {saveState.phase === "error" && (
              <p className="settings-overlay__profile-status" role="alert">
                {t("settings.name.saveFailed")}
              </p>
            )}
          </>
        )}
      </section>

      {purchase && (
        <section className="settings-overlay__section" data-testid="settings-purchase-section">
          <h3 className="settings-overlay__section-title">{t("purchase.entry.settingsTitle")}</h3>
          {purchase.owned ? (
            <p className="settings-overlay__section-desc" data-testid="settings-purchase-owned">
              {t("purchase.entry.settingsOwned")}
            </p>
          ) : (
            <>
              <p className="settings-overlay__section-desc">{t("purchase.entry.settingsDesc")}</p>
              <button
                type="button"
                className="cta-button cta-button--primary settings-overlay__purchase-open"
                data-testid="settings-purchase-open"
                onClick={purchase.onOpen}
              >
                {t("purchase.entry.settingsOpen")}
              </button>
            </>
          )}
        </section>
      )}

      <section className="settings-overlay__section">
        <h3 className="settings-overlay__section-title">{t("settings.reset.title")}</h3>
        <p className="settings-overlay__section-desc">
          {t("settings.reset.desc")}
        </p>
        <button type="button" className="settings-overlay__reset-trigger" onClick={openConfirm}>
          {t("settings.reset.button")}
        </button>
      </section>

      {onImportSave && <SaveTransferSection onImportSave={onImportSave} />}

      <SaveDiagnosticsSection />

      {(hasBackup || discardDone) && onDiscardQuarantine && (
        <section className="settings-overlay__section" data-testid="settings-backup-section">
          <h3 className="settings-overlay__section-title">{t("settings.backup.title")}</h3>
          {hasBackup ? (
            <>
              <p className="settings-overlay__section-desc">
                {t("settings.backup.desc")}
              </p>
              <button type="button" className="settings-overlay__reset-trigger" onClick={openDiscard}>
                {t("settings.backup.deleteButton")}
              </button>
            </>
          ) : (
            <p className="settings-overlay__section-desc" role="status">
              {t("settings.backup.deleted")}
            </p>
          )}
        </section>
      )}

      {(import.meta.env.DEV || import.meta.env.VITE_PREVIEW_MODE) && <DevEditorLink />}
    </>
  );

  // Issue #1038: destructive confirmation dialogs are structurally separated from dismissible info sheets
  // (`data-modal-kind="confirm"`, `role="alertdialog"`, `aria-modal="true"`, no backdrop click handler, no × button).
  const confirmDialogs = (
    <>
      {isConfirmOpen && (
        <div className="settings-reset-confirm" data-modal-kind="confirm" data-testid="settings-reset-confirm">
          <div
            className="settings-reset-confirm__panel"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="settings-reset-confirm-title"
            aria-describedby="settings-reset-confirm-body"
          >
            <h2 id="settings-reset-confirm-title" className="settings-reset-confirm__title">
              {t("settings.reset.confirmTitle")}
            </h2>
            <p id="settings-reset-confirm-body" className="settings-reset-confirm__body">
              {resetBody(notice)}
            </p>
            {hasBackup && (
              <p className="settings-reset-confirm__body">{t("settings.reset.confirmBackupKept")}</p>
            )}

            {resetFailed && (
              <p className="settings-reset-confirm__error" role="alert">
                {resetFailureMessage(resetFailureReason)}
              </p>
            )}

            <div className="settings-reset-confirm__actions">
              <button
                type="button"
                className="settings-reset-confirm__cancel"
                onClick={cancelConfirm}
                disabled={isResetting}
              >
                {t("settings.common.cancel")}
              </button>
              <button
                type="button"
                className="settings-reset-confirm__confirm"
                onClick={confirmReset}
                disabled={isResetting}
              >
                {isResetting ? t("settings.reset.resetting") : t("settings.reset.confirm")}
              </button>
            </div>
          </div>
        </div>
      )}

      {isDiscardOpen && (
        <div className="settings-reset-confirm" data-modal-kind="confirm" data-testid="settings-discard-confirm">
          <div
            className="settings-reset-confirm__panel"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="settings-discard-confirm-title"
            aria-describedby="settings-discard-confirm-body"
          >
            <h2 id="settings-discard-confirm-title" className="settings-reset-confirm__title">
              {t("settings.backup.confirmTitle")}
            </h2>
            <p id="settings-discard-confirm-body" className="settings-reset-confirm__body">
              {t("settings.backup.confirmDesc")}
            </p>
            <label className="settings-reset-confirm__check">
              <input
                type="checkbox"
                checked={discardAcknowledged}
                onChange={(event) => setDiscardAcknowledged(event.target.checked)}
              />
              <span>{t("settings.backup.ack")}</span>
            </label>

            {discardFailed && (
              <p className="settings-reset-confirm__error" role="alert">
                {t("settings.backup.deleteUnverified")}
              </p>
            )}

            <div className="settings-reset-confirm__actions">
              <button type="button" className="settings-reset-confirm__cancel" onClick={cancelDiscard}>
                {t("settings.common.cancel")}
              </button>
              <button
                type="button"
                className="settings-reset-confirm__confirm"
                onClick={confirmDiscard}
                disabled={!discardAcknowledged}
              >
                {t("settings.backup.confirm")}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );

  if (variant === "screen") {
    return (
      <div className="tab-screen settings-screen settings-overlay__panel" data-testid="settings-screen">
        <header className="tab-screen__header dex-overlay__header">
          <h1 className="tab-screen__title"><UiIcon name="gear" size="status" /> {t("settings.title")}</h1>
        </header>
        <div className="tab-screen__body dex-overlay__body">{bodyContent}</div>
        {tabBar}
        {confirmDialogs}
      </div>
    );
  }

  return (
    <div
      className="dex-overlay"
      data-modal-kind="info"
      onClick={(event) => {
        if (!isConfirmOpen && !isDiscardOpen && isBackdropTap(event)) onClose();
      }}
    >
      <div className="dex-overlay__panel settings-overlay__panel" role="dialog" aria-modal="true" aria-label={t("settings.title")}>
        <div className="dex-overlay__header">
          <h2><UiIcon name="gear" size="status" /> {t("settings.title")}</h2>
          <ModalCloseButton className="dex-overlay__close dex-overlay__close--tap44" onClick={onClose} />
        </div>

        <div className="dex-overlay__body">{bodyContent}</div>
      </div>

      {confirmDialogs}
    </div>
  );
}
