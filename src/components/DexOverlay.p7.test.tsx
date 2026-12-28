import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";

import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { INGREDIENTS, STARTER_INGREDIENT_IDS } from "../data/ingredients";
import { EMPTY_SHOP_PROGRESS, type ShopProgressState } from "../logic/progression/shopProgress";
import type { DexEntry, DexState } from "../state/dex";
import type { HintSheetView } from "../state/discoveryHint";
import { shopHintBoardFor, type ShopHintStateInputs } from "../state/shopHintState";
import { DexOverlay } from "./DexOverlay";
import { HintSheet } from "./HintSheet";

afterEach(cleanup);

const ALL_IDS = INGREDIENTS.map((i) => i.id);
const dexOf = (...ids: string[]): DexState =>
  ids.map((recipeId): DexEntry => ({ recipeId, discovered: true, bestScore: 80, bestStars: 3, timesMade: 2 }));

function stateOf(
  overrides: Partial<Omit<ShopHintStateInputs, "shop">> & { shop?: Partial<ShopProgressState> } = {},
): ShopHintStateInputs {
  return {
    dex: overrides.dex ?? dexOf("margherita"),
    ownedIngredientIds: overrides.ownedIngredientIds ?? [...STARTER_INGREDIENT_IDS],
    discoveryHintFacts: overrides.discoveryHintFacts ?? {},
    discoveryHintPurchases: overrides.discoveryHintPurchases ?? {},
    shop: { ...EMPTY_SHOP_PROGRESS, ...overrides.shop },
  };
}

