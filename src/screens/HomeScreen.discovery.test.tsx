import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import { HomeScreen } from "./HomeScreen";
import { EMPTY_DEX } from "../state/dex";
import { newShopMaterialCount } from "../state/materialEntitlement";
import { STARTER_INGREDIENT_IDS } from "../data/ingredients";
import { FRESH_HOME_SHOP_PROPS } from "./homeScreenTestFixtures";

afterEach(cleanup);

/**
 * Phase 5 (Q11 V2, K8): shop HOME badges, the stage hero (no bubble), 1+3 CTA DOM order, and `newShopMaterialCount`.
 */
function renderHome(p: { dexHasNew?: boolean; locked?: boolean; noStock?: boolean; withDinnerAndChangelog?: boolean }) {
  render(
    <HomeScreen
      {...FRESH_HOME_SHOP_PROPS}
      pitzBalance={0}
      dex={EMPTY_DEX}
      onTakeOrder={vi.fn()}
      onStartLunchRush={vi.fn()}
      onStartFreeCook={vi.fn()}
      lunchRushNoCookable={p.noStock}
      lunchRushLocked={p.locked ?? false}
      onOpenDex={vi.fn()}
      onOpenShop={vi.fn()}
      onOpenSettings={vi.fn()}
      dexHasNew={p.dexHasNew}
      onOpenDinner={p.withDinnerAndChangelog ? vi.fn() : undefined}
      onOpenChangelog={p.withDinnerAndChangelog ? vi.fn() : undefined}
    />,
  );
}

describe("HOME badges and bubble (shop model)", () => {
  it("status bar Dex button shows NEW only while dexHasNew is true", () => {
    renderHome({ dexHasNew: true });
    expect(within(screen.getByRole("button", { name: /ピザ図鑑を開く/ })).getByText("NEW")).toBeInTheDocument();
    cleanup();
    renderHome({});
    expect(document.querySelectorAll(".home-menu__badge")).toHaveLength(0);
  });

  it("marks only the footer market when stock runs out", () => {
    renderHome({ noStock: true });
    const market = screen.getByRole("button", { name: "市場" });
    expect(within(market).getByTestId("market-low-stock")).toBeInTheDocument();
    expect(market).toHaveAttribute("aria-description", "在庫不足");
    cleanup();
    renderHome({});
    expect(screen.queryByTestId("market-low-stock")).toBeNull();
  });

  it("the hero is the stage illustration, with no speech bubble (#959)", () => {
    renderHome({});
    expect(document.querySelector(".home-hero--stage")).toBeInTheDocument();
    expect(document.querySelector(".home-hero__bubble")).toBeNull();
  });

  it("the 1+3 CTA DOM order is unchanged by the badges", () => {
    renderHome({ dexHasNew: true, locked: true, withDinnerAndChangelog: true });
    const ctas = Array.from(document.querySelectorAll(".home-cta-row .cta-button"));
    expect(ctas.map((b) => b.textContent?.trim())).toEqual(["注文を受ける", "メニュー開発", "ランチラッシュ", "特別注文"]);
    // #1134: each CTA leads with its dedicated SVG icon (no emoji).
    expect(ctas.map((b) => b.querySelector("[data-ui-icon]")?.getAttribute("data-ui-icon"))).toEqual([
      "receipt",
      "palette",
      "stopwatch",
      "moon",
    ]);
  });

  it("newShopMaterialCount counts unlocked-but-not-bought finite materials only", () => {
    expect(newShopMaterialCount([...STARTER_INGREDIENT_IDS], ["egg", "bacon"])).toBe(2);
    expect(newShopMaterialCount([...STARTER_INGREDIENT_IDS, "egg"], ["egg", "bacon"])).toBe(1);
    expect(newShopMaterialCount([...STARTER_INGREDIENT_IDS], [...STARTER_INGREDIENT_IDS])).toBe(0);
  });
});

describe("HOME dedicated icons (#1134 pilot)", () => {
  it("none of the replaced emoji remain on HOME; every icon is decorative and the buttons keep text names", () => {
    renderHome({ withDinnerAndChangelog: true });
    const home = document.querySelector(".home-screen")!;
    for (const emoji of ["🍕", "⭐", "🪙", "📋", "🚩", "🔬", "🧾", "🎨", "🛒", "⏱", "🌙", "🏠", "🔔", "🛍", "⚙", "›"]) {
      expect(home.textContent, emoji).not.toContain(emoji);
    }
    const icons = Array.from(home.querySelectorAll("[data-ui-icon]"));
    expect(icons.map((i) => i.getAttribute("data-ui-icon"))).toEqual([
      "pizza", "bell", "star", "coin", "menu", "flag", "microscope", "receipt", "disclosureRight", "palette", "stopwatch", "moon", "bulb", "disclosureRight", "home", "bag", "book", "gear",
    ]);
    for (const icon of icons) expect(icon).toHaveAttribute("aria-hidden", "true");
    // The accessible names come from text, never from an icon glyph.
    expect(screen.getByRole("button", { name: "注文を受ける" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "メニュー開発" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "ランチラッシュ" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /特別注文/ })).toBeInTheDocument();
  });
});
