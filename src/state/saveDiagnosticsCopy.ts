import { t, type MessageKey } from "../i18n";
import type { M2DiagnosticsReports, M2ReadReports, SaveAttemptRecord, SaveAttemptStep } from "./saveDiagnostics";
import type { ShopGrowthSubKeyReports } from "./save/shopGrowthSave";

// The wording lives in `src/i18n/ja/save.ts` (#1176); these tables only map the record ids to dictionary keys.
const STEP: Record<SaveAttemptStep, MessageKey> = {
  bake: "save.diag.step.bake",
  "post-bake": "save.diag.step.postBake",
  leave: "save.diag.step.leave",
  "dinner-clear": "save.diag.step.dinnerClear",
  "home-menu": "save.diag.step.homeMenu",
  acknowledge: "save.diag.step.acknowledge",
  "shop-expansion": "save.diag.step.shopExpansion",
  "weekly-reward": "save.diag.step.weeklyReward",
  "auto-save": "save.diag.step.autoSave",
  "storage-event": "save.diag.step.storageEvent",
};

const REASON: Record<string, MessageKey> = {
  "stale-save": "save.diag.reason.staleSave",
  "load-failed": "save.diag.reason.loadFailed",
  "storage-error": "save.diag.reason.storageError",
  "unknown-schema": "save.diag.reason.unknownSchema",
  "quarantine-failed": "save.diag.reason.quarantineFailed",
  "quarantine-too-large": "save.diag.reason.quarantineTooLarge",
  "save-too-large": "save.diag.reason.saveTooLarge",
  quota: "save.diag.reason.quota",
  unavailable: "save.diag.reason.unavailable",
  dropped: "save.diag.reason.dropped",
  mismatch: "save.diag.reason.mismatch",
  oversize: "save.diag.reason.oversize",
  occupied: "save.diag.reason.occupied",
  "records-refused": "save.diag.reason.recordsRefused",
};

/** One line for the settings list. Only step / outcome / reason / ids / phase / length: never save text. */
export function describeSaveAttempt(a: SaveAttemptRecord): string {
  const reason = a.reason ? (REASON[a.reason] ? t(REASON[a.reason]) : a.reason) : t("save.diag.attempt.reasonUnknown");
  const result = a.outcome === "ok" ? t("save.diag.attempt.ok") : t("save.diag.attempt.failed", { reason });
  const parts = [`#${a.seq}`, t(STEP[a.step]), result, t("save.diag.attempt.phase", { phase: a.phase })];
  if (a.roundId) parts.push(t("save.diag.attempt.roundId", { roundId: a.roundId }));
  parts.push(a.length === null ? t("save.diag.attempt.noWrite") : t("save.diag.attempt.length", { n: a.length }));
  return parts.join(" / ");
}

const M2_ITEM: Record<keyof M2ReadReports, MessageKey> = {
  regulars: "save.diag.m2Item.regulars",
  shopGrowth: "save.diag.m2Item.shopGrowth",
  shopSetup: "save.diag.m2Item.shopSetup",
  advancedOrders: "save.diag.m2Item.advancedOrders",
};

const SHOP_GROWTH_SUB_KEY: Record<keyof ShopGrowthSubKeyReports, MessageKey> = {
  starterLedger: "save.diag.shopGrowthSubKey.starterLedger",
  starterRefill: "save.diag.shopGrowthSubKey.starterRefill",
  grants: "save.diag.shopGrowthSubKey.grants",
};

/**
 * M2 §7.4 + P1-a §6.3: one line per M2 item that is in the save (an absent item, every save today, gives no line),
 * plus any P1 `shopGrowth` sub-key that appeared in the save. Only the outcome and the number of entries left out: never save text.
 */
export function describeM2ReadReports(
  reports: M2DiagnosticsReports | null,
  shopGrowthSubKeys: ShopGrowthSubKeyReports | null = null,
): string[] {
  if (!reports) return [];
  const lines: string[] = [];
  for (const key of Object.keys(M2_ITEM) as (keyof M2ReadReports)[]) {
    const report = reports[key];
    if (report.status === "absent") continue;
    const result =
      report.status === "read"
        ? report.droppedEntries > 0
          ? t("save.diag.report.readDropped", { n: report.droppedEntries })
          : t("save.diag.report.read")
        : report.status === "newer-version"
          ? t("save.diag.report.newerVersion")
          : t("save.diag.report.unreadable");
    lines.push(t("save.diag.report.line", { item: t(M2_ITEM[key]), result }));
  }
  // #1002 §8.6: only a save that has entered the promotion (the cutover mark) gets the line, so nothing changes before then (N-5).
  if (reports.shopGrowthPromotionCutover) lines.push(t("save.diag.report.promotionNew"));
  if (shopGrowthSubKeys) {
    for (const key of Object.keys(SHOP_GROWTH_SUB_KEY) as (keyof ShopGrowthSubKeyReports)[]) {
      const report = shopGrowthSubKeys[key];
      if (!report || report.status === "absent") continue;
      const result =
        report.status === "read"
          ? report.droppedEntries > 0
            ? t("save.diag.report.readDropped", { n: report.droppedEntries })
            : t("save.diag.report.read")
          : t("save.diag.report.droppedValue");
      lines.push(t("save.diag.report.line", { item: t(SHOP_GROWTH_SUB_KEY[key]), result }));
    }
  }
  return lines;
}
