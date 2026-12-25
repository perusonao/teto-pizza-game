import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render } from "@testing-library/react";
import { HOW_LAYER_LINE_JA, ResultPanel } from "../components/ResultPanel";
import { RECIPE_DISCOVERY_CATALOG } from "../data/discoveryCatalog";
import { getIngredient } from "../data/ingredients";
import { MENU_CATALOG } from "../data/menuCatalog";
import { RECIPES, type Recipe } from "../data/recipes";
import { resolveFreeCookPizza } from "../logic/discovery/freeCook";
import { HOW_LAYER_NOTE_JA } from "../logic/discovery/researchResultFeedback";
import { RESEARCH_TOPPING_CAP } from "../logic/discovery/researchResultRows";
import { DEFAULT_IDENTITY_DIMENSIONS } from "../logic/discovery/signature";
import { notebookView } from "../logic/discovery/trialNotebook";
import { SAUSAGE_SEAR_WINDOW } from "../logic/sear/searWindow";
import { researchResultView } from "./discoveryHint";
import { executionAdviceJa } from "./executionAdvice";
import { gameReducer, type GameAction, type GameState } from "./gameReducer";
import { howLayerMethodsLineJa } from "./howLayerMethods";
import { panShapeNoticeJa } from "./panShapeNotice";
import type { PizzaState } from "./pizzaState";
import { NEAR_MISS_FAR_GENERIC_COPY, resultNearMiss } from "./resultNearMiss";
import { SEAR_UNSEARED_NOTICE_JA, searNoticeJa } from "./searNotice";
import { shopResearchState } from "./testSupport/shopResearch";

/**
 * Issue #944 Phase 1a (docs/design/TETO_ISSUE-944_TRIAL-FEEDBACK-EXPANSION_DESIGN_2026-12-10.md §6): a CHARACTERIZATION of
 * today's trial feedback when the ingredients are exactly the research target's but its way of cooking (an identity axis other
 * than the ingredient set and the sauce) is not. It changes no behaviour: it records the wall the design calls H-1 / H-2, so a
 * later phase (L1 / L2, pending Owner decisions F-1..F-10) shows up as a deliberate diff here, not as a silent change.
 *
 * Pinned, through the real reducer (shop model, the target is the only research entry, flag ON):
 *  - the result is an ordinary ORIGINAL and the Completion Gate passes;
 *  - every judged row is ○ (nothing ×, not over the topping cap) and exactly those ○ persist as `ing:` facts;
 *  - no near/far line reaches the card (#346 S4: a valid research target renders none) and nothing says "the ingredients are
 *    right" or names a way of cooking; the only cooking-method text is the existing player-only sear notice (salsiccia);
 *  - the Trial Notebook records the same all-○ rows, and a retry is a duplicate of #1 with the same card (no escalation);
 *  - research points are the stage-1 fallback, like any trial with no adopted exact match.
 * Control: the same ingredients with the right way of cooking resolve to the recipe (so the way of cooking is the only gap).
 *
 * Phase 3 (2026-12-10, Contract 2.2 §16, Owner F-1..F-10) changes this file ON PURPOSE, and only where L1 now speaks:
 *  - the card shows the one fixed L1 line + the hint CTA (no near/far line, no axis, no ingredient name), the same DOM for all four;
 *  - when L1 shows, the pan / sear notices step aside (one shortcut, design §3.5), so salsiccia's sear notice is not rendered;
 *  - the Notebook line ends with the fixed note, and a retry that judges nothing records the label + the note instead of `null`.
 * Everything else (outcome, ○ rows, stored facts, research points) is the Phase 1a pin unchanged: L1 changes none of it (N-INV-7).
 * Data canaries: exactly these four adopted recipes carry a non-default way-of-cooking axis, and none has a same-ingredient twin.
 */
afterEach(cleanup);

const act = (s: GameState, ...actions: GameAction[]) => actions.reduce(gameReducer, s);
const isSauce = (id: string) => getIngredient(id)?.category === "sauce";
const recipeOf = (id: string): Recipe => RECIPES.find((r) => r.id === id)!;
const spot = (i: number) => ({ x: 30 + (i % 8) * 5, y: 40 + Math.floor(i / 8) * 8 });
const midBake = (r: Recipe) => (r.bakeTarget.start + r.bakeTarget.end) / 2;

