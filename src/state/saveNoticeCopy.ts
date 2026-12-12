/** Player-facing copy for each save notice (Save Protection PR-2, #560). One entry per distinct situation. The text lives in `src/i18n/ja/save.ts` (#1176). */
import { t } from "../i18n";
import type { SaveNotice } from "./saveHealth";

export interface SaveNoticeCopy {
  title: string;
  body: string;
}

export function describeSaveNotice(notice: SaveNotice): SaveNoticeCopy {
  switch (notice.kind) {
    case "future-version":
      return { title: t("save.notice.futureVersion.title"), body: t("save.notice.futureVersion.body") };
    case "corrupt":
      return {
        title: t("save.notice.corrupt.title"),
        body: notice.backedUp ? t("save.notice.corrupt.bodyBackedUp") : t("save.notice.corrupt.bodyNotBackedUp"),
      };
    case "backup-failed":
      return {
        title: t("save.notice.backupFailed.title"),
        body:
          notice.reason === "quarantine-too-large"
            ? t("save.notice.backupFailed.bodyTooLarge")
            : t("save.notice.backupFailed.bodyOther"),
      };
    case "storage-unavailable":
      return { title: t("save.notice.storageUnavailable.title"), body: t("save.notice.storageUnavailable.body") };
    case "load-failed":
      return { title: t("save.notice.loadFailed.title"), body: t("save.notice.loadFailed.body") };
    case "stale-save":
      return { title: t("save.notice.staleSave.title"), body: t("save.notice.staleSave.body") };
    case "save-too-large":
      return { title: t("save.notice.saveTooLarge.title"), body: t("save.notice.saveTooLarge.body") };
    case "backup-kept":
      return {
        title: t("save.notice.backupKept.title"),
        body:
          notice.entryKind === "unknown-schema"
            ? t("save.notice.backupKept.bodyUnknownSchema")
            : notice.entryKind === "replaced-by-import"
              ? t("save.notice.backupKept.bodyReplacedByImport")
              : t("save.notice.backupKept.bodyOther"),
      };
  }
}
