import { t } from "../i18n";
/** Discovery 3.0 Notebook N1 copy: fixed strings, the same for every target and pool size. */

export const NOTEBOOK_COPY = {
  title: t("trialLog.title"),
  back: t("trialLog.back"),
  researchContext: t("trialLog.current"),
  empty: t("trialLog.empty"),
  emptyHint: t("trialLog.emptyHint"),
  order: t("trialLog.order"),
  sauce: t("trialLog.sauce"),
  toppings: t("trialLog.toppings"),
  diffTitle: t("trialLog.diff"),
  diffSauce: t("trialLog.sauce"),
  noToppings: t("trialLog.none"),
  sessionOnly: t("trialLog.transient"),
} as const;
