/**
 * Progression 2.0 Phase 3-1 (Issue #192): the runtime identity ("signature") of a completed
 * pizza, for the deterministic discovery matcher in ./matcher.ts.
 *
 * The identity dimensions mirror the Phase-2 design exactly
 * (docs/design/TETO_PROGRESSION2_PHASE2_DESIGN.md §2.3, JSON `discoveryRule.signatureDimensions`,
 * `tools/progression2_phase2_progression.py`'s `row_target`/`signature`): an ingredient set that
 * includes the base sauce, plus eleven identity dimensions. Each dimension carries an explicit
 * observation status, so a missing axis is never silently treated as observed:
 *
 * - `OBSERVED`: read from canonical `PizzaState`.
 * - `FIXED_BY_FLOW`: the current making flow can only ever produce one value (e.g. there is one
 *   dough, one sauce layer, no FOLD/SEAL/FINISH gameplay), so the value is known, not
 *   guessed.
 * - `UNAVAILABLE`: the runtime records something related but has no rule that turns it into this
 *   dimension's value (dough silhouette -> shape class, piece positions -> zones). The value is the
 *   Phase-2 default purely under the Phase-2 observation rule, and ./matcher.ts never lets a
 *   target with a non-default value on such an axis match.
 *
 * Not identity (recorded by the runtime, deliberately excluded): CUT lines, the dough-stretch
 * radii themselves, piece positions/counts, sauce deposit amounts and the bake value. Those are
 * quality/completion inputs (Scoring 2.0, Completion Gate), not "which pizza is this". Phase 2
 * has no cut/serve identity dimension.
 */
import { SEAR_TARGET_INGREDIENT_IDS } from "../../data/searIngredients";
import type { PizzaState } from "../../state/pizzaState";
import { resolveDoughKind } from "../dough/doughKind";
import { sanitizeStringArray, sanitizeToppings } from "../scoringV2/boundary";
import { evaluateSearAmount, SAUSAGE_SEAR_WINDOW } from "../sear/searWindow";

export type AxisStatus = "OBSERVED" | "FIXED_BY_FLOW" | "UNAVAILABLE";

export interface SignatureAxis<T> {
  status: AxisStatus;
  value: T;
}

/** [mode, sorted ingredient ids], as in the Phase-2 JSON. */
export type ModedIngredients = readonly [string, readonly string[]];

/** The eleven Phase-2 identity dimensions, same keys and value shapes as the JSON's
 *  `targets[*].identityDimensions`. */
export interface IdentityDimensions {
  dough: string;
  pan: string | null;
  layerOrder: string;
  zones: readonly string[];
  late: readonly ModedIngredients[];
  prep: readonly ModedIngredients[];
  enclosure: string | null;
  shape: string;
  cook: string;
  laminate: boolean;
  spreadLayers: readonly string[] | null;
}

export type IdentityDimensionKey = keyof IdentityDimensions;

export const IDENTITY_DIMENSION_KEYS: readonly IdentityDimensionKey[] = [
  "dough",
  "pan",
  "layerOrder",
  "zones",
  "late",
  "prep",
  "enclosure",
  "shape",
  "cook",
  "laminate",
  "spreadLayers",
];

/** Phase-2 default value of every dimension (the "not required by any capability" value). */
export const DEFAULT_IDENTITY_DIMENSIONS: IdentityDimensions = {
  dough: "standard",
  pan: null,
  layerOrder: "standard",
  zones: [],
  late: [],
  prep: [],
  enclosure: null,
  shape: "round",
  cook: "bake",
  laminate: false,
  spreadLayers: null,
};

/** Capabilities (Phase-1/2 names) whose gameplay the current runtime implements: DOUGH_VARIANT (the `dough` axis is
 *  observed, Dough Kind P1 #577) and LATE_ADDITION (the `late` axis is observed, FIN-E2 #604; inert until a catalog target
 *  declares it). Every target that requires another of the 11 is unmatchable by construction. */
