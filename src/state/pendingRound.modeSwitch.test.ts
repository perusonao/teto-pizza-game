import { beforeEach, describe, expect, it, vi } from "vitest";
import { legacyStartupSave } from "../../e2e/support/legacyStartupSave";
import type { ProgressionModelId } from "../logic/progression/progressionModelId";
import { EMPTY_SHOP_PROGRESS, researchPointsEarnedOf } from "../logic/progression/shopProgress";
import { getDexEntry } from "./dex";
import { gameReducer } from "./gameReducer";
import { discardHeldJournal, inspectHeldJournal } from "./heldJournalDiscard";
import { PENDING_ROUND_VERSION } from "./pendingRound";
import { SAVE_STORAGE_KEY, commitProgress, loadSave, persistProgress, readStoredJournal } from "./persistence";
import { resetSaveSessionsForTests } from "./saveSession";
import { progressionSnapshotOf } from "./roundCommit";
import { referencePizzaFor } from "./testSupport/confirmBakeMatrix";
import { memoryStorage } from "./testSupport/memoryStorage";
import { Tab, type StorageLike } from "./testSupport/r8Harness";

/**
 * Phase 5 PR-2a (legacy removal list 4-2d, Owner K4 = (b)): a shop page no longer settles a pending round baked under the legacy
 * model (a v2 `originMode: "legacy"` journal, or a v1 journal with no origin). It holds it as `unresolvable`, keeps the stored text,
 * and the existing discard (./heldJournalDiscard.ts) removes it. The legacy page here stands for the legacy model that Preview /
 * DEV and the legacy-fixed suites still run until Phase 5 PR-2b; it settles its own journals (and shop ones) as before.
 * The readiness case ("shop not available") is gone with the readiness gate itself (K1 = (a)).
 */
const page = vi.hoisted(() => ({ mode: "legacy" as ProgressionModelId }));
vi.mock("../logic/progression/progressionModelFlag", () => ({
  get PROGRESSION_MODEL_ID() { return page.mode; },
  progressionModelId: () => page.mode,
}));

const SHOP_AT_39 = {
  reputation: 39,
  grantedMenuRecipeIds: ["margherita"],
  awaitingMenuRecipeIds: ["meat-lovers", "funghi"],
  menuEntryPaidRecipeIds: ["funghi"],
};

function seed(save: object = legacyStartupSave) {
  return memoryStorage({ [SAVE_STORAGE_KEY]: JSON.stringify(save) });
}

function newPage(mode: ProgressionModelId, storage: ReturnType<typeof seed>): Tab {
  page.mode = mode;
  return new Tab(storage);
}

function rawSave(storage: StorageLike): string {
  return storage.getItem(SAVE_STORAGE_KEY)!;
}

function bakeMargherita(tab: Tab) {
  expect(tab.state.recipe.id).toBe("margherita");
  tab.apply({ type: "BEGIN_PREPARE" });
  tab.setRound(gameReducer({ ...tab.state, pizza: referencePizzaFor("margherita") }, { type: "START_BAKE" }));
  expect(tab.bake().status).toBe("committed");
  expect(tab.state.phase).toBe("POST_BAKE");
}

beforeEach(() => {
  page.mode = "legacy";
  resetSaveSessionsForTests();
});

