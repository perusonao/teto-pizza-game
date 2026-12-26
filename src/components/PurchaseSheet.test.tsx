import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { PurchaseSheet } from "./PurchaseSheet";
import { createMockStore } from "../state/purchase/mockStore";
import { createWebStore } from "../state/purchase/store";
import { ENTITLEMENT_STORAGE_KEY, readEntitlementRecord } from "../state/purchase/entitlement";
import type { StorageLike } from "../state/persistence";
import { setDefaultStorageOverride } from "../state/persistence";

/** 本編購入 1.0 PR-4（§7、D-5・D-7・D-8）: 購入画面。ストアは模擬実装、権利の控えはメモリのストレージ。 */

function memoryStorage(): StorageLike {
  const data = new Map<string, string>();
  return { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v), removeItem: (k) => void data.delete(k) };
}

afterEach(() => {
  cleanup();
  setDefaultStorageOverride(undefined);
});

function setup(props: Partial<Parameters<typeof PurchaseSheet>[0]> = {}) {
  const storage = memoryStorage();
  setDefaultStorageOverride(storage);
  const store = props.store ?? createMockStore();
  const onEntitlementGranted = vi.fn();
  const onClose = vi.fn();
  render(
    <PurchaseSheet
      store={store}
      waitingCount={0}
      autoPrompt={null}
      onEntitlementGranted={onEntitlementGranted}
      onClose={onClose}
      now={() => new Date("2026-12-14T00:00:00Z")}
      {...props}
    />,
  );
  return { storage, store, onEntitlementGranted, onClose };
}

