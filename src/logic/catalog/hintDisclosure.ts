/**
 * Large Catalog UX LC-1 (pure, UNWIRED): the ONLY way hint information reaches the catalog model.
 *
 * Privacy boundary B-3 / B-4 (Implementation Gate §4, Owner Decision Gate §6):
 * - `disclosedHintsFromSheetView` reads what the hint sheet has **shown**. It never reads the hint
 *   model, the target, the Rule W reserve or any unrevealed fact -- the view does not carry them
 *   (OD-H3-16), and this module does not import the modules that do.
 * - LC-R0 carries ONLY the named-ingredient path. The attribute-answer -> library-filter mapping of
 *   PR #272 was a second family membership authority and is not migrated; it returns with LC-4
 *   (hint -> pantry) after an audit against the Hint 5.0 ladder, expressed as shelves (OD-B5: no new k>=2 rule).
 * - Not yet audited against the Hint 5.0 ladder view fields; unwired.
 */
import type { HintSheetView } from "../../state/discoveryHint";

export interface DisclosedHints {
  /** Ingredients the sheet has shown by name. */
  namedIngredientIds: readonly string[];
}

export const NO_DISCLOSED_HINTS: DisclosedHints = { namedIngredientIds: [] };

/**
 * Phase 5 PR-3 (K7): the hint sheet no longer carries any named ingredient (the Pitz hint bodies are gone; the shop's research
 * point board is not an input to the catalog), so nothing is ever disclosed through the view.
 */
export function disclosedHintsFromSheetView(_view: HintSheetView | null | undefined): DisclosedHints {
  return NO_DISCLOSED_HINTS;
}