export const RUNTIME_SUPPORTED_CAPABILITIES: readonly string[] = ["DOUGH_VARIANT", "LATE_ADDITION"];

/**
 * How the current runtime observes each dimension. The value for FIXED_BY_FLOW / UNAVAILABLE is
 * the Phase-2 default; the reason is documentation for reviewers and the result report.
 */
export const RUNTIME_DIMENSION_OBSERVATION: {
  readonly [K in IdentityDimensionKey]: {
    status: K extends "pan" | "dough" | "late" | "prep" ? AxisStatus : Exclude<AxisStatus, "OBSERVED">;
    reason: string;
  };
} = {
  dough: { status: "OBSERVED", reason: "PizzaState.dough: absent / malformed = \"standard\"; an explicit kind is identity, independent of pan (Dough Kind P1, #577)" },
  pan: { status: "OBSERVED", reason: "PizzaState.pan: absent / null = ordinary cook, \"tray\" = 天板焼き (Square Dough F1)" },
  layerOrder: { status: "FIXED_BY_FLOW", reason: "reducer enforces DOUGH -> SAUCE -> CHEESE -> TOPPING" },
  zones: { status: "UNAVAILABLE", reason: "piece positions exist but no zone classification rule" },
  late: { status: "OBSERVED", reason: "the ids of the pieces placed after the bake (PlacedTopping.stage === \"post\", FINISH); absent stage = before the bake, so no pizza made before FINISH existed changes identity (FIN-E2, #604)" },
  prep: { status: "OBSERVED", reason: "Issue #941: seared target ingredients placed on the pizza within the sear window ([[\"sear\", sortedIds]]); absent / underseared / overseared = []" },
  enclosure: { status: "FIXED_BY_FLOW", reason: "FOLD/SEAL are reserved steps with no gameplay" },
  shape: { status: "UNAVAILABLE", reason: "doughShape radii exist but no shape classification rule" },
  cook: { status: "FIXED_BY_FLOW", reason: "BAKE is the only cooking method" },
  laminate: { status: "FIXED_BY_FLOW", reason: "no laminate step exists" },
  spreadLayers: {
    status: "FIXED_BY_FLOW",
    // Sauce B1: a switch no longer replaces the sauce. A pizza that carries several sauce kinds shows them in
    // `sauceBase` (so it matches no recipe -- none uses two sauces); this axis stays a flow constant.
    reason: "one sauce layer per recipe; extra sauce kinds on a pizza appear in sauceBase, never as a layer count",
  },
};

export interface RuntimeSignature {
  /** Sorted, de-duplicated ids of every sauce and placed piece -- the Phase-2 "ingredientSet
   *  (incl. base sauce)". Order of placement never matters. */
  ingredientSet: SignatureAxis<readonly string[]>;
  /** Sorted sauce/base ids (a subset of `ingredientSet`), kept separately so the base is an
   *  explicit part of the signature rather than just another item. */
  sauceBase: SignatureAxis<readonly string[]>;
  /** Pieces per ingredient id (1 per sauce). **Not identity**: identity is presence-only, as in
   *  Phase 2; how many pieces a recipe needs is the Completion Gate's `minCount` question. */
  ingredientCounts: Readonly<Record<string, number>>;
  dimensions: { readonly [K in IdentityDimensionKey]: SignatureAxis<IdentityDimensions[K]> };
}

/**
 * The `late` axis: one `["POST_BAKE", sortedIds]` group holding the ingredient ids of the pieces placed in FINISH, `[]` when there
 * are none (the Phase-2 default). Read from the RAW toppings because `sanitizeToppings` drops `stage`; the same validity test
 * (string id, finite coordinates) keeps a malformed element from counting. Presence-only like every axis: how many late pieces
 * a recipe needs is the Completion Gate's / Scoring's question, never identity.
 */
