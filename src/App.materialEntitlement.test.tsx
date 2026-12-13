import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import App from "./App";
import { SAVE_STORAGE_KEY, createDefaultSave, type PersistentSaveV2 } from "./state/persistence";
import { STARTER_INGREDIENT_IDS } from "./data/ingredients";
import { LUNCH_RUSH_MISSION_ID } from "./mission/lunchRush";
import { CATALOG_COUNTS } from "./logic/catalog/testSupport/catalogDerived";
import { EMPTY_SHOP_PROGRESS } from "./logic/progression/shopProgress";
import { shopReputationStatus } from "./logic/progression/shopStatus";
import { reachedFiniteMaterialIds } from "./logic/testSupport/shopReach";


// 2026-12-13: 常連／店の規模は本番 ON。このテストは旧（OFF）経路の回帰として、両フラグを OFF に固定する。
vi.mock("./state/shopScaleFlag", () => import("./test/legacyShopScaleOff"));
vi.mock("./state/regularsFlag", () => import("./test/legacyRegularsOff"));

/**
 * Phase 5 (Q11 V2 / K8, §7-A A1): App.tsx's load-time entitlement resolution (`resolveShopModelEntitlement`),
 * Market first-pack purchase & refill persistence, reputation progress hint without naming locked materials,
 * Pizza Select anonymity, and Inventory `所持 N/M種` SSOT under the shop model.
 */

const STAGE_1_REACH = reachedFiniteMaterialIds(0);

function uniqueOrder(...lists: readonly (readonly string[])[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const list of lists) {
    for (const id of list) {
      if (!seen.has(id)) {
        seen.add(id);
        out.push(id);
      }
    }
  }
  return out;
}

function stored(): Record<string, unknown> {
  return JSON.parse(window.localStorage.getItem(SAVE_STORAGE_KEY) ?? "null");
}

beforeEach(() => {
  window.localStorage.clear();
});

afterEach(() => {
  cleanup();
  window.localStorage.clear();
});

describe("load-time migration of an existing EP4 save (shop model §7-A A1)", () => {
  it("keeps owned materials, stock, Pitz and the claimed ledger; adds the shop stage-1 reach at stock 0", () => {
    const legacy = {
      schemaVersion: 2,
      dex: [
        { recipeId: "margherita", discovered: true, bestScore: 88, bestStars: 4, timesMade: 5 },
        { recipeId: "funghi", discovered: true, bestScore: 70, bestStars: 3, timesMade: 2 },
        { recipeId: "marinara", discovered: true, bestScore: 70, bestStars: 3, timesMade: 2 },
      ],
      pitzBalance: 321,
      ownedIngredientIds: [...STARTER_INGREDIENT_IDS, "mushroom", "garlic", "oregano"],
      missionBest: { [LUNCH_RUSH_MISSION_ID]: 900 },
      inventory: { mushroom: 17, garlic: 3, oregano: 0 },
      starterGrantClaimedRecipeIds: ["funghi", "marinara"],
    };
    window.localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(legacy));
    render(<App />);

    const save = stored() as unknown as PersistentSaveV2;
    // Owned finite materials come first, followed by remaining stage-1 shop materials (never re-locked).
    expect(save.unlockedForShopIngredientIds).toEqual(uniqueOrder(["mushroom", "garlic", "oregano"], STAGE_1_REACH));
    // EP4 retired: no Starter Grant lands; claimed ledger, owned materials, stock, Pitz, Dex, missionBest kept.
    expect(save.starterGrantClaimedRecipeIds).toEqual(["funghi", "marinara"]);
    expect(save.ownedIngredientIds).toEqual(legacy.ownedIngredientIds);
    expect(save.inventory).toEqual(legacy.inventory);
    expect(save.pitzBalance).toBe(321);
    expect(save.dex).toEqual(legacy.dex);
    expect(save.missionBest).toEqual(legacy.missionBest);
  });

  it("a brand-new player receives stage-1 entitlement on mount with no free stock or Pitz grant", () => {
    render(<App />);
    const save = stored() as unknown as PersistentSaveV2;
    expect(save.dex).toEqual([]);
    expect(save.ownedIngredientIds).toEqual([...STARTER_INGREDIENT_IDS]);
    expect(save.inventory).toEqual({});
    expect(save.pitzBalance).toBe(0);
    expect(save.unlockedForShopIngredientIds).toEqual(STAGE_1_REACH);
  });

  it("reloading an already-migrated save is a no-op", () => {
    const current = {
      ...createDefaultSave(),
      dex: [{ recipeId: "margherita", discovered: true, bestScore: 60, bestStars: 2, timesMade: 1 }],
      unlockedForShopIngredientIds: STAGE_1_REACH,
    };
    window.localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(current));
    // #1002 PR-D (design §5.4): with the promotion active a save without the cutover mark is marked by its first load (one write,
    // `shopGrowth.promotionCutover`; nothing of the material entitlement changes). Until PR-D the stored text was already final
    // here; now the save is "already migrated" once it carries the mark, and from then on a reload writes nothing.
    render(<App />);
    expect((stored() as unknown as PersistentSaveV2).unlockedForShopIngredientIds).toEqual(STAGE_1_REACH);
    expect(stored()).toMatchObject({ shopGrowth: { promotionCutover: 1 } });
    cleanup();
    const raw = window.localStorage.getItem(SAVE_STORAGE_KEY);
    render(<App />);
    expect(window.localStorage.getItem(SAVE_STORAGE_KEY)).toBe(raw);
  });

  it("unknown ingredient ids in the ledger survive the load + write", () => {
    const current = {
      ...createDefaultSave(),
      dex: [
        { recipeId: "margherita", discovered: true, bestScore: 60, bestStars: 2, timesMade: 1 },
        { recipeId: "bismarck", discovered: true, bestScore: 60, bestStars: 2, timesMade: 1 },
      ],
      unlockedForShopIngredientIds: ["egg", "future-ingredient"],
      inventory: { "future-ingredient": 9 },
    };
    window.localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(current));
    render(<App />);
    const save = stored();
    // Stage-1 shop materials are added; the unknown id and its stock are kept.
    expect(save.unlockedForShopIngredientIds).toEqual(uniqueOrder(["egg"], STAGE_1_REACH, ["future-ingredient"]));
    expect(save.inventory).toEqual({ "future-ingredient": 9 });
  });
});

