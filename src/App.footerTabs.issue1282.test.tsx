import "@testing-library/jest-dom/vitest";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import App from "./App";

// Issue #1282: the Dex and the regulars book, opened as footer tabs, keep the 5-tab footer.
beforeEach(() => window.localStorage.clear());
afterEach(() => {
  cleanup();
  window.localStorage.clear();
});

function dexPanel(): HTMLElement {
  return document.querySelector(".dex-overlay") as HTMLElement;
}

describe("Issue #1282: footer tabs on 図鑑 / 常連帳", () => {
  it("図鑑 tab keeps the footer, marks 図鑑 current, and switches straight to another tab", async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(within(screen.getByTestId("home-tab-bar")).getByRole("button", { name: /図鑑/ }));
    const overlay = dexPanel();
    expect(overlay).toHaveClass("dex-overlay--tab");
    const bar = within(overlay).getByTestId("home-tab-bar");
    expect(bar).toHaveAttribute("data-active-tab", "DEX");
    expect(within(bar).getAllByRole("button")).toHaveLength(5);
    await user.click(within(bar).getByRole("button", { name: /市場/ }));
    expect(document.querySelector(".dex-overlay")).toBeNull();
    // 市場 tab reached directly (a fresh save shows the shop slot picker as the market surface).
    expect(screen.queryByTestId("shop-screen") ?? screen.queryByTestId("shop-slot-picker")).not.toBeNull();
  });

  it("常連帳 keeps the footer with 常連帳 current, and 図鑑 opens straight from it", async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByTestId("home-open-regulars-book"));
    const book = screen.getByTestId("regulars-book");
    const bar = within(book).getByTestId("home-tab-bar");
    expect(bar).toHaveAttribute("data-active-tab", "REGULARS");
    expect(within(bar).getAllByRole("button")).toHaveLength(5);
    await user.click(within(bar).getByRole("button", { name: /図鑑/ }));
    expect(within(dexPanel()).getByTestId("home-tab-bar")).toHaveAttribute("data-active-tab", "DEX");
  });

  it("図鑑 → ホーム tab closes the overlay back to HOME", async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(within(screen.getByTestId("home-tab-bar")).getByRole("button", { name: /図鑑/ }));
    await user.click(within(within(dexPanel()).getByTestId("home-tab-bar")).getByRole("button", { name: /ホーム/ }));
    expect(document.querySelector(".dex-overlay")).toBeNull();
    expect(screen.getByTestId("home-tab-bar")).toHaveAttribute("data-active-tab", "HOME");
  });
});
