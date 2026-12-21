import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { STARTER_INGREDIENT_IDS } from "../data/ingredients";
import { orderCustomerForRecipe } from "../data/orderCustomers";
import type { RecipeId } from "../data/recipes";
import { applyPitzCredit } from "../logic/pitzReward";
import { OrderBoardScreen } from "../screens/OrderBoardScreen";
import type { OrderBoard, OrderBoardInputs, OrderCredit } from "../state/orderBoard";
import { ResultPanel } from "./ResultPanel";
import { ShopOverlay } from "./ShopOverlay";

/** 注文ボード（Owner 2026-11-29）の画面: ボード・ショップの強調・結果画面の条件行。 */

afterEach(cleanup);

const BOARD: OrderBoard = {
  orders: [
    { id: "board-1", recipeId: "margherita" as RecipeId, condition: { kind: "QUALITY", minStars: 3 } },
    { id: "board-2", recipeId: "funghi" as RecipeId, condition: null },
    { id: "board-3", recipeId: "marinara" as RecipeId, condition: { kind: "TIME", limitMs: 60_000 } },
  ],
  nextSeq: 4,
};

const INPUTS: OrderBoardInputs = {
  dex: [],
  ownedIngredientIds: STARTER_INGREDIENT_IDS,
  unlockedForShopIngredientIds: ["mushroom"],
  inventory: {},
  pitzBalance: 70,
};

function board(onTake = vi.fn(), onShop = vi.fn()) {
  render(<OrderBoardScreen board={BOARD} inputs={INPUTS} onTakeOrder={onTake} onOpenShop={onShop} onBack={vi.fn()} />);
  return screen.getAllByTestId("order-card");
}

