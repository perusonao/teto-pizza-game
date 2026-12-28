import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { STARTER_INGREDIENT_IDS } from "../data/ingredients";
import type { RecipeId } from "../data/recipes";
import { OrderBoardScreen } from "../screens/OrderBoardScreen";
import { RegularsBookScreen } from "../screens/RegularsBookScreen";
import type { OrderBoard, OrderBoardInputs } from "../state/orderBoard";
import { regularsBookView } from "../state/regularsBook";
import { EMPTY_REGULARS_SAVE, type RegularsSaveState } from "../state/save/regularsSave";

afterEach(cleanup);

const REGULARS: RegularsSaveState = {
  ...EMPTY_REGULARS_SAVE,
  byCustomer: { fumi: { sat: 45, served: 6, ms: [1, 2], req: 1, reqAt: 0 }, sota: { sat: 16, served: 3, ms: [1], req: 0, reqAt: 0 } },
};
const view = (stage: number, menu: string[] = ["margherita"]) => regularsBookView(REGULARS, { playerStage: stage, menuRecipeIds: menu });

describe("RegularsBookScreen", () => {
  it("lists ten cells; stage-1 shop: three met, seven silhouettes with the stage hint and no name", () => {
    render(<RegularsBookScreen view={view(1)} pitzBalance={200} onBack={vi.fn()} />);
    const cells = screen.getAllByTestId("regulars-book-cell");
    expect(cells).toHaveLength(10);
    expect(cells.filter((c) => c.dataset.met === "true")).toHaveLength(3);
    const locked = cells.filter((c) => c.dataset.met === "false");
    expect(locked).toHaveLength(7);
    for (const c of locked) {
      expect(within(c).getByText("？？？")).toBeInTheDocument();
      expect(c.tagName).not.toBe("BUTTON"); // a silhouette cannot be opened
    }
    expect(screen.getByText("有名店で会える")).toBeInTheDocument();
    expect(screen.getByText("伝説の店で会える")).toBeInTheDocument();
    expect(screen.queryByText("ゲンさん")).toBeNull();
    expect(screen.queryByText("マルコ")).toBeNull();
  });

  it("a met cell shows the name, hearts, level and distance to the next milestone", () => {
    render(<RegularsBookScreen view={view(1)} pitzBalance={200} onBack={vi.fn()} />);
    const fumi = screen.getAllByTestId("regulars-book-cell").find((c) => c.dataset.customerKey === "fumi")!;
    expect(within(fumi).getByText("フミさん")).toBeInTheDocument();
    const hearts = within(fumi).getByTestId("regulars-book-hearts");
    expect(hearts).toHaveAttribute("data-hearts", "2");
    expect(hearts).toHaveAttribute("aria-label", "なじみ度 2 / 4");
    expect(hearts.textContent).not.toMatch(/[♥♡]/);
    expect(hearts.querySelectorAll('[data-ui-icon="heart"][aria-hidden="true"] svg')).toHaveLength(2);
    expect(hearts.querySelectorAll('[data-ui-icon="heartEmpty"][aria-hidden="true"] svg')).toHaveLength(2);
    expect(within(fumi).getByTestId("regulars-book-level")).toHaveTextContent("常連");
    expect(within(fumi).getByTestId("regulars-book-next")).toHaveTextContent("お得意さままで あと 35");
  });

  it("Escape closes the detail sheet, like the other info sheets (×・背景タップと同じ)", () => {
    const onBack = vi.fn();
    render(<RegularsBookScreen view={view(1)} pitzBalance={200} onBack={onBack} />);
    fireEvent.click(screen.getAllByTestId("regulars-book-cell").find((c) => c.dataset.customerKey === "fumi")!);
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByTestId("regulars-book-detail")).toBeNull();
    // only the sheet closes: the screen stays
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.getByTestId("regulars-book")).toBeInTheDocument();
    expect(onBack).not.toHaveBeenCalled();
  });

  it("tapping a met regular opens the detail sheet (taste, satisfaction, recipe icons); × closes it", () => {
    render(<RegularsBookScreen view={view(1)} pitzBalance={200} onBack={vi.fn()} />);
    fireEvent.click(screen.getAllByTestId("regulars-book-cell").find((c) => c.dataset.customerKey === "fumi")!);
    const sheet = screen.getByTestId("regulars-book-detail");
    expect(within(sheet).getByRole("heading", { name: "フミさん" })).toBeInTheDocument();
    const sheetHearts = within(sheet).getByTestId("regulars-book-hearts");
    expect(sheetHearts).toHaveAttribute("data-hearts", "2");
    expect(sheetHearts).toHaveAttribute("aria-label", "なじみ度 2 / 4");
    expect(sheetHearts.textContent).not.toMatch(/[♥♡]/);
    expect(sheetHearts.querySelectorAll('[data-ui-icon="heart"][aria-hidden="true"] svg')).toHaveLength(2);
    expect(sheetHearts.querySelectorAll('[data-ui-icon="heartEmpty"][aria-hidden="true"] svg')).toHaveLength(2);
    expect(within(sheet).getByTestId("regulars-book-taste")).toHaveTextContent("あっさり");
    expect(within(sheet).getByTestId("regulars-book-satisfaction")).toHaveTextContent("45");
    expect(within(sheet).getByText(/依頼成功 1 回/)).toBeInTheDocument();
    const recipes = within(sheet).getAllByTestId("regulars-book-recipe");
    expect(recipes.filter((r) => r.dataset.inMenu === "true")).toHaveLength(1);
    expect(recipes.filter((r) => r.dataset.inMenu === "false").length).toBe(recipes.length - 1);
    fireEvent.click(within(sheet).getByRole("button", { name: "閉じる" }));
    expect(screen.queryByTestId("regulars-book-detail")).toBeNull();
  });

  it("tapping the backdrop closes the sheet; back calls onBack", () => {
    const onBack = vi.fn();
    render(<RegularsBookScreen view={view(5)} pitzBalance={200} onBack={onBack} />);
    fireEvent.click(screen.getAllByTestId("regulars-book-cell")[0]);
    fireEvent.click(screen.getByTestId("regulars-book-detail-backdrop"));
    expect(screen.queryByTestId("regulars-book-detail")).toBeNull();
    fireEvent.click(screen.getByTestId("regulars-book-back"));
    expect(onBack).toHaveBeenCalledOnce();
  });

  it("Issue #1221 item 9: detail sheet explains unknown (?) recipes visibly for touch and shows caption on tap", () => {
    render(<RegularsBookScreen view={view(1)} pitzBalance={200} onBack={vi.fn()} />);
    fireEvent.click(screen.getAllByTestId("regulars-book-cell").find((c) => c.dataset.customerKey === "fumi")!);
    const sheet = screen.getByTestId("regulars-book-detail");
    const note = within(sheet).getByTestId("regulars-book-recipes-note");
    expect(note).toHaveTextContent("「？」はまだメニューに入っていないピザです");

    const unknownBtn = within(sheet).getAllByRole("button", { name: "まだメニューにないレシピ" })[0];
    expect(unknownBtn).toHaveAttribute("aria-pressed", "false");
    fireEvent.click(unknownBtn);
    expect(unknownBtn).toHaveAttribute("aria-pressed", "true");
    expect(within(sheet).getByTestId("regulars-book-recipes-note")).toHaveTextContent(
      "？：まだメニューにないピザ（メニュー開発で増えます）",
    );

    const margheritaBtn = within(sheet).getByRole("button", { name: "マルゲリータ" });
    fireEvent.click(margheritaBtn);
    expect(margheritaBtn).toHaveAttribute("aria-pressed", "true");
    expect(unknownBtn).toHaveAttribute("aria-pressed", "false");
    expect(within(sheet).getByTestId("regulars-book-recipes-note")).toHaveTextContent("マルゲリータ");

    // Tapping the selected chip again returns to the default unknown note.
    fireEvent.click(margheritaBtn);
    expect(margheritaBtn).toHaveAttribute("aria-pressed", "false");
    expect(within(sheet).getByTestId("regulars-book-recipes-note")).toHaveTextContent(
      "「？」はまだメニューに入っていないピザです",
    );
  });

  it("Issue #1221 item 9: when all recipes are on the menu, no unknown note is shown until a recipe is tapped", () => {
    const fumiRecipeIds = view(1).entries.find((e) => e.key === "fumi")!.recipes.map((r) => r.recipeId);
    render(<RegularsBookScreen view={view(1, fumiRecipeIds)} pitzBalance={200} onBack={vi.fn()} />);
    fireEvent.click(screen.getAllByTestId("regulars-book-cell").find((c) => c.dataset.customerKey === "fumi")!);
    const sheet = screen.getByTestId("regulars-book-detail");
    expect(within(sheet).queryByTestId("regulars-book-recipes-note")).toBeNull();
    fireEvent.click(within(sheet).getByRole("button", { name: "マルゲリータ" }));
    expect(within(sheet).getByTestId("regulars-book-recipes-note")).toHaveTextContent("マルゲリータ");
  });
});

