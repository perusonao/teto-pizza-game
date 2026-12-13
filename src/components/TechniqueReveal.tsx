import { TECHNIQUES, type TechniqueId } from "../data/techniques";
import { UiIcon } from "./UiIcon";
import { t } from "../i18n";

/**
 * Cooking Techniques 1.0 TQ-1D: the RESULT's technique stage (SSOT P5: ① Technique, then ② Recipe).
 * It names a technique only because the technique was just discovered from the finished pizza itself;
 * the caller passes the round's just-discovered ids, which are set only by REGISTER_TO_DEX (never from a
 * target) and only in a Free Cooking round. No ★ and no Pitz (OD-TQ-7).
 */
export function TechniqueReveal({ techniqueIds }: { techniqueIds: readonly TechniqueId[] | null }) {
  const techniques = TECHNIQUES.filter((t) => techniqueIds?.includes(t.id));
  if (techniques.length === 0) return null;
  return (
    <div className="technique-reveal" role="status" aria-live="polite" data-technique-reveal="">
      <p className="technique-reveal__stamp"><UiIcon name="pan" size="text" /> {t("commonUi.technique.discovered")}</p>
      {techniques.map((tech) => (
        <p key={tech.id} className="technique-reveal__name" data-technique-name="">
          {t("commonUi.technique.nameOpen")}{tech.nameJa}{t("commonUi.technique.nameClose")}
        </p>
      ))}
    </div>
  );
}
