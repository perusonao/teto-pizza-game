import "@testing-library/jest-dom/vitest";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import App from "./App";
import { SAVE_STORAGE_KEY } from "./state/persistence";

/**
 * Issue #1221: the sub-views a screen opens over itself (常連帳・メニューの入れ替え・仕入れ枠の入れ替え) have their own history
 * entry, so the browser Back (Android / iPhone swipe) returns to that screen instead of jumping past it to HOME.
 */
function seed(): void {
  window.localStorage.setItem(
    SAVE_STORAGE_KEY,
    JSON.stringify({
      schemaVersion: 2,
      dex: ["margherita", "funghi", "bismarck"].map((recipeId) => ({ recipeId, discovered: true, bestScore: 60, bestStars: 2, timesMade: 1 })),
      pitzBalance: 500,
      ownedIngredientIds: ["tomato-sauce", "mozzarella", "basil", "egg", "mushroom"],
      inventory: { egg: 5, mushroom: 5 },
      missionBest: {},
      shopProgress: { reputation: 40, grantedMenuRecipeIds: [] },
      shopGrowth: {
        v: 1,
        rank: 2,
        promotionCutover: 1,
        starterLedger: { "tomato-sauce": { in: 1000, out: 0 }, mozzarella: { in: 3000, out: 0 }, basil: { in: 2000, out: 0 } },
        starterRefill: { lastSlot: Math.floor((Date.now() + 9 * 3600e3) / (3 * 3600e3)) },
        grants: ["starter-initial"],
      },
      shopSetup: {
        v: 1,
        menu: { rev: 1, recipeIds: ["margherita", "funghi", "bismarck"] },
        supply: { rev: 1, ingredientIds: ["egg", "mushroom"] },
      },
    }),
  );
}

beforeEach(() => {
  window.localStorage.clear();
  window.history.replaceState(null, "", "/");
  seed();
});

afterEach(() => {
  cleanup();
  window.localStorage.clear();
});

/** jsdom traverses history asynchronously. */
async function browser(move: "back" | "forward") {
  await act(async () => {
    const popped = new Promise((resolve) => window.addEventListener("popstate", resolve, { once: true }));
    window.history[move]();
    await popped;
  });
}

const CASES = [
  {
    name: "常連帳",
    open: ["home-action-order", "order-board-open-book"],
    sub: "regulars-book",
    closeButton: "regulars-book-back",
    parent: "order-board",
  },
  {
    name: "メニューの入れ替え",
    open: ["home-action-order", "order-board-edit-menu"],
    sub: "shop-slot-picker",
    closeButton: "slot-picker-close",
    parent: "order-board",
  },
  {
    name: "仕入れ枠の入れ替え",
    open: ["home-action-shop", "market-edit-supply"],
    sub: "shop-slot-picker",
    closeButton: "slot-picker-close",
    parent: "shop-screen",
  },
] as const;

async function openSubView(user: ReturnType<typeof userEvent.setup>, [first, second]: readonly [string, string]) {
  if (first === "home-action-order") await user.click(screen.getByRole("button", { name: /注文を受ける/ }));
  else await user.click(screen.getByTestId(first));
  await user.click(screen.getByTestId(second));
}

describe.each(CASES)("browser back from $name (#1221)", ({ open, sub, closeButton, parent }) => {
  it("returns to the screen that opened it, then HOME; forward opens it again", async () => {
    const user = userEvent.setup();
    render(<App />);
    await openSubView(user, open);
    expect(screen.getByTestId(sub)).toBeInTheDocument();

    await browser("back");
    expect(screen.getByTestId(parent)).toBeInTheDocument();
    expect(screen.queryByTestId(sub)).toBeNull();

    await browser("forward");
    expect(screen.getByTestId(sub)).toBeInTheDocument();

    await browser("back");
    await browser("back");
    expect(document.querySelector(".home-screen")).toBeInTheDocument();
  });

  it("closing it with its own button leaves no extra history entry: one back then reaches HOME", async () => {
    const user = userEvent.setup();
    render(<App />);
    await openSubView(user, open);
    const popped = new Promise((resolve) => window.addEventListener("popstate", resolve, { once: true }));
    await user.click(screen.getByTestId(closeButton));
    await act(async () => {
      await popped;
    });
    await waitFor(() => expect(screen.getByTestId(parent)).toBeInTheDocument());

    await browser("back");
    expect(document.querySelector(".home-screen")).toBeInTheDocument();
  });
});

describe("confirming the slot editor (#1221)", () => {
  it("returns to the order board and does not reopen on back", async () => {
    const user = userEvent.setup();
    render(<App />);
    await openSubView(user, ["home-action-order", "order-board-edit-menu"]);
    const popped = new Promise((resolve) => window.addEventListener("popstate", resolve, { once: true }));
    await user.click(screen.getByTestId("slot-picker-confirm"));
    await act(async () => {
      await popped;
    });
    expect(screen.getByTestId("order-board")).toBeInTheDocument();
    await browser("back");
    expect(document.querySelector(".home-screen")).toBeInTheDocument();
    expect(screen.queryByTestId("shop-slot-picker")).toBeNull();
  });
});
