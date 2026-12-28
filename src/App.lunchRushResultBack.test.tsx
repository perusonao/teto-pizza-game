import "@testing-library/jest-dom/vitest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import App from "./App";
import { seedShopSave } from "./test/shopEntry";

beforeEach(() => {
  window.localStorage.clear();
  window.history.replaceState(null, "", "/");
});

afterEach(() => {
  vi.restoreAllMocks();
  cleanup();
  window.localStorage.clear();
});

describe("browser Back from the Lunch Rush RESULT (Issue #1221)", () => {
  it("ends the run, so the next 注文を受ける does not show the old result", async () => {
    seedShopSave({
      dex: [{ recipeId: "margherita", discovered: true, bestScore: 80, bestStars: 3, timesMade: 2 }],
    });
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole("button", { name: /ランチラッシュ/ }));
    await user.click(screen.getByRole("button", { name: "スタート" }));

    const later = Date.now() + 60 * 60 * 1000;
    vi.spyOn(Date, "now").mockReturnValue(later);
    await waitFor(() => expect(document.querySelector(".mission-overlay__panel")).toBeInTheDocument());

    await act(async () => {
      window.history.back();
      await new Promise((resolve) => window.addEventListener("popstate", resolve, { once: true }));
    });
    expect(document.querySelector(".home-screen")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /注文を受ける/ }));
    expect(document.querySelector(".mission-overlay__panel")).not.toBeInTheDocument();
    expect(screen.getByTestId("order-board")).toBeInTheDocument();
  });
});
