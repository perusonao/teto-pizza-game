import type { DescriptionRewardNotice } from "../logic/descriptionRewardGrant";
import { t } from "../i18n";

/**
 * Issue #945 (Owner Q7): the one result line for a description reward. It never names the recipe (an undiscovered recipe's own name
 * stays hidden); the full text is read in the Dex. An empty pool paid research points instead (Q6).
 */
export function DescriptionRewardLine({ notice }: { notice: DescriptionRewardNotice | null | undefined }) {
  if (!notice) return null;
  return (
    <p className="result-description-reward" data-testid="result-description-reward" role="status">
      {notice.kind === "description"
        ? t("result.descriptionReward.description")
        : t("result.descriptionReward.points", { points: notice.points })}
    </p>
  );
}
