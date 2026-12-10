import { beforeEach, describe, expect, it } from "vitest";
import { legacyStartupSave } from "../../e2e/support/legacyStartupSave";
import { researchPointsEarnedOf } from "../logic/progression/shopProgress";
import { getDexEntry } from "./dex";
import { gameReducer } from "./gameReducer";
import { discardHeldJournal, inspectHeldJournal } from "./heldJournalDiscard";
import { PENDING_ROUND_VERSION } from "./pendingRound";
import { SAVE_STORAGE_KEY, commitProgress, loadSave, persistProgress, readStoredJournal } from "./persistence";
import { resetSaveSessionsForTests } from "./saveSession";
import { progressionSnapshotOf } from "./roundCommit";
import { createIdealDoughShape } from "../logic/doughShape";
import { referencePizzaFor } from "./testSupport/confirmBakeMatrix";
import { memoryStorage } from "./testSupport/memoryStorage";
import { Tab, type StorageLike } from "./testSupport/r8Harness";

/**
 * Phase 5 PR-2b (legacy removal list 4-2d, Owner K4 = (b)): the legacy model is gone, so there is no legacy page any more. A pending round
 * baked under the legacy model (a v2 `originMode: "legacy"` journal, or a v1 journal with no origin) can only exist as a SAVED journal from
 * an earlier build. These cases place such a journal in the save as a fixture (a shop page's own journal with its origin rewritten), then
 * check that the page holds it `unresolvable`, keeps the stored text, and lets the existing discard (./heldJournalDiscard.ts) remove it.
 * Shop-origin journals still settle exactly once.
 * Dropped with the legacy page: "a legacy page settles its own journals", the legacy/shop settlement matrix and the legacy -> shop ->
 * legacy -> shop ledger round trip (the legacy side no longer exists to run).
 */
const SHOP_AT_39 = {
  reputation: 39,
  grantedMenuRecipeIds: ["margherita"],
  awaitingMenuRecipeIds: ["meat-lovers", "funghi"],
  menuEntryPaidRecipeIds: ["funghi"],
};

function seed(save: object = legacyStartupSave) {
  return memoryStorage({ [SAVE_STORAGE_KEY]: JSON.stringify(save) });
}

function newPage(storage: ReturnType<typeof seed>): Tab {
  return new Tab(storage);
}

/** A journal of an earlier build: the stored journal rewritten to the legacy origin (v2 `originMode: "legacy"`), or to v1 (no origin). */
function withLegacyOriginJournal(storage: ReturnType<typeof seed>, form: "v2-legacy" | "v1") {
  const save = JSON.parse(rawSave(storage));
  const { v: _v, originMode: _origin, ...round } = save.pendingRound;
  save.pendingRound = form === "v1" ? { ...round, v: 1 } : { ...round, v: PENDING_ROUND_VERSION, originMode: "legacy" };
  return seed(save);
}

function rawSave(storage: StorageLike): string {
  return storage.getItem(SAVE_STORAGE_KEY)!;
}

function bakeMargherita(tab: Tab) {
  expect(tab.state.recipe.id).toBe("margherita");
  tab.apply({ type: "BEGIN_PREPARE" });
  tab.setRound(gameReducer({ ...tab.state, pizza: { ...referencePizzaFor("margherita"), doughShape: createIdealDoughShape() } }, { type: "START_BAKE" }));
  expect(tab.bake().status).toBe("committed");
  expect(tab.state.phase).toBe("POST_BAKE");
}

beforeEach(() => {
  resetSaveSessionsForTests();
});

