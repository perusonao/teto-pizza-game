import { describe, expect, it } from "vitest";
import { describeSaveAttempt } from "./saveDiagnosticsCopy";

describe("describeSaveAttempt", () => {
  it("shows step, reason, round, phase and length", () => {
    const line = describeSaveAttempt({ seq: 3, step: "bake", outcome: "blocked", reason: "stale-save", roundId: "r1", phase: "BAKE", length: null });
    expect(line).toContain("焼成");
    expect(line).toContain("保存先が想定と異なる");
    expect(line).toContain("調理ID:r1");
    expect(line).toContain("書込なし");
    expect(describeSaveAttempt({ seq: 4, step: "bake", outcome: "ok", reason: null, roundId: null, phase: "RESULT", length: 812 })).toContain("812文字");
    expect(
      describeSaveAttempt({ seq: 5, step: "storage-event", outcome: "blocked", reason: "stale-save", roundId: null, phase: "HOME", length: null }),
    ).toContain("別タブの変更検知");
    expect(
      describeSaveAttempt({ seq: 6, step: "auto-save", outcome: "blocked", reason: "stale-save", roundId: null, phase: "HOME", length: null }),
    ).toContain("自動保存");
  });
});