function lateOf(pizza: PizzaState): IdentityDimensions["late"] {
  const raw: readonly unknown[] = Array.isArray(pizza.toppings) ? pizza.toppings : [];
  const ids: string[] = [];
  for (const piece of raw) {
    if (typeof piece !== "object" || piece === null) continue;
    const { stage, ingredientId, x, y } = piece as Record<string, unknown>;
    if (stage === "post" && typeof ingredientId === "string" && Number.isFinite(x) && Number.isFinite(y)) ids.push(ingredientId);
  }
  return ids.length === 0 ? [] : [["POST_BAKE", sortedUnique(ids)]];
}

/**
 * Issue #941: the `prep` axis observes sear-capable ingredients that are actually placed on the pizza AND seared
 * within `SAUSAGE_SEAR_WINDOW` (`[["sear", sortedIds]]`). Unseared, underseared, or charred pieces produce `[]`,
 * so a recipe requiring sear (`salsiccia`) is an identity mismatch in Free Cooking until properly seared.
 */
function prepOf(
  pieceIds: readonly string[],
  pizza: PizzaState,
  searedLook?: Readonly<Record<string, number>>,
): IdentityDimensions["prep"] {
  const look = searedLook ?? pizza.searedLook;
  if (!look) return [];
  const placed = new Set(pieceIds);
  const searedIds = SEAR_TARGET_INGREDIENT_IDS.filter(
    (id) => placed.has(id) && evaluateSearAmount(look[id], SAUSAGE_SEAR_WINDOW) === "IN_WINDOW",
  );
  return searedIds.length === 0 ? [] : [["sear", sortedUnique(searedIds)]];
}

function sortedUnique(ids: readonly string[]): string[] {
  return [...new Set(ids)].sort();
}

/**
 * Builds the runtime signature of a pizza from canonical `PizzaState` (and optional round `searedLook`).
 * Pure and total: malformed collections are normalized (same boundary helpers Scoring 2.0 uses), never thrown on.
 */
export function signatureOfPizza(
  pizza: PizzaState,
  searedLook?: Readonly<Record<string, number>>,
): RuntimeSignature {
  const sauceIds = sanitizeStringArray(pizza.sauceIds);
  const pieceIds = sanitizeToppings(pizza.toppings).map((t) => t.ingredientId);

  const counts: Record<string, number> = {};
  for (const id of sortedUnique(sauceIds)) counts[id] = 1;
  for (const id of pieceIds) counts[id] = (counts[id] ?? 0) + 1;

  const dimensions = {} as { [K in IdentityDimensionKey]: SignatureAxis<IdentityDimensions[K]> };
  for (const key of IDENTITY_DIMENSION_KEYS) {
    (dimensions as Record<IdentityDimensionKey, SignatureAxis<unknown>>)[key] = {
      status: RUNTIME_DIMENSION_OBSERVATION[key].status,
      value: DEFAULT_IDENTITY_DIMENSIONS[key],
    };
  }
  // pan is the one OBSERVED dimension: only the explicit "tray" counts; anything else (absent, null,
  // malformed) is the ordinary cook, so no existing pizza changes identity.
  dimensions.pan = { status: "OBSERVED", value: pizza.pan === "tray" ? "tray" : null };
  // dough is the second OBSERVED dimension, independent of pan: only a recognised explicit kind counts; absent / malformed is "standard".
  dimensions.dough = { status: "OBSERVED", value: resolveDoughKind({ doughKind: pizza.dough }) };

  // late is the third OBSERVED dimension: only an explicit `stage: "post"` counts, so every pre-FINISH pizza keeps `[]`.
  dimensions.late = { status: "OBSERVED", value: lateOf(pizza) };

  // prep is the fourth OBSERVED dimension (Issue #941): seared ingredients within the sear window.
  dimensions.prep = { status: "OBSERVED", value: prepOf(pieceIds, pizza, searedLook) };

  return {
    ingredientSet: { status: "OBSERVED", value: sortedUnique([...sauceIds, ...pieceIds]) },
    sauceBase: { status: "OBSERVED", value: sortedUnique(sauceIds) },
    ingredientCounts: counts,
    dimensions,
  };
}