/** K4: what a shop page does with a pending legacy-origin journal -- hold it untouched, then let the player discard it. */
function expectHeldThenDiscarded(storage: ReturnType<typeof seed>, before: { pitzBalance: number; shop: unknown; timesMade: number }) {
  const journal = JSON.parse(rawSave(storage)).pendingRound;
  const held = newPage(storage.view());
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
  const again = newPage(storage.view());
  expect(again.held).toBe("unresolvable");
  expect(again.settled).toBeNull();
  const inspected = inspectHeldJournal(again.storage);
  if (!inspected.ok) throw new Error(`inspect failed: ${inspected.reason}`);
  expect(inspected.inspection.reason).toBe("unresolvable");
  expect(discardHeldJournal(again.storage, {
    expected: { reason: inspected.inspection.reason, journalJson: inspected.inspection.journalJson },
    confirmReplaceLatest: true,
  })).toMatchObject({ ok: true, outcome: "written" });
  const after = newPage(storage.view());
  expect(after.held).toBeNull();
  expect(after.settled).toBeNull();
  expect(after.stored()).not.toHaveProperty("pendingRound");
  expect(after.state.pitzBalance).toBe(before.pitzBalance + 1);
  expect(getDexEntry(after.state.dex, "margherita")?.timesMade).toBe(before.timesMade);
}