describe("Phase 4 UI P7: shop-mode Dex redesign", () => {
  it("Req 1: discovered cards render PizzaThumbnail; undiscovered cards render GenericPizzaSilhouette only", () => {
    const s = stateOf({ dex: dexOf("margherita"), shop: { reputation: 0 } });
    const { container } = render(
      <DexOverlay
        dex={s.dex}
        shop={s.shop}
        newlyDiscoveredId={null}
        newBestRecipeId={null}
        onClose={vi.fn()}
        shopHint={{ boardOf: (id) => shopHintBoardFor(s, id), onBuy: vi.fn() }}
      />,
    );
    const discovered = container.querySelectorAll(".dex-card--discovered");
    const locked = container.querySelectorAll(".dex-card--locked");
    expect(discovered).toHaveLength(1);
    expect(discovered[0].querySelector(".pizza-thumbnail")).not.toBeNull();
    expect(discovered[0].querySelector(".generic-pizza-silhouette")).toBeNull();

    expect(locked).toHaveLength(11);
    for (const card of locked) {
      expect(card.querySelector(".generic-pizza-silhouette")).not.toBeNull();
      expect(card.querySelector(".pizza-thumbnail")).toBeNull();
    }
  });

  it("Req 2: undiscovered cards show masked descriptions linked to reveal state; mysteryLock (fugazza) hides description", () => {
    const s = stateOf({
      dex: dexOf("margherita"),
      discoveryHintFacts: { funghi: ["ing:mozzarella"] },
      shop: { reputation: 0, researchPointsEarned: 5, hintRevealsByRecipe: { bismarck: ["sauce"] } },
    });
    const { container } = render(
      <DexOverlay
        dex={s.dex}
        shop={s.shop}
        newlyDiscoveredId={null}
        newBestRecipeId={null}
        onClose={vi.fn()}
        discoveryHintFacts={s.discoveryHintFacts}
        shopHint={{ boardOf: (id) => shopHintBoardFor(s, id), onBuy: vi.fn() }}
      />,
    );
    const descriptions = [...container.querySelectorAll('[data-testid="dex-masked-description"]')].map((n) => n.textContent ?? "");
    // Stage 1 has 11 undiscovered recipes, 1 of which is fugazza (mysteryLock -> hidden), so 10 masked descriptions render.
    expect(descriptions).toHaveLength(10);
    // bismarck: sauce revealed (トマトソース), mozzarella & egg(卵) still masked
    expect(descriptions).toContain("トマトソースと？？？の上に？？？をのせて焼き上げる、まんなかがとろ〜り輝くピザ。");
    // funghi: mozzarella carried over from discoveryHintFacts, tomato-sauce & mushroom still masked
    expect(descriptions).toContain("？？？とモッツァレラに、香り豊かな？？？をたっぷりのせたきのこ好きのための一枚。");
    // marinara: negative statement 「チーズを使わない」 stays visible
    expect(descriptions).toContain("？？？と？？？、？？？だけ。チーズを使わない、ナポリ生まれの下町ピザ。");
    // fugazza (mysteryLock): description must not appear at all
    expect(container.textContent).not.toContain("アルゼンチン生まれ");
  });

  it("Req 2(c): Research cards and shop-mode HintSheet show the same masked description (and hide mysteryLock)", () => {
    const s = stateOf({
      dex: dexOf("margherita"),
      ownedIngredientIds: [...STARTER_INGREDIENT_IDS, "egg", "olive-oil", "onion", "oregano"],
      shop: { reputation: 0, researchPointsEarned: 5, hintRevealsByRecipe: { bismarck: ["sauce"] } },
    });
    render(
      <DexOverlay
        dex={s.dex}
        shop={s.shop}
        newlyDiscoveredId={null}
        newBestRecipeId={null}
        onClose={vi.fn()}
        ownedIngredientIds={s.ownedIngredientIds}
        inventory={{ egg: 5, "olive-oil": 5, onion: 5, oregano: 5 }}
        shopHint={{ boardOf: (id) => shopHintBoardFor(s, id), onBuy: vi.fn() }}
      />,
    );
    const researchDescs = screen.getAllByTestId("dex-research-masked-description").map((n) => n.textContent ?? "");
    // bismarck research entry knows egg (unlock fact) + tomato-sauce (shop hint), mozzarella still masked
    expect(researchDescs).toContain("トマトソースと？？？の上に卵をのせて焼き上げる、まんなかがとろ〜り輝くピザ。");
    // fugazza is also a research entry here, but mysteryLock hides its description
    expect(researchDescs.join("\n")).not.toContain("アルゼンチン生まれ");

    cleanup();
    const targetView: HintSheetView = { kind: "TARGET" };
    const bismarckBoard = shopHintBoardFor(s, "bismarck")!;
    render(<HintSheet view={targetView} onClose={vi.fn()} shopHint={{ board: bismarckBoard }} onBuyShopHint={vi.fn()} />);
    expect(screen.getByTestId("hint-sheet-masked-description")).toHaveTextContent(
      "トマトソースと？？？の上に卵をのせて焼き上げる、まんなかがとろ〜り輝くピザ。",
    );

    cleanup();
    const fugazzaBoard = shopHintBoardFor(s, "fugazza")!;
    render(<HintSheet view={targetView} onClose={vi.fn()} shopHint={{ board: fugazzaBoard }} onBuyShopHint={vi.fn()} />);
    expect(screen.queryByTestId("hint-sheet-masked-description")).toBeNull();
  });

  it("Req 3 & 4: title-based group tabs (見習い..匠) switch panels; no legacy 「第○章」 headings remain", () => {
    const s = stateOf({ dex: dexOf("margherita", "capricciosa"), shop: { reputation: 45 } });
    const { container } = render(
      <DexOverlay dex={s.dex} shop={s.shop} newlyDiscoveredId={null} newBestRecipeId={null} onClose={vi.fn()} />,
    );

    const tabs = screen.getAllByRole("tab");
    expect(tabs.map((t) => t.querySelector(".dex-overlay__tab-title")?.textContent)).toEqual([
      "見習い",
      "一人前",
      "職人",
      "達人",
      "匠",
    ]);
    expect(tabs[0]).toHaveAttribute("aria-selected", "true");
    expect(container.querySelectorAll(".dex-overlay__chapter")).toHaveLength(1);
    expect(container.querySelectorAll(".dex-overlay__chapter .dex-card")).toHaveLength(12);
    expect(container.querySelector(".dex-overlay__chapter-title")).toHaveTextContent("見習いのメニュー");
    expect(container.textContent).not.toMatch(/第\d+章/);

    const expectedHeadings = [
      "見習いのメニュー",
      "一人前のメニュー",
      "職人のメニュー",
      "達人のメニュー",
      "匠のメニュー",
    ];
    for (let i = 0; i < tabs.length; i++) {
      fireEvent.click(tabs[i]);
      expect(tabs[i]).toHaveAttribute("aria-selected", "true");
      expect(container.querySelector(".dex-overlay__chapter-title")).toHaveTextContent(expectedHeadings[i]);
      expect(container.querySelectorAll(".dex-overlay__chapter .dex-card")).toHaveLength(12);
      expect(container.textContent).not.toMatch(/第\d+章/);
    }
    // Switching back to 一人前 shows the discovered capricciosa card
    fireEvent.click(tabs[1]);
    expect(screen.getByText(/カプリチョーザ/)).toBeInTheDocument();
  });

  it("Req 4: opening with newlyDiscoveredId in stage 2 lands directly on the 一人前 tab", () => {
    const s = stateOf({ dex: dexOf("margherita", "capricciosa"), shop: { reputation: 45 } });
    render(
      <DexOverlay dex={s.dex} shop={s.shop} newlyDiscoveredId="capricciosa" newBestRecipeId={null} onClose={vi.fn()} />,
    );
    expect(screen.getByRole("tab", { name: /一人前/ })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByText(/カプリチョーザ/)).toBeInTheDocument();
  });

  it("Req 5: shop-mode Dex uses 「市場で買う」 vocabulary (no 「お店を見る」 / 「お店の材料で作れるかも」)", () => {
    const onOpenShop = vi.fn();
    const s = stateOf({
      dex: dexOf("margherita"),
      ownedIngredientIds: [...STARTER_INGREDIENT_IDS, "egg"],
      shop: { reputation: 0 },
    });
    const { container } = render(
      <DexOverlay
        dex={s.dex}
        shop={s.shop}
        newlyDiscoveredId={null}
        newBestRecipeId={null}
        onClose={vi.fn()}
        ownedIngredientIds={s.ownedIngredientIds}
        unlockedForShopIngredientIds={["egg", "mushroom"]}
        inventory={{ egg: 0 }}
        onOpenShop={onOpenShop}
      />,
    );
    expect(container.textContent).not.toContain("お店の材料で作れるかも");
    expect(container.textContent).not.toContain("お店を見る");
    expect(container.textContent).not.toContain("お店で補充する");

    // Undiscovered shop-gated slot (funghi needs mushroom)
    const shopSlot = container.querySelector<HTMLElement>('[data-dex-state="KNOWN_BUT_MISSING_MATERIAL"]')!;
    expect(shopSlot).toHaveTextContent("市場で買うと作れるかも");
    const slotBtn = within(shopSlot).getByRole("button", { name: "市場で買う" });
    fireEvent.click(slotBtn);
    expect(onOpenShop).toHaveBeenCalledTimes(1);

    // Stock-blocked Research card (bismarck needs egg at stock 0)
    const researchSection = container.querySelector<HTMLElement>(".dex-overlay__research")!;
    const researchShopBtn = within(researchSection).getByRole("button", { name: /市場で買う/ });
    expect(researchShopBtn).toHaveTextContent("市場で買う");
    fireEvent.click(researchShopBtn);
    expect(onOpenShop).toHaveBeenCalledTimes(2);
  });

  it("all 60 slots are reachable across the 5 tabs without duplicate or missing slots", () => {
    const s = stateOf({ dex: dexOf("margherita"), ownedIngredientIds: ALL_IDS, shop: { reputation: 400 } });
    const { container } = render(
      <DexOverlay dex={s.dex} shop={s.shop} newlyDiscoveredId={null} newBestRecipeId={null} onClose={vi.fn()} />,
    );
    let totalCards = 0;
    for (const tab of screen.getAllByRole("tab")) {
      fireEvent.click(tab);
      totalCards += container.querySelectorAll(".dex-overlay__chapter .dex-card").length;
    }
    expect(totalCards).toBe(60);
  });
});

describe("#973: the Dex lands on the card it was opened for", () => {
  it("scrolls the NEW BEST card into view, as it does a newly discovered one", () => {
    const scrolled: Element[] = [];
    const original = Element.prototype.scrollIntoView;
    Element.prototype.scrollIntoView = function (this: Element) {
      scrolled.push(this);
    };
    try {
      const s = stateOf({ dex: dexOf("margherita", "funghi") });
      render(<DexOverlay dex={s.dex} shop={s.shop} newlyDiscoveredId={null} newBestRecipeId="funghi" onClose={vi.fn()} />);
      expect(scrolled).toHaveLength(1);
      expect(scrolled[0].textContent).toContain("NEW BEST!");
    } finally {
      Element.prototype.scrollIntoView = original;
    }
  });
});
