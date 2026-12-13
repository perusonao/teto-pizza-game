import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import App from "./App";
import { SAVE_STORAGE_KEY, createDefaultSave } from "./state/persistence";
import { getIngredient, STARTER_INGREDIENT_IDS } from "./data/ingredients";
import { RECIPES } from "./data/recipes";
import { SHIPPED_15_DISCOVERY_LADDER } from "./data/discoveryLadder";
import { materialIdsOfSteps } from "./logic/discoveryLadder";
import { reachedFiniteMaterialIds } from "./logic/testSupport/shopReach";
import { LUNCH_RUSH_MISSION_ID } from "./mission/lunchRush";


// 2026-12-13: 常連／店の規模は本番 ON。このテストは旧（OFF）経路の回帰として、両フラグを OFF に固定する。
vi.mock("./state/shopScaleFlag", () => import("./test/legacyShopScaleOff"));
vi.mock("./state/regularsFlag", () => import("./test/legacyRegularsOff"));

/**
 * Phase 5 (Q11 V2 / K8, §7-A A1): legacy-save migration matrix A-G through the real App load path
 * under the shop model. Loading a legacy save (no `shopProgress`) only ever *adds* entitlement
 * (existing ledger + owned finite materials + shop stage-1 reach): no relock, no stock loss,
 * no free grant, no load-time NEW MATERIAL notice; Pitz, Lunch Rush best, the claimed ledger,
 * unknown ids and unknown keys are kept.
 */

const d = (id: string) => ({ recipeId: id, discovered: true, bestScore: 70, bestStars: 3, timesMade: 1 });
const PRE_W1_IDS = RECIPES.slice(0, 15).map((r) => r.id);
const ALL_OLD_LADDER = materialIdsOfSteps(SHIPPED_15_DISCOVERY_LADDER.steps);
const STAGE_1_REACH = reachedFiniteMaterialIds(0);
const STARTERS = new Set<string>(STARTER_INGREDIENT_IDS);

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

/** Expected stored `unlockedForShopIngredientIds` after loading a legacy save (reputation 0) under the shop model:
 *  existing known ledger + owned finite + stage-1 shop reach, plus any unknown ids preserved by forward-compat merge. */
function expectedShopLedger(save: Record<string, unknown> | null): string[] {
  if (!save) return [...STAGE_1_REACH];
  const storedLedger = (save.unlockedForShopIngredientIds as string[] | undefined) ?? [];
  const ownedFinite = ((save.ownedIngredientIds as string[] | undefined) ?? []).filter(
    (id) => !STARTERS.has(id) && !!getIngredient(id),
  );
  const knownLedger = storedLedger.filter((id) => !STARTERS.has(id) && !!getIngredient(id));
  const unknownLedger = storedLedger.filter((id) => !getIngredient(id));
  return uniqueOrder(knownLedger, ownedFinite, STAGE_1_REACH, unknownLedger);
}

/** Expected NEW rows shown in Market right after load: known finite materials in the ledger that are not owned. */
function expectedShopNewRows(save: Record<string, unknown> | null): string[] {
  const owned = new Set<string>((save?.ownedIngredientIds as string[] | undefined) ?? STARTER_INGREDIENT_IDS);
  return expectedShopLedger(save).filter((id) => !!getIngredient(id) && !owned.has(id));
}

function stored(): Record<string, unknown> {
  return JSON.parse(window.localStorage.getItem(SAVE_STORAGE_KEY) ?? "null");
}

beforeEach(() => window.localStorage.clear());
afterEach(() => {
  cleanup();
  window.localStorage.clear();
});

interface Case {
  name: string;
  save: Record<string, unknown> | null;
}

