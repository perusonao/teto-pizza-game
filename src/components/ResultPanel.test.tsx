import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { ResultPanel } from "./ResultPanel";
import userEvent from "@testing-library/user-event";
import { buildMaterialUnlockNotice } from "../state/materialEntitlement";
import type { ScoreBreakdown } from "../logic/scoring";
import type { PitzCredit } from "../logic/pitzReward";
import type { CookingEfficiencyCredit } from "../logic/efficiency";
import type { CutEvaluation } from "../logic/cut/types";

/**
 * A1 Authority Cutover: ResultPanel gained a 4th feedback row ("ソース") so Scoring 2.0's Sauce
 * component -- its single heaviest component, 52/100, with no legacy `ScoreBreakdown` field of
 * its own -- is never silently discarded from player-facing feedback (see
 * docs/reports/TETO_SCORING2-A1_AUTHORITY_PreImplementation-Audit.md section 2, Option 1).
 *
 * RESULT 2.0 Slice 1: this is now the merged RESULT+DISCOVERED screen (see this file's own
 * header comment) -- these tests cover the banner/Pitz-credit/CTA content that used to live in
 * a separate DISCOVERED-only block in GameScreen.tsx, alongside the pre-existing score/stars/
 * bars coverage above.
 */
function baseScore(overrides: Partial<ScoreBreakdown> = {}): ScoreBreakdown {
  return {
    matchScore: 80,
    ingredientScore: 90,
    placementScore: 70,
    bakeScore: 60,
    total: 75,
    stars: 3,
    ...overrides,
  };
}

function basePitzCredit(overrides: Partial<PitzCredit> = {}): PitzCredit {
  return {
    earnedPitz: 42,
    baseReward: 100,
    multiplier: 0.8,
    discoveryBonusPitz: 0,
    balanceBefore: 100,
    balanceAfter: 142,
    ...overrides,
  };
}

function baseProps() {
  return {
    completion: { status: "PASS" as const },
    score: baseScore(),
    bakeState: "perfect" as const,
    sauceScore: 42,
    headingJa: "いいできばえだね！",
    recipeNameJa: "マルゲリータ",
    justDiscovered: false,
    justGotNewBest: false,
    pitzCredit: null,
    starterGrantNotice: null,
    onRetrySameRecipe: vi.fn(),
    onBackToPizzaSelect: vi.fn(),
  };
}

/** P10: the CUT / reward / timing details live in the 「点数の内訳」 modal (closed by default). Issue #956 PR-4: the modal opens
 *  from the always-visible panel's 「📊 くわしく」, and its 総合 section moved onto the main screen (the panel). */
function openBreakdown(): HTMLElement {
  fireEvent.click(screen.getByTestId("score-breakdown-panel-details-btn"));
  return screen.getByRole("dialog", { name: "点数の内訳" });
}

/** Issue #956 PR-4 (O-8): the 4-axis 総合 bars are on the main screen, always visible. */
function breakdownPanel(): HTMLElement {
  return screen.getByTestId("score-breakdown-panel");
}

function rewardRow(dialog: HTMLElement, key: string): HTMLElement {
  return dialog.querySelector(`[data-breakdown-section="reward"] [data-row="${key}"]`) as HTMLElement;
}

afterEach(() => {
  cleanup();
});

