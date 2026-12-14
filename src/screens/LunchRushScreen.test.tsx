import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { GetWeeklyLeaderboardResult } from "../firebase";

const getWeeklyLeaderboard = vi.fn<() => Promise<GetWeeklyLeaderboardResult>>();
vi.mock("../firebase", () => ({
  getWeeklyLeaderboard: () => getWeeklyLeaderboard(),
}));

const WEEK_RANGE = {
  monday: { year: 2026, month: 12, day: 7 },
  sunday: { year: 2026, month: 12, day: 13 },
};

afterEach(() => {
  cleanup();
  getWeeklyLeaderboard.mockReset();
});

async function renderLunchRush(
  overrides: {
    durationSeconds?: number;
    missionBest?: number;
    canStart?: boolean;
    blockReason?: "locked" | "no-cookable" | null;
  } = {},
) {
  const { LunchRushScreen } = await import("./LunchRushScreen");
  const onStart = vi.fn();
  const onBack = vi.fn();
  render(
    <LunchRushScreen
      durationSeconds={overrides.durationSeconds ?? 180}
      missionBest={overrides.missionBest ?? 0}
      canStart={overrides.canStart ?? true}
      blockReason={overrides.blockReason ?? null}
      onStart={onStart}
      onBack={onBack}
    />,
  );
  return { onStart, onBack };
}