const CASES: Case[] = [
  { name: "A new save", save: null },
  {
    name: "B Margherita only",
    save: { ...createDefaultSave(), dex: [d("margherita")], pitzBalance: 40, unlockedForShopIngredientIds: ["egg"] },
  },
  {
    name: "C Dex 5 on the old ladder",
    save: {
      ...createDefaultSave(),
      dex: ["margherita", "bismarck", "breakfast-pizza", "funghi", "pepperoni"].map(d),
      pitzBalance: 77,
      ownedIngredientIds: [...STARTER_INGREDIENT_IDS, "egg", "bacon", "mushroom", "pepperoni"],
      inventory: { egg: 3, bacon: 12, mushroom: 0, pepperoni: 20 },
      unlockedForShopIngredientIds: ["egg", "bacon", "mushroom", "pepperoni", "sausage"],
      missionBest: { [LUNCH_RUSH_MISSION_ID]: 432 },
    },
  },
  {
    name: "D all 15 old recipes discovered",
    save: {
      ...createDefaultSave(),
      dex: PRE_W1_IDS.map(d),
      pitzBalance: 555,
      // A player who bought every old material (ham still has pre-W1 k = 1 stock).
      ownedIngredientIds: [...STARTER_INGREDIENT_IDS, ...ALL_OLD_LADDER],
      inventory: { ...Object.fromEntries(ALL_OLD_LADDER.map((id) => [id, 5])), ham: 4 },
      unlockedForShopIngredientIds: ALL_OLD_LADDER,
      missionBest: { [LUNCH_RUSH_MISSION_ID]: 1200 },
    },
  },
  {
    name: "E existing EP4 save (no ledger key)",
    save: {
      schemaVersion: 2,
      dex: ["margherita", "funghi", "marinara"].map(d),
      pitzBalance: 321,
      ownedIngredientIds: [...STARTER_INGREDIENT_IDS, "mushroom", "garlic", "oregano"],
      missionBest: { [LUNCH_RUSH_MISSION_ID]: 900 },
      inventory: { mushroom: 17, garlic: 3, oregano: 0 },
      starterGrantClaimedRecipeIds: ["funghi", "marinara"],
    },
  },
  {
    name: "F I5a-era future save owning W1 materials",
    save: {
      ...createDefaultSave(),
      dex: ["margherita", "bismarck"].map(d),
      pitzBalance: 10,
      ownedIngredientIds: [...STARTER_INGREDIENT_IDS, "egg", "clam", "corn"],
      inventory: { egg: 7, clam: 6, corn: 0 },
      unlockedForShopIngredientIds: ["egg", "bacon", "clam", "corn"],
    },
  },
  {
    name: "G unknown recipe / ingredient ids and keys",
    save: {
      ...createDefaultSave(),
      dex: [d("margherita"), d("future-unknown-recipe")],
      pitzBalance: 5,
      ownedIngredientIds: [...STARTER_INGREDIENT_IDS, "calabresa"],
      inventory: { calabresa: 9 },
      unlockedForShopIngredientIds: ["egg", "calabresa"],
      futureLedger: { purchased: ["calabresa"] },
    },
  },
];

describe("§7-A (A1) legacy-save migration matrix A-G through the App load path (shop model)", () => {
  it.each(CASES)("$name", async ({ save }) => {
    if (save) window.localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(save));
    const user = userEvent.setup();
    render(<App />);

    // No NEW MATERIAL notice at load (it only ever appears on a RESULT screen).
    expect(document.querySelector(".material-unlock-notice")).toBeNull();

    const expectedLedger = expectedShopLedger(save);
    const expectedNewRows = expectedShopNewRows(save);
    const after = stored();
    expect(after).not.toBeNull();
    expect(after.unlockedForShopIngredientIds).toEqual(expectedLedger);

    if (!save) {
      expect(after.dex).toEqual([]);
      expect(after.ownedIngredientIds).toEqual([...STARTER_INGREDIENT_IDS]);
      expect(after.inventory).toEqual({});
      expect(after.pitzBalance).toBe(0);
    } else {
      // Nothing was re-locked: every entitlement the save already had is still there.
      for (const id of (save.unlockedForShopIngredientIds as string[] | undefined) ?? []) {
        expect(after.unlockedForShopIngredientIds).toContain(id);
      }
      // No stock loss, no free grant, Pitz / Lunch Rush / claimed ledger / unknown data kept.
      expect(after.inventory).toEqual(save.inventory ?? {});
      expect(after.ownedIngredientIds).toEqual(save.ownedIngredientIds);
      expect(after.pitzBalance).toBe(save.pitzBalance);
      expect(after.missionBest).toEqual(save.missionBest ?? {});
      expect(after.starterGrantClaimedRecipeIds).toEqual(save.starterGrantClaimedRecipeIds ?? []);
      expect(after.dex).toEqual(save.dex);
      if ("futureLedger" in save) expect(after.futureLedger).toEqual(save.futureLedger);
    }

    // The Market shows the newly reached unowned materials as NEW at stock 0.
    await user.click(screen.getByTestId("home-action-shop"));
    const shop = screen.getByTestId("shop-screen");
    const newRows = Array.from(shop.querySelectorAll<HTMLElement>('.shop-item[data-shop-state="NEW"]')).map(
      (e) => e.dataset.ingredientId,
    );
    expect(newRows.sort()).toEqual([...expectedNewRows].sort());
    for (const row of shop.querySelectorAll<HTMLElement>('.shop-item[data-shop-state="NEW"]')) {
      expect(row.textContent).toContain("在庫 0");
    }
  });
});
