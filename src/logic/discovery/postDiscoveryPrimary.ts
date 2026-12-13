/**
 * Discovery 3.0 Research Recipe (Issue #346), S4 / OD-RX-4: the one primary CTA after a recipe was
 * discovered. Pure; reads nothing but two derived facts the caller already has.
 *
 * Priority (first that applies):
 * 1. a Research Entry the player can still research now -> 「次のピザを研究する」
 * 2. a new material waiting in the Shop                   -> 「新しい食材を見る」
 * 3. otherwise                                            -> 「図鑑を見る」
 *
 * Privacy: the result carries the *registered* entries' opaque ids only (so the caller can start the
 * research when exactly one is left); it has no count, no "remaining" wording and says nothing about
 * unregistered recipes. The labels are fixed strings.
 */
import { t } from "../../i18n";


export type PostDiscoveryPrimaryKind = "RESEARCH_NEXT" | "SHOP_NEW_MATERIAL" | "DEX";

export interface PostDiscoveryPrimaryInput {
  /** Research Entries that can be researched right now (registered AND cookable), in the Research order. */
  researchableEntryIds: readonly string[];
  /** A material is unlocked for the Shop and not bought yet (the Shop's own NEW row). */
  newMaterialAvailable: boolean;
}

export interface PostDiscoveryPrimary {
  kind: PostDiscoveryPrimaryKind;
  labelJa: string;
  /** `RESEARCH_NEXT` with exactly one entry: start it directly. With 2+ the caller returns to the
   *  anonymous Research card selection (the Dex), so this stays `null`. */
  directResearchId: string | null;
}

export const POST_DISCOVERY_LABEL_JA: Readonly<Record<PostDiscoveryPrimaryKind | "RESEARCH_NEXT_CHOOSE", string>> = {
  RESEARCH_NEXT: t("logicLabels.postDiscovery.researchNext"),
  /** RESEARCH_NEXT with 2+ researchable entries: the player picks on the Dex's anonymous Research cards. */
  RESEARCH_NEXT_CHOOSE: t("logicLabels.postDiscovery.researchNextChoose"),
  SHOP_NEW_MATERIAL: t("logicLabels.postDiscovery.shopNewMaterial"),
  DEX: t("logicLabels.postDiscovery.dex"),
};

export function postDiscoveryPrimary(input: PostDiscoveryPrimaryInput): PostDiscoveryPrimary {
  if (input.researchableEntryIds.length > 0) {
    const direct = input.researchableEntryIds.length === 1;
    return {
      kind: "RESEARCH_NEXT",
      labelJa: direct ? POST_DISCOVERY_LABEL_JA.RESEARCH_NEXT : POST_DISCOVERY_LABEL_JA.RESEARCH_NEXT_CHOOSE,
      directResearchId: direct ? input.researchableEntryIds[0] : null,
    };
  }
  if (input.newMaterialAvailable) {
    return { kind: "SHOP_NEW_MATERIAL", labelJa: POST_DISCOVERY_LABEL_JA.SHOP_NEW_MATERIAL, directResearchId: null };
  }
  return { kind: "DEX", labelJa: POST_DISCOVERY_LABEL_JA.DEX, directResearchId: null };
}
