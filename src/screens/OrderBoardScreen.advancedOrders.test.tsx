import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { STARTER_INGREDIENT_IDS } from "../data/ingredients";
import { EMPTY_DEX, registerScoreToDex } from "../state/dex";
import { EMPTY_INVENTORY } from "../state/inventory";
import type { OrderBoard, OrderBoardInputs } from "../state/orderBoard";
import { EMPTY_ADVANCED_ORDERS_SAVE, type AdvancedOrdersSaveState } from "../state/save/advancedOrdersSave";
import { EMPTY_REGULARS_SAVE } from "../state/save/regularsSave";
import { OrderBoardScreen } from "./OrderBoardScreen";

afterEach(cleanup);

/**
 * 上級注文 1.0 PR-3（設計書 §9.1）: 注文ボードの上級のカード。リボン・上級の行・「普通に作る」。上級が無効（`advancedOrders` 無し）なら従来どおり。
 */
const score = { matchScore: 90, ingredientScore: 90, placementScore: 90, bakeScore: 90, total: 90, stars: 4 } as const;
const DEX = ["margherita", "funghi", "bismarck"].reduce((dex, id) => registerScoreToDex(dex, id, score).dex, EMPTY_DEX);

const BOARD: OrderBoard = {
  orders: [
    { id: "board-1", recipeId: "margherita", condition: null },
    { id: "board-2", recipeId: "funghi", condition: { kind: "QUALITY", minStars: 3 } },
    { id: "board-3", recipeId: "bismarck", condition: null },
  ],
  nextSeq: 4,
};

const inputs = (): OrderBoardInputs => ({
  dex: DEX,
  ownedIngredientIds: STARTER_INGREDIENT_IDS,
  unlockedForShopIngredientIds: [],
  inventory: EMPTY_INVENTORY,
  pitzBalance: 0,
});

const advanced = (...marks: AdvancedOrdersSaveState["onBoard"]): AdvancedOrdersSaveState => ({ ...EMPTY_ADVANCED_ORDERS_SAVE, onBoard: marks });
const card = (id: string) => document.querySelector(`[data-testid="order-card"][data-order-id="${id}"]`) as HTMLElement;

function renderBoard(extra: Partial<React.ComponentProps<typeof OrderBoardScreen>> = {}) {
  const onDowngradeAdvanced = vi.fn();
  render(
    <OrderBoardScreen
      board={BOARD}
      inputs={inputs()}
      onTakeOrder={vi.fn()}
      onOpenShop={vi.fn()}
      onBack={vi.fn()}
      onDowngradeAdvanced={onDowngradeAdvanced}
      {...extra}
    />,
  );
  return { onDowngradeAdvanced };
}

