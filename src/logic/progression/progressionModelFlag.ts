/**
 * B案再構成 (Issue #901): the progression model of this page load.
 *
 * Phase 5 PR-2a (legacy removal list §1-1, Owner K1 = (a), K2 = (a)): the runtime switch is gone.
 * - **Production:** always `"shop"`. `?progression=` is ignored (the Phase 4 one-page-load legacy override has ended).
 * - **Preview / DEV only:** `?progression=legacy` still selects the legacy model **for this page load only**, so the
 *   legacy-fixed e2e specs keep running until Phase 5 PR-2b removes the legacy model itself. Nothing is remembered: the
 *   Preview key `teto-pizza-preview-progression-model` and the DEV key `teto.dev.progressionModel` are no longer read (and,
 *   per K2, not deleted either -- they are simply ignored).
 * - There is no readiness fallback any more: a complete reputation table and curated catalog are guaranteed by the CI gates
 *   (./reputationTable.gate.test.ts), not checked at startup.
 *
 * `PROGRESSION_MODEL_ID` / `progressionModelId()` stay as the seam the legacy-fixed Vitest suites mock (src/test/legacyProgression.ts).
 */
import type { ProgressionModelId } from "./progressionModelId";
import { parseProgressionParam } from "./progressionParam";

export type { ProgressionModelId } from "./progressionModelId";

/** The model of a page load: `"shop"`, unless a Preview / DEV build is opened with `?progression=legacy`. */
export function resolveProgressionModelId(): ProgressionModelId {
  try {
    if (import.meta.env.DEV || import.meta.env.VITE_PREVIEW_MODE) {
      return parseProgressionParam(globalThis.location?.search) ?? "shop";
    }
  } catch {
    // Plain Node imports (e.g. Playwright helpers) have no Vite environment.
  }
  return "shop";
}

/** Resolved once per page load (a module constant). */
export const PROGRESSION_MODEL_ID: ProgressionModelId = resolveProgressionModelId();

export function progressionModelId(): ProgressionModelId {
  return PROGRESSION_MODEL_ID;
}
