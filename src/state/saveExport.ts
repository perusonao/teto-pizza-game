/**
 * M2-4 (docs/design/TETO_SAVE-FORMAT_M2_DESIGN_2026-12-07.md §7.1 / §7.2, M-11 / M-13 / M-14): exporting the save to a file and
 * importing one back.
 *
 * Export (§7.1): `{ format: "teto-pizza-export", formatVersion: 1, exportedAt, appBuild, save }`, where `save` is the stored JSON AS
 * IT IS -- unknown top-level keys, `pendingRound` and the three M2 items included, never sanitized or re-shaped.
 *
 * Import (§7.2, M-11): REPLACE, never merge.
 *   1. `parseSaveImport`: the file must be this format and version, and its `save` must be a save this build reads -- checked with
 *      the same functions as the startup (`classifyStoredSave`, `loadSave`, the M2 item readers). A newer `schemaVersion` is
 *      REFUSED (#560: never written over anything). What this build would not read (an M2 item of a newer build, broken rows) is
 *      listed for the confirmation BEFORE anything is replaced.
 *   2. `importSave` (after the player confirmed): the current save is copied into the quarantine (./saveQuarantine.ts, kind
 *      `replaced-by-import`) and the copy verified; only then is the imported save written in one `setItem` and read back. Any
 *      failure leaves the current save exactly as it was. The session is then closed for writing (the in-memory state is no
 *      longer the player's save) and the caller reloads -- after `confirmSaveDurable` in the app (M-13).
 *
 * The save key `teto-pizza-save-v1` and every item's shape stay as they are (I-1 / I-2): an import writes a save root this build
 * already reads, under the same key.
 */
import { rankForReputation } from "../logic/progression/shopRank";
import { sanitizeReputation } from "../logic/progression/shopProgress";
import { loadSave, m2ReadReportsOfRoot, MAX_SAVE_WRITE_LENGTH, SAVE_STORAGE_KEY, type StorageLike } from "./persistence";
import { classifyStoredSave } from "./saveRootClassification";
import { shopRankOfLevel } from "./rankUpView";
import type { M2ItemReadReport } from "./save/m2SaveCommon";
import { startupShopGrowth } from "./save/shopGrowthRecords";
import type { ShopGrowthSaveState } from "./save/shopGrowthSave";
import type { M2ReadReports } from "./saveDiagnostics";
import { blockSaveSessionUntilReload } from "./saveSession";
import { quarantineRaw } from "./saveQuarantine";
import { t } from "../i18n";

export const SAVE_EXPORT_FORMAT = "teto-pizza-export";
export const SAVE_EXPORT_FORMAT_VERSION = 1;
/** The largest file text an import reads at all (a real export is ~15-30 KB). */
export const MAX_SAVE_IMPORT_TEXT_LENGTH = 1024 * 1024;

export interface SaveExportFile {
  format: typeof SAVE_EXPORT_FORMAT;
  formatVersion: typeof SAVE_EXPORT_FORMAT_VERSION;
  /** ISO time of the export. */
  exportedAt: string;
  /** Which build wrote it (`web` / `app` / `preview`; the repository has no release version yet). */
  appBuild: string;
  /** The stored save root, verbatim. */
  save: Record<string, unknown>;
}

/** The build kind written to `appBuild`. */
export function currentAppBuild(): string {
  if (import.meta.env.MODE === "app") return "app";
  return import.meta.env.VITE_PREVIEW_MODE ? "preview" : "web";
}

export type SaveExportResult =
  | { ok: true; text: string; fileName: string }
  /** `empty`: no save yet. `unreadable`: the stored text is not a JSON object (damaged): it cannot be put in a file as JSON. */
  | { ok: false; reason: "empty" | "unreadable" | "storage-error" };

/** `teto-pizza-save-20261207-1005.json` (local time). */
export function exportFileName(now: Date): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `teto-pizza-save-${now.getFullYear()}${p(now.getMonth() + 1)}${p(now.getDate())}-${p(now.getHours())}${p(now.getMinutes())}.json`;
}

