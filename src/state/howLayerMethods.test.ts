import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { howLayerMethodsLineJa } from "./howLayerMethods";

/** Issue #944 Phase 4 (L2, design §3.2): the fixed list of ways of cooking, from the player's own state only. */
describe("howLayerMethodsLineJa", () => {
  it("is the design's sentence when every way is open", () => {
    expect(howLayerMethodsLineJa({ trayOpen: true, finishOpen: true, searOpen: true })).toBe(
      "作り方には、生地の形・焼いたあとにのせる・炙る などがあるよ。",
    );
  });
  it("leaves out a way the player cannot use yet, and is null when none is open", () => {
    expect(howLayerMethodsLineJa({ trayOpen: false, finishOpen: true, searOpen: false })).toBe("作り方には、焼いたあとにのせる などがあるよ。");
    expect(howLayerMethodsLineJa({ trayOpen: true, finishOpen: false, searOpen: true })).toBe("作り方には、生地の形・炙る などがあるよ。");
    expect(howLayerMethodsLineJa({ trayOpen: false, finishOpen: false, searOpen: false })).toBeNull();
  });
  it("reads no research target, recipe, matcher or hint (its only inputs are three player-state booleans)", () => {
    const src = readFileSync(join(__dirname, "howLayerMethods.ts"), "utf8");
    expect(src).not.toMatch(/^import (?!\{ t \} from "\.\.\/i18n";)/m); // only the dictionary lookup
  });
});