describe("OrderBoardScreen: 上級のカード (PR-3)", () => {
  it("flag OFF (no advancedOrders): no ribbon, no advanced row, no 普通に作る — the conditions render as before", () => {
    renderBoard({ advancedOrders: null });
    expect(screen.queryByTestId("order-card-advanced-ribbon")).toBeNull();
    expect(screen.queryByTestId("order-card-advanced-rule")).toBeNull();
    expect(screen.queryByTestId("order-card-downgrade")).toBeNull();
    expect(screen.queryByTestId("order-card-reward-bonus")).toBeNull();
    expect(within(card("board-2")).getByTestId("order-card-condition").textContent).toContain("条件");
  });

  it("advanced enabled but nothing marked: the board is unchanged", () => {
    renderBoard({ advancedOrders: EMPTY_ADVANCED_ORDERS_SAVE });
    expect(screen.queryByTestId("order-card-advanced-ribbon")).toBeNull();
    expect(screen.queryByTestId("order-card-downgrade")).toBeNull();
    expect(screen.queryByTestId("order-card-reward-bonus")).toBeNull();
  });

  it("a MEMORY card shows the ribbon, the advanced row (replacing the condition row), reward bonus and 普通に作る", () => {
    renderBoard({ advancedOrders: advanced({ kind: "MEMORY", orderId: "board-1" }) });
    const c = card("board-1");
    expect(c.getAttribute("data-advanced")).toBe("MEMORY");
    expect(within(c).getByTestId("order-card-advanced-ribbon").textContent).toBe("上級・見本なし");
    const rule = within(c).getByTestId("order-card-advanced-rule").textContent ?? "";
    expect(rule).toContain("上級：見本を一度だけ見て作る");
    expect(rule).toContain("★3 以上で +40〜");
    // #1134: 上級行の学帽アイコンは専用 SVG（UiIcon name="gradCap"）で描画し、絵文字 🎓 を残さない。
    expect(rule).not.toContain("\u{1F393}");
    const mark = within(c).getByTestId("order-card-advanced-rule").querySelector('[data-ui-icon="gradCap"]');
    expect(mark).not.toBeNull();
    expect(mark?.getAttribute("aria-hidden")).toBe("true");
    expect(mark?.querySelector("svg")).not.toBeNull();
    expect(within(c).queryByTestId("order-card-condition")).toBeNull();
    expect(within(c).getByTestId("order-card-line").textContent).toContain("見本なし");
    expect(within(c).getByTestId("order-card-downgrade").textContent).toBe("普通に作る");
    expect(within(c).getByTestId("order-card-reward").textContent).toContain("報酬 約 100 Pitz");
    expect(within(c).getByTestId("order-card-reward-bonus").textContent).toBe("＋上級ボーナス 40〜90（★3以上）");
    // 他のカードは変わらない。
    expect(card("board-3").getAttribute("data-advanced")).toBeNull();
    expect(within(card("board-3")).queryByTestId("order-card-advanced-ribbon")).toBeNull();
    expect(within(card("board-3")).queryByTestId("order-card-reward-bonus")).toBeNull();
  });

  it("a BAKE card shows its own ribbon, wording, and stage-scaled reward bonus", () => {
    renderBoard({
      board: {
        orders: [
          { id: "board-1", recipeId: "margherita", condition: null },
          { id: "board-2", recipeId: "napoletana", condition: null },
          { id: "board-3", recipeId: "bismarck", condition: null },
        ],
        nextSeq: 4,
      },
      advancedOrders: advanced({ kind: "BAKE", orderId: "board-2" }),
    });
    const c = card("board-2");
    expect(within(c).getByTestId("order-card-advanced-ribbon").textContent).toBe("上級・目安なし");
    expect(within(c).getByTestId("order-card-advanced-rule").textContent).toContain("上級：焼きの目安が途中で消える");
    expect(within(c).getByTestId("order-card-reward-bonus").textContent).toBe("＋上級ボーナス 44〜99（★3以上）");
  });

  it("普通に作る dispatches the downgrade for that card only (no confirmation dialog)", () => {
    const { onDowngradeAdvanced } = renderBoard({ advancedOrders: advanced({ kind: "MEMORY", orderId: "board-1" }) });
    fireEvent.click(within(card("board-1")).getByTestId("order-card-downgrade"));
    expect(onDowngradeAdvanced).toHaveBeenCalledTimes(1);
    expect(onDowngradeAdvanced).toHaveBeenCalledWith("board-1");
    expect(screen.queryByTestId("decline-dialog")).toBeNull();
  });

  it("with the regulars on, an advanced card shows 普通に作る instead of 断る (one small button), and the other cards keep 断る", () => {
    renderBoard({
      advancedOrders: advanced({ kind: "MEMORY", orderId: "board-1" }),
      regulars: EMPTY_REGULARS_SAVE,
      onDeclineOrder: vi.fn(),
    });
    const c = card("board-1");
    expect(within(c).getByTestId("order-card-downgrade")).toBeInTheDocument();
    expect(within(c).queryByTestId("order-card-decline")).toBeNull();
    expect(within(card("board-3")).getByTestId("order-card-decline")).toBeInTheDocument();
    // ハートは出たまま（なじみ度は上級でも変わらない）。
    expect(within(c).getByTestId("order-card-hearts")).toBeInTheDocument();
  });
});

it("#1123: only breakfast needs bacon and offers a restock when it runs out", () => {
  const onOpenShop = vi.fn();
  renderBoard({
    board: {
      orders: [
        { id: "board-1", recipeId: "bismarck", condition: null },
        { id: "board-2", recipeId: "breakfast-pizza", condition: null },
      ],
      nextSeq: 3,
    },
    inputs: {
      ...inputs(),
      dex: registerScoreToDex(DEX, "breakfast-pizza", score).dex,
      ownedIngredientIds: [...STARTER_INGREDIENT_IDS, "egg", "bacon"],
      unlockedForShopIngredientIds: ["egg", "bacon"],
      inventory: { egg: 2, bacon: 0 },
      pitzBalance: 500,
    },
    onOpenShop,
  });
  expect(card("board-1")).toHaveAttribute("data-readiness", "READY");
  expect(card("board-1")).toHaveTextContent("たまごだけ");
  expect(card("board-1")).not.toHaveTextContent("ベーコン");
  expect(card("board-2")).toHaveTextContent(/ベーコン.*不足/);
  fireEvent.click(within(card("board-2")).getByRole("button", { name: /買う/ }));
  expect(onOpenShop).toHaveBeenCalledWith(["bacon"]);
});
