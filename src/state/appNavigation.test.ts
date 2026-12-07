import { describe, expect, it } from "vitest";
import {
  buildHistoryState,
  isHomeTab,
  parseHistoryState,
  shopBackLabelFor,
  snapshotsEqual,
} from "./appNavigation";

describe("appNavigation (Issue #1038)", () => {
  it("recognizes the four bottom-tab screens", () => {
    expect(isHomeTab("HOME")).toBe(true);
    expect(isHomeTab("CHANGELOG")).toBe(true);
    expect(isHomeTab("SHOP")).toBe(true);
    expect(isHomeTab("SETTINGS")).toBe(true);
    expect(isHomeTab("ORDER_BOARD")).toBe(false);
    expect(isHomeTab("LUNCH_RUSH")).toBe(false);
    expect(isHomeTab("GAME")).toBe(false);
  });

  it("round-trips history state with order highlight, return target, and LUNCH_RUSH screen", () => {
    const built = buildHistoryState(3, 2, {
      screen: "SHOP",
      overlay: null,
      shopHighlightIds: ["mushroom", "egg"],
      shopReturn: { kind: "ORDER_BOARD" },
    });
    expect(parseHistoryState(built)).toEqual(built);

    const lunch = buildHistoryState(4, 0, { screen: "LUNCH_RUSH", overlay: null });
    expect(parseHistoryState(lunch)).toEqual(lunch);
  });

  it("rejects malformed or foreign history.state payloads safely", () => {
    expect(parseHistoryState(null)).toBeNull();
    expect(parseHistoryState({})).toBeNull();
    expect(parseHistoryState({ tetoNav: true, seq: -1, parentSeq: null, snapshot: { screen: "HOME", overlay: null } })).toBeNull();
    expect(parseHistoryState({ tetoNav: true, seq: 1, parentSeq: 0, snapshot: { screen: "UNKNOWN", overlay: null } })).toBeNull();
  });

  it("maps shopReturn targets to clear Japanese back labels", () => {
    expect(shopBackLabelFor(null)).toBeNull();
    expect(shopBackLabelFor({ kind: "ORDER_BOARD" })).toBe("注文へ戻る");
    expect(shopBackLabelFor({ kind: "DEX", screen: "HOME" })).toBe("図鑑へ戻る");
    expect(shopBackLabelFor({ kind: "SCREEN", screen: "DINNER", label: "特別注文へ戻る" })).toBe("特別注文へ戻る");
  });

  it("compares navigation snapshots structurally", () => {
    expect(
      snapshotsEqual(
        { screen: "SHOP", overlay: null, shopHighlightIds: ["mushroom"], shopReturn: { kind: "ORDER_BOARD" } },
        { screen: "SHOP", overlay: null, shopHighlightIds: ["mushroom"], shopReturn: { kind: "ORDER_BOARD" } },
      ),
    ).toBe(true);
    expect(
      snapshotsEqual(
        { screen: "SHOP", overlay: null, shopHighlightIds: ["mushroom"], shopReturn: { kind: "ORDER_BOARD" } },
        { screen: "SHOP", overlay: null },
      ),
    ).toBe(false);
  });
});
