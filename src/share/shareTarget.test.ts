import { describe, expect, it } from "vitest";
import { shareCardInputOf, sharePictureFileName, shareTargetOf, type ShareTargetFacts } from "./shareTarget";

const base: ShareTargetFacts = {
  resultScreen: true,
  completionFailed: false,
  score: { stars: 4, total: 82.4 },
  freeCook: false,
  discoveryKind: null,
  identifiedAwaiting: false,
  recipeNameJa: "マルゲリータ",
};

describe("shareTargetOf (share images PR-2)", () => {
  it("an order / practice result offers the result share, showing everything by default", () => {
    expect(shareTargetOf(base)).toEqual({ kind: "result", recipeNameJa: "マルゲリータ", stars: 4, total: 82.4, defaultSpoilerFree: false });
  });

  it("a menu development that just discovered the recipe offers the discovery card, spoiler-free by default", () => {
    expect(shareTargetOf({ ...base, freeCook: true, discoveryKind: "NEW_DISCOVERY" })).toMatchObject({ kind: "discovery", defaultSpoilerFree: true });
  });

  it.each([
    ["not on the result screen (mission, dinner run, cooking)", { resultScreen: false }],
    ["a failed pizza", { completionFailed: true }],
    ["no score (original pizza)", { score: null }],
    ["a known recipe made freely", { freeCook: true, discoveryKind: "ALREADY_DISCOVERED" }],
    ["an original free pizza", { freeCook: true, discoveryKind: null }],
    ["an identified recipe waiting for its stage", { freeCook: true, discoveryKind: "NEW_DISCOVERY", identifiedAwaiting: true }],
  ] as const)("no share: %s", (_label, patch) => {
    expect(shareTargetOf({ ...base, ...patch })).toBeNull();
  });

  it("builds the picture input for each switch position", () => {
    const result = shareTargetOf(base)!;
    expect(shareCardInputOf(result, true)).toEqual({ kind: "result", recipeNameJa: "マルゲリータ", stars: 4, total: 82.4, spoilerFree: true });
    const discovery = shareTargetOf({ ...base, freeCook: true, discoveryKind: "NEW_DISCOVERY" })!;
    expect(shareCardInputOf(discovery, false)).toEqual({ kind: "discovery", recipeNameJa: "マルゲリータ", spoilerFree: false });
  });

  it("names the file by kind and local time", () => {
    expect(sharePictureFileName("discovery", new Date(2026, 11, 4, 9, 5))).toBe("teto-pizza-discovery-20261204-0905.png");
    expect(sharePictureFileName("result", new Date(2026, 0, 31, 23, 59))).toBe("teto-pizza-result-20260131-2359.png");
  });
});