/** K4: what a shop page does with a pending legacy-origin journal -- hold it untouched, then let the player discard it. */
function expectHeldThenDiscarded(storage: ReturnType<typeof seed>, before: { pitzBalance: number; shop: unknown; timesMade: number }) {
  const journal = JSON.parse(rawSave(storage)).pendingRound;
  const held = newPage("shop", storage.view());
  expect(held.held).toBe("unresolvable");
  expect(held.settled).toBeNull();
  expect(held.state.pitzBalance).toBe(before.pitzBalance);
  expect(held.state.shop).toEqual(before.shop);
  expect(getDexEntry(held.state.dex, "margherita")?.timesMade).toBe(before.timesMade);
  // Ordinary writes keep the journal byte for byte, and it occupies the journal slot.
  const snapshot = progressionSnapshotOf({ ...held.state, pitzBalance: held.state.pitzBalance + 1 }, undefined);
  expect(persistProgress(snapshot, held.storage).blocked).toBeUndefined();
  expect(held.stored().pendingRound).toEqual(journal);
  expect(commitProgress({ ...snapshot, pendingRound: null }, held.storage)).toEqual({ status: "failed", failure: "occupied" });
  expect(held.stored().pendingRound).toEqual(journal);
  // A reload holds it again (never settles it), then the existing discard removes only the journal.
  const again = newPage("shop", storage.view());
  expect(again.held).toBe("unresolvable");
  expect(again.settled).toBeNull();
  const inspected = inspectHeldJournal(again.storage);
  if (!inspected.ok) throw new Error(`inspect failed: ${inspected.reason}`);
  expect(inspected.inspection.reason).toBe("unresolvable");
  expect(discardHeldJournal(again.storage, {
    expected: { reason: inspected.inspection.reason, journalJson: inspected.inspection.journalJson },
    confirmReplaceLatest: true,
  })).toMatchObject({ ok: true, outcome: "written" });
  const after = newPage("shop", storage.view());
  expect(after.held).toBeNull();
  expect(after.settled).toBeNull();
  expect(after.stored()).not.toHaveProperty("pendingRound");
  expect(after.state.pitzBalance).toBe(before.pitzBalance + 1);
  expect(getDexEntry(after.state.dex, "margherita")?.timesMade).toBe(before.timesMade);
}

