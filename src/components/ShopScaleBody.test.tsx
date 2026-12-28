import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { INGREDIENTS, STARTER_INGREDIENT_IDS } from "../data/ingredients";
import { materialOffer } from "../logic/materialShop";
import { unitsPerPizza } from "../logic/pantry";
import { registerScoreToDex, EMPTY_DEX } from "../state/dex";
import { ShopOverlay } from "./ShopOverlay";
import { starterPackUnits } from "../state/starterPantry";

afterEach(cleanup);

const finite = INGREDIENTS.filter((i) => materialOffer(i) !== null);
const NEW_ING = finite[0];
const OWNED_ING = finite[1];
const dex = registerScoreToDex(EMPTY_DEX, "margherita", {
  matchScore: 90,
  ingredientScore: 90,
  placementScore: 90,
  bakeScore: 90,
  total: 90,
  stars: 4,
}).dex;
const FULL = Object.fromEntries(STARTER_INGREDIENT_IDS.map((id) => [id, starterPackUnits(id)]));

function Harness(props: { pitz?: number; highlight?: readonly string[]; starterStock?: Record<string, number>; onCart?: (l: unknown) => void }) {
  const [pitz, setPitz] = useState(props.pitz ?? 500);
  return (
    <ShopOverlay
      variant="screen"
      dex={dex}
      ownedIngredientIds={[...STARTER_INGREDIENT_IDS, OWNED_ING.id]}
      unlockedForShopIngredientIds={[NEW_ING.id, OWNED_ING.id]}
      pitzBalance={pitz}
      inventory={{ [OWNED_ING.id]: 0 }}
      onPurchase={() => {}}
      onRestock={() => {}}
      onClose={() => {}}
      highlightIngredientIds={props.highlight ?? []}
      scale={{
        starterStock: props.starterStock ?? FULL,
        nowMs: Date.UTC(2026, 11, 10, 3, 0, 0),
        onPurchaseCart: (lines) => {
          props.onCart?.(lines);
          setPitz((p) => p - 30);
        },
      }}
    />
  );
}

const row = (id: string) => document.querySelector(`[data-ingredient-id="${id}"]`) as HTMLElement;

describe("ShopScaleBody: 市場カート（Q-7）", () => {
  it("shows the market/pantry tabs, starter rows with refill line, and no cart bar until something is added", () => {
    render(<Harness />);
    expect(screen.getByTestId("shop-pane-tab-market").getAttribute("aria-selected")).toBe("true");
    expect(screen.queryByTestId("market-cart-bar")).toBeNull();
    expect(within(row("mozzarella")).getByTestId("market-starter-refill").textContent).toContain("満タン");
    expect(row("mozzarella").getAttribute("data-market-kind")).toBe("STARTER");
    // the current market's anonymous 未入荷 slots are kept (#422): count only, never names
    expect(document.querySelector('[data-shop-locked-section="true"]')).not.toBeNull();
  });

  it("adding to the cart does not buy; the bar shows total and balance after; 買う confirms once and toasts", async () => {
    const onCart = vi.fn();
    render(<Harness pitz={500} onCart={onCart} />);
    await userEvent.click(within(row("mozzarella")).getByRole("button", { name: /1パック増やす/ }));
    expect(onCart).not.toHaveBeenCalled();
    expect(screen.getByTestId("market-cart-total").textContent).toContain("合計 30 Pitz → 残り 470 Pitz");
    await userEvent.click(screen.getByTestId("market-cart-buy"));
    expect(onCart).toHaveBeenCalledTimes(1);
    expect(onCart).toHaveBeenCalledWith([{ ingredientId: "mozzarella", packs: 1 }]);
    expect(screen.getByTestId("market-toast").textContent).toContain("1品を買いました");
    expect(screen.queryByTestId("market-cart-bar")).toBeNull();
    expect(within(row("mozzarella")).getByTestId("market-bought").textContent).toContain("＋10枚分");
  });

  it("cannot add beyond the balance, and 空にする empties the cart", async () => {
    render(<Harness pitz={45} />);
    const plus = within(row("mozzarella")).getByRole("button", { name: /1パック増やす/ });
    await userEvent.click(plus);
    expect((within(row("basil")).getByRole("button", { name: /1パック増やす/ }) as HTMLButtonElement).disabled).toBe(true);
    await userEvent.click(screen.getByRole("button", { name: "空にする" }));
    expect(screen.queryByTestId("market-cart-bar")).toBeNull();
  });

  it("opens with the order's shortages already in the cart (Q-7b)", () => {
    render(<Harness highlight={["tomato-sauce", NEW_ING.id]} />);
    expect(row("tomato-sauce").getAttribute("data-in-cart")).toBe("1");
    expect(row(NEW_ING.id).getAttribute("data-in-cart")).toBe("1");
    expect(row("tomato-sauce").getAttribute("data-order-need")).toBe("true");
    expect(screen.getByTestId("market-cart-total").textContent).toContain(`合計 ${30 + materialOffer(NEW_ING)!.packPrice} Pitz`);
  });
});

