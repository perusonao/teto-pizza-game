import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import App from "./App";
import { withPlayedShop } from "../e2e/support/playedShop";
import { SAVE_STORAGE_KEY } from "./state/persistence";

/** #1221: editing the supply slots replaces the Shop on screen; the cart must survive the round trip. */

beforeEach(() => {
  window.localStorage.clear();
  window.localStorage.setItem(
    SAVE_STORAGE_KEY,
    JSON.stringify(
      withPlayedShop({
        schemaVersion: 2,
        dex: [{ recipeId: "margherita", discovered: true, bestScore: 70, bestStars: 3, timesMade: 1 }],
        pitzBalance: 500,
        ownedIngredientIds: ["tomato-sauce", "mozzarella", "basil", "egg"],
        unlockedForShopIngredientIds: ["egg"],
        missionBest: {},
        inventory: { egg: 30 },
      }),
    ),
  );
});
afterEach(() => {
  cleanup();
  window.history.replaceState(null, "", "/");
  window.localStorage.clear();
});

async function openMarket(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByTestId("home-action-shop"));
}
const addEgg = (user: ReturnType<typeof userEvent.setup>) => user.click(screen.getByRole("button", { name: /たまご.*増やす/ }));

describe("App: the market keeps its cart across a supply-slot edit (#1221)", () => {
  it("cancelling the editor keeps the cart", async () => {
    const user = userEvent.setup();
    render(<App />);
    await openMarket(user);
    await addEgg(user);
    const total = screen.getByTestId("market-cart-total").textContent;
    await user.click(screen.getByTestId("market-edit-supply"));
    await user.click(screen.getByRole("button", { name: "やめる" }));
    expect(screen.getByTestId("market-cart-total").textContent).toBe(total);
  });

  it("browser Back out of the editor keeps the cart", async () => {
    const user = userEvent.setup();
    render(<App />);
    await openMarket(user);
    await addEgg(user);
    const total = screen.getByTestId("market-cart-total").textContent;
    await user.click(screen.getByTestId("market-edit-supply"));
    act(() => window.history.back());
    await waitFor(() => expect(screen.getByTestId("market-cart-total").textContent).toBe(total));
  });

  it("leaving the Shop still starts with an empty cart", async () => {
    const user = userEvent.setup();
    render(<App />);
    await openMarket(user);
    await addEgg(user);
    await user.click(screen.getByTestId("market-edit-supply"));
    await user.click(screen.getByRole("button", { name: "やめる" }));
    await user.click(screen.getByRole("button", { name: /^ホーム$/ }));
    await openMarket(user);
    expect(screen.queryByTestId("market-cart-bar")).toBeNull();
  });
});
