import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const appCss = readFileSync(resolve(__dirname, "../App.css"), "utf8");

function ruleBody(selector: string): string {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = appCss.match(new RegExp(`${escaped}\\s*\\{([^}]*)\\}`));
  return match ? match[1] : "";
}

describe("Issue #1439: mozzarella visibility on tomato sauce", () => {
  it("gives Canvas mozzarella (.pizza-cheese-canvas) a drop-shadow rim and ground shadow", () => {
    const body = ruleBody(".pizza-cheese-canvas");
    expect(body).toContain("filter:");
    expect(body).toMatch(/drop-shadow\(/);
  });

  it("gives M1 CSS mozzarella (.pizza-cheese--mozzarella) a warm outline rim and shadow", () => {
    const body = ruleBody(".pizza-cheese--mozzarella");
    expect(body).toContain("box-shadow:");
    expect(body).toMatch(/0 0 0 2\.4px/);
  });
});