describe("ShopScaleBody: 食材庫（Q-5・Q-3a）", () => {
  async function openPantry(props: Parameters<typeof Harness>[0] = {}) {
    render(<Harness {...props} />);
    await userEvent.click(screen.getByTestId("shop-pane-tab-pantry"));
  }

  it("grid shows icon + name + count, grays out zero stock, and states pizzas-worth", async () => {
    await openPantry({ starterStock: { ...FULL, mozzarella: 0 } });
    const zero = row("mozzarella");
    expect(zero.getAttribute("data-stock-state")).toBe("EMPTY");
    expect(zero.className).toContain("pantry-card--zero");
    expect(within(zero).getByTestId("pantry-count").textContent).toBe("0個");
    const sauce = row("tomato-sauce");
    expect(sauce.textContent).toContain("ピザ10枚分");
    const k = unitsPerPizza(INGREDIENTS.find((i) => i.id === "basil")!);
    expect(within(row("basil")).getByTestId("pantry-count").textContent).toBe(`${10 * k}個`);
  });

  it("sort toggles between shelf order and 残りが少ない順 (empties first)", async () => {
    await openPantry({ starterStock: { ...FULL, basil: 0 } });
    const ids = () => Array.from(document.querySelectorAll(".pantry-card")).map((e) => e.getAttribute("data-ingredient-id"));
    const shelf = ids();
    await userEvent.click(screen.getByRole("button", { name: "残りが少ない順" }));
    // Both basil (starter, 0) and the owned finite ingredient (0) are empty: they lead, the rest follow.
    expect(ids().slice(0, 2)).toContain("basil");
    expect(ids().slice(0, 2).every((id) => row(id!).getAttribute("data-stock-state") === "EMPTY")).toBe(true);
    await userEvent.click(screen.getByRole("button", { name: "棚の順" }));
    expect(ids()).toEqual(shelf);
  });

  it("tap menu: reverse lookup lists discovered recipes only, with 'あと◯枚'", async () => {
    await openPantry({ starterStock: { ...FULL, "tomato-sauce": 3 } });
    await userEvent.click(row("mozzarella"));
    await userEvent.click(screen.getByTestId("pantry-menu-recipes"));
    const list = screen.getByTestId("pantry-recipe-list");
    const items = within(list).getAllByRole("listitem");
    expect(items).toHaveLength(1);
    expect(items[0].getAttribute("data-recipe-id")).toBe("margherita");
    expect(items[0].textContent).toContain("あと3枚");
  });

  it("Escape closes the ingredient menu, like its backdrop and 閉じる", async () => {
    await openPantry();
    await userEvent.click(row("mozzarella"));
    expect(screen.getByTestId("pantry-menu")).toBeTruthy();
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByTestId("pantry-menu")).toBeNull();
    // only the menu closes: the pantry tab stays
    expect(screen.getByTestId("pantry-pane")).toBeTruthy();
  });

  it("Escape also closes the menu from its recipe list, and the next open starts at the actions", async () => {
    await openPantry();
    await userEvent.click(row("mozzarella"));
    await userEvent.click(screen.getByTestId("pantry-menu-recipes"));
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByTestId("pantry-menu")).toBeNull();
    await userEvent.click(row("mozzarella"));
    expect(screen.getByTestId("pantry-menu-recipes")).toBeTruthy();
    expect(screen.queryByTestId("pantry-recipe-list")).toBeNull();
  });

  it("不足食材 → 市場: the menu's 市場で買う puts it in the cart and switches to the market tab", async () => {
    await openPantry({ starterStock: { ...FULL, mozzarella: 0 } });
    await userEvent.click(row("mozzarella"));
    await userEvent.click(screen.getByTestId("pantry-menu-buy"));
    expect(screen.getByTestId("shop-pane-tab-market").getAttribute("aria-selected")).toBe("true");
    expect(row("mozzarella").getAttribute("data-in-cart")).toBe("1");
    expect(screen.getByTestId("market-cart-bar")).toBeTruthy();
  });
});

describe("ShopOverlay flag OFF keeps the current screen", () => {
  it("without `scale` there are no pane tabs and the legacy 持っている材料 button remains", () => {
    render(
      <ShopOverlay
        variant="screen"
        dex={dex}
        ownedIngredientIds={STARTER_INGREDIENT_IDS}
        unlockedForShopIngredientIds={[NEW_ING.id]}
        pitzBalance={500}
        inventory={{}}
        onPurchase={() => {}}
        onRestock={() => {}}
        onClose={() => {}}
        onOpenInventory={() => {}}
      />,
    );
    expect(screen.queryByTestId("shop-pane-tab-market")).toBeNull();
    expect(screen.getByRole("button", { name: /持っている材料/ })).toBeTruthy();
  });
});

describe("ShopScaleBody: 「カートに入れてあります」の行はカートの中身に合わせる (#1221)", () => {
  const banner = () => screen.queryByTestId("shop-order-need")?.textContent ?? null;
  const remove = (id: string) => userEvent.click(within(row(id)).getByRole("button", { name: /1パック減らす/ }));

  it("removing a pack takes that material out of the line, and the last one takes the line away", async () => {
    render(<Harness highlight={["tomato-sauce", NEW_ING.id]} />);
    expect(banner()).toContain("トマトソース");
    expect(banner()).toContain(NEW_ING.nameJa);
    await remove("tomato-sauce");
    expect(banner()).not.toContain("トマトソース");
    expect(banner()).toContain(NEW_ING.nameJa);
    await remove(NEW_ING.id);
    expect(banner()).toBeNull();
  });

  it("空にする and 買う (the cart is empty afterwards) both take the line away", async () => {
    render(<Harness highlight={["mozzarella"]} />);
    await userEvent.click(screen.getByRole("button", { name: "空にする" }));
    expect(banner()).toBeNull();
    cleanup();
    render(<Harness highlight={["mozzarella"]} />);
    await userEvent.click(screen.getByTestId("market-cart-buy"));
    expect(banner()).toBeNull();
    // The row still says which material the order needed.
    expect(row("mozzarella").getAttribute("data-order-need")).toBe("true");
  });
});
