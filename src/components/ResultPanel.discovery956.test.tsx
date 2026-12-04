import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { ResultPanel } from "./ResultPanel";
import { buildMaterialUnlockNotice } from "../state/materialEntitlement";
import type { ScoreBreakdown } from "../logic/scoring";
import type { PitzCredit } from "../logic/pitzReward";
import type { CookingEfficiencyCredit } from "../logic/efficiency";
import type { StageOpeningView } from "../logic/progression/shopStageView";

/**
 * Issue #956 PR-2: NEW MENU (S1, development success) result screen hierarchy, ScoreBreakdownPanel wiring,
 * unified chip row, title-notation Dex link (O-3), event slot (§3.5), modal deduplication (§6.1), and
 * removal of 「もう一度試す」 (O-4).
 */

afterEach(cleanup);

const SCORE: ScoreBreakdown = {
  matchScore: 80,
  ingredientScore: 90,
  placementScore: 70,
  bakeScore: 60,
  total: 75,
  stars: 3,
};

const PITZ: PitzCredit = {
  baseReward: 100,
  multiplier: 0.83,
  earnedPitz: 83,
  discoveryBonusPitz: 50,
  balanceBefore: 100,
  balanceAfter: 233,
};

const EFFICIENCY: CookingEfficiencyCredit = {
  tier: "GOOD",
  bonusRate: 0.06,
  bonusPitz: 6,
  cookingTimeMs: 42_000,
};

function renderS1(overrides: Partial<Parameters<typeof ResultPanel>[0]> = {}) {
  const callbacks = {
    onRetrySameRecipe: vi.fn(),
    onBackToPizzaSelect: vi.fn(),
    onOpenDex: vi.fn(),
    onOpenShop: vi.fn(),
    onResearchNext: vi.fn(),
  };
  const utils = render(
    <ResultPanel
      completion={{ status: "PASS" }}
      score={SCORE}
      bakeState="perfect"
      bakeLevel5="just"
      sauceScore={72}
      headingJa="いいできばえだね！"
      recipeNameJa="ビスマルク"
      justDiscovered
      justGotNewBest={false}
      freeCook
      discovery={{ kind: "NEW_DISCOVERY", recipeId: "bismarck", targetId: "shipped:bismarck" }}
      pitzCredit={PITZ}
      efficiencyCredit={EFFICIENCY}
      stepTimingRows={[
        { step: "DOUGH", elapsedMs: 8_000 },
        { step: "SAUCE", elapsedMs: 12_000 },
        { step: "TOPPING", elapsedMs: 22_000 },
      ]}
      reputationGain={{ gained: 3, before: 5, after: 8, chapterBefore: 1, chapterAfter: 1, nextFloor: 40 }}
      researchPointGain={{ earned: 1, stage: 1, balanceAfter: 4 }}
      dexRegistration={{ slot: 3, chapterTitleJa: "一人前のメニュー", discovered: 4, total: 12 }}
      postDiscovery={{ kind: "RESEARCH_NEXT", labelJa: "🔎 次のピザを研究する", directResearchId: "funghi" }}
      {...callbacks}
      {...overrides}
    />,
  );
  return { ...utils, ...callbacks };
}