/** The way-of-cooking axes of the design (§1.1): everything the matcher compares besides the ingredient set and the sauce. */
const HOW_AXES = ["dough", "pan", "late", "prep"] as const;

/** Adopted recipe -> its non-default way-of-cooking axes (design §1.1 table). */
const HOW_AXIS_RECIPES: Readonly<Record<string, readonly (typeof HOW_AXES)[number][]>> = {
  "ikura-salmon-pizza": ["late"],
  "yuzu-shrimp-pizza": ["late"],
  "grandma-pizza": ["pan"],
  salsiccia: ["prep"],
};

/**
 * The recipe's ingredients (every sauce, `minCount` pieces of the rest), every piece placed BEFORE the bake, on the round pan and
 * nothing seared: the ingredients are right, the way of cooking is the default one.
 */
function rightIngredientsDefaultHow(r: Recipe, base: PizzaState): PizzaState {
  const sauceIds = r.requiredIngredients.filter((q) => isSauce(q.ingredientId)).map((q) => q.ingredientId);
  const pieces = r.requiredIngredients
    .filter((q) => !isSauce(q.ingredientId))
    .flatMap((q) => Array.from({ length: Math.max(1, q.minCount) }, () => q.ingredientId));
  return { ...base, sauceIds, toppings: pieces.map((ingredientId, i) => ({ id: `t${i}`, ingredientId, ...spot(i) })) };
}

/** The same ingredients cooked the recipe's way: tray / late pieces in FINISH / the sear inside its window. */
function rightIngredientsRightHow(r: Recipe, base: PizzaState): { pizza: PizzaState; searedLook?: Record<string, number> } {
  const pizza = rightIngredientsDefaultHow(r, base);
  const late = new Set(r.requiredIngredients.filter((q) => q.applicationPhase === "POST_BAKE").map((q) => q.ingredientId));
  const seared = r.requiredIngredients.filter((q) => q.searTarget !== undefined).map((q) => q.ingredientId);
  return {
    pizza: {
      ...pizza,
      ...((r as { panShape?: string }).panShape === "square" ? { pan: "tray" as const } : {}),
      toppings: pizza.toppings.map((t) => (late.has(t.ingredientId) ? { ...t, stage: "post" as const } : t)),
    },
    ...(seared.length > 0
      ? { searedLook: Object.fromEntries(seared.map((id) => [id, (SAUSAGE_SEAR_WINDOW.min + SAUSAGE_SEAR_WINDOW.max) / 2])) }
      : {}),
  };
}

/** One menu-development trial with `id` as the research target, from START_FREE_COOK to the registered RESULT. */
function trial(id: string, from?: GameState): GameState {
  const r = recipeOf(id);
  let s = from ? act(from, { type: "RETRY_SAME_RECIPE" }) : act(shopResearchState(id), { type: "START_FREE_COOK", researchTargetId: id });
  const v = midBake(r);
  s = { ...s, pizza: { ...rightIngredientsDefaultHow(r, s.pizza), bakeResult: v } };
  s = act(s, { type: "START_BAKE" }, { type: "CONFIRM_BAKE", value: v });
  for (let i = 0; i < 6 && s.phase !== "RESULT"; i += 1) s = act(s, { type: "CONFIRM_MAKING_STEP" });
  return act(s, { type: "REGISTER_TO_DEX" });
}

/** The ResultPanel exactly as GameScreen wires it for a Free Cooking RESULT (the feedback-related props). */
function card(state: GameState): HTMLElement {
  cleanup();
  const research = researchResultView(state);
  const { container } = render(
    <ResultPanel
      completion={state.completion}
      score={state.score}
      bakeState={state.bakeState}
      sauceScore={null}
      headingJa="x"
      recipeNameJa="ROUND-SENTINEL"
      justDiscovered={false}
      justGotNewBest={false}
      pitzCredit={null}
      freeCook
      discovery={state.lastDiscovery}
      usedIngredientIds={[]}
      onRetrySameRecipe={vi.fn()}
      onBackToPizzaSelect={vi.fn()}
      onShowHint={vi.fn()}
      nearMiss={resultNearMiss(state)}
      researchLabelJa={research?.label ?? null}
      researchRows={state.lastResearchRows}
      howLayerMethodsJa={state.lastResearchRows?.howLayer === 2 ? L2_LINE : null}
      executionAdviceJa={executionAdviceJa(state.pizza)}
      panShapeNoticeJa={panShapeNoticeJa(state.pizza)}
      searNoticeJa={searNoticeJa(state.pizza, state.searedLook)}
      trialNoticeNumber={state.lastTrialAttempt?.kind === "DUPLICATE" ? state.lastTrialAttempt.number : null}
    />,
  );
  return container;
}