describe("OrderBoardScreen", () => {
  it.each([
    ["margherita", "見習いのメニュー"],
    ["napoletana", "一人前のメニュー"],
    ["spinach-artichoke-pizza", "職人のメニュー"],
    ["flammkuchen", "達人のメニュー"],
    ["diavola-pizza", "匠のメニュー"],
  ] as const)("注文カード %s のメニュー称号は %s", (recipeId, label) => {
    const order = { id: "board-1", recipeId, condition: null };
    render(
      <OrderBoardScreen
        board={{ orders: [order], nextSeq: 2 }}
        inputs={INPUTS}
        onTakeOrder={vi.fn()}
        onOpenShop={vi.fn()}
        onBack={vi.fn()}
      />,
    );
    expect(screen.getByTestId("order-card").querySelector(".board-order-card__stage")).toHaveTextContent(new RegExp(`^${label}$`));
  });

  it("3 枚のカード: 名前・注文文・必要材料（check／cross 専用SVG）・条件・報酬の見込み", () => {
    const cards = board();
    expect(cards).toHaveLength(3);
    const [margherita, funghi, marinara] = cards;
    expect(within(margherita).getByText("マルゲリータ")).toBeInTheDocument();
    expect(within(margherita).getByText(/マルゲリータをひとつちょうだい/)).toBeInTheDocument();
    expect(within(margherita).getByTestId("order-card-condition")).toHaveTextContent("★3 以上で提供（達成で +30 Pitz・評判 +1）");
    expect(within(margherita).getByTestId("order-card-reward")).toHaveTextContent("約 100 Pitz");
    const mushroomRow = funghi.querySelector('li[data-ingredient-id="mushroom"]')!;
    expect(mushroomRow).toHaveTextContent("マッシュルーム 不足 ×3");
    expect(mushroomRow.textContent).not.toMatch(/[✓✗]/);
    expect(mushroomRow.querySelector('.board-order-card__ingredient-mark[aria-hidden="true"] [data-ui-icon="cross"][aria-hidden="true"] svg')).not.toBeNull();
    const mozzarellaRow = funghi.querySelector('li[data-ingredient-id="mozzarella"]')!;
    expect(mozzarellaRow).toHaveTextContent("モッツァレラ");
    expect(mozzarellaRow.textContent).not.toMatch(/[✓✗]/);
    expect(mozzarellaRow.querySelector('.board-order-card__ingredient-mark[aria-hidden="true"] [data-ui-icon="check"][aria-hidden="true"] svg')).not.toBeNull();
    expect(within(funghi).queryByTestId("order-card-condition")).toBeNull();
    expect(within(marinara).getByTestId("order-card-condition")).toHaveTextContent("調理 60 秒以内");
  });

  it("Issue #1310: 在庫が一部ある不足行は「必要3（不足 ×2）」と必要数を併記し、在庫0なら「不足 ×N」のまま", () => {
    render(
      <OrderBoardScreen
        board={{ orders: [{ id: "board-1", recipeId: "napoletana" as RecipeId, condition: null }], nextSeq: 2 }}
        inputs={{ ...INPUTS, ownedIngredientIds: [...STARTER_INGREDIENT_IDS, "anchovy", "oregano"], unlockedForShopIngredientIds: ["anchovy", "oregano"], inventory: { anchovy: 1, oregano: 1 } }}
        onTakeOrder={vi.fn()}
        onOpenShop={vi.fn()}
        onBack={vi.fn()}
      />,
    );
    const napoletana = screen.getAllByTestId("order-card")[0];
    const anchovyRow = napoletana.querySelector('li[data-ingredient-id="anchovy"]')!;
    expect(anchovyRow).toHaveTextContent("アンチョビ 必要3（不足 ×2）");
    expect(anchovyRow.textContent).not.toMatch(/[✓✗]/);
    expect(anchovyRow.querySelector('.board-order-card__ingredient-mark [data-ui-icon="cross"] svg')).not.toBeNull();
  });

  it("材料がそろった注文は「この注文を作る」で開始", () => {
    const onTake = vi.fn();
    const [margherita] = board(onTake);
    expect(margherita).toHaveAttribute("data-readiness", "READY");
    fireEvent.click(within(margherita).getByRole("button", { name: /この注文を作る/ }));
    expect(onTake).toHaveBeenCalledWith("board-1");
  });

  it("不足がある注文は開始ボタンが無く、不足材料・合計購入額と「市場で買う」が出る", () => {
    const onShop = vi.fn();
    const [, funghi, marinara] = board(vi.fn(), onShop);
    expect(within(funghi).queryByRole("button", { name: /この注文を作る/ })).toBeNull();
    const mushroomRow = funghi.querySelector('li[data-ingredient-id="mushroom"]')!;
    expect(mushroomRow).toHaveTextContent("マッシュルーム 不足 ×3");
    expect(mushroomRow.querySelector('.board-order-card__ingredient-mark [data-ui-icon="cross"] svg')).not.toBeNull();
    expect(within(funghi).getByTestId("order-card-shortage")).toHaveTextContent("不足分の購入 合計 60 Pitz");
    fireEvent.click(within(funghi).getByRole("button", { name: /市場で買う/ }));
    expect(onShop).toHaveBeenCalledWith(["mushroom"]);
    // にんにく・オレガノは未入荷: 買えない
    expect(within(marinara).getByTestId("order-card-shortage")).toHaveTextContent("まだ市場に入荷していない材料があります");
    expect(within(marinara).queryByRole("button", { name: /市場で買う/ })).toBeNull();
  });

  it("残高が足りなければ、あと何 Pitz かを出す（市場への導線は残す）", () => {
    render(
      <OrderBoardScreen board={BOARD} inputs={{ ...INPUTS, pitzBalance: 20 }} onTakeOrder={vi.fn()} onOpenShop={vi.fn()} onBack={vi.fn()} />,
    );
    const funghi = screen.getAllByTestId("order-card")[1];
    expect(funghi).toHaveAttribute("data-readiness", "SHORT_OF_PITZ");
    expect(within(funghi).getByText("あと 40 Pitz たりません")).toBeInTheDocument();
    expect(within(funghi).getByRole("button", { name: /市場で買う/ })).toBeInTheDocument();
  });

  it("Issue #964: 報酬は 1 行向けの短縮表記（約 100 Pitz）で、各カードにお客さんの顔が表示される", () => {
    const cards = board();
    for (const c of cards) {
      const img = c.querySelector<HTMLImageElement>(".board-order-card__avatar");
      expect(img).not.toBeNull();
      expect(img).toHaveAttribute("aria-hidden", "true");
      expect(within(c).getByTestId("order-card-reward")).toHaveTextContent(/^報酬 約 100 Pitz$/);
    }
  });

  it("Issue #980: 各カードの注文客（顔と名前）はレシピで決まり、注文 ID が変わっても同じ", () => {
    const expected = BOARD.orders.map((o) => orderCustomerForRecipe(o.recipeId));
    const read = () =>
      screen.getAllByTestId("order-card").map((c) => ({
        key: c.querySelector<HTMLImageElement>(".board-order-card__avatar")?.dataset.customerKey,
        name: within(c).getByTestId("order-card-customer-name").textContent,
      }));
    render(<OrderBoardScreen board={BOARD} inputs={INPUTS} onTakeOrder={vi.fn()} onOpenShop={vi.fn()} onBack={vi.fn()} />);
    expect(read()).toEqual(expected.map((c) => ({ key: c.key, name: c.nameJa })));
    cleanup();
    const renumbered: OrderBoard = { ...BOARD, orders: BOARD.orders.map((o, i) => ({ ...o, id: `board-${i + 41}` })) };
    render(<OrderBoardScreen board={renumbered} inputs={INPUTS} onTakeOrder={vi.fn()} onOpenShop={vi.fn()} onBack={vi.fn()} />);
    expect(read()).toEqual(expected.map((c) => ({ key: c.key, name: c.nameJa })));
  });

  it.each([
    [1, 2],
    [2, 1],
    [3, 0],
  ] as const)("Issue #982 画面3: 注文 %i 件のとき空き枠の案内は %i 枠（表示のみ・カードの中身は変えない）", (count, empty) => {
    const orders = BOARD.orders.slice(0, count);
    render(
      <OrderBoardScreen board={{ orders, nextSeq: 4 }} inputs={INPUTS} onTakeOrder={vi.fn()} onOpenShop={vi.fn()} onBack={vi.fn()} />,
    );
    expect(screen.getAllByTestId("order-card")).toHaveLength(count);
    const slots = screen.queryAllByTestId("order-board-empty-slot");
    expect(slots).toHaveLength(empty);
    if (empty > 0) {
      expect(slots[0]).toHaveTextContent("空いている注文枠");
      expect(slots[0]).toHaveTextContent("メニューが 3 品以上になると、注文が 3 件並びます");
      // メニュー開発への案内は 1 件時は 2 枠目、2 件時は 1 枠の中に出る（どちらの状態でも 1 回だけ）。
      expect(screen.getAllByText(/メニュー開発でメニューを増やそう/)).toHaveLength(1);
      // 空き枠はボタンではない（押しても何も起きない、操作の導線は既存どおり）。
      for (const slot of slots) expect(within(slot).queryByRole("button")).toBeNull();
    }
    // 顔と名前（#980）は空き枠の有無に関係なく全カードに出る。
    expect(screen.getAllByTestId("order-card-customer-name")).toHaveLength(count);
  });

  it("Issue #982 画面3: 注文が 0 件のときは空き枠の案内も出さない", () => {
    render(
      <OrderBoardScreen board={{ orders: [], nextSeq: 1 }} inputs={INPUTS} onTakeOrder={vi.fn()} onOpenShop={vi.fn()} onBack={vi.fn()} />,
    );
    expect(screen.queryAllByTestId("order-board-empty-slot")).toHaveLength(0);
  });

  it("Issue #964: shopStatus を渡すと下部のランク進捗バーに日本語称号と残り評判が表示される", () => {
    render(
      <OrderBoardScreen
        board={BOARD}
        inputs={INPUTS}
        shopStatus={{
          reputation: 25,
          chapter: 1,
          nextFloor: 40,
          rank: { level: 2, title: "駆け出し", stage: "屋台", floor: 15 },
          nextRank: { level: 3, title: "一人前", stage: "小さな店", floor: 40 },
          nextMaterialRank: { level: 3, title: "一人前", stage: "小さな店", floor: 40 },
        }}
        onTakeOrder={vi.fn()}
        onOpenShop={vi.fn()}
        onBack={vi.fn()}
      />,
    );
    const bar = screen.getByTestId("order-board-rank-bar");
    expect(bar).toHaveTextContent("次のランクまで");
    expect(bar).toHaveTextContent("あと 15");
    expect(bar).toHaveTextContent("駆け出し → 一人前");
    expect(within(bar).getByRole("progressbar")).toHaveAttribute("aria-valuenow", "40");
  });

  it("Issue #964: 最高ランク（nextRank = null）では「最高ランク」と現在称号を表示し、未指定時は非表示", () => {
    board();
    expect(screen.queryByTestId("order-board-rank-bar")).toBeNull();
    cleanup();
    render(
      <OrderBoardScreen
        board={BOARD}
        inputs={INPUTS}
        shopStatus={{
          reputation: 340,
          chapter: 5,
          nextFloor: null,
          rank: { level: 6, title: "匠", stage: "伝説の店", floor: 340 },
          nextRank: null,
          nextMaterialRank: null,
        }}
        onTakeOrder={vi.fn()}
        onOpenShop={vi.fn()}
        onBack={vi.fn()}
      />,
    );
    const bar = screen.getByTestId("order-board-rank-bar");
    expect(bar).toHaveTextContent("最高ランク");
    expect(bar).toHaveTextContent("匠");
    expect(within(bar).getByRole("progressbar")).toHaveAttribute("aria-valuenow", "100");
    const badge = bar.querySelector(".order-board__rank-badge")!;
    expect(badge).toHaveAttribute("aria-hidden", "true");
    expect(badge.textContent).toBe("");
    const icon = badge.querySelector('[data-ui-icon="star"]');
    expect(icon).not.toBeNull();
    expect(icon).toHaveAttribute("aria-hidden", "true");
    expect(icon?.querySelector("svg")).not.toBeNull();
    expect(bar.textContent).not.toContain("★");
    expect(bar.textContent).not.toContain("↑");
  });

  it("Issue #1134: ランクバー左端バッジの ↑ / ★ が専用 UiIcon SVG（arrowUp / star）で描画される", () => {
    const shopStatus = {
      reputation: 25,
      chapter: 2,
      nextFloor: 40,
      rank: { level: 2, title: "駆け出し", stage: "屋台", floor: 15 },
      nextRank: { level: 3, title: "一人前", stage: "小さな店", floor: 40 },
      nextMaterialRank: { level: 3, title: "一人前", stage: "小さな店", floor: 40 },
    };
    const { rerender } = render(
      <OrderBoardScreen
        board={BOARD}
        inputs={INPUTS}
        shopStatus={shopStatus}
        onTakeOrder={vi.fn()}
        onOpenShop={vi.fn()}
        onBack={vi.fn()}
      />,
    );
    let bar = screen.getByTestId("order-board-rank-bar");
    let badge = bar.querySelector(".order-board__rank-badge")!;
    expect(badge).toHaveAttribute("aria-hidden", "true");
    expect(badge.textContent).toBe("");
    expect(badge.querySelector('[data-ui-icon="arrowUp"] svg')).not.toBeNull();
    expect(bar).toHaveAttribute("aria-label");

    rerender(
      <OrderBoardScreen
        board={BOARD}
        inputs={INPUTS}
        shopStatus={shopStatus}
        rankUp={{ textJa: "昇格まで あと15", percent: 40, rightJa: "駆け出し → 一人前", top: false }}
        onTakeOrder={vi.fn()}
        onOpenShop={vi.fn()}
        onBack={vi.fn()}
      />,
    );
    bar = screen.getByTestId("order-board-rank-bar");
    expect(bar).toHaveAttribute("data-rank-up", "true");
    expect(bar).toHaveAttribute("aria-label", "昇格まで あと15");
    badge = bar.querySelector(".order-board__rank-badge")!;
    expect(badge.textContent).toBe("");
    expect(badge.querySelector('[data-ui-icon="arrowUp"] svg')).not.toBeNull();

    rerender(
      <OrderBoardScreen
        board={BOARD}
        inputs={INPUTS}
        shopStatus={shopStatus}
        rankUp={{ textJa: "最高ランク 匠", percent: 100, rightJa: "匠", top: true }}
        onTakeOrder={vi.fn()}
        onOpenShop={vi.fn()}
        onBack={vi.fn()}
      />,
    );
    bar = screen.getByTestId("order-board-rank-bar");
    expect(bar).toHaveAttribute("data-rank-up", "true");
    expect(bar).toHaveAttribute("aria-label", "最高ランク 匠");
    badge = bar.querySelector(".order-board__rank-badge")!;
    expect(badge.textContent).toBe("");
    expect(badge.querySelector('[data-ui-icon="star"] svg')).not.toBeNull();
  });
});