describe("R8 journals written by an earlier build, on the one remaining model", () => {
  it("K4: a pending v2 legacy-origin order is held (no settlement), and the existing discard removes it", () => {
    const baked = seed({ ...legacyStartupSave, shopProgress: SHOP_AT_39 });
    bakeMargherita(newPage(baked));
    const storage = withLegacyOriginJournal(baked, "v2-legacy");
    expect(JSON.parse(rawSave(storage)).pendingRound).toMatchObject({ v: PENDING_ROUND_VERSION, originMode: "legacy", status: "pending" });
    expect(readStoredJournal(storage)).toMatchObject({ kind: "held", reason: "unresolvable" });
    expectHeldThenDiscarded(storage, { pitzBalance: legacyStartupSave.pitzBalance, shop: SHOP_AT_39, timesMade: 1 });
  });

  it("K4: a pending v1 journal (no origin = legacy) is held, and the existing discard removes it", () => {
    const baked = seed({ ...legacyStartupSave, shopProgress: SHOP_AT_39 });
    bakeMargherita(newPage(baked));
    const storage = withLegacyOriginJournal(baked, "v1");
    expect(JSON.parse(rawSave(storage)).pendingRound).toMatchObject({ v: 1, status: "pending" });
    expect(JSON.parse(rawSave(storage)).pendingRound).not.toHaveProperty("originMode");
    expectHeldThenDiscarded(storage, { pitzBalance: legacyStartupSave.pitzBalance, shop: SHOP_AT_39, timesMade: 1 });
  });

  it("settles a shop-origin order once when reloaded, including the existing shop ledgers", () => {
    const storage = seed({ ...legacyStartupSave, shopProgress: SHOP_AT_39 });
    const baking = newPage(storage);
    bakeMargherita(baking);
    expect(readStoredJournal(storage)).toMatchObject({ kind: "round", round: { v: PENDING_ROUND_VERSION, originMode: "shop", status: "pending" } });

    const reloaded = newPage(storage.view());
    expect(reloaded.settled).toMatchObject({ originMode: "shop", status: "settled", settled: { outcome: "REGISTERED", discovered: false } });
    // #1002 PR-D (design §3.3, R-6): the stages follow the saved rank, so the reputation crossing 40 here opens no stage: the
    // awaiting meat-lovers stays awaiting (no menu-entry bonus). Until PR-D this was 170 Pitz and reputation 50 with meat-lovers
    // entered (+50 Pitz, +3); the journal still settles exactly once, which is what this case is about.
    const earnedPitz = 120;
    expect(reloaded.settled?.settled).toMatchObject({ stars: 5, earnedPitz });
    const pitz = reloaded.state.pitzBalance;
    expect(pitz).toBe(legacyStartupSave.pitzBalance + earnedPitz);
    expect(getDexEntry(reloaded.state.dex, "margherita")?.timesMade).toBe(2);
    expect(reloaded.state.inventory).toEqual(legacyStartupSave.inventory);
    expect(reloaded.state.shop).toEqual({
      ...SHOP_AT_39,
      reputation: 47, // 39 + 8 for the order (no menu entry: the stage waits for the expansion)
    });
    // The first page cannot erase the settled notice by confirming its stale CUT step.
    const settledRaw = rawSave(storage);
    expect(baking.cutAndConfirm()).toEqual({ status: "refused", commit: { status: "blocked", block: "stale-save" } });
    expect(rawSave(storage)).toBe(settledRaw);

    const back = newPage(storage.view());
    expect(back.settled).toEqual(reloaded.settled);
    expect(back.state.shop).toEqual(reloaded.state.shop);
    expect(back.state.pitzBalance).toBe(pitz);
    expect(back.acknowledge()).toEqual({ status: "ok" });
    const again = newPage(storage.view());
    expect(again.settled).toBeNull();
    expect(again.state.pitzBalance).toBe(pitz);
    expect(getDexEntry(again.state.dex, "margherita")?.timesMade).toBe(2);
    expect(again.state.shop).toEqual(reloaded.state.shop);
    expect(storage.keys()).toEqual([SAVE_STORAGE_KEY]);
  });

  it("uses the shop matcher and Research Point rules for a shop-origin Free Cooking round", () => {
    const recipeId = "pesto-patate"; // exact match outside the curated shop catalog
    const pizza = referencePizzaFor(recipeId);
    const used = [...pizza.sauceIds, ...pizza.toppings.map((piece) => piece.ingredientId)];
    const storage = seed({
      ...legacyStartupSave,
      ownedIngredientIds: [...legacyStartupSave.ownedIngredientIds, ...used],
      inventory: { ...legacyStartupSave.inventory, ...Object.fromEntries(used.map((id) => [id, 20])) },
    });
    const baking = newPage(storage);
    baking.apply({ type: "START_FREE_COOK" }, { type: "BEGIN_PREPARE" });
    baking.setRound(gameReducer({ ...baking.state, pizza }, { type: "START_BAKE" }));
    expect(baking.bake(68).status).toBe("committed");
    expect(readStoredJournal(storage)).toMatchObject({ kind: "round", round: { kind: "FREE_COOK", originMode: "shop", status: "pending" } });
    const consumed = loadSave(storage).inventory;
    expect(consumed.potato).toBeLessThan(20);

    const reloaded = newPage(storage.view());
    expect(reloaded.state.inventory).toEqual(consumed);
    expect(getDexEntry(reloaded.state.dex, recipeId)).toBeUndefined();
    expect(reloaded.settled?.settled?.outcome).toBe("ORIGINAL");
    expect(reloaded.state.pitzBalance).toBe(legacyStartupSave.pitzBalance);
    expect(researchPointsEarnedOf(reloaded.state.shop)).toBe(1);
  });

  it("K4: a pending legacy-origin Free Cooking round is held too; a settled legacy-origin journal is still only a notice", () => {
    const pizza = referencePizzaFor("margherita");
    const baked = seed();
    const baking = newPage(baked);
    baking.apply({ type: "START_FREE_COOK" }, { type: "BEGIN_PREPARE" });
    baking.setRound(gameReducer({ ...baking.state, pizza }, { type: "START_BAKE" }));
    expect(baking.bake(68).status).toBe("committed");
    const storage = withLegacyOriginJournal(baked, "v2-legacy");
    const consumed = loadSave(storage).inventory;
    const journal = JSON.parse(rawSave(storage)).pendingRound;
    expect(journal).toMatchObject({ kind: "FREE_COOK", originMode: "legacy", status: "pending" });

    const held = newPage(storage.view());
    expect(held.held).toBe("unresolvable");
    expect(held.state.inventory).toEqual(consumed);
    expect(held.stored().pendingRound).toEqual(journal);

    // A journal an earlier build already settled (status settled, legacy origin) is acknowledged as before.
    const reloadedShop = newPage(baked.view());
    expect(reloadedShop.settled).toMatchObject({ status: "settled" });
    const stored = JSON.parse(rawSave(baked));
    stored.pendingRound = { ...stored.pendingRound, originMode: "legacy" };
    const legacySettled = seed(stored);
    const shop = newPage(legacySettled.view());
    expect(shop.held).toBeNull();
    expect(shop.settled).toMatchObject({ originMode: "legacy", status: "settled" });
    expect(shop.acknowledge()).toEqual({ status: "ok" });
    expect(newPage(legacySettled.view()).settled).toBeNull();
  });
});
