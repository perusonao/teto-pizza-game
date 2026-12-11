/**
 * Issue #944 Phase 2 (docs/design/TETO_ISSUE-944_TRIAL-FEEDBACK-EXPANSION_DESIGN_2026-12-10.md §3.2, Owner decisions F-1..F-4 and
 * F-7 of 2026-12-10; Anti-Oracle Contract 2.2 §16): the "L1" near-miss of a menu-development trial -- the ingredients are exactly
 * the research target's, and the difference lies in the way of cooking. Pure and UNWIRED (Phase 3 wires it).
 *
 * The answer is one constant or `null`. It never says WHICH way of cooking differs, which ingredient, how many, or any recipe:
 * naming the axis is the research-point hint's job (SHAPE / METHOD).
 *
 * L1 holds when ALL of these hold (design §3.2 N-1..N-5):
 *  - N-1 / F-7: the trial ran against a research target `T` (the caller passes it; no target -> the caller never asks);
 *  - N-2: the outcome is ORIGINAL / AMBIGUOUS / INCOMPLETE_MATCH (the same permission set as the ○× panel). The kind is only the
 *    permission: inside it the answer is the same for all three (N-INV-1);
 *  - N-3 / F-3: the set of ingredient KINDS used (sauces included) equals canonical(T)'s. Counts are not read (presence-only, as
 *    the matcher's own identity);
 *  - N-4 / F-2: at least one way-of-cooking axis (`HOW_LAYER_AXES`: dough, pan, late, prep) of the pizza differs from T's;
 *  - N-5 / F-4: the trial is not over the topping cap (4+ unknown toppings). Then "the ingredients are complete" would confirm
 *    more toppings at once than the ○× panel may (INV-D1). The cap flag is the ○× panel's own (`researchResultRows`), a function
 *    of the player's pizza and known(T) only, so the suppression itself discloses nothing.
 *
 * Reads: the pizza (and the sear look), the target's catalog entry (canonical(T) and its identity), the outcome kind, the cap flag.
 * Never reads: the discoverable pool, other recipes, ownership / stock, hint facts or purchases, Pitz, the score, the bake value,
 * piece positions or counts (N-INV-2 / N-INV-3; `howLayerNearMiss.test.ts` pins the imports).
 */
import { RECIPE_DISCOVERY_CATALOG } from "../../data/discoveryCatalog";
import type { PizzaState } from "../../state/pizzaState";
import { signatureOfPizza, type IdentityDimensions } from "./signature";

/** The way-of-cooking axes (F-2): every identity axis the matcher observes besides the ingredient set and the sauce. */
export const HOW_LAYER_AXES = ["dough", "pan", "late", "prep"] as const satisfies readonly (keyof IdentityDimensions)[];

/** The outcomes that may carry L1 (N-2): exactly those the ○× panel may be shown for. */
export const HOW_LAYER_OUTCOMES: readonly string[] = ["ORIGINAL", "AMBIGUOUS", "INCOMPLETE_MATCH"];

export interface HowLayerNearMiss {
  readonly kind: "HOW_LAYER";
}

const HOW_LAYER: HowLayerNearMiss = Object.freeze({ kind: "HOW_LAYER" as const });

export interface HowLayerInput {
  /** Internal only: the research target `T` of the trial. Never echoed. */
  targetRecipeId: string;
  /** The finished pizza (the ingredients and the way it was cooked). */
  pizza: PizzaState;
  /** The sear look of the round (the `prep` axis), as the matcher reads it. */
  searedLook?: Readonly<Record<string, number>>;
  /** The discovery outcome kind of the trial (`state.lastDiscovery?.kind`). */
  outcomeKind: string | null | undefined;
  /** The ○× panel's own over-cap flag (`researchResultRows(...).toppingOverCap`). */
  toppingOverCap: boolean;
}

const sortedUnique = (ids: readonly string[]) => [...new Set(ids)].sort();
const sameSet = (a: readonly string[], b: readonly string[]) => {
  const x = sortedUnique(a);
  const y = sortedUnique(b);
  return x.length === y.length && x.every((v, i) => v === y[i]);
};

/** L1, or `null`. Pure. */
export function howLayerNearMiss(input: HowLayerInput): HowLayerNearMiss | null {
  if (!HOW_LAYER_OUTCOMES.includes(input.outcomeKind ?? "")) return null;
  if (input.toppingOverCap) return null;
  const target = RECIPE_DISCOVERY_CATALOG.find((t) => t.recipeId === input.targetRecipeId);
  if (!target) return null;
  const signature = signatureOfPizza(input.pizza, input.searedLook);
  if (!sameSet(signature.ingredientSet.value, target.items)) return null;
  if (!sameSet(signature.sauceBase.value, target.sauceBase ?? [])) return null;
  const differs = HOW_LAYER_AXES.some(
    (axis) => JSON.stringify(signature.dimensions[axis].value) !== JSON.stringify(target.identityDimensions[axis]),
  );
  return differs ? HOW_LAYER : null;
}