describe("注文ボードの入口", () => {
  const BOARD: OrderBoard = { orders: [{ id: "board-1", recipeId: "margherita" as RecipeId, condition: null }], nextSeq: 2 };
  const INPUTS: OrderBoardInputs = { dex: [], ownedIngredientIds: STARTER_INGREDIENT_IDS, unlockedForShopIngredientIds: [], inventory: {}, pitzBalance: 70 };

  it("without regularsBook (flag OFF) there is no entrance", () => {
    render(<OrderBoardScreen board={BOARD} inputs={INPUTS} onTakeOrder={vi.fn()} onOpenShop={vi.fn()} onBack={vi.fn()} />);
    expect(screen.queryByTestId("order-board-open-book")).toBeNull();
  });

  it("with regularsBook the header button opens the book and its back button returns to the board", () => {
    render(<OrderBoardScreen board={BOARD} inputs={INPUTS} regulars={REGULARS} regularsBook={view(1)} onTakeOrder={vi.fn()} onOpenShop={vi.fn()} onBack={vi.fn()} />);
    fireEvent.click(screen.getByTestId("order-board-open-book"));
    expect(screen.getByTestId("regulars-book")).toBeInTheDocument();
    expect(screen.queryByTestId("order-board")).toBeNull();
    fireEvent.click(screen.getByTestId("regulars-book-back"));
    expect(screen.getByTestId("order-board")).toBeInTheDocument();
    expect(screen.queryByTestId("regulars-book")).toBeNull();
  });

  it("Issue #1207: opening the book and coming back shows the same cards in the same order", () => {
    const board: OrderBoard = {
      orders: [
        { id: "board-1", recipeId: "margherita" as RecipeId, condition: null },
        { id: "board-2", recipeId: "funghi" as RecipeId, condition: null },
        { id: "board-3", recipeId: "bismarck" as RecipeId, condition: null },
      ],
      nextSeq: 4,
    };
    const ids = () => screen.getAllByTestId("order-card").map((c) => `${c.dataset.orderId}:${c.dataset.recipeId}`);
    render(<OrderBoardScreen board={board} inputs={INPUTS} regulars={REGULARS} regularsBook={view(1)} onTakeOrder={vi.fn()} onOpenShop={vi.fn()} onBack={vi.fn()} />);
    const before = ids();
    expect(before).toEqual(["board-1:margherita", "board-2:funghi", "board-3:bismarck"]);
    for (let i = 0; i < 3; i += 1) {
      fireEvent.click(screen.getByTestId("order-board-open-book"));
      fireEvent.click(screen.getByTestId("regulars-book-back"));
      expect(ids()).toEqual(before);
    }
  });

  it("Issue #1134: order card hearts render heart/heartEmpty UiIcon SVGs while preserving data-hearts, aria-label, and first-time text", () => {
    const board: OrderBoard = {
      orders: [
        { id: "board-1", recipeId: "margherita" as RecipeId, condition: null }, // fumi: 2 hearts
        { id: "board-2", recipeId: "funghi" as RecipeId, condition: null }, // kenji: firstTime
      ],
      nextSeq: 3,
    };
    render(
      <OrderBoardScreen
        board={board}
        inputs={INPUTS}
        regulars={REGULARS}
        regularsBook={view(1)}
        onDeclineOrder={vi.fn()}
        onTakeOrder={vi.fn()}
        onOpenShop={vi.fn()}
        onBack={vi.fn()}
      />,
    );
    const [fumiCard, kenjiCard] = screen.getAllByTestId("order-card");
    const fumiHearts = within(fumiCard).getByTestId("order-card-hearts");
    expect(fumiHearts).toHaveAttribute("data-hearts", "2");
    expect(fumiHearts).toHaveAttribute("aria-label", "なじみ度 2 / 4");
    expect(fumiHearts.textContent).not.toMatch(/[♥♡]/);
    expect(fumiHearts.querySelectorAll('[data-ui-icon="heart"][aria-hidden="true"] svg')).toHaveLength(2);
    expect(fumiHearts.querySelectorAll('[data-ui-icon="heartEmpty"][aria-hidden="true"] svg')).toHaveLength(2);

    const kenjiHearts = within(kenjiCard).getByTestId("order-card-hearts");
    expect(kenjiHearts).toHaveAttribute("data-hearts", "0");
    expect(kenjiHearts).toHaveAttribute("aria-label", "はじめてのお客さん");
    expect(kenjiHearts).toHaveTextContent("はじめて");
    expect(kenjiHearts.querySelectorAll('[data-ui-icon="heart"], [data-ui-icon="heartEmpty"]')).toHaveLength(0);
  });

  it("Issue #1134: regular request condition line renders star and heart UiIcon SVGs without raw ⭐/♥", () => {
    const board: OrderBoard = {
      orders: [{ id: "board-1", recipeId: "margherita" as RecipeId, condition: { kind: "QUALITY", minStars: 3 } }],
      nextSeq: 2,
    };
    const regularsWithRequest: RegularsSaveState = {
      ...REGULARS,
      requests: [{ kind: "KODAWARI", id: "rq-1", customer: "fumi", orderId: "board-1", line: 0 }],
    };
    render(
      <OrderBoardScreen
        board={board}
        inputs={INPUTS}
        regulars={regularsWithRequest}
        regularsBook={view(1)}
        onDeclineOrder={vi.fn()}
        onTakeOrder={vi.fn()}
        onOpenShop={vi.fn()}
        onBack={vi.fn()}
      />,
    );
    const card = screen.getByTestId("order-card");
    expect(card).toHaveAttribute("data-request", "true");
    expect(card).toHaveAttribute("aria-label");

    const condition = within(card).getByTestId("order-card-condition");
    expect(condition).toHaveClass("board-order-card__condition--request");
    expect(condition.textContent).not.toMatch(/[⭐♥]/);
    expect(condition.textContent).toContain("依頼：");
    expect(condition.querySelector('[data-ui-icon="star"][aria-hidden="true"] svg')).not.toBeNull();

    const bonus = condition.querySelector(".board-order-card__condition-bonus")!;
    expect(bonus).not.toBeNull();
    expect(bonus.textContent).not.toContain("♥");
    expect(bonus.textContent).toContain("成功で");
    expect(bonus.querySelector('[data-ui-icon="heart"][aria-hidden="true"] svg')).not.toBeNull();
  });
});
