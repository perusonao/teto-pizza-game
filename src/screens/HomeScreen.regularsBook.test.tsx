import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { HomeScreen } from "./HomeScreen";
import { EMPTY_DEX } from "../state/dex";
import { FRESH_HOME_SHOP_PROPS } from "./homeScreenTestFixtures";

afterEach(cleanup);

/** Issue #1220: HOME opens 常連帳 through a wide card; absent when the regulars feature is not wired. */
function renderHome(onOpenRegularsBook?: () => void) {
  render(
    <HomeScreen
      {...FRESH_HOME_SHOP_PROPS}
      pitzBalance={0}
      dex={EMPTY_DEX}
      onTakeOrder={vi.fn()}
      onStartLunchRush={vi.fn()}
      onOpenDex={vi.fn()}
      onOpenShop={vi.fn()}
      onOpenSettings={vi.fn()}
      onOpenRegularsBook={onOpenRegularsBook}
    />,
  );
}

describe("HomeScreen 常連帳 entry (#1220)", () => {
  it("shows the card and calls onOpenRegularsBook on tap", () => {
    const open = vi.fn();
    renderHome(open);
    const card = screen.getByTestId("home-open-regulars-book");
    expect(card).toHaveTextContent("常連帳");
    fireEvent.click(card);
    expect(open).toHaveBeenCalledTimes(1);
  });

  it("renders nothing when not wired", () => {
    renderHome();
    expect(screen.queryByTestId("home-open-regulars-book")).toBeNull();
  });
});
