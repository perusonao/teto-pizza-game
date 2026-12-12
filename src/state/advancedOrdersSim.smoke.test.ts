// @vitest-environment node
import { execFileSync } from "node:child_process";
import path from "node:path";
import { describe, expect, it } from "vitest";

/**
 * 上級注文 1.0 PR-5（設計書 §6.5-5）: 試算スクリプト `tools/sim/advanced-orders-sim.mjs` の煙テスト。
 * 小さな回数で実際に実行し、本物のモジュールと定数を読んで表を出すことだけを確かめる（数値そのものは固定しない）。
 */
const root = path.resolve(__dirname, "../..");
const run = (...args: string[]) => execFileSync("node", ["tools/sim/advanced-orders-sim.mjs", ...args], { cwd: root, encoding: "utf8", timeout: 120_000 });

describe("tools/sim/advanced-orders-sim.mjs", () => {
  it("runs with a tiny budget and prints the table for the real constants", () => {
    const out = run("--runs", "5", "--orders", "60", "--seed", "1");
    expect(out).toContain("advanced-orders-sim: 5 runs, seed 1, 60 orders");
    for (const profile of ["標準", "苦手", "上手"]) expect(out).toContain(`| ${profile} |`);
    expect(out).toContain("確率 0.25");
    expect(out).not.toMatch(/NaN|undefined/);
  }, 130_000);

  it("is deterministic for a seed", () => {
    expect(run("--runs", "5", "--orders", "60", "--seed", "7")).toBe(run("--runs", "5", "--orders", "60", "--seed", "7"));
  }, 250_000);

  it("downgrading every advanced card leaves no advanced bonus", () => {
    const out = run("--runs", "5", "--orders", "60", "--seed", "3", "--downgrade", "1");
    const std = out.split("\n").find((l) => l.startsWith("| 標準 |"))!;
    expect(std.split("|")[2].trim()).toBe("0");
    expect(std.split("|")[6].trim()).toBe("+0");
  }, 130_000);
});
