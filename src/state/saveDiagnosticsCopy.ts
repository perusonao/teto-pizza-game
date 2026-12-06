import type { SaveAttemptRecord, SaveAttemptStep } from "./saveDiagnostics";

const STEP: Record<SaveAttemptStep, string> = {
  bake: "焼成",
  "post-bake": "仕上げ",
  leave: "ホームへ戻る",
  "dinner-clear": "特別注文",
  "home-menu": "ホームの精算",
  acknowledge: "完了の確認",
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
