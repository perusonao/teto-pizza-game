import "@testing-library/jest-dom/vitest";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import App from "./App";
import { hasFullGameAccess, readEntitlementRecord } from "./state/purchase/entitlement";
import { installFullGameAccessResolver } from "./state/purchase/fullGameAccess";
import { setActivePurchaseStoreForTest } from "./state/purchase/activeStore";
import { resetPurchasePreviewForTest } from "./preview/purchasePreview";
import { applyPromotionPreset } from "./preview/promotionPreview";

/**
 * 本編購入 1.0 PR-4: App の配線。設定の「本編」から購入画面を開き、模擬ストアで買うと、権利の控えが書かれて「本編を遊べます」に変わる。
 * 購入の機能が OFF（本番の既定）では「本編」の欄が無い。判定は main.tsx と同じく `hasFullGameAccess` を渡して読む。
 */

function start(search: string) {
  window.history.replaceState(null, "", `/${search}`);
  resetPurchasePreviewForTest();
  setActivePurchaseStoreForTest(null);
  installFullGameAccessResolver(() => hasFullGameAccess());
}

beforeEach(() => {
  window.localStorage.clear();
});

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  window.history.replaceState(null, "", "/");
  resetPurchasePreviewForTest();
  setActivePurchaseStoreForTest(null);
  installFullGameAccessResolver(null);
});

async function openSettings(user: ReturnType<typeof userEvent.setup>) {
  await user.click(within(screen.getByTestId("home-tab-bar")).getByRole("button", { name: "設定" }));
  expect(screen.getByTestId("settings-screen")).toBeInTheDocument();
}

describe("App: 本編購入 1.0 PR-4", () => {
  it("purchase feature off (production default): no 本編 section, no sheet", async () => {
    start("");
    const user = userEvent.setup();
    render(<App />);
    await openSettings(user);
    expect(screen.queryByTestId("settings-purchase-section")).toBeNull();
    expect(screen.queryByTestId("purchase-sheet")).toBeNull();
  });

  it("purchase feature on: 設定 → 本編を見る → buy with the mock store → the record is written and 設定 says the full game is there", async () => {
    start("?purchasePreview=on");
    const user = userEvent.setup();
    render(<App />);
    await openSettings(user);
    await user.click(screen.getByTestId("settings-purchase-open"));
    const sheet = screen.getByTestId("purchase-sheet");
    expect(sheet).toHaveTextContent("お店の続き、いっしょに作ろう！");
    await user.click(await within(sheet).findByText("¥1,000で本編を買う"));
    expect(await screen.findByTestId("purchase-sheet-done")).toHaveTextContent("ありがとう！");
    expect(readEntitlementRecord()).toMatchObject({ fullGame: true, ownership: "purchased" });
    await user.click(screen.getByRole("button", { name: "OK" }));
    expect(screen.queryByTestId("purchase-sheet")).toBeNull();
    expect(screen.getByTestId("settings-purchase-owned")).toBeInTheDocument();
  });

  it("purchase feature on, 一人前 with the 職人 conditions met (shokunin-ready-short): the auto sheet opens once, then HOME offers 本編を見る", async () => {
    expect(applyPromotionPreset("shokunin-ready-short", window.localStorage)).toBe(true);
    start("?purchasePreview=on");
    const user = userEvent.setup();
    render(<App />);
    // The preset save has no starter-grant marker, so HOME first shows that notice; the sheet waits until HOME is clear.
    const notice = screen.getByTestId("starter-initial-grant-notice");
    expect(screen.queryByTestId("purchase-sheet")).toBeNull();
    await user.click(within(notice).getByRole("button", { name: "確認した" }));
    expect(await screen.findByTestId("purchase-sheet")).toBeInTheDocument();
    expect(screen.getByTestId("purchase-sheet-auto")).toBeInTheDocument();
    await user.click(screen.getByTestId("purchase-sheet-later"));
    expect(screen.queryByTestId("purchase-sheet")).toBeNull();
    expect(screen.getByTestId("home-rank-up-purchase")).toHaveTextContent("本編を見る（職人への昇格）");
  });
});
