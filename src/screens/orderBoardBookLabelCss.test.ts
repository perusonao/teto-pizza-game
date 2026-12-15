import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Issue #1221 P1-2: 注文ボードの常連帳の入口は、狭い幅でも「常連帳」の文字を消さない（📖 だけにしない）。
 * jsdom は App.css を当てないので、CSS の規則そのものを確かめる。見た目の収まりは e2e/order-board-book-label-1221.spec.ts。
 */
const css = () => readFileSync(join(__dirname, "..", "App.css"), "utf8");

describe("order board regulars-book entrance label (Issue #1221 P1-2)", () => {
  it("no rule hides .order-board__book-label", () => {
    const hiding = /\.order-board__book-label\s*\{[^}]*display\s*:\s*none/;
    expect(css()).not.toMatch(hiding);
  });
});