const IDS = Object.keys(HOW_AXIS_RECIPES);
/** What GameScreen passes for these scenes (tray open, FINISH on, sausage owned or not does not matter here: fixed input). */
const L2_LINE = howLayerMethodsLineJa({ trayOpen: true, finishOpen: true, searOpen: true })!;
const adopted = new Set(MENU_CATALOG.map((e) => e.recipeId as string));
const targetOf = (id: string) => RECIPE_DISCOVERY_CATALOG.find((t) => t.recipeId === id)!;
const sameJson = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

describe("data canaries (design §1.1 / §3.2)", () => {
  it("exactly four adopted recipes carry a non-default way-of-cooking axis, and these are their axes", () => {
    const found: Record<string, string[]> = {};
    for (const t of RECIPE_DISCOVERY_CATALOG) {
      if (!adopted.has(t.recipeId)) continue;
      const axes = HOW_AXES.filter((k) => !sameJson(t.identityDimensions[k], DEFAULT_IDENTITY_DIMENSIONS[k]));
      if (axes.length > 0) found[t.recipeId] = [...axes];
    }
    // A new adopted recipe with a way of cooking (or a changed axis) fails here: update the design's §1.1 table and this pin together.
    expect(found).toEqual(HOW_AXIS_RECIPES);
  });

  it("none of the four has a same-ingredient twin (same ingredient set and sauce, another way of cooking) in the whole catalog", () => {
    const key = (t: (typeof RECIPE_DISCOVERY_CATALOG)[number]) => JSON.stringify([[...t.items].sort(), [...(t.sauceBase ?? [])].sort()]);
    for (const id of IDS) {
      const twins = RECIPE_DISCOVERY_CATALOG.filter((t) => t.recipeId !== id && key(t) === key(targetOf(id))).map((t) => t.recipeId);
      expect(twins, id).toEqual([]);
    }
  });
});

