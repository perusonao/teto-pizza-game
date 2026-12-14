import type { ShareCardInput } from "./shareCardModel";

/**
 * Share images PR-2 (docs/design/TETO_SHARE-IMAGES_1.0.md §3): which result screens offer 「シェア」 and what their picture says.
 *
 * - a menu-development round that just discovered a recipe (NEW MENU) -> the discovery card
 * - an order / practice round (上級注文 included) -> the result share
 * Nothing else: a failed pizza, an original pizza, a known or awaiting recipe, the lunch rush and the 特別注文 (dinner run) have no
 * share (§4-2: kept out until the Owner says otherwise).
 *
 * Defaults (Owner may change, §4-1): the discovery card starts spoiler-free (it would tell an undiscovered player the recipe);
 * the result share starts showing everything.
 */
export interface ShareTarget {
  readonly kind: "discovery" | "result";
  readonly recipeNameJa: string;
  readonly stars: number;
  readonly total: number | null;
  readonly defaultSpoilerFree: boolean;
}

export interface ShareTargetFacts {
  /** the free-play RESULT screen is up (not a mission, not the dinner run) */
  readonly resultScreen: boolean;
  readonly completionFailed: boolean;
  readonly score: { readonly stars: number; readonly total: number } | null;
  readonly freeCook: boolean;
  readonly discoveryKind: string | null;
  /** an identified recipe still waiting for its stage: not a development */
  readonly identifiedAwaiting: boolean;
  readonly recipeNameJa: string;
}

export const DISCOVERY_SPOILER_FREE_DEFAULT = true;
export const RESULT_SPOILER_FREE_DEFAULT = false;

export function shareTargetOf(facts: ShareTargetFacts): ShareTarget | null {
  if (!facts.resultScreen || facts.completionFailed || !facts.score) return null;
  if (facts.freeCook) {
    if (facts.discoveryKind !== "NEW_DISCOVERY" || facts.identifiedAwaiting) return null;
    return { kind: "discovery", recipeNameJa: facts.recipeNameJa, stars: facts.score.stars, total: facts.score.total, defaultSpoilerFree: DISCOVERY_SPOILER_FREE_DEFAULT };
  }
  return { kind: "result", recipeNameJa: facts.recipeNameJa, stars: facts.score.stars, total: facts.score.total, defaultSpoilerFree: RESULT_SPOILER_FREE_DEFAULT };
}

export function shareCardInputOf(target: ShareTarget, spoilerFree: boolean): ShareCardInput {
  return target.kind === "discovery"
    ? { kind: "discovery", recipeNameJa: target.recipeNameJa, spoilerFree }
    : { kind: "result", recipeNameJa: target.recipeNameJa, stars: target.stars, total: target.total, spoilerFree };
}

/** e.g. teto-pizza-discovery-20261214-1530.png (local time) */
export function sharePictureFileName(kind: ShareTarget["kind"], now: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  const stamp = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}`;
  return `teto-pizza-${kind}-${stamp}.png`;
}