describe("Issue #956 PR-2: S1 NEW MENU hierarchy & content", () => {
  it("renders blessing -> stars/score -> 1-row chips -> Dex link -> ScoreBreakdownPanel -> bottom CTAs in order", () => {
    const { container } = renderS1();
    const panel = container.querySelector(".result-panel--discovery") as HTMLElement;
    expect(panel).not.toBeNull();

    const selectors = [
      ".discovered-banner--new-pizza",
      ".result-panel__headline--discovery",
      "[data-testid='result-chips']",
      "[data-testid='dex-registration-row']",
      "[data-testid='score-breakdown-panel']",
      ".result-panel__actions",
    ];
    const all = Array.from(panel.querySelectorAll("*"));
    const positions = selectors.map((sel) => all.indexOf(panel.querySelector(sel)!));
    expect(positions.every((i) => i >= 0)).toBe(true);
    expect([...positions].sort((a, b) => a - b)).toEqual(positions);

    // P0 Hero blessing
    expect(panel.querySelector(".discovered-banner--new-pizza")).toHaveTextContent(
      "NEW MENU! ✨ ビスマルクを新メニューとして開発しました！",
    );
    // No Teto heading, no bake badge, no cooking-time chip (O-7), no next-rank line, no inline <details>
    expect(screen.queryByText("いいできばえだね！")).toBeNull();
    expect(panel.querySelector(".result-panel__bake-badge")).toBeNull();
    expect(screen.queryByTestId("result-cooking-time")).toBeNull();
    expect(screen.queryByText(/次のランクまで/)).toBeNull();
    expect(panel.querySelector("details")).toBeNull();
  });

  it("unifies Pitz / 評判 / 研究 into one chip row in fixed order with concise numeric labels", () => {
    renderS1();
    const chips = screen.getByTestId("result-chips");
    expect([...chips.children].map((c) => c.getAttribute("data-testid"))).toEqual([
      "result-pitz",
      "result-reputation",
      "result-research-points",
    ]);
    expect(screen.getByTestId("result-pitz")).toHaveTextContent("+139 Pitz");
    expect(screen.getByTestId("result-reputation")).toHaveTextContent("評判 +3");
    expect(screen.getByTestId("result-research-points")).toHaveTextContent("研究 +1");
    // Before->after, balance, and explanations stay out of the chips (moved to modal).
    expect(chips.textContent).not.toMatch(/→|所持|ヒントと交換|メニュー開発/);
  });

  it("renders the Dex registration row with title notation (O-3) and taps anywhere on the row to open the Dex", () => {
    const { onOpenDex } = renderS1();
    const row = screen.getByTestId("dex-registration-row");
    expect(row.tagName).toBe("BUTTON");
    expect(row).toHaveTextContent("図鑑 No.03 に登録（一人前のメニュー 4/12）");
    expect(row.textContent).not.toMatch(/第[0-9]+章/);
    fireEvent.click(row);
    expect(onOpenDex).toHaveBeenCalledTimes(1);
  });

  it("wires PR-1 ScoreBreakdownPanel directly with 4 axes, quantity note, and omits ソース when sauceScore is null", () => {
    const { unmount } = renderS1({ quantityNoteJa: "モッツァレラがお手本より少なめ" });
    const panel = screen.getByTestId("score-breakdown-panel");
    expect(within(panel).getByText("点数の内訳")).toBeInTheDocument();
    expect(within(panel).getByText("各 100 点満点")).toBeInTheDocument();
    expect(within(panel).getByTestId("score-breakdown-value-sauce")).toHaveTextContent("72");
    expect(within(panel).getByTestId("score-breakdown-value-ingredients")).toHaveTextContent("83");
    expect(within(panel).getByTestId("score-breakdown-value-placement")).toHaveTextContent("70");
    expect(within(panel).getByTestId("score-breakdown-value-bake")).toHaveTextContent("60");
    expect(within(panel).getByTestId("score-breakdown-panel-notes")).toHaveTextContent("モッツァレラがお手本より少なめ");
    unmount();

    renderS1({ sauceScore: null });
    expect(screen.queryByTestId("score-breakdown-value-sauce")).toBeNull();
    expect(screen.getByTestId("score-breakdown-value-ingredients")).toBeInTheDocument();
  });

  it("opens ScoreBreakdownModal from 「📊 くわしく」 without duplicating 総合, and moves reward/timing/research details inside", async () => {
    renderS1();
    const detailsBtn = screen.getByTestId("score-breakdown-panel-details-btn");
    fireEvent.click(detailsBtn);

    const dialog = screen.getByRole("dialog", { name: "点数の内訳" });
    // §6.1: "total" section excluded when ScoreBreakdownPanel is shown on screen.
    expect(dialog.querySelector('[data-breakdown-section="total"]')).toBeNull();
    const reward = dialog.querySelector('[data-breakdown-section="reward"]') as HTMLElement;
    expect(reward).not.toBeNull();
    expect(reward).toHaveTextContent("基本報酬");
    expect(reward).toHaveTextContent("メニュー開発ボーナス");
    expect(reward).toHaveTextContent("+50 Pitz");
    expect(reward).toHaveTextContent("手際ボーナス");
    expect(reward).toHaveTextContent("調理時間");
    expect(reward).toHaveTextContent("0:42");
    expect(within(reward).getByTestId("pitz-row-reputation")).toHaveTextContent("+3（5 → 8）");
    expect(within(reward).getByTestId("pitz-row-research-points")).toHaveTextContent("+1（所持 4）");
    expect(within(reward).getByTestId("pitz-row-research-points")).toHaveTextContent("ピザ図鑑やヒント画面で、ヒントと交換できます");

    fireEvent.click(within(dialog).getByRole("button", { name: "閉じる" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    await Promise.resolve();
    expect(detailsBtn).toHaveFocus();
  });
});

describe("Issue #956 PR-2: Event slot (§3.5)", () => {
  const STAGE_OPENING: StageOpeningView = {
    newRecipeCount: 11,
    waitingRecipeCount: 0,
    waitingArrivalReputations: [],
    materialNamesJa: ["アンチョビ", "ツナ"],
    enteredRecipeNamesJa: ["ミートラヴァーズ"],
  };

  it("promotion takes priority over material notice, shows concise summary, and opens modal's お店 section on tap", async () => {
    renderS1({
      reputationGain: { gained: 3, before: 38, after: 41, chapterBefore: 1, chapterAfter: 2, nextFloor: 110 },
      stageOpening: STAGE_OPENING,
      menuEntries: { recipeIds: ["meat-lovers" as never], bonusPitz: 50, reputation: 3 },
      materialUnlockNotice: buildMaterialUnlockNotice(["anchovy", "tuna"]),
    });

    const slot = screen.getByTestId("result-event-slot");
    expect(slot.tagName).toBe("BUTTON");
    expect(slot).toHaveTextContent("一人前（小さな店）に昇格！ 新メニュー 11品・入荷 2品・メニュー追加 1品");
    // Only one event slot on screen (material notice does not render separately).
    expect(screen.getAllByTestId("result-event-slot")).toHaveLength(1);

    fireEvent.click(slot);
    const dialog = screen.getByRole("dialog", { name: "点数の内訳" });
    const shop = dialog.querySelector('[data-breakdown-section="shop"]') as HTMLElement;
    expect(shop).not.toBeNull();
    expect(shop).toHaveTextContent("お店");
    expect(shop).toHaveTextContent("新しいメニューを開発できるようになった：11品");
    expect(shop).toHaveTextContent("新しい材料が入荷：アンチョビ・ツナ");
    expect(shop).toHaveTextContent("お店が大きくなって、メニューに追加：ミートラヴァーズ（メニュー開発ボーナス +50 Pitz・評判 +3）");

    fireEvent.click(within(dialog).getByRole("button", { name: "閉じる" }));
    await Promise.resolve();
    expect(slot).toHaveFocus();
  });

  it("title-only promotion (駆け出し, stageOpening null) renders non-interactive promotion line", () => {
    renderS1({
      reputationGain: { gained: 3, before: 13, after: 16, chapterBefore: 1, chapterAfter: 1, nextFloor: 40 },
      stageOpening: null,
    });
    const slot = screen.getByTestId("result-event-slot");
    expect(slot.tagName).toBe("P");
    expect(slot).toHaveTextContent("駆け出し（屋台）に昇格！");
  });

  it("material arrival without promotion opens Shop on tap unless primary CTA is already SHOP_NEW_MATERIAL", () => {
    const first = renderS1({
      materialUnlockNotice: buildMaterialUnlockNotice(["bacon"]),
      postDiscovery: { kind: "RESEARCH_NEXT", labelJa: "🔎 次のピザを研究する", directResearchId: "funghi" },
    });
    const slot1 = screen.getByTestId("result-event-slot");
    expect(slot1.tagName).toBe("BUTTON");
    expect(slot1).toHaveTextContent("新しい材料が入荷：ベーコン");
    fireEvent.click(slot1);
    expect(first.onOpenShop).toHaveBeenCalledTimes(1);
    first.unmount();

    const second = renderS1({
      materialUnlockNotice: buildMaterialUnlockNotice(["bacon"]),
      postDiscovery: { kind: "SHOP_NEW_MATERIAL", labelJa: "🛒 新しい食材を見る", directResearchId: null },
    });
    const slot2 = screen.getByTestId("result-event-slot");
    expect(slot2.tagName).toBe("DIV");
    expect(slot2).toHaveTextContent("新しい材料が入荷：ベーコン");
    expect(slot2.textContent).not.toContain("›");
    expect(second.onOpenShop).not.toHaveBeenCalled();
  });
});

describe("Issue #956 PR-2: Bottom CTAs (§7.2, O-4)", () => {
  it("never renders 「もう一度試す」 on S1 across all postDiscovery states", () => {
    const cases: Parameters<typeof ResultPanel>[0]["postDiscovery"][] = [
      { kind: "RESEARCH_NEXT", labelJa: "🔎 次のピザを研究する", directResearchId: "funghi" },
      { kind: "SHOP_NEW_MATERIAL", labelJa: "🛒 新しい食材を見る", directResearchId: null },
      { kind: "DEX", labelJa: "📖 ピザ図鑑を見る", directResearchId: null },
      null,
    ];
    for (const postDiscovery of cases) {
      const { onBackToPizzaSelect, onOpenShop, onResearchNext, unmount } = renderS1({ postDiscovery });
      expect(screen.queryByRole("button", { name: "もう一度試す" })).toBeNull();
      const backBtn = screen.getByRole("button", { name: "レシピを選んで作る" });
      fireEvent.click(backBtn);
      expect(onBackToPizzaSelect).toHaveBeenCalledTimes(1);
      if (postDiscovery?.kind === "RESEARCH_NEXT") {
        fireEvent.click(screen.getByRole("button", { name: "🔎 次のピザを研究する" }));
        expect(onResearchNext).toHaveBeenCalledWith("funghi");
      } else if (postDiscovery?.kind === "SHOP_NEW_MATERIAL") {
        fireEvent.click(screen.getByRole("button", { name: "🛒 新しい食材を見る" }));
        expect(onOpenShop).toHaveBeenCalledTimes(1);
      }
      unmount();
    }
  });
});

describe("Issue #956: ScoreBreakdownPanel wiring across menu-development states (S1 / S2 / S3 / ALREADY_DISCOVERED)", () => {
  it("renders ScoreBreakdownPanel on S3 and ALREADY_DISCOVERED, and keeps it absent on S2 (ORIGINAL)", () => {
    const s2 = renderS1({ score: null, discovery: { kind: "ORIGINAL", blockedTargetIds: [] }, justDiscovered: false });
    expect(screen.queryByTestId("score-breakdown-panel")).toBeNull();
    s2.unmount();

    const s3 = renderS1({
      identifiedAwaiting: { recipeNameJa: "ミートラヴァーズ", chapter: 2, firstTime: true },
    });
    expect(screen.getByTestId("score-breakdown-panel")).toBeInTheDocument();
    expect(screen.getByTestId("result-identified")).toBeInTheDocument();
    s3.unmount();

    renderS1({ discovery: { kind: "ALREADY_DISCOVERED", recipeId: "bismarck", targetId: "shipped:bismarck" }, justDiscovered: false });
    expect(screen.getByTestId("score-breakdown-panel")).toBeInTheDocument();
    expect(screen.getByTestId("result-known")).toBeInTheDocument();
  });
});