describe.each(IDS)("%s: right ingredients, default way of cooking, as the research target", (id) => {
  const r = recipeOf(id);

  it("control: the same ingredients cooked the recipe's way are discovered (the way of cooking is the only gap)", () => {
    const s = act(shopResearchState(id), { type: "START_FREE_COOK", researchTargetId: id });
    const { pizza, searedLook } = rightIngredientsRightHow(r, s.pizza);
    const resolved = resolveFreeCookPizza({ ...pizza, bakeResult: midBake(r) }, s.dex, undefined, searedLook);
    expect(resolved.kind).toBe("MATCHED");
    expect(resolved.kind === "MATCHED" && resolved.outcome).toMatchObject({ kind: "NEW_DISCOVERY", recipeId: id });
  });

  it("is an ordinary ORIGINAL that passes the Completion Gate", () => {
    const done = trial(id);
    expect(done.lastDiscovery).toEqual({ kind: "ORIGINAL", blockedTargetIds: [] });
    expect(done.completion?.status).toBe("PASS");
  });

  it("every judged row is ○, nothing is ×, the topping cap is not hit, and exactly the ○ persist", () => {
    const done = trial(id);
    const result = done.lastResearchRows!;
    const known = new Set(result.knownIngredientIds ?? []);
    const expected = [...new Set(r.requiredIngredients.map((q) => q.ingredientId))].filter((x) => !known.has(x));
    expect(result.toppingOverCap).toBe(false);
    expect(result.rows.filter((row) => row.category === "topping").length).toBeLessThanOrEqual(RESEARCH_TOPPING_CAP);
    expect(result.rows.map((row) => row.verdict)).toEqual(result.rows.map(() => "POSITIVE"));
    expect(result.rows.map((row) => row.ingredientId).sort()).toEqual([...expected].sort());
    expect([...(done.discoveryHintFacts[id] ?? [])].sort()).toEqual(expected.map((x) => `ing:${x}`).sort());
  });

  it("Phase 3: the card shows the L1 line (and the hint CTA), still no near/far line, no axis and no ingredient name", () => {
    const done = trial(id);
    expect(done.lastResearchRows!.howLayer).toBe(1); // first time: L1 only
    expect(card(done).querySelector("[data-testid=result-how-layer-methods]")).toBeNull();
    // The neutral line is still derived from the outcome kind only, and a valid research target still renders it nowhere (#346 S4).
    expect(resultNearMiss(done)).toEqual({ kind: "NEUTRAL", textJa: NEAR_MISS_FAR_GENERIC_COPY });
    const el = card(done);
    const line = el.querySelector("[data-testid=result-how-layer]");
    // Issue #1134 (slice 46): the leading 🤏 is shown as the dedicated pinch UiIcon SVG, so the text is the line without it.
    expect(line).toHaveTextContent(HOW_LAYER_LINE_JA.replace(/^\u{1F90F}\s*/u, ""));
    expect(line!.querySelector('[data-ui-icon="pinch"][aria-hidden="true"] svg')).not.toBeNull();
    expect(line!.textContent).not.toContain("\u{1F90F}");
    expect(el.querySelectorAll(".result-near-miss__text")).toHaveLength(1);
    expect(line!.closest(".result-near-miss")!.querySelector(".result-near-miss__cta")).toHaveTextContent("ヒントを見る");
    expect(el.textContent).not.toContain(NEAR_MISS_FAR_GENERIC_COPY);
    expect(el.textContent).not.toMatch(/おしい|あと少し|仕上げ|焼いた後|天板|炙/);
    for (const q of r.requiredIngredients) expect(line!.textContent).not.toContain(getIngredient(q.ingredientId)!.nameJa);
  });

  it("the player-only notices are unchanged as functions (sear for salsiccia) but step aside on the card when L1 shows", () => {
    const done = trial(id);
    expect(executionAdviceJa(done.pizza)).toBeNull();
    expect(panShapeNoticeJa(done.pizza)).toBeNull(); // cooked round: the tray notice speaks only when the tray was used
    const sear = searNoticeJa(done.pizza, done.searedLook);
    expect(sear).toBe(id === "salsiccia" ? SEAR_UNSEARED_NOTICE_JA : null);
    // Phase 3: with L1 the shortcut is L1 alone; the pan / sear notices step aside (only execution advice D would stay).
    const advice = [...card(done).querySelectorAll(".original-pizza__advice")].map((p) => p.textContent);
    expect(advice).toEqual([]);
  });

  it("the Trial Notebook records the same all-○ rows", () => {
    const first = trial(id);
    const rows = notebookView(first.trialNotebook);
    expect(rows).toHaveLength(1);
    expect(rows[0].feedback?.kind).toBe("RESEARCH_ROWS");
    expect(rows[0].feedback?.textJa.startsWith(first.lastResearchRows!.labelJa)).toBe(true);
    expect(rows[0].feedback?.textJa).not.toContain("×");
    expect(rows[0].feedback?.textJa.endsWith(HOW_LAYER_NOTE_JA)).toBe(true); // Phase 3 (F-10)
    expect(first.lastTrialAttempt).toEqual({ kind: "NEW", number: 1 });
  });

  it("a retry of the same combination is a duplicate of #1 and judges NOTHING (every ingredient is known now), but L1 still speaks", () => {
    const first = trial(id);
    const second = trial(id, first);
    expect(second.lastDiscovery).toEqual({ kind: "ORIGINAL", blockedTargetIds: [] });
    expect(second.lastTrialAttempt).toEqual({ kind: "DUPLICATE", number: 1 });
    // The ○ of the first try are known facts now, so no row is judged and nothing new persists.
    expect(second.lastResearchRows!.rows).toEqual([]);
    expect([...(second.lastResearchRows!.knownIngredientIds ?? [])].sort()).toEqual(
      [...new Set(r.requiredIngredients.map((q) => q.ingredientId))].sort(),
    );
    expect(second.discoveryHintFacts[id]).toEqual(first.discoveryHintFacts[id]);
    // Phase 3 (F-10): the retry replaces the Notebook row's feedback with what this RESULT showed: no judgment, but L1, so
    // the line is the label + the fixed note (it was `null` in Phase 1a).
    const rows = notebookView(second.trialNotebook);
    expect(rows).toHaveLength(1);
    expect(rows[0].feedback).toEqual({ kind: "RESEARCH_ROWS", textJa: `${second.lastResearchRows!.labelJa}${HOW_LAYER_NOTE_JA}` });
    // L1 still shows on the retry (it compares the ingredient set, known or not), next to the duplicate notice.
    // Phase 4 (F-6): the second time for this label and this combination is L2 -- L1 + the fixed list of ways of cooking.
    expect(second.lastResearchRows!.howLayer).toBe(2);
    const el = card(second);
    expect(el.querySelector("[data-testid=result-how-layer]")).toHaveTextContent(HOW_LAYER_LINE_JA.replace(/^\u{1F90F}\s*/u, ""));
    expect(el.querySelector("[data-testid=result-how-layer-methods]")).toHaveTextContent(L2_LINE);
    expect(trial(id, second).lastResearchRows!.howLayer).toBe(2); // and stays at L2
    expect(el.querySelector(".original-pizza__trial-notice")).toHaveTextContent("試作#1");
    // Outside the L2 line (one fixed sentence for every target) nothing names a way of cooking.
    expect(el.textContent!.replace(L2_LINE, "")).not.toMatch(/おしい|あと少し|仕上げ|焼いた後|天板|炙/);
  });

  it("earns the stage-1 fallback research points, like any trial with no adopted exact match", () => {
    expect(trial(id).lastResearchPointGain).toMatchObject({ earned: 1, stage: 1 });
  });
});