describe("ShopOverlay: 注文に必要な材料を目立たせる", () => {
  function shop(highlight?: readonly string[]) {
    render(
      <ShopOverlay
        dex={[]}
        ownedIngredientIds={STARTER_INGREDIENT_IDS}
        unlockedForShopIngredientIds={["egg", "mushroom", "bacon"]}
        pitzBalance={100}
        inventory={{}}
        onPurchase={vi.fn()}
        onRestock={vi.fn()}
        onClose={vi.fn()}
        highlightIngredientIds={highlight}
      />,
    );
    return Array.from(document.querySelectorAll<HTMLElement>(".shop-item")).map((el) => el.dataset.ingredientId);
  }

  it("該当材料を先頭に並べ、バッジと見出しを出す", () => {
    const order = shop(["mushroom"]);
    expect(order[0]).toBe("mushroom");
    expect(document.querySelector('[data-ingredient-id="mushroom"]')).toHaveAttribute("data-order-need", "true");
    expect(screen.getByTestId("shop-order-need")).toHaveTextContent("注文に必要な材料：マッシュルーム");
    expect(screen.getAllByText("注文に必要")).toHaveLength(1);
  });

  it("ボード以外から開いたときは従来どおり", () => {
    const order = shop();
    expect(screen.queryByTestId("shop-order-need")).toBeNull();
    expect(document.querySelector("[data-order-need]")).toBeNull();
    expect(order).toEqual(shop([]).slice(0, order.length));
  });
});