/** §7.1: the export of the stored save. A newer build's save is exported as it is (it is real progress). */
export function buildSaveExport(storage: StorageLike | null, now: Date, appBuild: string = currentAppBuild()): SaveExportResult {
  if (!storage) return { ok: false, reason: "storage-error" };
  let raw: string | null;
  try {
    raw = storage.getItem(SAVE_STORAGE_KEY);
  } catch {
    return { ok: false, reason: "storage-error" };
  }
  if (raw === null) return { ok: false, reason: "empty" };
  let root: unknown;
  try {
    root = JSON.parse(raw);
  } catch {
    return { ok: false, reason: "unreadable" };
  }
  if (typeof root !== "object" || root === null || Array.isArray(root)) return { ok: false, reason: "unreadable" };
  const file: SaveExportFile = {
    format: SAVE_EXPORT_FORMAT,
    formatVersion: SAVE_EXPORT_FORMAT_VERSION,
    exportedAt: now.toISOString(),
    appBuild,
    save: root as Record<string, unknown>,
  };
  return { ok: true, text: `${JSON.stringify(file, null, 2)}\n`, fileName: exportFileName(now) };
}

/** Why an import was refused before anything was replaced. */
export type SaveImportRefusal =
  /** Empty, not JSON, or above `MAX_SAVE_IMPORT_TEXT_LENGTH`. */
  | "not-json"
  /** JSON, but not this game's export file. */
  | "not-export"
  /** A newer export format. */
  | "newer-format"
  /** A save a newer build wrote (`schemaVersion` above this build's): never imported. */
  | "newer-save"
  /** The save inside cannot be read (no `schemaVersion` 1 / 2, `dex` not an array, ...). */
  | "unreadable-save"
  /** Larger than a save this build may write. */
  | "too-large";

/** What the confirmation shows about the file (nothing of the current save). */
export interface SaveImportSummary {
  exportedAt: string | null;
  appBuild: string | null;
  pitzBalance: number;
  reputation: number;
  /** The title the home shows after the import: the saved rank as the startup reads it (#1002), else the reputation's. */
  rankTitle: string;
  discoveredRecipes: number;
  /** The three M2 items as this build reads them. */
  m2Reports: M2ReadReports;
  /** Human-facing names of the items this build will not read from the file (a newer build's, or unreadable). */
  unreadItems: string[];
  /** Broken entries this build leaves out (M2 items). */
  droppedEntries: number;
}

export type ParsedSaveImport =
  | { ok: true; raw: string; summary: SaveImportSummary }
  | { ok: false; reason: SaveImportRefusal };

const M2_ITEM_NAMES: Readonly<Record<keyof M2ReadReports, string>> = {
  regulars: t("stateCopy.saveExport.regulars"),
  shopGrowth: t("stateCopy.saveExport.shopGrowth"),
  shopSetup: t("stateCopy.saveExport.shopSetup"),
  advancedOrders: t("stateCopy.saveExport.advancedOrders"),
};

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** A read-only storage holding one text under the save key: the startup's own reader, run on the file. */
function storageOf(raw: string): StorageLike {
  return { getItem: (key) => (key === SAVE_STORAGE_KEY ? raw : null), setItem: () => undefined, removeItem: () => undefined };
}

/** The same rank rule as the startup (./startup.ts): a promoted save keeps its saved rank even when its reputation is past the
 *  next floors; a newer build's `shopGrowth` (none here) falls back to the reputation, as the home does. */
function importedRankTitle(stored: ShopGrowthSaveState | undefined, status: M2ItemReadReport["status"], reputation: number): string {
  const growth = startupShopGrowth(stored, status, reputation);
  return growth ? shopRankOfLevel(growth.rank).title : rankForReputation(reputation).title;
}

