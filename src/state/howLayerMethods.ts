/**
 * Issue #944 Phase 4 (L2; design §3.2, Owner F-6 2026-12-10): the one extra line under L1 the second time on. It lists the
 * ways of cooking the game has, as one fixed sentence for every recipe, and leaves out a way the player cannot use yet.
 *
 * Its inputs are the player's own state only (the tray switch, the FINISH step, owning a sear ingredient): it never reads the
 * research target, the matcher or a hint, so the line is the same for every target and says nothing about which way differs.
 */
import { t } from "../i18n";

export interface HowLayerMethodsInput {
  /** The DOUGH step's ○/□ switch is open for this player (`isTrayAffordanceOpenNow`). */
  trayOpen: boolean;
  /** The round had the FINISH step (its own cooking profile, which applies `freeCookFinishEnabled`). */
  finishOpen: boolean;
  /** The player owns an ingredient that can be seared (`canSearIngredient`). */
  searOpen: boolean;
}

export const HOW_LAYER_METHOD_LABELS_JA = { tray: t("stateCopy.howLayer.tray"), finish: t("stateCopy.howLayer.finish"), sear: t("stateCopy.howLayer.sear") } as const;

/** `作り方には、生地の形・焼いたあとにのせる・炙る などがあるよ。` (only the open ones), or `null` when none is open. */
export function howLayerMethodsLineJa(input: HowLayerMethodsInput): string | null {
  const items = [
    input.trayOpen ? HOW_LAYER_METHOD_LABELS_JA.tray : null,
    input.finishOpen ? HOW_LAYER_METHOD_LABELS_JA.finish : null,
    input.searOpen ? HOW_LAYER_METHOD_LABELS_JA.sear : null,
  ].filter((x) => x !== null);
  return items.length === 0 ? null : t("stateCopy.howLayer.line", { items: items.join(t("stateCopy.howLayer.itemJoin")) });
}
