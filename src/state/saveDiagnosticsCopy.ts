import type { M2DiagnosticsReports, M2ReadReports, SaveAttemptRecord, SaveAttemptStep } from "./saveDiagnostics";
import type { ShopGrowthSubKeyReports } from "./save/shopGrowthSave";

const STEP: Record<SaveAttemptStep, string> = {
  bake: "焼成",
  "post-bake": "仕上げ",
  leave: "ホームへ戻る",
  "dinner-clear": "特別注文",
  "home-menu": "ホームの精算",
  acknowledge: "完了の確認",
  "shop-expansion": "店の拡張",
  "weekly-reward": "ランキング報酬",
  "auto-save": "自動保存",
  "storage-event": "別タブの変更検知",
};

const REASON: Record<string, string> = {
  "stale-save": "保存先が想定と異なる",
  "load-failed": "起動時に読み込めなかった",
  "storage-error": "保存先を読めない",
  "unknown-schema": "新しい版のデータ",
  "quarantine-failed": "退避に失敗",
  "quarantine-too-large": "退避するには大きすぎる",
  "save-too-large": "保存データが大きすぎる",
  quota: "保存領域がいっぱい",
  unavailable: "書き込めない",
  dropped: "書いた内容が残らなかった",
  mismatch: "保存内容が食い違った",
  oversize: "記録が大きすぎる",
  occupied: "前回の記録が残っている",
  "records-refused": "記録を保存できない",
};

/** One line for the settings list. Only step / outcome / reason / ids / phase / length: never save text. */
export function describeSaveAttempt(a: SaveAttemptRecord): string {
  const result = a.outcome === "ok" ? "成功" : `失敗（${a.reason ? (REASON[a.reason] ?? a.reason) : "不明"}）`;
  const parts = [`#${a.seq}`, STEP[a.step], result, `画面:${a.phase}`];
  if (a.roundId) parts.push(`調理ID:${a.roundId}`);
  parts.push(a.length === null ? "書込なし" : `${a.length}文字`);
  return parts.join(" / ");
}

const M2_ITEM: Record<keyof M2ReadReports, string> = {
  regulars: "常連",
  shopGrowth: "店の成長",
  shopSetup: "メニュー・仕入れの選択",
  advancedOrders: "上級注文",
};

const SHOP_GROWTH_SUB_KEY: Record<keyof ShopGrowthSubKeyReports, string> = {
  starterLedger: "スターター在庫台帳",
  starterRefill: "スターター自動補充",
  grants: "支給台帳",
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
          ? `読み込み済み（壊れた ${report.droppedEntries} 件を除外）`
          : "読み込み済み"
        : report.status === "newer-version"
          ? "新しい版のデータ（読まずに保持）"
          : "読めない形式（無いものとして扱う）";
    lines.push(`${M2_ITEM[key]}：${result}`);
  }
  // #1002 §8.6: only a save that has entered the promotion (the cutover mark) gets the line, so nothing changes before then (N-5).
  if (reports.shopGrowthPromotionCutover) lines.push("昇格の仕組み：新（拡張で昇格）");
  if (shopGrowthSubKeys) {
    for (const key of Object.keys(SHOP_GROWTH_SUB_KEY) as (keyof ShopGrowthSubKeyReports)[]) {
      const report = shopGrowthSubKeys[key];
      if (!report || report.status === "absent") continue;
      const result =
        report.status === "read"
          ? report.droppedEntries > 0
            ? `読み込み済み（壊れた ${report.droppedEntries} 件を除外）`
            : "読み込み済み"
          : "壊れた値を除外";
      lines.push(`${SHOP_GROWTH_SUB_KEY[key]}：${result}`);
    }
  }
  return lines;
}