describe("PurchaseSheet", () => {
  it("shows the D-7 copy, the store's price with （税込） for Japan, and the family line on iOS", async () => {
    setup({ waitingCount: 3 });
    expect(screen.getByRole("dialog")).toHaveTextContent("お店の続き、いっしょに作ろう！");
    expect(screen.getByTestId("purchase-sheet-waiting")).toHaveTextContent("判明している3品は、買ったらすぐメニューに入るよ！");
    expect(await screen.findByText("¥1,000（税込）・1回きりのお支払い")).toBeInTheDocument();
    expect(screen.getByTestId("purchase-sheet-buy")).toHaveTextContent("¥1,000で本編を買う");
    expect(screen.getByTestId("purchase-sheet-terms")).toHaveTextContent("お支払いはApp Storeのアカウントで、購入を確定したときに行われます。");
    expect(screen.getByTestId("purchase-sheet-family")).toBeInTheDocument();
    expect(screen.getByText("広告はありません（無料のあいだも、買ったあとも）")).toBeInTheDocument();
  });

  it("never writes a fixed price: another storefront's string as is, without （税込）", async () => {
    setup({ store: createMockStore({ platform: "android", product: { priceString: "$6.99", storefrontCountry: "US" } }) });
    expect(await screen.findByText("$6.99・1回きりのお支払い")).toBeInTheDocument();
    expect(screen.getByTestId("purchase-sheet-terms")).toHaveTextContent("Google Play");
    expect(screen.queryByTestId("purchase-sheet-family")).toBeNull();
  });

  it("the web: no price or buy button, the app line instead (D-6)", () => {
    setup({ store: createWebStore() });
    expect(screen.getByTestId("purchase-sheet-web")).toHaveTextContent("本編はアプリで購入できます（App Store・Google Play）");
    expect(screen.queryByTestId("purchase-sheet-buy")).toBeNull();
    expect(screen.queryByTestId("purchase-sheet-restore")).toBeNull();
  });

  it("the auto prompt's line (D-8) renders dedicated UiIcon SVGs without raw emoji (#1134)", () => {
    setup({ autoPrompt: "conditions" });
    const conditionsBanner = screen.getByTestId("purchase-sheet-auto");
    expect(conditionsBanner).toHaveTextContent("職人の条件がそろったよ！昇格は本編で遊べるよ");
    expect(conditionsBanner.textContent).not.toContain("🎉");
    expect(conditionsBanner.querySelector('[data-ui-icon="sparkle"][aria-hidden="true"] svg')).not.toBeNull();
    cleanup();

    setup({ autoPrompt: "reputation" });
    const reputationBanner = screen.getByTestId("purchase-sheet-auto");
    expect(reputationBanner).toHaveTextContent("評判が職人の目安に届いたよ！職人からの続きは本編で遊べるよ");
    expect(reputationBanner.textContent).not.toContain("⭐");
    expect(reputationBanner.querySelector('[data-ui-icon="star"][aria-hidden="true"] svg')).not.toBeNull();
  });

  it("buying: writes the record, tells App, and thanks", async () => {
    const { onEntitlementGranted, storage } = setup();
    fireEvent.click(await screen.findByText("¥1,000で本編を買う"));
    expect(await screen.findByTestId("purchase-sheet-done")).toHaveTextContent("ありがとう！これでお店をもっと大きくできるね。");
    expect(onEntitlementGranted).toHaveBeenCalledTimes(1);
    expect(readEntitlementRecord(storage)).toMatchObject({ fullGame: true, ownership: "purchased" });
  });

  it.each([
    [{ kind: "cancelled" } as const, "購入をやめました。お支払いはされていません。"],
    [{ kind: "pending" } as const, "お支払いの手続きがまだ終わっていません。終わると自動で本編が開きます。"],
    [{ kind: "failed", reason: "network" } as const, "購入できませんでした。通信を確かめて、もう一度お試しください。"],
  ])("buying %o: the message, no record, App not told", async (outcome, message) => {
    const { onEntitlementGranted, storage } = setup({ store: createMockStore({ purchaseOutcome: outcome }) });
    fireEvent.click(await screen.findByText("¥1,000で本編を買う"));
    expect(await screen.findByTestId("purchase-sheet-status")).toHaveTextContent(message);
    expect(onEntitlementGranted).not.toHaveBeenCalled();
    expect(storage.getItem(ENTITLEMENT_STORAGE_KEY)).toBeNull();
  });

  it("restore: found / not found", async () => {
    const found = setup({ store: createMockStore({ entitlement: { fullGame: true, ownership: "family-shared" } }) });
    fireEvent.click(screen.getByTestId("purchase-sheet-restore"));
    expect(await screen.findByTestId("purchase-sheet-done")).toHaveTextContent("本編の購入を復元しました。");
    expect(found.onEntitlementGranted).toHaveBeenCalledTimes(1);
    expect(readEntitlementRecord(found.storage)).toMatchObject({ fullGame: true, ownership: "family-shared" });
    cleanup();

    const missing = setup();
    fireEvent.click(screen.getByTestId("purchase-sheet-restore"));
    expect(await screen.findByTestId("purchase-sheet-status")).toHaveTextContent(
      "復元できる購入が見つかりませんでした。購入したときと同じApp Storeのアカウントか確かめてください。",
    );
    expect(missing.onEntitlementGranted).not.toHaveBeenCalled();
  });

  it("closes with またあとで, × and the backdrop, but not while the store is working", async () => {
    let resolve: (v: { kind: "cancelled" }) => void = () => {};
    const store = createMockStore();
    store.purchase = () => new Promise((r) => (resolve = r));
    const { onClose } = setup({ store });
    fireEvent.click(await screen.findByText("¥1,000で本編を買う"));
    expect(screen.getByTestId("purchase-sheet-status")).toHaveTextContent("購入の手続き中…");
    fireEvent.click(screen.getByTestId("purchase-sheet"));
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.getByTestId("purchase-sheet-later")).toBeDisabled();
    expect(onClose).not.toHaveBeenCalled();
    resolve({ kind: "cancelled" });
    await screen.findByText("購入をやめました。お支払いはされていません。");
    fireEvent.click(screen.getByTestId("purchase-sheet-later"));
    fireEvent.click(screen.getByRole("button", { name: "購入画面を閉じる" }));
    fireEvent.click(screen.getByTestId("purchase-sheet"));
    expect(onClose).toHaveBeenCalledTimes(3);
  });

  it("price unavailable: the buy button says so and stays disabled (not a perpetual loading label)", async () => {
    const store = createMockStore();
    store.getProduct = async () => null;
    setup({ store });
    expect(await screen.findByTestId("purchase-sheet-price")).toHaveTextContent("価格を読み込めませんでした");
    expect(screen.getByTestId("purchase-sheet-buy")).toHaveTextContent("いまは購入できません");
    expect(screen.getByTestId("purchase-sheet-buy")).toBeDisabled();
  });

  it("purchase restricted (not-allowed): its own line, for buying and for restoring", async () => {
    const store = createMockStore();
    store.purchase = async () => ({ kind: "failed", reason: "not-allowed" });
    store.restore = async () => ({ kind: "failed", reason: "not-allowed" });
    const { onEntitlementGranted } = setup({ store });
    fireEvent.click(await screen.findByText("¥1,000で本編を買う"));
    expect(await screen.findByTestId("purchase-sheet-status")).toHaveTextContent("この端末では購入が制限されています");
    fireEvent.click(screen.getByTestId("purchase-sheet-restore"));
    await screen.findByText(/この端末では購入が制限されています/);
    expect(onEntitlementGranted).not.toHaveBeenCalled();
  });

  it("already owned: thanks and OK only, no price or buy button", () => {
    const { onClose } = setup({ owned: true });
    expect(screen.getByTestId("purchase-sheet-done")).toHaveTextContent("本編は購入済みです。");
    expect(screen.queryByTestId("purchase-sheet-buy")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "OK" }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("pins price, buy, restore and later in one footer so they stay visible while the explanation scrolls", async () => {
    setup();
    const footer = screen.getByTestId("purchase-sheet-footer");
    for (const id of ["purchase-sheet-price", "purchase-sheet-buy", "purchase-sheet-restore", "purchase-sheet-later"]) {
      expect(footer).toContainElement(screen.getByTestId(id));
    }
    expect(footer).not.toContainElement(screen.getByTestId("purchase-sheet-terms"));
  });

  it("ignores same-tick double-click on buy and concurrent buy+restore clicks", async () => {
    let resolvePurchase: (v: { kind: "cancelled" }) => void = () => {};
    const store = createMockStore();
    const purchaseSpy = vi.fn(() => new Promise<{ kind: "cancelled" }>((r) => (resolvePurchase = r)));
    const restoreSpy = vi.fn(async () => ({ kind: "not-found" as const }));
    store.purchase = purchaseSpy;
    store.restore = restoreSpy;

    setup({ store });
    const buyBtn = await screen.findByText("¥1,000で本編を買う");
    const restoreBtn = screen.getByTestId("purchase-sheet-restore");

    // Dispatch two clicks on buy and one on restore in the same synchronous tick (before React re-renders disabled)
    buyBtn.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    buyBtn.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    restoreBtn.dispatchEvent(new MouseEvent("click", { bubbles: true }));

    expect(purchaseSpy).toHaveBeenCalledTimes(1);
    expect(restoreSpy).not.toHaveBeenCalled();

    // After the in-flight purchase settles, the lock is released and restore works normally
    resolvePurchase({ kind: "cancelled" });
    await screen.findByText("購入をやめました。お支払いはされていません。");
    fireEvent.click(restoreBtn);
    await screen.findByText(/復元できる購入が見つかりませんでした/);
    expect(restoreSpy).toHaveBeenCalledTimes(1);
  });

  it("ignores same-tick double-click on restore", async () => {
    let resolveRestore: (v: { kind: "not-found" }) => void = () => {};
    const store = createMockStore();
    const restoreSpy = vi.fn(() => new Promise<{ kind: "not-found" }>((r) => (resolveRestore = r)));
    store.restore = restoreSpy;

    setup({ store });
    const restoreBtn = screen.getByTestId("purchase-sheet-restore");

    restoreBtn.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    restoreBtn.dispatchEvent(new MouseEvent("click", { bubbles: true }));

    expect(restoreSpy).toHaveBeenCalledTimes(1);

    resolveRestore({ kind: "not-found" });
    await screen.findByText(/復元できる購入が見つかりませんでした/);
  });
});