describe("ResultPanel", () => {
  it("renders the short heading directly (no bureaucratic registration button)", () => {
    render(<ResultPanel {...baseProps()} />);
    expect(screen.getByText("いいできばえだね！")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "レシピ図鑑に登録する" }),
    ).not.toBeInTheDocument();
  });

  it("renders a ソース (Sauce) feedback row when sauceScore is available", () => {
    render(<ResultPanel {...baseProps()} sauceScore={42} />);
    const panel = breakdownPanel();
    expect(within(panel).getByText("ソース")).toBeInTheDocument();
    expect(within(panel).getByTestId("score-breakdown-value-sauce")).toHaveTextContent("42");
  });

  it("omits the ソース row rather than fabricating a number when sauceScore is null", () => {
    render(<ResultPanel {...baseProps()} sauceScore={null} />);
    expect(within(breakdownPanel()).queryByText("ソース")).not.toBeInTheDocument();
    expect(breakdownPanel().querySelector('[data-bar="sauce"]')).toBeNull();
    // ... and nothing else on the screen brings it back (the modal's 総合 section is the panel now).
    expect(screen.queryByText("ソース")).not.toBeInTheDocument();
  });

  it("P10 / Issue #956 PR-4: renders the 具材の数/並べ方/焼き axes alongside ソース in the always-visible panel; the modal stays closed", () => {
    render(<ResultPanel {...baseProps()} sauceScore={42} />);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    const panel = breakdownPanel();
    expect(within(panel).getByText("具材の数")).toBeInTheDocument();
    expect(within(panel).getByText("並べ方")).toBeInTheDocument();
    expect(within(panel).getByText("焼き")).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("renders the headline total/stars from score, unaffected by sauceScore", () => {
    const { container } = render(
      <ResultPanel {...baseProps()} score={baseScore({ total: 88, stars: 4 })} sauceScore={null} />,
    );
    expect(screen.getByText("88点")).toBeInTheDocument();
    const starsEl = container.querySelector(".result-panel__stars");
    expect(starsEl).not.toBeNull();
    expect(starsEl).toHaveAttribute("aria-label", "星4個 / 5個");
    expect(starsEl!.textContent).toBe("");
    expect(starsEl!.querySelectorAll('[data-ui-icon="star"][aria-hidden="true"] svg')).toHaveLength(4);
    expect(starsEl!.querySelectorAll('[data-ui-icon="starEmpty"][aria-hidden="true"] svg')).toHaveLength(1);
  });

  it("shows the discovery banner when justDiscovered, not the BEST banner", () => {
    render(<ResultPanel {...baseProps()} justDiscovered justGotNewBest={false} />);
    // Phase 5 (Q11, Issue #901): the shop model's discovery is a new menu (development), named as such.
    expect(screen.getByText(/を新メニューとして開発しました/)).toBeInTheDocument();
    expect(screen.queryByText(/NEW BEST!/)).not.toBeInTheDocument();
  });

  it("shows the NEW BEST banner when justGotNewBest and not a first discovery", () => {
    render(<ResultPanel {...baseProps()} justDiscovered={false} justGotNewBest />);
    expect(screen.getByText(/NEW BEST!/)).toBeInTheDocument();
    expect(screen.queryByText(/を新メニューとして開発しました|を発見しました/)).not.toBeInTheDocument(); // Phase 5 (Q11): the shop copy too
  });

  it("shows neither banner on an ordinary repeat play", () => {
    render(<ResultPanel {...baseProps()} justDiscovered={false} justGotNewBest={false} />);
    expect(screen.queryByText(/NEW BEST!/)).not.toBeInTheDocument();
    expect(screen.queryByText(/を新メニューとして開発しました|を発見しました/)).not.toBeInTheDocument(); // Phase 5 (Q11): the shop copy too
  });

  it("renders the Pitz credit summary when provided", () => {
    render(<ResultPanel {...baseProps()} pitzCredit={basePitzCredit({ earnedPitz: 42 })} />);
    expect(screen.getByTestId("result-pitz")).toHaveTextContent("+42 Pitz");
  });

  it("omits the Pitz credit summary for a Mission round (pitzCredit null)", () => {
    render(<ResultPanel {...baseProps()} pitzCredit={null} />);
    expect(screen.queryByText(/今回の獲得/)).not.toBeInTheDocument();
    expect(screen.queryByTestId("result-pitz")).not.toBeInTheDocument();
  });

  it("shows a zero-Pitz explanatory note when earnedPitz is 0 (in the 報酬 section)", () => {
    render(<ResultPanel {...baseProps()} pitzCredit={basePitzCredit({ earnedPitz: 0 })} />);
    expect(screen.getByTestId("result-pitz")).toHaveTextContent("+0 Pitz");
    expect(within(openBreakdown()).getByText(/今回はPitzを獲得できませんでした/)).toBeInTheDocument();
  });

  // Progression 2.0 I4b-4: the NEW MATERIAL notice (replaces EP4's retired Starter Grant notice).
  it("renders the NEW MATERIAL notice with a Shop CTA that opens the Shop", async () => {
    const onOpenShop = vi.fn();
    render(
      <ResultPanel
        {...baseProps()}
        materialUnlockNotice={buildMaterialUnlockNotice(["egg"])}
        onOpenShop={onOpenShop}
      />,
    );
    const message = document.querySelector(".material-unlock-notice__message")!;
    expect(message.textContent?.trim()).toBe("新しい材料が入荷：たまご");
    expect(message.textContent).not.toContain("\u{1F195}");
    expect(message.querySelector('[data-ui-icon="newBadge"][aria-hidden="true"] svg')).not.toBeNull();
    await userEvent.click(screen.getByRole("button", { name: /市場へ/ }));
    expect(onOpenShop).toHaveBeenCalledTimes(1);
  });

  it("names every material a single discovery unlocked", () => {
    render(<ResultPanel {...baseProps()} materialUnlockNotice={buildMaterialUnlockNotice(["black-olive", "oregano"])} onOpenShop={vi.fn()} />);
    const message = document.querySelector(".material-unlock-notice__message")!;
    expect(message.textContent?.trim()).toBe("新しい材料が入荷：ブラックオリーブ・オレガノ");
    expect(message.textContent).not.toContain("\u{1F195}");
    expect(message.querySelector('[data-ui-icon="newBadge"][aria-hidden="true"] svg')).not.toBeNull();
    // Each name is its own non-breaking run, so no name can split across lines.
    const names = Array.from(message.querySelectorAll(".material-unlock-notice__name")).map((e) => e.textContent);
    // "・" closes the previous run (a line may break after it, never before it).
    expect(names).toEqual(["ブラックオリーブ・", "オレガノ"]);
  });

  // Progression 2.0 W1 I5b-4: the 25-recipe ladder no longer has a 3-material step (the old shipped-15
  // step 14 fontina/gorgonzola/parmigiano is now split), so normal play never shows 3 names. The
  // layout contract stays covered here: one non-breaking run per name, "・" closing each run.
  it("keeps a 3-material notice to one non-breaking run per name", () => {
    render(
      <ResultPanel
        {...baseProps()}
        materialUnlockNotice={buildMaterialUnlockNotice(["fontina", "gorgonzola", "parmigiano"])}
        onOpenShop={vi.fn()}
      />,
    );
    const message = document.querySelector(".material-unlock-notice__message")!;
    const names = Array.from(message.querySelectorAll(".material-unlock-notice__name")).map((e) => e.textContent);
    expect(names).toHaveLength(3);
    expect(names.slice(0, 2).every((n) => n?.endsWith("・"))).toBe(true);
    expect(names[2]?.endsWith("・")).toBe(false);
    expect(screen.getByRole("button", { name: /市場へ/ })).toBeInTheDocument();
  });

  it("never reads as a free gift", () => {
    render(<ResultPanel {...baseProps()} materialUnlockNotice={buildMaterialUnlockNotice(["egg"])} onOpenShop={vi.fn()} />);
    const notice = document.querySelector(".material-unlock-notice")!;
    expect(notice.textContent).not.toMatch(/プレゼント|無料|もらえ|\u{1F381}/u);
  });

  it("omits the notice when null (the common case -- nothing newly unlocked), and the CTA without onOpenShop", () => {
    const { unmount } = render(<ResultPanel {...baseProps()} materialUnlockNotice={null} onOpenShop={vi.fn()} />);
    expect(document.querySelector(".material-unlock-notice")).toBeNull();
    unmount();
    render(<ResultPanel {...baseProps()} materialUnlockNotice={buildMaterialUnlockNotice(["egg"])} />);
    expect(screen.queryByRole("button", { name: /市場へ/ })).not.toBeInTheDocument();
  });

  // Cooking Time CT2.
  function baseEfficiencyCredit(overrides: Partial<CookingEfficiencyCredit> = {}): CookingEfficiencyCredit {
    return {
      tier: "GOOD",
      bonusRate: 0.06,
      bonusPitz: 6,
      cookingTimeMs: 42_000,
      ...overrides,
    };
  }

  it("renders the Efficiency bonus (手際ボーナス) into the total/balance when provided", () => {
    render(
      <ResultPanel
        {...baseProps()}
        pitzCredit={basePitzCredit({ earnedPitz: 42, balanceAfter: 142 })}
        efficiencyCredit={baseEfficiencyCredit()}
      />,
    );
    // The main chip and the 合計 / 所持Pitz rows both include the bonus on top of earnedPitz/balanceAfter.
    expect(screen.getByTestId("result-pitz")).toHaveTextContent("+48 Pitz");
    const dialog = openBreakdown();
    expect(rewardRow(dialog, "efficiency")).toHaveTextContent("手際ボーナス");
    expect(rewardRow(dialog, "efficiency")).toHaveTextContent("+6 Pitz");
    expect(rewardRow(dialog, "total")).toHaveTextContent("+48 Pitz");
    expect(rewardRow(dialog, "balance")).toHaveTextContent("100 → 148");
  });

  it("P10: a 0 bonus still lists 手際ボーナス (+0 Pitz) with its always-visible note", () => {
    render(
      <ResultPanel
        {...baseProps()}
        pitzCredit={basePitzCredit()}
        efficiencyCredit={baseEfficiencyCredit({ tier: "NORMAL", bonusRate: 0, bonusPitz: 0 })}
      />,
    );
    const row = rewardRow(openBreakdown(), "efficiency");
    expect(row).toHaveTextContent("+0 Pitz");
    expect(row).toHaveTextContent("調理が速いと付くボーナス（最大+10）。出来栄えが高いほど効きます");
  });

  it("omits the Efficiency bonus row when efficiencyCredit is null/omitted (Mission round, or no timing data)", () => {
    render(<ResultPanel {...baseProps()} pitzCredit={basePitzCredit()} />);
    expect(screen.queryByText("手際ボーナス")).not.toBeInTheDocument();
  });

  // Completion Gate Phase 1 x Cooking Time CT2: FAILED must never show a "手際" evaluation --
  // even a defensively-passed non-null efficiencyCredit (a stale prop, a future caller bug)
  // must not leak through, since the whole FAILED branch returns before ever reaching the
  // pitzCredit/efficiencyCredit markup (see ResultPanel.tsx's own early return).
  it("FAILED never renders 手際ボーナス or the Timing summary, even if efficiencyCredit/pitzCredit are (incorrectly) non-null", () => {
    render(
      <ResultPanel
        {...baseProps()}
        completion={{ status: "FAILED", reason: "UNDERBAKED", failures: [{ reason: "UNDERBAKED" }] }}
        pitzCredit={basePitzCredit()}
        efficiencyCredit={{ tier: "GOOD", bonusRate: 0.1, bonusPitz: 10, cookingTimeMs: 5_000 }}
      />,
    );
    expect(screen.getByText("失敗")).toBeInTheDocument();
    expect(screen.getByText(/\+0 Pitz/)).toBeInTheDocument();
    expect(screen.queryByText("手際ボーナス")).not.toBeInTheDocument();
    expect(document.querySelector(".cooking-timing-summary")).not.toBeInTheDocument();
    expect(screen.queryByText(/\+42 Pitz/)).not.toBeInTheDocument();
    expect(screen.queryByText(/\+10 Pitz/)).not.toBeInTheDocument();
  });

  // P10: the cooking time is a small chip beside the bake badge; the 手際 tier and the per-step times are rows of the
  // 報酬 section in the 内訳 modal.
  describe("Timing Transparency (cooking time chip + 内訳 rows)", () => {
    it("renders the elapsed time as a main-screen chip and the 手際 tier in the 内訳", () => {
      render(
        <ResultPanel
          {...baseProps()}
          pitzCredit={basePitzCredit()}
          efficiencyCredit={baseEfficiencyCredit()}
          stepTimingRows={[{ step: "DOUGH", elapsedMs: 8_000 }]}
        />,
      );
      expect(screen.getByTestId("result-cooking-time")).toHaveTextContent("調理時間 0:42");
      const row = rewardRow(openBreakdown(), "cooking-time");
      expect(row).toHaveTextContent("調理時間");
      expect(row).toHaveTextContent("0:42");
      expect(row).toHaveTextContent("手際");
      expect(row).toHaveTextContent("スムーズ");
    });

    it("omits the cooking time entirely when neither efficiencyCredit nor cookingTimeMs is given (Mission round)", () => {
      render(<ResultPanel {...baseProps()} />);
      expect(screen.queryByTestId("result-cooking-time")).not.toBeInTheDocument();
    });

    it("renders the cooking time chip with no step rows when stepTimingRows is empty", () => {
      render(<ResultPanel {...baseProps()} pitzCredit={basePitzCredit()} efficiencyCredit={baseEfficiencyCredit()} stepTimingRows={[]} />);
      expect(screen.getByTestId("result-cooking-time")).toHaveTextContent("0:42");
      const dialog = openBreakdown();
      expect(dialog.querySelectorAll('[data-row^="step-"]')).toHaveLength(0);
    });

    it("lists one row per step, in order, in the 内訳", () => {
      render(
        <ResultPanel
          {...baseProps()}
          pitzCredit={basePitzCredit()}
          efficiencyCredit={baseEfficiencyCredit()}
          stepTimingRows={[
            { step: "DOUGH", elapsedMs: 8_000 },
            { step: "SAUCE", elapsedMs: 12_000 },
            { step: "TOPPING", elapsedMs: 21_000 },
          ]}
        />,
      );
      const rows = openBreakdown().querySelectorAll('[data-row^="step-"]');
      expect(rows).toHaveLength(3);
      expect(rows[0]).toHaveTextContent("生地");
      expect(rows[0]).toHaveTextContent("0:08");
      expect(rows[1]).toHaveTextContent("ソース");
      expect(rows[1]).toHaveTextContent("0:12");
      expect(rows[2]).toHaveTextContent("具材");
      expect(rows[2]).toHaveTextContent("0:21");
    });

    // PR-A (Dynamic Cooking Steps): a step not passed in stepTimingRows never gets a row (CHEESE for a no-cheese recipe).
    it("never renders a step row that was not passed in stepTimingRows (e.g. CHEESE for a no-cheese recipe)", () => {
      render(
        <ResultPanel
          {...baseProps()}
          pitzCredit={basePitzCredit()}
          efficiencyCredit={baseEfficiencyCredit()}
          stepTimingRows={[
            { step: "DOUGH", elapsedMs: 8_000 },
            { step: "SAUCE", elapsedMs: 12_000 },
            { step: "TOPPING", elapsedMs: 21_000 },
          ]}
        />,
      );
      expect(openBreakdown().querySelector('[data-row="step-CHEESE"]')).toBeNull();
      expect(screen.queryByText("チーズ")).not.toBeInTheDocument();
    });

    // Similarly for quattro-formaggi (no TOPPING step).
    it("never renders a TOPPING row for a no-topping recipe (e.g. quattro-formaggi)", () => {
      render(
        <ResultPanel
          {...baseProps()}
          pitzCredit={basePitzCredit()}
          efficiencyCredit={baseEfficiencyCredit()}
          stepTimingRows={[
            { step: "DOUGH", elapsedMs: 8_000 },
            { step: "SAUCE", elapsedMs: 12_000 },
            { step: "CHEESE", elapsedMs: 9_000 },
          ]}
        />,
      );
      const steps = [...openBreakdown().querySelectorAll('[data-row^="step-"]')].map((r) => r.textContent).join("|");
      expect(steps).not.toContain("具材");
    });

    // Audit §8: CUT time is measured but deliberately excluded from the `調理時間` whole-round
    // total -- a CUT row must carry a disclaimer so it is never misread as already summed in.
    it("omits the CUT-time disclaimer note when no CUT row is present", () => {
      render(
        <ResultPanel
          {...baseProps()}
          pitzCredit={basePitzCredit()}
          efficiencyCredit={baseEfficiencyCredit()}
          stepTimingRows={[{ step: "DOUGH", elapsedMs: 8_000 }]}
        />,
      );
      openBreakdown();
      expect(screen.queryByText(/カットの時間は含みません/)).not.toBeInTheDocument();
    });

    it("shows the CUT-time disclaimer note when a CUT row is present", () => {
      render(
        <ResultPanel
          {...baseProps()}
          pitzCredit={basePitzCredit()}
          efficiencyCredit={baseEfficiencyCredit()}
          stepTimingRows={[
            { step: "DOUGH", elapsedMs: 8_000 },
            { step: "CUT", elapsedMs: 15_000 },
          ]}
        />,
      );
      const dialog = openBreakdown();
      expect(within(dialog).getByText(/カットの時間は含みません/)).toBeInTheDocument();
      expect(dialog.querySelector('[data-row="step-CUT"]')).toHaveTextContent("カット");
      expect(dialog.querySelector('[data-row="step-CUT"]')).toHaveTextContent("0:15");
    });
  });

  // Pizza Cutting 1.0 Phase 3 (docs/design/TETO_PIZZA-CUTTING_1.0.md §14 Option D / RESULT UI
  // section): the CUT evaluation preview, standalone and never folded into score.total.
  function baseCutEvaluation(overrides: Partial<CutEvaluation> = {}): CutEvaluation {
    return {
      requestedSliceCount: 6,
      completedCutCount: 3,
      actualPieceCount: 6,
      pieceAreas: [1, 1, 1, 1, 1, 1],
      countCorrectness: 1,
      completeness: 1,
      centerAccuracy: 0.97,
      uniformity: 0.93,
      cutScore: 96,
      ...overrides,
    };
  }

  it("renders the CUT evaluation (score, slice count, and the player-facing signals) in the 内訳 when provided", () => {
    render(<ResultPanel {...baseProps()} cutEvaluation={baseCutEvaluation()} />);
    const cut = openBreakdown().querySelector('[data-breakdown-section="cut"]') as HTMLElement;
    expect(cut).toHaveTextContent("カット");
    expect(cut).toHaveTextContent("96点");
    expect(cut).toHaveTextContent("6等分");
    expect(within(cut).getByText("均等さ").parentElement).toHaveTextContent("93");
    expect(within(cut).getByText("中心").parentElement).toHaveTextContent("97");
    expect(within(cut).getByText("切り分け").parentElement).toHaveTextContent("100");
    expect(within(cut).getByText("ピースの数").parentElement).toHaveTextContent("100");
  });

  it("never shows raw technical terms (uniformity/centerAccuracy/completeness) as player-facing text", () => {
    render(<ResultPanel {...baseProps()} cutEvaluation={baseCutEvaluation()} />);
    openBreakdown();
    expect(screen.queryByText(/uniformity/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/centerAccuracy/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/completeness/i)).not.toBeInTheDocument();
  });

  it("shows the mismatch against the requested slice count when actualPieceCount differs", () => {
    render(
      <ResultPanel
        {...baseProps()}
        cutEvaluation={baseCutEvaluation({ actualPieceCount: 7, requestedSliceCount: 6 })}
      />,
    );
    const cut = openBreakdown().querySelector('[data-breakdown-section="cut"]') as HTMLElement;
    expect(cut).toHaveTextContent("7等分");
    expect(cut).toHaveTextContent("目標 6等分");
  });

  // P10: the CUT evaluation is no longer on the main screen at all -- it is a section of the 内訳 modal (closed by
  // default), so it never pushes the CTAs down.
  it("keeps the CUT evaluation off the main screen until the 内訳 is opened", () => {
    render(<ResultPanel {...baseProps()} cutEvaluation={baseCutEvaluation()} />);
    expect(document.querySelector(".cut-evaluation-summary")).not.toBeInTheDocument();
    expect(screen.queryByText("96点")).not.toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("shows the CUT total score on the CUT section's headline", () => {
    render(<ResultPanel {...baseProps()} cutEvaluation={baseCutEvaluation()} />);
    const title = openBreakdown().querySelector('[data-breakdown-section="cut"] .score-breakdown__section-title');
    expect(title).toHaveTextContent(/カット/);
    expect(title).toHaveTextContent("96点");
  });

  it("Scoring 3.0: the on-screen 内訳 lists 「カット減点」 and the CUT notes say it is part of 総合 (not 「別の評価」)", () => {
    const score = { ...baseScore(), total: 86 };
    const scoringV3 = {
      available: true,
      weightProfile: "STANDARD" as const,
      axisPoints: { dough: 13.5, sauce: 22.5, count: 18, layout: 18, bake: 20 },
      cut: { applied: true, points: 6 },
    };
    render(<ResultPanel {...baseProps()} score={score} scoringV3={scoringV3} cutEvaluation={baseCutEvaluation()} />);
    expect(screen.getByTestId("score-breakdown-value-cutDeduction")).toHaveTextContent("−6");
    expect(within(breakdownPanel()).getByText("カット減点")).toBeVisible();
    const cut = openBreakdown().querySelector('[data-breakdown-section="cut"]') as HTMLElement;
    expect(within(cut).getByText("※カットの出来で総合から6点引かれています")).toBeInTheDocument();
    expect(within(cut).queryByText("※総合スコアとは別の評価です")).toBeNull();
  });

  it("shows every CUT detail row and both notes at once, none dropped", () => {
    render(<ResultPanel {...baseProps()} cutEvaluation={baseCutEvaluation()} />);
    const cut = openBreakdown().querySelector('[data-breakdown-section="cut"]') as HTMLElement;
    expect(cut).toHaveTextContent("6等分");
    expect(within(cut).getByText("※総合スコアとは別の評価です")).toBeInTheDocument();
    expect(within(cut).getByText("切り分けの上手さの参考スコア。ピースが均等なほど高くなります")).toBeInTheDocument();
    expect(cut.querySelector("details")).toBeNull();
    expect(within(cut).getByText("均等さ").parentElement).toHaveTextContent("93");
    expect(within(cut).getByText("中心").parentElement).toHaveTextContent("97");
    expect(within(cut).getByText("切り分け").parentElement).toHaveTextContent("100");
  });

  it("passes CUT score/metric values through unchanged -- the modal only changes display, not calculation", () => {
    render(
      <ResultPanel
        {...baseProps()}
        cutEvaluation={baseCutEvaluation({
          cutScore: 59,
          uniformity: 0.41,
          centerAccuracy: 0.62,
          completeness: 0.75,
        })}
      />,
    );
    const cut = openBreakdown().querySelector('[data-breakdown-section="cut"]') as HTMLElement;
    expect(cut).toHaveTextContent("59点");
    expect(within(cut).getByText("均等さ").parentElement).toHaveTextContent("41");
    expect(within(cut).getByText("中心").parentElement).toHaveTextContent("62");
    expect(within(cut).getByText("切り分け").parentElement).toHaveTextContent("75");
    // CUT is never folded into the total.
    expect(screen.getAllByText("75点").length).toBeGreaterThan(0);
  });

  it("keeps the primary retry CTAs present and wired alongside the CUT disclosure (no RESULT retry-flow regression)", () => {
    const onRetrySameRecipe = vi.fn();
    const onBackToPizzaSelect = vi.fn();
    render(
      <ResultPanel
        {...baseProps()}
        cutEvaluation={baseCutEvaluation()}
        onRetrySameRecipe={onRetrySameRecipe}
        onBackToPizzaSelect={onBackToPizzaSelect}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "もう一度つくる" }));
    expect(onRetrySameRecipe).toHaveBeenCalledTimes(1);
    // Phase 5 (Q11, Issue #901): under the shop model back-to-select is practice (「📋 ほかのピザを練習」).
    fireEvent.click(screen.getByRole("button", { name: /ほかのピザを練習/ }));
    expect(onBackToPizzaSelect).toHaveBeenCalledTimes(1);
  });

  it("omits the CUT evaluation summary for a non-CUT recipe (cutEvaluation null)", () => {
    render(<ResultPanel {...baseProps()} cutEvaluation={null} />);
    expect(document.querySelector(".cut-evaluation-summary")).not.toBeInTheDocument();
    expect(screen.queryByText(/カット/)).not.toBeInTheDocument();
  });

  it("omits the CUT evaluation summary when the prop is not passed at all (existing call sites)", () => {
    render(<ResultPanel {...baseProps()} />);
    expect(document.querySelector(".cut-evaluation-summary")).not.toBeInTheDocument();
  });

  it("FAILED never renders the CUT evaluation summary, even if cutEvaluation is (incorrectly) non-null", () => {
    render(
      <ResultPanel
        {...baseProps()}
        completion={{ status: "FAILED", reason: "UNDERBAKED", failures: [{ reason: "UNDERBAKED" }] }}
        cutEvaluation={baseCutEvaluation()}
      />,
    );
    expect(screen.getByText("失敗")).toBeInTheDocument();
    expect(document.querySelector(".cut-evaluation-summary")).not.toBeInTheDocument();
  });

  // P10: the main screen keeps only the Pitz chip; the breakdown is the 報酬 section of the 内訳 modal (closed by default).
  it("shows the Pitz total as a chip, with the breakdown off the main screen until the 内訳 is opened", () => {
    render(<ResultPanel {...baseProps()} pitzCredit={basePitzCredit({ earnedPitz: 42 })} />);
    expect(screen.getByTestId("result-pitz")).toHaveTextContent("+42 Pitz");
    expect(document.querySelector(".pitz-credit-summary__breakdown")).not.toBeInTheDocument();
    expect(screen.queryByText("基本報酬")).not.toBeInTheDocument();
  });

  it("lists the full Pitz breakdown (基本報酬/出来栄え倍率/合計/所持Pitz), none dropped, in the 内訳", () => {
    render(
      <ResultPanel
        {...baseProps()}
        pitzCredit={basePitzCredit({ earnedPitz: 42, baseReward: 100, multiplier: 0.8 })}
      />,
    );
    const dialog = openBreakdown();
    expect(rewardRow(dialog, "base")).toHaveTextContent("基本報酬");
    expect(rewardRow(dialog, "base")).toHaveTextContent("100 Pitz");
    expect(rewardRow(dialog, "multiplier")).toHaveTextContent("出来栄え倍率");
    expect(rewardRow(dialog, "multiplier")).toHaveTextContent("×0.80");
    expect(rewardRow(dialog, "total")).toHaveTextContent("+42 Pitz");
    expect(rewardRow(dialog, "balance")).toHaveTextContent("所持Pitz");
  });

  it("keeps the zero-Pitz explanatory note visible in the 報酬 section, without another tap", () => {
    render(<ResultPanel {...baseProps()} pitzCredit={basePitzCredit({ earnedPitz: 0 })} />);
    const reward = openBreakdown().querySelector('[data-breakdown-section="reward"]') as HTMLElement;
    expect(within(reward).getByText(/今回はPitzを獲得できませんでした/)).toBeVisible();
  });

  it("wires the retry-same-recipe and back-to-select CTAs", () => {
    const onRetrySameRecipe = vi.fn();
    const onBackToPizzaSelect = vi.fn();
    render(
      <ResultPanel {...baseProps()} onRetrySameRecipe={onRetrySameRecipe} onBackToPizzaSelect={onBackToPizzaSelect} />,
    );
    fireEvent.click(screen.getByRole("button", { name: "もう一度つくる" }));
    expect(onRetrySameRecipe).toHaveBeenCalledTimes(1);
    // Phase 5 (Q11, Issue #901): under the shop model back-to-select is practice (「📋 ほかのピザを練習」).
    fireEvent.click(screen.getByRole("button", { name: /ほかのピザを練習/ }));
    expect(onBackToPizzaSelect).toHaveBeenCalledTimes(1);
  });
});