/** A save with margherita discovered and stage-1 entitlement already migrated (egg is NEW). */
function seedEggNew(pitzBalance: number): void {
  window.localStorage.setItem(
    SAVE_STORAGE_KEY,
    JSON.stringify({
      ...createDefaultSave(),
      dex: [{ recipeId: "margherita", discovered: true, bestScore: 70, bestStars: 3, timesMade: 1 }],
      pitzBalance,
      unlockedForShopIngredientIds: STAGE_1_REACH,
    }),
  );
}

async function openShop(user: ReturnType<typeof userEvent.setup>): Promise<HTMLElement> {
  await user.click(screen.getByTestId("home-action-shop"));
  return screen.getByTestId("shop-screen");
}

function eggRow(shop: HTMLElement): HTMLElement {
  return shop.querySelector<HTMLElement>('.shop-item[data-ingredient-id="egg"]')!;
}

describe("Market through the real App: NEW -> first pack -> OWNED, persisted", () => {
  it("buys egg's first pack: NEW -> OWNED, stock 0 -> 10, Pitz -60, and it survives a reload", async () => {
    seedEggNew(100);
    const user = userEvent.setup();
    const { unmount } = render(<App />);
    let shop = await openShop(user);
    expect(eggRow(shop).dataset.shopState).toBe("NEW");
    expect(within(eggRow(shop)).getByText("在庫 0")).toBeInTheDocument();

    await user.click(within(eggRow(shop)).getByRole("button", { name: "買う" }));
    expect(eggRow(shop).dataset.shopState).toBe("OWNED");
    expect(within(eggRow(shop)).getByText("在庫 10")).toBeInTheDocument();
    expect(shop.querySelector(".shop-overlay__balance")).toHaveTextContent("40 Pitz"); // balance 100 - 60
    expect(within(shop).getByText(/たまごを買いました！（10ピザ分（10個））/)).toBeInTheDocument();
    expect(within(eggRow(shop)).getByText(/補充 .*30 Pitz/)).toBeInTheDocument();

    const saved = stored() as unknown as PersistentSaveV2;
    expect(saved.ownedIngredientIds).toContain("egg");
    expect(saved.inventory).toEqual({ egg: 10 });
    expect(saved.pitzBalance).toBe(40);

    // Reload.
    unmount();
    render(<App />);
    shop = await openShop(user);
    expect(eggRow(shop).dataset.shopState).toBe("OWNED");
    expect(within(eggRow(shop)).getByText("在庫 10")).toBeInTheDocument();
  });

  it("refill after the first pack adds 10 more for 30 Pitz", async () => {
    seedEggNew(100);
    const user = userEvent.setup();
    render(<App />);
    const shop = await openShop(user);
    await user.click(within(eggRow(shop)).getByRole("button", { name: "買う" }));
    await user.click(within(eggRow(shop)).getByRole("button", { name: "補充する" }));
    expect(within(eggRow(shop)).getByText("在庫 20")).toBeInTheDocument();
    expect(within(shop).getByText(/たまごを補充しました！/)).toBeInTheDocument();
    expect((stored() as unknown as PersistentSaveV2).pitzBalance).toBe(10);
  });

  it("insufficient Pitz: the first pack cannot be bought and nothing changes", async () => {
    seedEggNew(59);
    const user = userEvent.setup();
    render(<App />);
    const shop = await openShop(user);
    const button = within(eggRow(shop)).getByRole("button", { name: "買う" });
    expect(button).toBeDisabled();
    expect(within(eggRow(shop)).getByText("あと 1 Pitz たりません")).toBeInTheDocument();
    await user.click(button);
    expect(eggRow(shop).dataset.shopState).toBe("NEW");
    expect(window.localStorage.getItem(SAVE_STORAGE_KEY)).not.toContain('"egg":');
  });

  it("the progress hint counts toward the next reputation stage without naming locked materials", async () => {
    seedEggNew(0);
    const status = shopReputationStatus(EMPTY_SHOP_PROGRESS)!;
    const needed = status.nextFloor! - status.reputation;
    const user = userEvent.setup();
    render(<App />);
    const shop = await openShop(user);
    expect(
      within(shop).getByText(new RegExp(`評判があと${needed}で${status.nextMaterialRank!.title}：新しい材料が入荷`)),
    ).toBeInTheDocument();
    // Stage-2 locked material name must not leak into the hint.
    expect(shop.textContent).not.toContain("アンチョビ");
  });
});

