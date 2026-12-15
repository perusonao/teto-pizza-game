/**
 * Issue #1221 P1-3「呼び名と 📖 の整理」:
 * - 📖 の絵を 1 つの意味に絞る。本の SVG（`book`）は図鑑、常連帳は専用の `regulars`、店に出すメニュー・使えるメニューは
 *   ホームの「メニュー n/60」と同じ `menu`。OS の絵文字 📖 は画面に直接出さない（図鑑の文言だけが IconText で本の SVG になる）。
 * - 材料を買いに行く先のボタン・案内は「市場」と呼ぶ（Owner 決定 K12／#1109: 「お店」はプレイヤー自身のピザ屋さん）。
 * - 図鑑を開くボタンは「ピザ図鑑を見る」に揃える（Phase 4 UI P2 の D3）。
 */
import "@testing-library/jest-dom/vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { STARTER_INGREDIENT_IDS } from "../data/ingredients";
import type { RecipeId } from "../data/recipes";
import { allMessages, t, type MessageKey } from "../i18n";
import { HomeScreen } from "../screens/HomeScreen";
import { FRESH_HOME_SHOP_PROPS } from "../screens/homeScreenTestFixtures";
import { OrderBoardScreen } from "../screens/OrderBoardScreen";
import { RegularsBookScreen } from "../screens/RegularsBookScreen";
import { EMPTY_DEX } from "../state/dex";
import type { OrderBoard, OrderBoardInputs } from "../state/orderBoard";
import { regularsBookView } from "../state/regularsBook";
import { EMPTY_REGULARS_SAVE } from "../state/save/regularsSave";

afterEach(cleanup);

const OPEN_BOOK = "\u{1F4D6}";
const view = () => regularsBookView(EMPTY_REGULARS_SAVE, { playerStage: 1, menuRecipeIds: ["margherita"] });
const icons = (el: Element) => [...el.querySelectorAll("[data-ui-icon]")].map((n) => n.getAttribute("data-ui-icon"));

describe("Issue #1221 P1-3: 常連帳の絵は専用の SVG（図鑑の本とは別）", () => {
  it("ホームの常連帳カード", () => {
    render(
      <HomeScreen
        {...FRESH_HOME_SHOP_PROPS}
        pitzBalance={0}
        dex={EMPTY_DEX}
        onTakeOrder={vi.fn()}
        onStartLunchRush={vi.fn()}
        onOpenDex={vi.fn()}
        onOpenShop={vi.fn()}
        onOpenSettings={vi.fn()}
        onOpenRegularsBook={vi.fn()}
      />,
    );
    const card = screen.getByTestId("home-open-regulars-book");
    expect(icons(card)).toEqual(["regulars"]);
    expect(card.textContent).not.toContain(OPEN_BOOK);
    expect(card).toHaveTextContent("常連帳");
  });

  it("注文ボードの常連帳ボタンと、店に出すメニューの入れ替え", () => {
    const board: OrderBoard = { orders: [{ id: "board-1", recipeId: "margherita" as RecipeId, condition: null }], nextSeq: 2 };
    const inputs: OrderBoardInputs = { dex: [], ownedIngredientIds: STARTER_INGREDIENT_IDS, unlockedForShopIngredientIds: [], inventory: {}, pitzBalance: 70 };
    render(
      <OrderBoardScreen
        board={board}
        inputs={inputs}
        regularsBook={view()}
        menuSlots={{ selected: 3, slots: 6, onEdit: vi.fn() }}
        onTakeOrder={vi.fn()}
        onOpenShop={vi.fn()}
        onBack={vi.fn()}
      />,
    );
    const book = screen.getByTestId("order-board-open-book");
    expect(icons(book)).toEqual(["regulars"]);
    expect(book).toHaveAccessibleName("常連帳");
    expect(book.textContent).not.toContain(OPEN_BOOK);
    const menu = screen.getByTestId("order-board-edit-menu");
    expect(icons(menu)).toEqual(["menu"]);
    expect(menu).toHaveTextContent("お店のメニュー 3/6");
    expect(menu.textContent).not.toContain(OPEN_BOOK);
  });

  it("常連帳の見出し", () => {
    render(<RegularsBookScreen view={view()} pitzBalance={200} onBack={vi.fn()} />);
    const title = document.querySelector(".regulars-book .app-header__title")!;
    expect(icons(title)).toEqual(["regulars"]);
    expect(title.textContent?.trim()).toBe("常連帳");
  });
});

describe("Issue #1221 P1-3: 📖 は図鑑の意味だけ", () => {
  it("画面の文言で 📖 を使うのは図鑑の文だけ（IconText で本の SVG になる）", () => {
    const withBook = allMessages().filter(([, text]) => text.includes(OPEN_BOOK));
    for (const [key, text] of withBook) expect(`${key}: ${text}`).toContain("図鑑");
  });

  it("コンポーネントが OS の絵文字 📖 を直接出さない", () => {
    const root = join(__dirname, "..");
    const offenders: string[] = [];
    const walk = (dir: string) => {
      for (const name of readdirSync(dir)) {
        const path = join(dir, name);
        if (statSync(path).isDirectory()) walk(path);
        else if (path.endsWith(".tsx") && !/\.test\.tsx$/.test(path)) {
          readFileSync(path, "utf8")
            .split("\n")
            .forEach((line, i) => {
              if (/\{"\\u\{1F4D6\}"\}|>[^<]*📖/.test(line)) offenders.push(`${path}:${i + 1}`);
            });
        }
      }
    };
    walk(root);
    expect(offenders).toEqual([]);
  });
});

describe("Issue #1221 P1-3: 呼び名", () => {
  // 材料を買いに行く・補充しに行く先は「市場」（ホームのボタン・タブの名前）。
  const MARKET_BOUND: MessageKey[] = [
    "result.action.toShop",
    "dinner.toShop",
    "orderBoard.card.buy",
    "orderBoard.card.shortageNotStocked",
    "pizzaSelect.prompt.shop",
    "pizzaSelect.prompt.toShop",
    "pizzaSelect.detail.restock",
    "dinnerMission.refill",
    "dinnerMission.failNote",
    "missionResult.refillToRetry",
    "smallPanels.missionShortage.note",
  ];
  it.each(MARKET_BOUND)("%s は「市場」と呼ぶ", (key) => {
    expect(t(key)).toContain("市場");
    expect(t(key)).not.toContain("お店");
  });

  it("図鑑を開くボタンは「ピザ図鑑を見る」", () => {
    expect(t("result.action.viewDexShort")).toBe("ピザ図鑑を見る");
    expect(t("result.action.viewDex")).toBe("ピザ図鑑を見る");
    expect(t("settings.transfer.dex")).toBe("ピザ図鑑");
  });
});
