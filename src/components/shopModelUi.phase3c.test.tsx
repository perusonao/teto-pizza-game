import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";

// B案 Phase 3c: the screens under the shop model (what `?progression=shop` selects on Preview). The flag is a per-page-load constant,
// so the module is replaced before anything imports it. The legacy side is ./shopModelUi.phase3c.legacy.test.tsx.
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ShopProgressState } from "../logic/progression/shopProgress";
import { HomeScreen } from "../screens/HomeScreen";
import type { DexEntry, DexState } from "../state/dex";
import { ResultPanel } from "./ResultPanel";
import { FRESH_HOME_SHOP_PROPS } from "../screens/homeScreenTestFixtures";

afterEach(cleanup);

const SCORE = { total: 80, stars: 3 as const, matchScore: 80, ingredientScore: 80, placementScore: 80, bakeScore: 80 };
const dexOf = (...ids: string[]): DexState =>
  ids.map((recipeId): DexEntry => ({ recipeId, discovered: true, bestScore: 60, bestStars: 2, timesMade: 1 }));
const shopAt = (reputation: number): ShopProgressState => ({ reputation, grantedMenuRecipeIds: [] });
const PITZ = { baseReward: 100, multiplier: 1, earnedPitz: 100, discoveryBonusPitz: 0, balanceBefore: 0, balanceAfter: 100 } as never;
const GAIN = { earned: 2, stage: 2, balanceAfter: 9 };
// Phase 3d: the points now buy hints, so the line says where (it was 「ヒントと交換できるようになるのは、もう少し先です」 in 3c).
const NOT_YET = "ピザ図鑑やヒント画面で、ヒントと交換できます";

function result(extra: Partial<Parameters<typeof ResultPanel>[0]> = {}) {
  return render(
    <ResultPanel
      completion={{ status: "PASS" }}
      score={SCORE}
      bakeState="perfect"
      sauceScore={null}
      headingJa="おいしい！"
      recipeNameJa="ミートラヴァーズ"
      justDiscovered={false}
      justGotNewBest={false}
      pitzCredit={PITZ}
      onRetrySameRecipe={vi.fn()}
      onBackToPizzaSelect={vi.fn()}
      {...extra}
    />,
  );
}

function home(researchPointBalance: number) {
  return render(
    <HomeScreen
      {...FRESH_HOME_SHOP_PROPS}
      pitzBalance={133}
      dex={dexOf("margherita")}
      shop={shopAt(48)}
      onStartFreeCook={vi.fn()}
      onStartLunchRush={vi.fn()}
      onOpenDinner={vi.fn()}
      onOpenDex={vi.fn()}
      onOpenShop={vi.fn()}
      onOpenSettings={vi.fn()}
      onTakeOrder={vi.fn()}
      researchPointBalance={researchPointBalance}
    />,
  );
}



describe("HOME: the research point pill in the status card", () => {
  it("shows 研究 N (with the microscope SVG icon) in the rank panel, labelled with the name and the 'not yet' line", () => {
    home(2);
    const pill = screen.getByTestId("home-research-points");
    expect(pill).toHaveTextContent("研究 2");
    expect(pill.querySelector("[data-ui-icon=microscope]")).not.toBeNull(); // #1134: SVG icon, not an emoji
    expect(pill).toHaveAttribute("aria-label", `研究ポイント 2（${NOT_YET}）`);
    expect(screen.getByTestId("home-rank-panel")).toContainElement(pill);
  });

  it("a balance of 0 still shows (a save without the key)", () => {
    home(0);
    expect(screen.getByTestId("home-research-points")).toHaveTextContent("研究 0");
  });
});

describe("RESULT: this trial's +N and the balance, on every Free Cooking card", () => {
  it("a matched trial (menu development): concise chip on screen, balance and usage note in the 内訳 modal", () => {
    result({ freeCook: true, discovery: { kind: "NEW_DISCOVERY" } as never, justDiscovered: true, researchPointGain: GAIN });
    const chip = screen.getByTestId("result-research-points");
    expect(chip).toHaveTextContent("研究 +2");
    expect(chip.querySelector('[data-ui-icon="microscope"] svg')).not.toBeNull();
    expect(chip.textContent).not.toContain("\u{1F52C}");
    fireEvent.click(screen.getByTestId("score-breakdown-panel-details-btn"));
    const row = screen.getByTestId("pitz-row-research-points");
    expect(row).toHaveTextContent("研究ポイント");
    expect(row).toHaveTextContent("+2（所持 9）");
    expect(row).toHaveTextContent(NOT_YET);
  });

  it("an original pizza (Issue #956 PR-3): concise chip on screen, balance and usage note in the 「？」 popover", () => {
    result({ freeCook: true, score: null, discovery: { kind: "ORIGINAL" } as never, usedIngredientIds: ["mozzarella"], researchPointGain: GAIN });
    const chip = screen.getByTestId("result-research-points");
    expect(chip).toHaveTextContent("研究 +2");
    expect(chip.querySelector('[data-ui-icon="microscope"] svg')).not.toBeNull();
    expect(chip.textContent).not.toContain("\u{1F52C}");
    fireEvent.click(screen.getByTestId("original-help-btn"));
    const rp = screen.getByTestId("original-help-rp");
    expect(rp).toHaveTextContent("研究ポイント +2");
    expect(rp).toHaveTextContent("（所持 9）");
    expect(rp).toHaveTextContent(NOT_YET);
    expect(rp.querySelector('[data-ui-icon="microscope"] svg')).not.toBeNull();
    expect(rp.textContent).not.toContain("\u{1F52C}");
  });

  it("a failed (burnt) trial (Issue #956): S2-aligned concise chip with accessible balance label", () => {
    result({
      freeCook: true,
      score: null,
      completion: { status: "FAILED", reason: "OVERBAKED", failures: [{ reason: "OVERBAKED" }] } as never,
      researchPointGain: GAIN,
    });
    const chip = screen.getByTestId("result-research-points");
    expect(chip).toHaveTextContent("研究 +2");
    expect(chip.querySelector('[data-ui-icon="microscope"] svg')).not.toBeNull();
    expect(chip.textContent).not.toContain("\u{1F52C}");
    expect(chip).toHaveAttribute("aria-label", "研究ポイント +2（所持 9）");
  });

  it("no gain (an order, practice, legacy): nothing", () => {
    result({ researchPointGain: null });
    expect(screen.queryByTestId("result-research-points")).toBeNull();
    cleanup();
    result({});
    expect(screen.queryByTestId("result-research-points")).toBeNull();
  });
});