/** §7.2: checks an export file and describes it. Never touches storage. */
export function parseSaveImport(text: string): ParsedSaveImport {
  if (text.length === 0 || text.length > MAX_SAVE_IMPORT_TEXT_LENGTH) return { ok: false, reason: "not-json" };
  let file: unknown;
  try {
    file = JSON.parse(text);
  } catch {
    return { ok: false, reason: "not-json" };
  }
  if (!isPlainObject(file) || file.format !== SAVE_EXPORT_FORMAT) return { ok: false, reason: "not-export" };
  if (typeof file.formatVersion === "number" && Number.isInteger(file.formatVersion) && file.formatVersion > SAVE_EXPORT_FORMAT_VERSION) {
    return { ok: false, reason: "newer-format" };
  }
  if (file.formatVersion !== SAVE_EXPORT_FORMAT_VERSION) return { ok: false, reason: "not-export" };
  if (!isPlainObject(file.save)) return { ok: false, reason: "unreadable-save" };

  const raw = JSON.stringify(file.save);
  const kind = classifyStoredSave(raw);
  if (kind.kind === "unknown-schema") return { ok: false, reason: "newer-save" };
  if (kind.kind !== "readable") return { ok: false, reason: "unreadable-save" };
  if (raw.length > MAX_SAVE_WRITE_LENGTH) return { ok: false, reason: "too-large" };

  const save = loadSave(storageOf(raw));
  const m2Reports = m2ReadReportsOfRoot(file.save);
  const unreadItems: string[] = [];
  let droppedEntries = 0;
  for (const key of Object.keys(M2_ITEM_NAMES) as (keyof M2ReadReports)[]) {
    const report = m2Reports[key];
    if (report.status === "newer-version" || report.status === "unreadable") unreadItems.push(M2_ITEM_NAMES[key]);
    droppedEntries += report.droppedEntries;
  }
  const reputation = sanitizeReputation(save.shopProgress?.reputation ?? 0);
  return {
    ok: true,
    raw,
    summary: {
      exportedAt: typeof file.exportedAt === "string" ? file.exportedAt : null,
      appBuild: typeof file.appBuild === "string" ? file.appBuild : null,
      pitzBalance: save.pitzBalance,
      reputation,
      rankTitle: importedRankTitle(save.shopGrowth, m2Reports.shopGrowth.status, reputation),
      discoveredRecipes: save.dex.filter((entry) => entry.discovered).length,
      m2Reports,
      unreadItems,
      droppedEntries,
    },
  };
}

export type SaveImportResult =
  | { ok: true }
  /** Nothing was replaced: `backup-*` = the current save could not be kept in the quarantine; `write-failed` = the imported save
   *  was not stored (the current one was put back); `storage-error` = the storage cannot be read. */
  | { ok: false; reason: "backup-failed" | "backup-too-large" | "write-failed" | "storage-error" };

/** §7.2 / M-11: replaces the stored save with `raw` (from `parseSaveImport`), keeping the current one in the quarantine first. */
export function importSave(storage: StorageLike | null, raw: string, now: Date): SaveImportResult {
  if (!storage) return { ok: false, reason: "storage-error" };
  let current: string | null;
  try {
    current = storage.getItem(SAVE_STORAGE_KEY);
  } catch {
    return { ok: false, reason: "storage-error" };
  }
  if (current !== null && current !== raw) {
    const copy = quarantineRaw(storage, current, "replaced-by-import", now.toISOString(), SAVE_STORAGE_KEY);
    if (!copy.ok) return { ok: false, reason: copy.reason === "too-large" ? "backup-too-large" : "backup-failed" };
  }
  const putBack = () => {
    try {
      if (current === null) storage.removeItem(SAVE_STORAGE_KEY);
      else storage.setItem(SAVE_STORAGE_KEY, current);
    } catch {
      // The current save is also held in the quarantine.
    }
  };
  try {
    storage.setItem(SAVE_STORAGE_KEY, raw);
    if (storage.getItem(SAVE_STORAGE_KEY) !== raw) {
      putBack();
      return { ok: false, reason: "write-failed" };
    }
  } catch {
    putBack();
    return { ok: false, reason: "write-failed" };
  }
  blockSaveSessionUntilReload(storage);
  return { ok: true };
}