describe("ResultPanel: 条件の達成／未達と条件ボーナスの行", () => {
  const SCORE = { total: 80, stars: 4 as const, matchScore: 80, ingredientScore: 80, placementScore: 80, bakeScore: 80 };
  function result(orderCredit: OrderCredit | null, efficiency = { tier: "GOOD" as const, bonusRate: 0.06, bonusPitz: 6, cookingTimeMs: 30_000 }) {
    return render(
      <ResultPanel
        completion={{ status: "PASS" }}
        score={SCORE}
        bakeState="perfect"
        sauceScore={null}
        headingJa="おいしい！"
        recipeNameJa="ナポリ"
        justDiscovered={false}
        justGotNewBest={false}
        pitzCredit={applyPitzCredit(100, 80, 0)}
        efficiencyCredit={efficiency}
        orderCredit={orderCredit}
        onRetrySameRecipe={vi.fn()}
        onBackToPizzaSelect={vi.fn()}
      />,
    );
  }
  const credit = (over: Partial<OrderCredit>): OrderCredit => ({
    recipeStage: 2,
    stageMultiplier: 1.1,
    stageBonusPitz: 10,
    condition: { kind: "QUALITY", minStars: 3 },
    conditionMet: true,
    conditionBonusPitz: 30,
    conditionReputation: 1,
    ...over,
  });

  // P10: the condition result is the 条件ボーナス row of the 「点数の内訳」 modal's 報酬 section; the main screen shows the total.
  // Issue #956 PR-4: the modal opens from the always-visible 内訳 panel's 「📊 くわしく」.
  const openBreakdown = () => {
    fireEvent.click(screen.getByTestId("score-breakdown-panel-details-btn"));
    return screen.getByRole("dialog", { name: "点数の内訳" });
  };

  it("達成: 条件行・段階ボーナス・条件ボーナスの内訳、合計に含める", () => {
    result(credit({}));
    expect(screen.getByTestId("result-pitz")).toHaveTextContent("+146 Pitz"); // 100 + 6 + 10 + 30
    // Owner 2026-11-30: the main screen says the condition was met (a small chip).
    expect(screen.getByTestId("result-condition-chip")).toHaveTextContent("条件達成");
    expect(screen.getByTestId("result-condition-chip")).toHaveAttribute("data-condition-met", "true");
    const dialog = openBreakdown();
    expect(within(dialog).getByTestId("pitz-row-stage")).toHaveTextContent("一人前のメニュー ×1.10+10 Pitz");
    // Owner 2026-11-30: the stage reads by title; no 「第N段階」 in player-facing text.
    expect(dialog).not.toHaveTextContent(/第\d段階/);
    expect(within(dialog).getByTestId("pitz-row-condition")).toHaveTextContent("条件ボーナス「★3 以上で提供」（達成）+30 Pitz・評判 +1");
    expect(within(dialog).getByTestId("pitz-row-total")).toHaveTextContent("+146 Pitz");
    expect(within(dialog).getByText("0 → 146")).toBeInTheDocument();
  });

  it("未達: 基本報酬は入ったことを示し、条件ボーナスは +0", () => {
    result(credit({ conditionMet: false, conditionBonusPitz: 0, conditionReputation: 0 }));
    // Owner 2026-11-30: a missed condition is a muted chip on the main screen.
    expect(screen.getByTestId("result-condition-chip")).toHaveTextContent("条件 未達");
    expect(screen.getByTestId("result-condition-chip")).toHaveAttribute("data-condition-met", "false");
    expect(screen.getByTestId("result-condition-chip")).toHaveClass("result-chip--condition-missed");
    const row = within(openBreakdown()).getByTestId("pitz-row-condition");
    expect(row).toHaveTextContent("条件ボーナス「★3 以上で提供」（未達）+0 Pitz");
    expect(row).toHaveTextContent("未達でも基本報酬は入ります");
  });

  it("時間条件: 手際ボーナスは条件に置き換え", () => {
    result(credit({ condition: { kind: "TIME", limitMs: 60_000 }, conditionBonusPitz: 40 }), {
      tier: "GOOD",
      bonusRate: 0,
      bonusPitz: 0,
      cookingTimeMs: 30_000,
      replacedByTimeCondition: true,
    } as never);
    expect(within(openBreakdown()).getByTestId("pitz-row-efficiency-replaced")).toHaveTextContent("時間条件に置き換え");
  });

  it("条件なし・orderCredit なし（legacy 等）は従来どおり", () => {
    result(null);
    expect(screen.queryByTestId("result-condition-chip")).toBeNull();
    openBreakdown();
    expect(screen.queryByTestId("result-order-condition")).toBeNull();
    expect(screen.queryByTestId("pitz-row-stage")).toBeNull();
    expect(screen.queryByTestId("pitz-row-condition")).toBeNull();
    cleanup();
    result(credit({ recipeStage: 1, stageMultiplier: 1, stageBonusPitz: 0, condition: null, conditionMet: null, conditionBonusPitz: 0, conditionReputation: 0 }));
    expect(screen.queryByTestId("result-condition-chip")).toBeNull();
    openBreakdown();
    expect(screen.queryByTestId("pitz-row-condition")).toBeNull();
    expect(screen.queryByTestId("pitz-row-stage")).toBeNull();
  });
});
