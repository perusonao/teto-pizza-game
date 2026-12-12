// @vitest-environment node
import { execFileSync } from "node:child_process";
import path from "node:path";
import { describe, expect, it } from "vitest";

/**
 * 常連 1.0 PR-4（設計書 §6.6-4）: 試算スクリプト `tools/sim/regulars-sim.mjs` の煙テスト。
 * 小さな回数で実際に実行し、本物のモジュール（MENU_CATALOG・applyRegularService・定数）を読んで 3 つの表を出すことだけを確かめる
 * （数値そのものは固定しない。数値の期待は regularsTuning.gate.test.ts と性質テストが持つ）。
 */
const root = path.resolve(__dirname, "../..");

describe("tools/sim/regulars-sim.mjs", () => {
  it("runs with a tiny budget and prints the three tables for the real constants", () => {
    const out = execFileSync("node", ["tools/sim/regulars-sim.mjs", "--runs", "3", "--orders", "80", "--seed", "1"], { cwd: root, encoding: "utf8", timeout: 120_000 });
    expect(out).toContain("regulars-sim: 3 runs, seed 1, horizon 80 orders");
    for (const profile of ["標準", "苦手", "上手"]) expect(out).toContain(`| ${profile}（`);
    for (const milestone of ["顔なじみ", "常連", "お得意さま", "大ファン"]) expect(out).toContain(milestone);
    for (const regular of ["フミさん", "ソウタ", "ゲンさん"]) expect(out).toContain(regular);
    expect(out).toContain("| リクエスト（標準・regulars あり。発生の確率 0.2・条件の付与率 0.4）");
    expect(out).not.toMatch(/NaN|undefined/);
  }, 130_000);

  it("is deterministic for a seed", () => {
    const run = () => execFileSync("node", ["tools/sim/regulars-sim.mjs", "--runs", "3", "--orders", "80", "--seed", "7"], { cwd: root, encoding: "utf8", timeout: 120_000 });
    expect(run()).toBe(run());
  }, 250_000);

  it("PR-5: --request-chance / --condition-rate override the what-if and show up in the request table header", () => {
    const out = execFileSync("node", ["tools/sim/regulars-sim.mjs", "--runs", "3", "--orders", "80", "--seed", "1", "--request-chance", "0.5", "--condition-rate", "0.1"], { cwd: root, encoding: "utf8", timeout: 120_000 });
    expect(out).toContain("発生の確率 0.5・条件の付与率 0.1");
    expect(out).not.toMatch(/NaN|undefined/);
  }, 130_000);
});
