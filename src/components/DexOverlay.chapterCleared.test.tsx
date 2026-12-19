import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { MENU_CATALOG } from "../data/menuCatalog";
import type { DexState } from "../state/dex";
import { DexOverlay } from "./DexOverlay";

afterEach(cleanup);

function clearedStage1Dex(): DexState {
  return MENU_CATALOG.filter((entry) => entry.chapter === 1).map((entry) => ({
    recipeId: entry.recipeId,
    discovered: true,
    bestScore: 90,
    bestStars: 3,
    timesMade: 1,
  }));
}

describe("DexOverlay chapter-cleared check icon (#1134)", () => {
  it("renders dedicated check SVG icon (no plain ✓ text) in stage tab and chapter heading when cleared", () => {
    const { container } = render(
      <DexOverlay
        dex={clearedStage1Dex()}
        newlyDiscoveredId={null}
        newBestRecipeId={null}
        onClose={vi.fn()}
        shop={{ reputation: 45, grantedMenuRecipeIds: [] }}
      />,
    );

    const tab1 = screen.getByRole("tab", { name: /見習い/ });
    const tab1Meta = tab1.querySelector(".dex-overlay__tab-meta");
    expect(tab1Meta?.textContent).toBe("12/12");
    expect(tab1Meta?.querySelector('[data-chapter-cleared] [data-ui-icon="check"]')).not.toBeNull();

    const chapterCount = container.querySelector(".dex-overlay__chapter-count");
    expect(chapterCount?.textContent).toBe("12/12");
    expect(chapterCount?.querySelector('[data-chapter-cleared] [data-ui-icon="check"]')).not.toBeNull();

    // Uncleared stage 2 tab has no check icon
    const tab2 = screen.getByRole("tab", { name: /一人前/ });
    const tab2Meta = tab2.querySelector(".dex-overlay__tab-meta");
    expect(tab2Meta?.textContent).toBe("0/12");
    expect(tab2Meta?.querySelector("[data-chapter-cleared]")).toBeNull();
  });
});
