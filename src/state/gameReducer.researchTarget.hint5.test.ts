import "../test/legacyProgression";
import { describe, expect, it } from "vitest";
import { DISCOVERY_LADDER } from "../data/discoveryLadder";
import { getIngredient, STARTER_INGREDIENT_IDS } from "../data/ingredients";
import { deriveResearchEntries } from "../logic/discovery/researchEntry";
import { hint5Presentation } from "../logic/discovery/hint5Ladder";
import { createInitialGameState, gameReducer, type GameAction, type GameState } from "./gameReducer";
import { hint5SheetView, researchEntryViews } from "./discoveryHint";
import { discoveredDex } from "./testSupport/guidedRound";

/**
 * Phase 5 (Q11 wave 2): the cases of `gameReducer.researchTarget.test.ts` that BUY Hint 5.0 rungs with Pitz
 * (`PURCHASE_HINT5_RUNG`). Pitz hint purchase is removed under K7 (Owner 2026-12-06), so they stay on the legacy model here, split
 * out unchanged, for the K7 removal PR to delete (reading stored old purchase records stays and is tested in the main file).
 *
 * Discovery 3.0 Research Recipe (#346 S3): the session-only Research Target, its Hint wiring and its
 * independence from the matcher. Production data only (ladder step 12 = 2 entries, step 25 = 1 entry).
 */

const act = (s: GameState, ...actions: GameAction[]) => actions.reduce(gameReducer, s);
const ladderOwned = (step: number) => [
  ...STARTER_INGREDIENT_IDS,
  ...DISCOVERY_LADDER.steps.filter((s) => s.step <= step).flatMap((s) => s.ingredientIds),
];
const keysBefore = (step: number) => ["margherita", ...DISCOVERY_LADDER.steps.filter((s) => s.step < step).map((s) => s.keyRecipeId)];

function save(step: number, extraDiscovered: readonly string[] = [], pitz = 1000): GameState {
  const owned = ladderOwned(step);
  const base = createInitialGameState(discoveredDex([...keysBefore(step), ...extraDiscovered]), owned, pitz);
  return { ...base, inventory: Object.fromEntries(owned.map((id) => [id, 10])) };
}
/** Step 25 with the non-credit brazilian-calabresa and aussie closed: pesto-pollo is the single entry. */
const single = (pitz?: number) => save(25, ["brazilian-calabresa", "aussie", "chilean-napolitana", "grandma-pizza"], pitz);
/** Step 12: pizza-portuguesa + brazilian-calabresa + aussie (TQ-1D) are all entries. */
const multi = () => save(12);

const entryIds = (s: GameState) => deriveResearchEntries(s).entries.map((e) => e.recipeId);
const startResearch = (s: GameState, recipeId: string) => act(s, { type: "START_FREE_COOK", researchTargetId: recipeId });
const facts = (s: GameState, id: string) => s.discoveryHintFacts[id] ?? [];

/** Buys the next ladder rung of the open sheet. */
function buyNext(s: GameState): GameState {
  const view = hint5SheetView(s);
  expect(view?.next).toBeTruthy();
  return act(s, { type: "PURCHASE_HINT5_RUNG", expectedRungIndex: view!.next!.rungIndex });
}

describe("B. multiple entries: only the selected target is the Hint subject", () => {
  it("picks either entry and buys facts only for it", () => {
    const s = multi();
    const ids = entryIds(s);
    expect(ids.length).toBeGreaterThanOrEqual(2);
    for (const picked of ids.slice(0, 2)) {
      const other = ids.find((id) => id !== picked)!;
      const opened = act(startResearch(s, picked), { type: "SHOW_HINT" });
      expect(opened.hintSession?.targetId).toBe(picked);
      const bought = buyNext(opened);
      expect(bought.pitzBalance).toBeLessThan(opened.pitzBalance);
      expect(facts(bought, picked).length).toBeGreaterThan(0);
      expect(facts(bought, other)).toEqual([]);
    }
  });

});

describe("E. Hint knowledge persists in discoveryHintFacts only", () => {
  it("a bought rung is stored in the existing ledger and survives a JSON round trip", () => {
    const s = buyNext(act(startResearch(multi(), entryIds(multi())[0]), { type: "SHOW_HINT" }));
    const target = s.researchTargetId!;
    const reloaded = JSON.parse(JSON.stringify(s.discoveryHintFacts)) as GameState["discoveryHintFacts"];
    expect(reloaded[target]).toEqual(facts(s, target));
    const before = researchEntryViews(s).find((v) => v.recipeId === target)!;
    const after = researchEntryViews({ ...s, discoveryHintFacts: reloaded }).find((v) => v.recipeId === target)!;
    expect(after).toEqual(before);
  });

});