describe("R8 settlement across modes on the same save key", () => {
  it("K4: a shop page holds a pending legacy order (no settlement), and the existing discard removes it", () => {
    const storage = seed({ ...legacyStartupSave, shopProgress: SHOP_AT_39 });
    const baking = newPage("legacy", storage);
    bakeMargherita(baking);
    expect(readStoredJournal(storage)).toMatchObject({ kind: "round", round: { v: PENDING_ROUND_VERSION, originMode: "legacy", status: "pending" } });
    expectHeldThenDiscarded(storage, { pitzBalance: legacyStartupSave.pitzBalance, shop: SHOP_AT_39, timesMade: 1 });
  });

  it("K4: a legacy page (Preview / DEV until PR-2b) still settles its own pending order", () => {
    const storage = seed({ ...legacyStartupSave, shopProgress: SHOP_AT_39 });
    bakeMargherita(newPage("legacy", storage));
    const reloaded = newPage("legacy", storage.view());
    expect(reloaded.held).toBeNull();
    expect(reloaded.settled).toMatchObject({ originMode: "legacy", status: "settled", settled: { outcome: "REGISTERED", stars: 5, earnedPitz: 120 } });
    expect(reloaded.state.shop).toEqual(SHOP_AT_39);
  });

  const directions = [["shop", "legacy"], ["shop", "shop"]] as const;

  it.each(directions)("settles a %s order once when reloaded in %s, including the existing shop ledgers", (origin, destination) => {
    const storage = seed({ ...legacyStartupSave, shopProgress: SHOP_AT_39 });
    const baking = newPage(origin, storage);
    bakeMargherita(baking);
    expect(readStoredJournal(storage)).toMatchObject({ kind: "round", round: { v: PENDING_ROUND_VERSION, originMode: origin, status: "pending" } });

    const reloaded = newPage(destination, storage.view());
    expect(reloaded.settled).toMatchObject({ originMode: origin, status: "settled", settled: { outcome: "REGISTERED", discovered: false } });
    const earnedPitz = 170; // a shop order (the legacy-origin cases are the K4 cases above)
    expect(reloaded.settled?.settled).toMatchObject({ stars: 5, earnedPitz });
    const pitz = reloaded.state.pitzBalance;
    expect(pitz).toBe(legacyStartupSave.pitzBalance + earnedPitz);
    expect(getDexEntry(reloaded.state.dex, "margherita")?.timesMade).toBe(2);
    expect(reloaded.state.inventory).toEqual(legacyStartupSave.inventory);
    expect(reloaded.state.shop).toEqual({
      ...SHOP_AT_39,
      reputation: 50, // 39 + 8 for the order + 3 for the menu entry
      menuEntryPaidRecipeIds: ["funghi", "meat-lovers"],
    });
    // The first page cannot erase the settled notice by confirming its stale CUT step.
    const settledRaw = rawSave(storage);
    page.mode = origin;
    expect(baking.cutAndConfirm()).toEqual({ status: "refused", commit: { status: "blocked", block: "stale-save" } });
    expect(rawSave(storage)).toBe(settledRaw);

    const back = newPage(origin, storage.view());
    expect(back.settled).toEqual(reloaded.settled);
    expect(back.state.shop).toEqual(reloaded.state.shop);
    expect(back.state.pitzBalance).toBe(pitz);
    expect(back.acknowledge()).toEqual({ status: "ok" });
    const again = newPage(destination, storage.view());
    expect(again.settled).toBeNull();
    expect(again.state.pitzBalance).toBe(pitz);
    expect(getDexEntry(again.state.dex, "margherita")?.timesMade).toBe(2);
    expect(again.state.shop).toEqual(reloaded.state.shop);
    expect(storage.keys()).toEqual([SAVE_STORAGE_KEY]);
  });

  function v1JournalSave() {
    const baked = newPage("legacy", seed({ ...legacyStartupSave, shopProgress: SHOP_AT_39 }));
    bakeMargherita(baked);
    const { v: _v, originMode: _origin, ...oldRound } = baked.state.pendingRound!;
    return seed({ ...baked.stored(), pendingRound: { ...oldRound, v: 1 } });
  }

  it("K4: a shop page holds a pending v1 journal (no origin = legacy), and the existing discard removes it", () => {
    const storage = v1JournalSave();
    expect(JSON.parse(rawSave(storage)).pendingRound).toMatchObject({ v: 1, status: "pending" });
    expect(JSON.parse(rawSave(storage)).pendingRound).not.toHaveProperty("originMode");
    expectHeldThenDiscarded(storage, { pitzBalance: legacyStartupSave.pitzBalance, shop: SHOP_AT_39, timesMade: 1 });
  });

  it("replays a v1 journal under legacy rules when the page is legacy", () => {
    const storage = v1JournalSave();
    const reloaded = newPage("legacy", storage);
    expect(reloaded.settled).toMatchObject({ v: 1, status: "settled", settled: { outcome: "REGISTERED" } });
    expect(reloaded.settled).not.toHaveProperty("originMode");
    expect(reloaded.state.shop).toEqual(SHOP_AT_39);
    expect(getDexEntry(reloaded.state.dex, "margherita")?.timesMade).toBe(2);
    expect(reloaded.state.pitzBalance).toBeGreaterThan(legacyStartupSave.pitzBalance);
  });

  it.each([["legacy", "legacy"], ["shop", "legacy"], ["shop", "shop"]] as const)("uses the %s matcher and Research Point rules for Free Cooking when reloaded in %s", (origin, destination) => {
    const recipeId = "pesto-patate"; // exact match outside the curated shop catalog
    const pizza = referencePizzaFor(recipeId);
    const used = [...pizza.sauceIds, ...pizza.toppings.map((piece) => piece.ingredientId)];
    const storage = seed({
      ...legacyStartupSave,
      ownedIngredientIds: [...legacyStartupSave.ownedIngredientIds, ...used],
      inventory: { ...legacyStartupSave.inventory, ...Object.fromEntries(used.map((id) => [id, 20])) },
    });
    const baking = newPage(origin, storage);
    baking.apply({ type: "START_FREE_COOK" }, { type: "BEGIN_PREPARE" });
    baking.setRound(gameReducer({ ...baking.state, pizza }, { type: "START_BAKE" }));
    expect(baking.bake(68).status).toBe("committed");
    expect(readStoredJournal(storage)).toMatchObject({ kind: "round", round: { kind: "FREE_COOK", originMode: origin, status: "pending" } });
    const consumed = loadSave(storage).inventory;
    expect(consumed.potato).toBeLessThan(20);

    const reloaded = newPage(destination, storage.view());
    expect(reloaded.state.inventory).toEqual(consumed);
    if (origin === "legacy") {
      expect(getDexEntry(reloaded.state.dex, recipeId)?.timesMade).toBe(1);
      expect(reloaded.settled?.settled?.outcome).toBe("REGISTERED");
      expect(reloaded.state.pitzBalance).toBeGreaterThan(legacyStartupSave.pitzBalance);
      expect(researchPointsEarnedOf(reloaded.state.shop)).toBe(0);
    } else {
      expect(getDexEntry(reloaded.state.dex, recipeId)).toBeUndefined();
      expect(reloaded.settled?.settled?.outcome).toBe("ORIGINAL");
      expect(reloaded.state.pitzBalance).toBe(legacyStartupSave.pitzBalance);
      expect(researchPointsEarnedOf(reloaded.state.shop)).toBe(1);
    }
  });

  it("K4: a shop page holds a pending legacy Free Cooking round too; a settled legacy journal is still only a notice", () => {
    const pizza = referencePizzaFor("margherita");
    const storage = seed();
    const baking = newPage("legacy", storage);
    baking.apply({ type: "START_FREE_COOK" }, { type: "BEGIN_PREPARE" });
    baking.setRound(gameReducer({ ...baking.state, pizza }, { type: "START_BAKE" }));
    expect(baking.bake(68).status).toBe("committed");
    const consumed = loadSave(storage).inventory;
    const journal = JSON.parse(rawSave(storage)).pendingRound;
    expect(journal).toMatchObject({ kind: "FREE_COOK", originMode: "legacy", status: "pending" });

    const held = newPage("shop", storage.view());
    expect(held.held).toBe("unresolvable");
    expect(held.state.inventory).toEqual(consumed);
    expect(held.stored().pendingRound).toEqual(journal);

    // A journal the legacy page already settled is acknowledged as before on a shop page.
    const legacy = newPage("legacy", storage.view());
    expect(legacy.settled).toMatchObject({ originMode: "legacy", status: "settled" });
    const shop = newPage("shop", storage.view());
    expect(shop.held).toBeNull();
    expect(shop.settled).toEqual(legacy.settled);
    expect(shop.acknowledge()).toEqual({ status: "ok" });
    expect(newPage("shop", storage.view()).settled).toBeNull();
  });
});

