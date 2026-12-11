import "@testing-library/jest-dom/vitest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import App from "./App";
import { HOME_TETO_VARIANTS } from "./screens/homeTetoVariants";
import { STARTER_INGREDIENT_IDS } from "./data/ingredients";
import { SAVE_STORAGE_KEY } from "./state/persistence";

/**
 * Phase 4 UI P4 + Issue #959: under the shop model (the production default) the HOME hero shows the current stage's
 * shop picture (0 / 40 / 110 / 210 / 340) on a clean pale-cream stage, with the dog sidekicks (Mito / Blue), speech
 * bubble, oven glow and dark brown top header removed.
 */

function seedReputation(reputation: number): void {
  window.localStorage.setItem(
    SAVE_STORAGE_KEY,
    JSON.stringify({
      schemaVersion: 2,
      dex: [{ recipeId: "margherita", discovered: true, bestScore: 70, bestStars: 3, timesMade: 1 }],
      pitzBalance: 100,
      ownedIngredientIds: [...STARTER_INGREDIENT_IDS],
      missionBest: {},
      inventory: Object.fromEntries(STARTER_INGREDIENT_IDS.map((id) => [id, 30])),
      shopProgress: { reputation, grantedMenuRecipeIds: ["margherita"] },
    }),
  );
}

beforeEach(() => window.localStorage.clear());
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  window.localStorage.clear();
});

describe("P4 / #959 HOME hero (shop model): the shop picture follows the stage without dogs or bubble", () => {
  it("a fresh save shows the 屋台 on the cream stage, with Mito, Blue, speech bubble and dark header removed", () => {
    render(<App />);
    const hero = screen.getByTestId("home-hero-shop");
    expect(hero).toHaveAttribute("data-shop-hero", "stall");
    expect(hero).toHaveAccessibleName("てっちゃんの屋台");
    expect(screen.queryByAltText("ミト")).toBeNull();
    expect(screen.queryByAltText("ブルー")).toBeNull();
    expect(document.querySelector(".home-hero__sidekick")).toBeNull();
    expect(document.querySelector(".home-hero__bubble")).toBeNull();
    expect(document.querySelector(".home-hero__oven-glow")).toBeNull();
    const teto = screen.getByTestId("home-hero-teto");
    expect(teto).toHaveAccessibleName("てっちゃん");
    expect(teto.parentElement).toBe(hero.parentElement);
    expect(HOME_TETO_VARIANTS).toContain(teto.getAttribute("src"));
    expect(document.querySelector(".app-header--shop-sign")).toBeNull();
    expect(screen.getByTestId("home-sign")).toHaveClass("home-sign--cream");
    expect(screen.getByTestId("home-rank-badge")).toHaveTextContent("見習い（屋台）");
  });

  it.each([
    [39, "stall", "屋台"],
    [40, "small", "小さな店"],
    [110, "popular", "人気店"],
    [210, "famous", "有名店"],
    [340, "legendary", "伝説の店"],
  ])("reputation %i shows %s (%s), matching the status rank badge, with no dogs", (reputation, key, stage) => {
    seedReputation(reputation);
    render(<App />);
    expect(screen.getByTestId("home-hero-shop")).toHaveAttribute("data-shop-hero", key);
    expect(screen.getByTestId("home-hero-shop")).toHaveAccessibleName(`てっちゃんの${stage}`);
    expect(screen.getByTestId("home-reputation").textContent).toContain(`（${stage}）`);
    expect(screen.getByTestId("home-rank-badge").textContent).toContain(`（${stage}）`);
    expect(screen.queryByAltText("ミト")).toBeNull();
    expect(screen.queryByAltText("ブルー")).toBeNull();
  });

  it("keeps the chosen cutout on rerender and draws again on navigation back to HOME", async () => {
    const user = userEvent.setup();
    const random = vi.spyOn(Math, "random").mockReturnValue(0);
    const { rerender } = render(<App />);
    expect(screen.getByTestId("home-hero-teto")).toHaveAttribute("src", HOME_TETO_VARIANTS[0]);

    random.mockReturnValue(0.99);
    rerender(<App />);
    expect(screen.getByTestId("home-hero-teto")).toHaveAttribute("src", HOME_TETO_VARIANTS[0]);

    await user.click(screen.getByRole("button", { name: /注文を受ける/ }));
    expect(screen.queryByTestId("home-hero-teto")).toBeNull();
    await user.click(screen.getByRole("button", { name: /ホーム/ }));
    expect(screen.getByTestId("home-hero-teto")).toHaveAttribute("src", HOME_TETO_VARIANTS.at(-1));
    expect(screen.getByTestId("home-hero-shop")).toHaveAttribute("data-shop-hero", "stall");
  });

  it("#966: consolidates rank badge and next-rank countdown in one rank panel and labels the research point pill", () => {
    render(<App />);
    const rankPanel = screen.getByTestId("home-rank-panel");
    expect(rankPanel).toContainElement(screen.getByTestId("home-rank-badge"));
    expect(rankPanel).toContainElement(screen.getByTestId("home-rank-next"));
    // #1002 PR-D (design §6.1): the countdown is the rank-up card's reputation line (until PR-D: 「次のランクまで あと 15（駆け出し）」).
    expect(screen.getByTestId("home-rank-next")).toHaveTextContent("駆け出しの評判まで あと 15");
    const rpPill = screen.getByTestId("home-research-points");
    expect(rankPanel).toContainElement(rpPill);
    expect(rpPill).toHaveTextContent("研究 0");
    // #1134: the glyph is the dedicated SVG icon (no emoji), decorative -- the accessible name is the text label.
    expect(rpPill.querySelector("[data-ui-icon=microscope]")).not.toBeNull();
    expect(rpPill.textContent).not.toContain("\u{1F52C}");
    expect(rpPill).toHaveAttribute("aria-label", expect.stringContaining("研究ポイント 0"));
  });
});