describe("F. unlock exact fact vs Hint (no double charge, no duplicate knowledge)", () => {
  /** Buys the whole ladder; returns the Pitz spent and the final state. */
  function buyAll(s: GameState): { spent: number; state: GameState; zeroCharge: number } {
    const start = s.pitzBalance;
    let t = s;
    let zero = 0;
    for (let i = 0; i < 12 && hint5SheetView(t)?.next; i += 1) {
      const before = t.pitzBalance;
      t = buyNext(t);
      if (t.pitzBalance === before) zero += 1;
    }
    return { spent: start - t.pitzBalance, state: t, zeroCharge: zero };
  }

  it("the unlock ingredient's rung completes for 0 Pitz with a Research Target", () => {
    const s = single();
    const entry = deriveResearchEntries(s).entries[0];
    expect(entry.unlockIngredientId).toBe("chicken");
    const withTarget = buyAll(act(startResearch(s, "pesto-pollo"), { type: "SHOW_HINT" }));
    expect(withTarget.zeroCharge).toBe(1); // the chicken SUB_CLASS rung
    expect(hint5SheetView(withTarget.state)?.next).toBeNull();
    // chicken's own exact name is never written to the ledger (it stays derived)
    expect(facts(withTarget.state, "pesto-pollo")).not.toContain("ing:chicken");
  });

  it("#360 S3: the unlock-derived fully known rung completes at wallet 0 (request-side knowledge), charge 0, no name written", () => {
    const s = single();
    let t = act(startResearch(s, "pesto-pollo"), { type: "SHOW_HINT" });
    // Walk the ladder paying; at each rung try the same request with wallet 0. Only the chicken rung (the
    // derived unlock fact) is accepted; every other rung is refused untouched.
    let done: GameState | null = null;
    let accepted = 0;
    for (let i = 0; i < 12 && hint5SheetView(t)?.next; i += 1) {
      const broke = { ...t, pitzBalance: 0 };
      const attempt = act(broke, { type: "PURCHASE_HINT5_RUNG", expectedRungIndex: hint5SheetView(broke)!.next!.rungIndex });
      if (attempt === broke) t = buyNext(t);
      else {
        accepted += 1;
        done = attempt;
        expect(hint5SheetView(t)!.next!.kind).toBe("SUB_CLASS");
        break;
      }
    }
    expect(accepted).toBe(1);
    const broke = { ...t, pitzBalance: 0 };
    expect(done!.pitzBalance).toBe(0);
    expect(done!.hintOutcome).toBe("HINT5_ALREADY_KNOWN");
    expect(facts(done!, "pesto-pollo")).toHaveLength(facts(broke, "pesto-pollo").length + 1);
    expect(facts(done!, "pesto-pollo")).not.toContain("ing:chicken");
  });

  it("#360 S3: the same wallet-0 request without a Research Target is refused and changes nothing", () => {
    const s = single();
    const viaPin = act(act(s, { type: "START_FREE_COOK" }), { type: "SHOW_HINT", pinnedRecipeId: "pesto-pollo" });
    let t = viaPin;
    while (hint5SheetView(t)?.next && hint5SheetView(t)!.next!.kind !== "SUB_CLASS") t = buyNext(t);
    const broke = { ...t, pitzBalance: 0 };
    expect(act(broke, { type: "PURCHASE_HINT5_RUNG", expectedRungIndex: hint5SheetView(broke)!.next!.rungIndex })).toBe(broke);
  });

  it("without a Research Target nothing is derived: the same rung is charged", () => {
    const s = single();
    const viaPin = act(act(s, { type: "START_FREE_COOK" }), { type: "SHOW_HINT", pinnedRecipeId: "pesto-pollo" });
    expect(viaPin.hintSession?.targetId).toBe("pesto-pollo");
    const plain = buyAll(viaPin);
    const target = buyAll(act(startResearch(s, "pesto-pollo"), { type: "SHOW_HINT" }));
    expect(plain.zeroCharge).toBe(0);
    expect(plain.spent - target.spent).toBe(5);
  });

  it("the pre-purchase view is the same with and without the derived fact (no free leak)", () => {
    const s = single();
    const plain = hint5Presentation({ recipeId: "pesto-pollo", discoveredCount: 5, storedFactIds: [], legacyPurchases: {}, pitzBalance: 1000 });
    const opened = act(startResearch(s, "pesto-pollo"), { type: "SHOW_HINT" });
    const view = hint5SheetView(opened)!;
    expect({ next: view.next, board: view.board, legacy: view.legacyKnownIngredientIds }).toEqual({
      next: plain!.next,
      board: plain!.board,
      legacy: plain!.legacyKnownIngredientIds,
    });
  });
});

describe("G. STRUCTURE / exact / class facts in the Research view", () => {
  function buyUntil(s: GameState, kind: string): GameState {
    let t = s;
    for (let i = 0; i < 12 && hint5SheetView(t)?.next && hint5SheetView(t)!.next!.kind !== kind; i += 1) t = buyNext(t);
    return buyNext(t); // the rung of `kind` itself
  }
  const opened = () => act(startResearch(single(), "pesto-pollo"), { type: "SHOW_HINT" });
  const view = (s: GameState) => researchEntryViews(s)[0];

  it("shows no total before STRUCTURE and N after, never a slot list or a remaining count", () => {
    const o = opened();
    expect(view(o).totalIngredientCount).toBeNull();
    const after = buyUntil(o, "STRUCTURE");
    expect(view(after).totalIngredientCount).toBe(4);
    expect(JSON.stringify(view(after))).not.toMatch(/remaining|slot|あと|残り/);
  });

  it("exact-name rungs (SAUCE / CHEESE) are exact facts, not classes", () => {
    const s = buyUntil(opened(), "CHEESE");
    expect(view(s).knownExactIngredientIds).toEqual(expect.arrayContaining(["chicken", "pesto", "mozzarella"]));
    expect(view(s).classLinesJa).toEqual([]);
  });

  it("a bought SUB_CLASS shows only the existing family label, never the ingredient", () => {
    const s = buyUntil(opened(), "SUB_CLASS");
    const v = view(s);
    expect(v.classLinesJa).toHaveLength(1);
    expect(v.classLinesJa[0]).toMatch(/^△ /);
    expect(v.classLinesJa[0]).not.toContain(getIngredient("fresh-tomato")!.nameJa);
    expect(v.classLinesJa[0]).not.toContain(getIngredient("chicken")!.nameJa);
  });

});