it("retains shared records and merges the shop ledgers on a legacy → shop → legacy → shop round trip", () => {
  const storage = seed();
  expect(newPage("legacy", storage).state.shop).toEqual(EMPTY_SHOP_PROGRESS);
  const shop = newPage("shop", storage.view());
  expect(shop.state.shop).toEqual(EMPTY_SHOP_PROGRESS);
  expect(shop.stored()).toMatchObject(legacyStartupSave);
  expect(shop.stored()).not.toHaveProperty("shopProgress");
  expect(commitProgress(progressionSnapshotOf({ ...shop.state, shop: SHOP_AT_39 }, undefined), shop.storage)).toEqual({ status: "ok" });

  const legacy = newPage("legacy", storage.view());
  expect(legacy.state.shop).toEqual(SHOP_AT_39);
  const legacyUpdate = {
    ...legacy.state,
    pitzBalance: legacy.state.pitzBalance + 5,
    shop: { reputation: 15, grantedMenuRecipeIds: ["pepperoni"], awaitingMenuRecipeIds: ["pepperoni"], menuEntryPaidRecipeIds: ["pepperoni"] },
  };
  expect(persistProgress(progressionSnapshotOf(legacyUpdate, undefined), legacy.storage).blocked).toBeUndefined();

  const shopAgain = newPage("shop", storage.view());
  expect(shopAgain.state.shop).toEqual({
    reputation: 39,
    grantedMenuRecipeIds: ["margherita", "pepperoni"],
    awaitingMenuRecipeIds: ["meat-lovers", "funghi", "pepperoni"],
    menuEntryPaidRecipeIds: ["funghi", "pepperoni"],
  });
  expect(shopAgain.stored()).toMatchObject({ ...legacyStartupSave, pitzBalance: 736 });
  expect(storage.keys()).toEqual([SAVE_STORAGE_KEY]);
});