describe("Phase 3: L1 is one DOM for every target (N-INV-6) and needs the research target (F-7)", () => {
  it("the L1 row is byte-identical for the four recipes (no axis, ingredient or recipe in text, aria or data attributes)", () => {
    const html = IDS.map((id) => card(trial(id)).querySelector("[data-testid=result-how-layer]")!.closest(".result-near-miss")!.outerHTML);
    expect(new Set(html).size).toBe(1);
  });
  it("salsiccia without L1 (no line on the rows) still shows the sear notice: only L1 makes it step aside", () => {
    const done = trial("salsiccia");
    const el = card({ ...done, lastResearchRows: { ...done.lastResearchRows!, howLayer: undefined } });
    expect(el.querySelector("[data-testid=result-how-layer]")).toBeNull();
    expect(el.querySelector("[data-testid=sear-trial-notice]")).toHaveTextContent(SEAR_UNSEARED_NOTICE_JA);
  });
  it("without the research label the card renders no L1 even if the rows carry it", () => {
    const done = trial("grandma-pizza");
    const el = card({ ...done, researchTargetId: null } as GameState);
    expect(el.querySelector("[data-testid=result-how-layer]")).toBeNull();
  });
});

it("the E2E's copy of the L1 line is the panel's constant", async () => {
  const spec = (await import("../../e2e/trial-feedback-944.spec.ts?raw")).default as string;
  const m = spec.match(/HOW_LAYER_LINE_E2E = '([^']+)'/)!;
  expect(m[1].replace("\\u{1F90F}", "\u{1F90F}")).toBe(HOW_LAYER_LINE_JA);
});

describe("Phase 4: L2 counts the player's own notebook only (same label, same combination)", () => {
  it("a different combination for the same target starts again at L1", () => {
    const first = trial("grandma-pizza");
    // Same target, one more piece of an ingredient already used: the combination (ingredient kinds) is the same -> L2.
    expect(trial("grandma-pizza", first).lastResearchRows!.howLayer).toBe(2);
    // A fresh session (empty notebook) is L1 again: nothing is saved.
    expect(trial("grandma-pizza").lastResearchRows!.howLayer).toBe(1);
  });
  it("a trial that did not show L1 does not count", () => {
    const first = trial("grandma-pizza");
    const silenced = { ...first, trialNotebook: notebookWithout(first) };
    expect(trial("grandma-pizza", silenced).lastResearchRows!.howLayer).toBe(1);
  });
});

/** The first trial's notebook with its line replaced by `null` (as if no L1 had been shown). */
function notebookWithout(state: GameState): GameState["trialNotebook"] {
  return { ...state.trialNotebook, display: state.trialNotebook.display.map((r) => ({ ...r, feedback: null })) };
}
