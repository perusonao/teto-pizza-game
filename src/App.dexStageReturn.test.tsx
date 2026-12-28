import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import App from "./App";
import { withPlayedShop } from "../e2e/support/playedShop";
import { SAVE_STORAGE_KEY } from "./state/persistence";

/** #973: the Dex unmounts while the Shop it links to is open; coming back must land on the same stage tab. */

beforeEach(() => {
  window.localStorage.clear();
  window.localStorage.setItem(
    SAVE_STORAGE_KEY,
    JSON.stringify(withPlayedShop({
      schemaVersion: 2,
      dex: ["margherita", "bismarck"].map((recipeId) => ({ recipeId, discovered: true, bestScore: 70, bestStars: 3, timesMade: 1 })),
      pitzBalance: 500,
      ownedIngredientIds: ["tomato-sauce", "mozzarella", "basil", "egg"],
      missionBest: {},
      inventory: { egg: 30 },
    })),
  );
});
afterEach(() => {
  cleanup();
  window.history.replaceState(null, "", "/");
  window.localStorage.clear();
});

const selectedTab = () => screen.getByRole("dialog", { name: /図鑑/ }).querySelector('[role="tab"][aria-selected="true"]')?.getAttribute("data-dex-tab");

async function openDex(user: ReturnType<typeof userEvent.setup>) {
  await user.click(within(screen.getByTestId("home-tab-bar")).getByRole("button", { name: /図鑑/ }));
}

describe("App: the Dex keeps its stage tab across a Shop visit (#973)", () => {
  it("returns to the stage the player left, and a fresh open starts over", async () => {
    const user = userEvent.setup();
    render(<App />);
    await openDex(user);
    const first = selectedTab();
    const dialog = () => screen.getByRole("dialog", { name: /図鑑/ });
    await user.click(dialog().querySelector('[data-dex-tab="2"]') as HTMLElement);
    expect(selectedTab()).toBe("2");

    const toShop = dialog().querySelector(".dex-card__tag-cta--shop") as HTMLElement;
    await user.click(toShop);
    await user.click(await screen.findByRole("button", { name: /図鑑へ戻る/ }));
    expect(selectedTab()).toBe("2");

    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog", { name: /図鑑/ })).toBeNull();
    await openDex(user);
    expect(selectedTab()).toBe(first);
  });
});
