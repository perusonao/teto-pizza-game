/**
 * Issue #1221 P1（#1134 の続き）: 市場・食材庫・常連帳の見出し・案内・ボタンの絵は OS の絵文字ではなく専用の SVG（UiIcon）で出す。
 * 食材そのものの絵（IngredientGlyph）は UI アイコンではないので対象外。📖（常連帳・使えるメニュー）は、本の SVG が図鑑の意味で
 * 使われているため、📖 の意味の整理（#1221 の次の項目）まで絵文字のまま残す。
 */
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { INGREDIENTS, STARTER_INGREDIENT_IDS } from "../data/ingredients";
import type { ShopReputationStatus } from "../logic/progression/shopStatus";
import { EMPTY_DEX } from "../state/dex";
import { regularsBookView } from "../state/regularsBook";
import { EMPTY_REGULARS_SAVE } from "../state/save/regularsSave";
import { RegularsBookScreen } from "../screens/RegularsBookScreen";
import { ShopScaleBody, type ShopScaleBodyProps } from "./ShopScaleBody";
import { ShopSlotPicker } from "./ShopSlotPicker";
import { t } from "../i18n";

afterEach(cleanup);

const [inside, outside] = INGREDIENTS.filter((i) => i.unlockCondition).map((i) => i.id);
const STATUS = { reputation: 10, chapter: 1, nextFloor: 30, nextMaterialRank: { title: "人気店" } } as unknown as ShopReputationStatus;

/** Any emoji-style pictograph left in the text, except the deferred 📖. */
const STRAY_EMOJI = /(?!\u{1F4D6})\p{Extended_Pictographic}/u;

function expectSvgIcon(el: Element | null, name: string) {
  expect(el).not.toBeNull();
  expect(el!.querySelector(`[data-ui-icon="${name}"]`)).not.toBeNull();
  expect(el!.textContent ?? "").not.toMatch(STRAY_EMOJI);
}

function Body(props: Partial<ShopScaleBodyProps>) {
  const [pitz, setPitz] = useState(1000);
  return (
    <ShopScaleBody
      dex={EMPTY_DEX}
      ownedIngredientIds={[...STARTER_INGREDIENT_IDS, inside, outside]}
      unlockedForShopIngredientIds={[inside, outside]}
      pitzBalance={pitz}
      inventory={{ [inside]: 5, [outside]: 5 }}
      starterStock={{}}
      nowMs={0}
      highlightIngredientIds={[inside]}
      onPurchaseCart={() => setPitz((p) => p - 30)}
      shopStatus={STATUS}
      supply={{ restrictionIds: [inside], selected: 1, slots: 10, onEdit: vi.fn() }}
      {...props}
    />
  );
}

const row = (id: string) => document.querySelector(`[data-testid="market-pane"] [data-ingredient-id="${id}"], .market-row[data-ingredient-id="${id}"]`);
const card = (id: string) => document.querySelector<HTMLElement>(`[data-testid="pantry-grid"] [data-ingredient-id="${id}"]`)!;

describe("Issue #1221: 市場・食材庫・常連帳のアイコンは SVG", () => {
  it("市場: 残高・タブ・仕入れ枠・注文に必要・評判の残り・スターターの補充行・パック・価格・カート・購入後の表示", () => {
    render(<Body />);
    expectSvgIcon(document.querySelector(".shop-overlay__balance"), "coin");
    expectSvgIcon(screen.getByTestId("shop-pane-tab-market"), "cart");
    expectSvgIcon(screen.getByTestId("shop-pane-tab-pantry"), "basket");
    expect(screen.getByTestId("shop-pane-tab-market")).toHaveTextContent(/^市場$/);
    expect(screen.getByTestId("shop-pane-tab-pantry")).toHaveTextContent(/^食材庫$/);
    expectSvgIcon(screen.getByTestId("market-edit-supply"), "truck");
    expectSvgIcon(screen.getByTestId("shop-order-need"), "receipt");
    expectSvgIcon(document.querySelector("[data-shop-reputation-progress]"), "soon");

    const refill = screen.getAllByTestId("market-starter-refill")[0];
    expect(refill.querySelector('[data-ui-icon="check"], [data-ui-icon="clock"]')).not.toBeNull();
    expect(refill.textContent).not.toMatch(STRAY_EMOJI);

    const r = row(inside)!;
    expectSvgIcon(r.querySelector(".shop-item__pack"), "pizza");
    expectSvgIcon(r.querySelector(".shop-item__price"), "coin");

    fireEvent.click(screen.getByRole("button", { name: new RegExp(`${INGREDIENTS.find((i) => i.id === inside)!.nameJa}を1パック増やす`) }));
    expectSvgIcon(document.querySelector(".market-cart-bar__count"), "cart");
    fireEvent.click(screen.getByTestId("market-cart-buy"));
    expectSvgIcon(screen.getByTestId("market-toast"), "box");
    expectSvgIcon(row(inside)!.querySelector('[data-testid="market-bought"]'), "box");
  });

  it("食材庫: 補充行と、食材メニューの「仕入れ枠を入れ替える」「市場で買う」", () => {
    render(<Body />);
    fireEvent.click(screen.getByTestId("shop-pane-tab-pantry"));
    const line = screen.getByTestId("pantry-refill-line");
    expect(line.querySelector('[data-ui-icon="check"], [data-ui-icon="clock"]')).not.toBeNull();
    expect(line.textContent).not.toMatch(STRAY_EMOJI);

    fireEvent.click(card(inside));
    expectSvgIcon(screen.getByTestId("pantry-menu-buy"), "cart");
    expect(screen.getByTestId("pantry-menu-buy")).toHaveAccessibleName("市場で買う");
    fireEvent.click(screen.getByRole("button", { name: t("pantry.close") }));

    fireEvent.click(card(outside));
    expectSvgIcon(screen.getByTestId("pantry-menu-edit-supply"), "truck");
  });

  it("仕入れ枠の選択画面: 「ホーム」で閉じるボタンの 🏠 も SVG", () => {
    render(
      <ShopSlotPicker
        titleJa="仕入れる材料を選ぼう"
        scaleLabelJa="屋台"
        unitJa="種"
        slots={1}
        minSelected={1}
        items={[{ id: "a", nameJa: "材料a" }]}
        sorts={[{ id: "made", labelJa: "よく作った順", orderedIds: ["a"] }]}
        hintJa="あとからいつでも入れ替えられるよ"
        onConfirm={vi.fn()}
        onClose={vi.fn()}
        closeLabelJa={t("shopSlots.home")}
      />,
    );
    const close = screen.getByRole("button", { name: "ホーム" });
    expectSvgIcon(close, "home");
  });

  it("常連帳: 戻るは矢印の SVG と「戻る」、残高はコインの SVG", () => {
    const view = regularsBookView(EMPTY_REGULARS_SAVE, { playerStage: 1, menuRecipeIds: ["margherita"] });
    render(<RegularsBookScreen view={view} pitzBalance={200} onBack={vi.fn()} />);
    const back = screen.getByTestId("regulars-book-back");
    expectSvgIcon(back, "arrowLeft");
    expect(back).toHaveAccessibleName("戻る");
    expectSvgIcon(document.querySelector(".regulars-book .order-board__balance"), "coin");
  });
});