describe("A2 in the real Pizza Select: a developed recipe is re-selectable for practice without leaking undiscovered names", () => {
  it("discovered Bismarck (EP1 chain predecessor marinara NOT discovered) is not LOCKED", async () => {
    window.localStorage.setItem(
      SAVE_STORAGE_KEY,
      JSON.stringify({
        ...createDefaultSave(),
        dex: [
          { recipeId: "margherita", discovered: true, bestScore: 70, bestStars: 3, timesMade: 1 },
          { recipeId: "bismarck", discovered: true, bestScore: 65, bestStars: 3, timesMade: 1 },
        ],
        ownedIngredientIds: ["tomato-sauce", "mozzarella", "basil", "egg"],
        inventory: { egg: 9 },
        unlockedForShopIngredientIds: STAGE_1_REACH,
      }),
    );
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole("button", { name: /ピザ図鑑を開く/ }));
    await user.click(screen.getByRole("button", { name: /メニューから選んで練習する/ }));
    const card = screen.getByRole("button", { name: /^ビスマルク、/ });
    expect(card.getAttribute("aria-label")).not.toMatch(/未解放/);
    expect(card.getAttribute("aria-label")).toMatch(/最高評価3つ星/);
    // Discovery 2.0 (A′): undiscovered marinara is not in Pizza Select at all -- no LOCKED card, no name (OD-DISC-3).
    expect(screen.queryByRole("button", { name: /^マリナーラ、/ })).not.toBeInTheDocument();
    expect(document.body.textContent).not.toContain("マリナーラ");
  });
});

describe("I5a-3 / I5b-3: Inventory reads '所持 N/M種' from the obtainable-ingredient SSOT", () => {
  async function openInventory(user: ReturnType<typeof userEvent.setup>): Promise<HTMLElement> {
    await openShop(user);
    await user.click(screen.getByRole("button", { name: /持っている材料/ }));
    return document.querySelector<HTMLElement>(".dex-overlay")!;
  }

  it("a fresh save reads 3/M in Inventory", async () => {
    const user = userEvent.setup();
    render(<App />);
    const inventory = await openInventory(user);
    expect(inventory.querySelector(".inventory-overlay__summary")!.textContent).toBe(`所持 3/${CATALOG_COUNTS.ingredients}種`);
  });

  it("an I5a-era save owning W1 materials counts them (now obtainable), never an unknown id, in Inventory", async () => {
    window.localStorage.setItem(
      SAVE_STORAGE_KEY,
      JSON.stringify({
        ...createDefaultSave(),
        dex: [{ recipeId: "margherita", discovered: true, bestScore: 70, bestStars: 3, timesMade: 1 }],
        ownedIngredientIds: [...STARTER_INGREDIENT_IDS, "egg", "clam", "corn", "calabresa"],
        inventory: { egg: 4, clam: 6, corn: 2, calabresa: 3 },
        unlockedForShopIngredientIds: ["egg"],
      }),
    );
    const user = userEvent.setup();
    render(<App />);
    const inventory = await openInventory(user);
    expect(inventory.querySelector(".inventory-overlay__summary")!.textContent).toBe(`所持 6/${CATALOG_COUNTS.ingredients}種`);
    expect(within(inventory).getByText("あさり")).toBeInTheDocument();
    expect(within(inventory).getByText("コーン")).toBeInTheDocument();
  });
});