describe("ResultPanel: Issue #215 quantity line and near-miss copy", () => {
  it("shows the quantity note (under the 総合 bars of the always-visible panel) when one is given", () => {
    render(
      <ResultPanel
        {...baseProps()}
        score={baseScore({ total: 82.45, stars: 4 })}
        quantityNoteJa="マッシュルームがお手本より少なめ（2個／お手本3個）"
      />,
    );
    expect(screen.getAllByText("82点").length).toBeGreaterThan(0);
    // P10: the quantity note explains the 総合 score, so it sits under the 総合 bars -- Issue #956 PR-4: in the always-visible
    // panel (its last line), not behind a tap.
    expect(within(breakdownPanel()).getByTestId("score-breakdown-panel-notes")).toHaveTextContent(
      "マッシュルームがお手本より少なめ（2個／お手本3個）",
    );
  });

  it("renders no quantity note when omitted", () => {
    const { container } = render(<ResultPanel {...baseProps()} />);
    expect(container.querySelector(".result-panel__quantity-note")).toBeNull();
  });

  it("the free-cook INCOMPLETE_MATCH reads like any other ORIGINAL (no 「あと少し」)", () => {
    render(
      <ResultPanel
        {...baseProps()}
        score={null}
        freeCook
        discovery={{ kind: "INCOMPLETE_MATCH", recipeId: "margherita", targetId: "shipped:margherita" }}
      />,
    );
    // Discovery 3.0 PR-1 (OD-D3-20/23): the old 「あと少し」 lead revealed the combination was right; neutral now.
    expect(screen.getByText("まだ新しいレシピは見つかっていません")).toBeInTheDocument();
    expect(document.body.textContent).not.toContain("あと少し");
    expect(document.body.textContent).not.toContain("ソースや焼き加減を変えて");
    expect(document.body.innerHTML).not.toContain("margherita");
  });
});

