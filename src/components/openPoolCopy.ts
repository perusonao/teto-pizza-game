import { t } from "../i18n";
/** Discovery 3.0 IP-1: the OPEN_POOL next-action guidance. Fixed copy: it names no ingredient, family or recipe and
 *  reads nothing of the hidden pool (OD-IP1-1). The notebook is the header entry that is always there. (The 食材庫 line
 *  went with the pantry: the Cooking Tray now lists every owned ingredient.) */
export const OPEN_POOL_ACTIONS = {
  notebook: t("commonUi.openPool.notebook"),
} as const;

/** #353: the sheet shown with 2+ registered Research Entries and no Research Target. Fixed copy: it names no recipe, count,
 *  ingredient or fact; the player picks one of the Dex's anonymous Research cards. */
export const CHOOSE_RESEARCH_COPY = {
  title: t("commonUi.openPool.chooseTitle"),
  body: t("commonUi.openPool.chooseBody"),
  button: t("commonUi.openPool.chooseButton"),
} as const;