describe("LunchRushScreen (Issue #1070)", () => {
  it("renders dedicated non-modal layout with heading, rule, personal bests, Start button, and inline weekly ranking", async () => {
    getWeeklyLeaderboard.mockResolvedValue({
      status: "success",
      periodId: "weekly_2026-W50",
      weekRange: WEEK_RANGE,
      top: [
        {
          rank: 1,
          score: 1620,
          achievedAt: Date.UTC(2026, 11, 7, 3, 15, 0),
          isCurrentUser: false,
          displayName: "テトマスター",
        },
        {
          rank: 2,
          score: 1480,
          achievedAt: Date.UTC(2026, 11, 7, 5, 30, 0),
          isCurrentUser: true,
          displayName: "ぺるそなお",
        },
      ],
      currentUserOutsideTop: null,
    });

    const user = userEvent.setup();
    const { onStart, onBack } = await renderLunchRush({ missionBest: 1590 });

    // Dedicated screen (no modal dialog / backdrop, no 「ランキングを見る」 button)
    expect(screen.getByTestId("lunch-rush-screen")).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /ランキングを見る/ }),
    ).not.toBeInTheDocument();

    // Heading & rule copy
    expect(
      screen.getByRole("heading", { level: 1, name: /ランチラッシュ/ }),
    ).toBeInTheDocument();
    expect(
      document.querySelector(".lunch-rush-screen__rule"),
    ).toHaveTextContent(
      "制限時間3分以内に、できるだけ多くのピザを提供しよう！",
    );

    // Mission BEST & Weekly BEST (with rank)
    expect(screen.getByTestId("lunch-rush-mission-best")).toHaveTextContent(
      "ミッション BEST",
    );
    expect(screen.getByTestId("lunch-rush-mission-best")).toHaveTextContent(
      "1,590",
    );

    await waitFor(() =>
      expect(screen.getByTestId("lunch-rush-weekly-best")).toHaveTextContent(
        "1,480",
      ),
    );
    expect(screen.getByTestId("lunch-rush-weekly-best")).toHaveTextContent(
      "2位",
    );

    // Inline weekly ranking list (rank, name, score, achievedAt, あなた badge)
    expect(
      screen.getByRole("heading", { level: 2, name: /週間ランキング/ }),
    ).toBeInTheDocument();
    expect(screen.getByText("今週 12/07〜13")).toBeInTheDocument();
    const rankingBody = screen.getByTestId("lunch-rush-ranking-body");
    expect(within(rankingBody).getByText("テトマスター")).toBeInTheDocument();
    expect(within(rankingBody).getByText("1,620")).toBeInTheDocument();
    expect(within(rankingBody).getByText("12/7 12:15")).toBeInTheDocument();
    expect(within(rankingBody).getByText("ぺるそなお")).toBeInTheDocument();
    expect(within(rankingBody).getByText("1,480")).toBeInTheDocument();
    expect(within(rankingBody).getByText("12/7 14:30")).toBeInTheDocument();
    expect(within(rankingBody).getByText("あなた")).toBeInTheDocument();

    // Single leaderboard read shared between My Best and the ranking list
    expect(getWeeklyLeaderboard).toHaveBeenCalledTimes(1);

    // Start CTA and Back button
    const startButton = screen.getByRole("button", { name: "スタート" });
    expect(startButton).toBeEnabled();
    await user.click(startButton);
    expect(onStart).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole("button", { name: /ホーム/ }));
    expect(onBack).toHaveBeenCalledTimes(1);
  });

  it("shows 未記録 when missionBest is 0 and player has no weekly record yet", async () => {
    getWeeklyLeaderboard.mockResolvedValue({
      status: "success",
      periodId: "weekly_2026-W50",
      weekRange: WEEK_RANGE,
      top: [],
      currentUserOutsideTop: null,
    });
    await renderLunchRush({ missionBest: 0 });
    expect(screen.getByTestId("lunch-rush-mission-best")).toHaveTextContent(
      "未記録",
    );
    await waitFor(() =>
      expect(screen.getByTestId("lunch-rush-weekly-best")).toHaveTextContent(
        "未記録",
      ),
    );
    expect(
      screen.getByText("まだ今週の記録がありません。"),
    ).toBeInTheDocument();
  });

  it("reads weekly best from currentUserOutsideTop when the player is outside TOP 10", async () => {
    getWeeklyLeaderboard.mockResolvedValue({
      status: "success",
      periodId: "weekly_2026-W50",
      weekRange: WEEK_RANGE,
      top: [
        {
          rank: 1,
          score: 1900,
          achievedAt: 1000,
          isCurrentUser: false,
          displayName: "上位職人",
        },
      ],
      currentUserOutsideTop: {
        rank: 17,
        score: 620,
        displayName: "ぺるそなお",
        achievedAt: 2000,
      },
    });
    await renderLunchRush({ missionBest: 800 });
    await waitFor(() =>
      expect(screen.getByTestId("lunch-rush-weekly-best")).toHaveTextContent(
        "620",
      ),
    );
    expect(screen.getByTestId("lunch-rush-weekly-best")).toHaveTextContent(
      "17位",
    );
    expect(screen.getByTestId("lunch-rush-ranking-body")).toHaveTextContent(
      "17位",
    );
  });

  it("handles unavailable and error ranking states gracefully with retry", async () => {
    getWeeklyLeaderboard.mockResolvedValueOnce({
      status: "error",
      message: "offline",
    });
    await renderLunchRush({ missionBest: 420 });
    await waitFor(() =>
      expect(screen.getByRole("alert")).toHaveTextContent(
        "読み込めませんでした",
      ),
    );
    expect(screen.getByTestId("lunch-rush-weekly-best")).toHaveTextContent("—");

    getWeeklyLeaderboard.mockResolvedValueOnce({ status: "unavailable" });
    await userEvent
      .setup()
      .click(screen.getByRole("button", { name: "再読み込み" }));
    await waitFor(() =>
      expect(
        screen.getByText("ランキング機能は準備中です。"),
      ).toBeInTheDocument(),
    );
    expect(screen.getByTestId("lunch-rush-weekly-best")).toHaveTextContent("—");
  });

  it("offers a retry when the leaderboard stalls and ignores a late response", async () => {
    let resolveLate!: (result: GetWeeklyLeaderboardResult) => void;
    getWeeklyLeaderboard
      .mockReturnValueOnce(new Promise((resolve) => { resolveLate = resolve; }))
      .mockResolvedValueOnce({ status: "unavailable" });
    vi.useFakeTimers();
    try {
      await renderLunchRush();
      await act(() => vi.advanceTimersByTimeAsync(10_000));
      expect(screen.getByRole("alert")).toHaveTextContent("読み込めませんでした");
      await act(async () => {
        fireEvent.click(screen.getByRole("button", { name: "再読み込み" }));
      });
      expect(screen.getByText("ランキング機能は準備中です。")).toBeInTheDocument();
      await act(async () => resolveLate({ status: "error", message: "late response" }));
      expect(screen.getByText("ランキング機能は準備中です。")).toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });

  it("disables Start and displays inability notice when no cookable recipe exists (no-cookable / locked)", async () => {
    getWeeklyLeaderboard.mockResolvedValue({ status: "unavailable" });
    const { onStart } = await renderLunchRush({
      canStart: false,
      blockReason: "no-cookable",
    });

    const startBtn = screen.getByRole("button", { name: "スタート" });
    expect(startBtn).toBeDisabled();
    expect(screen.getByTestId("lunch-rush-blocked-notice")).toHaveTextContent(
      "作れるレシピがありません",
    );
    await userEvent.setup().click(startBtn);
    expect(onStart).not.toHaveBeenCalled();

    cleanup();
    await renderLunchRush({ canStart: false, blockReason: "locked" });
    expect(screen.getByRole("button", { name: "スタート" })).toBeDisabled();
    expect(screen.getByTestId("lunch-rush-blocked-notice")).toHaveTextContent(
      /まずメニューを1品開発しよう|まず1枚ピザを発見しよう/,
    );
  });

  it("formats non-minute dev missionDuration overrides in seconds", async () => {
    getWeeklyLeaderboard.mockResolvedValue({ status: "unavailable" });
    await renderLunchRush({ durationSeconds: 25 });
    expect(
      document.querySelector(".lunch-rush-screen__rule"),
    ).toHaveTextContent(
      "制限時間25秒以内に、できるだけ多くのピザを提供しよう！",
    );
  });

  it("displays one of the 3 verbatim Yui & Teto banter pairs at random each time the screen opens", async () => {
    const { LUNCH_RUSH_DIALOGUE_PAIRS, pickLunchRushDialoguePair } =
      await import("../data/lunchRushDialogue");
    expect(LUNCH_RUSH_DIALOGUE_PAIRS).toHaveLength(3);
    expect(
      LUNCH_RUSH_DIALOGUE_PAIRS.map((p) => [p.customer.textJa, p.teto.textJa]),
    ).toEqual([
      [
        "わあ、もう行列ができてるよ！",
        "ありがとう。みんなの分、ていねいに焼くね",
      ],
      [
        "てっちゃん、今日もがんばって！",
        "ありがとう！ おいしいピザをたくさん焼くね",
      ],
      ["今日のピザも楽しみにしてたんだ", "うれしいな。焼きたてを届けるね"],
    ]);

    expect(pickLunchRushDialoguePair(() => 0).id).toBe("lunch-rush.intro.1");
    expect(pickLunchRushDialoguePair(() => 0.4).id).toBe("lunch-rush.intro.2");
    expect(pickLunchRushDialoguePair(() => 0.99).id).toBe("lunch-rush.intro.3");

    const randomSpy = vi.spyOn(Math, "random");
    try {
      const cases = [
        {
          roll: 0.05,
          yui: "わあ、もう行列ができてるよ！",
          teto: "ありがとう。みんなの分、ていねいに焼くね",
        },
        {
          roll: 0.5,
          yui: "てっちゃん、今日もがんばって！",
          teto: "ありがとう！ おいしいピザをたくさん焼くね",
        },
        {
          roll: 0.95,
          yui: "今日のピザも楽しみにしてたんだ",
          teto: "うれしいな。焼きたてを届けるね",
        },
      ];
      for (const c of cases) {
        randomSpy.mockReturnValue(c.roll);
        getWeeklyLeaderboard.mockResolvedValue({ status: "unavailable" });
        await renderLunchRush();

        const dialogue = screen.getByTestId("lunch-rush-dialogue");
        expect(within(dialogue).getByText("ユイ")).toBeInTheDocument();
        expect(within(dialogue).getByText("てっちゃん")).toBeInTheDocument();
        expect(
          within(dialogue).getByRole("img", { name: "ユイ" }),
        ).toBeInTheDocument();
        expect(
          within(dialogue).getByRole("img", { name: "てっちゃん" }),
        ).toBeInTheDocument();
        expect(within(dialogue).getByText(c.yui)).toBeInTheDocument();
        expect(within(dialogue).getByText(c.teto)).toBeInTheDocument();

        // Wait for async leaderboard settlement and confirm dialogue stays stable on the open screen
        await waitFor(() =>
          expect(
            screen.getByText("ランキング機能は準備中です。"),
          ).toBeInTheDocument(),
        );
        expect(within(dialogue).getByText(c.yui)).toBeInTheDocument();
        expect(within(dialogue).getByText(c.teto)).toBeInTheDocument();
        cleanup();
      }
    } finally {
      randomSpy.mockRestore();
    }
  });

  it("shows the current rank and the reward under 今週のベスト (Issue #1080 P4), and nothing when the read failed", async () => {
    getWeeklyLeaderboard.mockResolvedValue({
      status: "success",
      periodId: "weekly_2026-W50",
      weekRange: WEEK_RANGE,
      top: [
        {
          rank: 1,
          score: 1620,
          achievedAt: null,
          isCurrentUser: false,
          displayName: "a",
        },
        {
          rank: 2,
          score: 1480,
          achievedAt: null,
          isCurrentUser: false,
          displayName: "b",
        },
        {
          rank: 3,
          score: 1400,
          achievedAt: null,
          isCurrentUser: true,
          displayName: "me",
        },
      ],
      currentUserOutsideTop: null,
    });
    await renderLunchRush();
    const line = await screen.findByTestId("lunch-rush-reward-line");
    expect(line).toHaveTextContent("いま 3位 → 200 Pitz（週末に確定）");
    expect(line).toHaveAttribute("data-reward-kind", "in-top");
  });

  it("shows no reward line when the leaderboard read fails", async () => {
    getWeeklyLeaderboard.mockResolvedValue({
      status: "error",
      message: "offline",
    });
    await renderLunchRush();
    await waitFor(() =>
      expect(screen.getByTestId("lunch-rush-weekly-best")).toHaveTextContent(
        "—",
      ),
    );
    expect(screen.queryByTestId("lunch-rush-reward-line")).toBeNull();
  });
});
