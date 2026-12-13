import { t } from "../i18n";
/** Discovery 3.0 Research Flow UX Phase 1: fixed Research copy. Every string is the same for every target, outcome and
 *  pool size: it names no recipe, ingredient, count or fact, and says nothing a hidden property could change (Contract 2.1).
 *  The ○× wording makes no promise for every ingredient: known ✓ ingredients and toppings past the K = 3 cap are not judged. */
export const RESEARCH_UX_COPY = {
  /** PREPARE, Research Target valid at the round's start (○× will be shown at RESULT). */
  prepareGuidance: t("research.ux.prepareGuidance"),
  /** PREPARE, Research Target not valid at the round's start (no ○× this round): no promise of a verdict. */
  prepareGuidanceNoRows: t("research.ux.prepareGuidanceNoRows"),
  /** RESULT (Research ORIGINAL): replaces the general free-cook sentence, which is about Dex matches. */
  resultNote: t("research.ux.resultNote"),
  /** FAILED RESULT card, shown only while the ○× panel is rendered (>= 1 row): the bake failed but the disclosed ○× stay. */
  failedKept: t("research.ux.failedKept"),
  /** The PREPARE card's direct Notebook entry. */
  notebookEntry: t("research.ux.logEntry"),
  notebookBack: t("research.ux.back"),
  /** The Research label line shared by the PREPARE card and the Hint sheet (one format). */
  contextLine: (labelJa: string): string => t("research.ux.contextLine", { labelJa }),
} as const;