// Progression 2.0 W1-d (Discovery 2.0 design §18.2 variant b, Integration Gate §7, OD-DISC-6): a
// NEW_DISCOVERY result reads discovery-first; every other result keeps its quality-first layout.
describe("W1-d: Discovery Result hierarchy", () => {
  const discoveryPitz: PitzCredit = {
    baseReward: 100,
    multiplier: 1.06,
    earnedPitz: 106,
    discoveryBonusPitz: 50,
    balanceBefore: 0,
    balanceAfter: 156,
  };
  function renderDiscovery(extra: Partial<Parameters<typeof ResultPanel>[0]> = {}) {
    const onOpenDex = vi.fn();
    const onOpenShop = vi.fn();
    render(
      <ResultPanel
        {...baseProps()}
        recipeNameJa="ビスマルク"
        freeCook
        justDiscovered
        discovery={{ kind: "NEW_DISCOVERY", recipeId: "bismarck", targetId: "shipped:bismarck" }}
        pitzCredit={discoveryPitz}
        materialUnlockNotice={buildMaterialUnlockNotice(["bacon"])}
        onOpenShop={onOpenShop}
        dexRegistration={{ slot: 2, chapterTitleJa: "第1章", discovered: 2, total: 6 }}
        onOpenDex={onOpenDex}
        {...extra}
      />,
    );
    return { onOpenDex, onOpenShop };
  }
  const pos = (sel: string) => {
    const all = Array.from(document.querySelectorAll(".result-panel *"));
    return all.indexOf(document.querySelector(sel)!);
  };

  it("Issue #956 PR-2: orders blessing -> ★/score -> Pitz chip -> Dex link -> event slot -> ScoreBreakdownPanel -> bottom CTAs", () => {
    renderDiscovery();
    const order = [
      ".discovered-banner--new-pizza",
      ".result-panel__stars",
      "[data-testid='result-pitz']",
      ".dex-registration-row",
      ".material-unlock-notice",
      "[data-testid='score-breakdown-panel']",
      ".result-panel__actions",
    ].map(pos);
    expect(order.every((p) => p >= 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    expect(document.querySelector(".discovered-banner--new-pizza")).toHaveTextContent("NEW MENU! ビスマルクを新メニューとして開発しました！"); // Phase 5 (Q11): the shop's copy
    expect(document.querySelector(".dex-registration-row")).toHaveTextContent("図鑑 No.02 に登録（第1章 2/6）");
    // Total Pitz sits in the chip row; discovery bonus detail lives in the 「点数の内訳」 modal.
    expect(screen.getByTestId("result-pitz")).toHaveTextContent("+156 Pitz");
    expect(document.querySelector(".pitz-credit-summary__headline")).toBeNull();
    fireEvent.click(screen.getByTestId("score-breakdown-panel-details-btn"));
    const dialog = screen.getByRole("dialog", { name: "点数の内訳" });
    expect(within(dialog).getByText("メニュー開発ボーナス")).toBeInTheDocument(); // Phase 5 (Q11): the shop's label (shopCopy)
    expect(within(dialog).getByText("+50 Pitz")).toBeInTheDocument();
    // Teto's heading and the bake badge are left out of this variant only.
    expect(screen.queryByText("いいできばえだね！")).not.toBeInTheDocument();
    expect(document.querySelector(".result-panel__bake-badge")).toBeNull();
  });

  it("Issue #956 O-4: S1 removes 「もう一度試す」; whole Dex registration row opens the Dex; bottom bar keeps 「レシピを選んで作る」", async () => {
    const { onOpenDex } = renderDiscovery();
    const dexRow = screen.getByTestId("dex-registration-row");
    expect(dexRow.tagName).toBe("BUTTON");
    expect(screen.queryByRole("button", { name: "もう一度試す" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "レシピを選んで作る" })).toBeInTheDocument();
    await userEvent.click(dexRow);
    expect(onOpenDex).toHaveBeenCalledTimes(1);
  });

  it("#358 OD-358-4 / #956 §3.5: with a new material the Shop has ONE CTA (the primary 「新しい食材を見る」); the event slot is non-interactive (no arrow)", async () => {
    const { onOpenShop } = renderDiscovery({
      postDiscovery: { kind: "SHOP_NEW_MATERIAL", labelJa: "新しい食材を見る", directResearchId: null },
    });
    const notice = document.querySelector(".material-unlock-notice")!;
    expect(notice).toHaveTextContent("新しい材料が入荷：ベーコン");
    expect(notice.tagName).not.toBe("BUTTON");
    expect(notice.querySelector("button")).toBeNull();
    expect(notice.textContent).not.toContain("›");
    expect(screen.queryByRole("button", { name: /市場へ/ })).not.toBeInTheDocument();
    const shopButtons = screen.getAllByRole("button", { name: /新しい食材を見る/ });
    expect(shopButtons).toHaveLength(1);
    await userEvent.click(shopButtons[0]);
    expect(onOpenShop).toHaveBeenCalledTimes(1);
    // Dex stays 1 tap away via the Dex registration row link.
    expect(screen.getByTestId("dex-registration-row").tagName).toBe("BUTTON");
  });

  it("#358 / #956 §3.5: a different primary (次のピザを研究する) keeps the material event slot interactive to open Shop", async () => {
    const { onOpenShop } = renderDiscovery({
      postDiscovery: { kind: "RESEARCH_NEXT", labelJa: "次のピザを研究する", directResearchId: null },
      onResearchNext: vi.fn(),
    });
    expect(screen.getByRole("button", { name: /次のピザを研究する/ })).toBeInTheDocument();
    const eventSlot = screen.getByTestId("result-event-slot");
    expect(eventSlot.tagName).toBe("BUTTON");
    expect(eventSlot).toHaveTextContent("新しい材料が入荷：ベーコン");
    await userEvent.click(eventSlot);
    expect(onOpenShop).toHaveBeenCalledTimes(1);
  });

  it("OD-DISC-6: the material arrival stays generic (material names only) and opens Shop on tap", async () => {
    const { onOpenShop } = renderDiscovery();
    const notice = document.querySelector(".material-unlock-notice")!;
    expect(notice).toHaveTextContent("新しい材料が入荷：ベーコン");
    expect(notice).not.toHaveTextContent(/作れる|ピザ/);
    await userEvent.click(notice);
    expect(onOpenShop).toHaveBeenCalledTimes(1);
  });

  it("leak contract: no recipe name other than the one just discovered anywhere in the Result", () => {
    renderDiscovery();
    const attrs = Array.from(document.querySelectorAll("*"))
      .map((e) => `${e.getAttribute("aria-label") ?? ""}|${e.getAttribute("title") ?? ""}`)
      .join("|");
    const everything = `${document.body.textContent}||${attrs}`;
    for (const name of [
      "ブレックファストピザ", "フンギ", "メランザーネピザ", "パルミジャーナピザ", "マリナーラ",
      "ハワイアンピザ", "ピッツァ・ポルトゲーザ", "プッタネスカ", "ペストトンノピザ",
    ]) {
      expect(everything, name).not.toContain(name);
    }
  });

  it("known free-cook results use the Issue #956 known layout (no discovery/registration row, known heading + Pitz chip + breakdown panel)", () => {
    render(
      <ResultPanel
        {...baseProps()}
        freeCook
        discovery={{ kind: "ALREADY_DISCOVERED", recipeId: "margherita", targetId: "shipped:margherita" }}
        pitzCredit={{ ...discoveryPitz, discoveryBonusPitz: 0, balanceAfter: 106 }}
        onOpenDex={vi.fn()}
      />,
    );
    expect(document.querySelector(".result-panel--discovery")).toBeNull();
    expect(document.querySelector(".result-panel--known")).not.toBeNull();
    expect(document.querySelector(".dex-registration-row")).toBeNull();
    expect(screen.getByText(/マルゲリータができた！/)).toBeInTheDocument();
    expect(screen.getByTestId("result-pitz")).toHaveTextContent("+106 Pitz");
    expect(screen.getByTestId("score-breakdown-panel")).toBeInTheDocument();
  });
});

describe("ResultPanel bake badge 5-level (Issue #469)", () => {
  afterEach(() => cleanup());

  it.each([
    ["raw", "raw", "焼き加減: 生焼け"],
    ["underdone", "perfect", "焼き加減: 惜しい（焼き不足）"],
    ["just", "perfect", "焼き加減: ジャスト"],
    ["overdone", "perfect", "焼き加減: 惜しい（焼きすぎ）"],
    ["burnt", "burnt", "焼き加減: 焦げ"],
  ] as const)("shows %s", (level, state, text) => {
    const { container } = render(<ResultPanel {...baseProps()} bakeState={state} bakeLevel5={level} />);
    expect(container.querySelector(".result-panel__bake-badge")).toHaveTextContent(text);
    expect(container.querySelector(`.result-panel__bake-badge--${state}`)).not.toBeNull();
  });

  it.each([
    ["just", "", "result-panel__bake-badge--just"],
    ["underdone", "", "result-panel__bake-badge--near"],
    ["overdone", "", "result-panel__bake-badge--near"],
  ] as const)("Issue #481: %s uses icon %s and class %s", (level, icon, cls) => {
    const { container } = render(<ResultPanel {...baseProps()} bakeState="perfect" bakeLevel5={level} />);
    const badge = container.querySelector(".result-panel__bake-badge")!;
    expect(badge.textContent).toContain(icon);
    expect(badge).toHaveClass(cls);
    expect(badge.querySelector("[aria-hidden='true']")?.textContent).toBe(icon);
  });

  it("Issue #481: raw / burnt / 3-level badges keep their icon and get no gold or near class", () => {
    for (const [state, level, icon] of [["raw", "raw", ""], ["burnt", "burnt", ""], ["perfect", null, ""]] as const) {
      const { container, unmount } = render(<ResultPanel {...baseProps()} bakeState={state} bakeLevel5={level} />);
      const badge = container.querySelector(".result-panel__bake-badge")!;
      expect(badge.textContent).toContain(icon);
      expect(badge.className).not.toMatch(/--(just|near)/);
      unmount();
    }
  });

  it("falls back to the 3-level label without bakeLevel5", () => {
    const { container } = render(<ResultPanel {...baseProps()} />);
    expect(container.querySelector(".result-panel__bake-badge")).toHaveTextContent("焼き加減: いい焼き加減");
  });
});
