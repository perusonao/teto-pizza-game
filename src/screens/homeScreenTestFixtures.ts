import { shopReputationStatus } from "../logic/progression/shopStatus";
import { EMPTY_SHOP_PROGRESS } from "../logic/progression/shopProgress";

/** Test fixture: the HOME status card's required props for a fresh shop save (reputation 0, no research points). */
export const FRESH_HOME_SHOP_PROPS = {
  shopStatus: shopReputationStatus(EMPTY_SHOP_PROGRESS),
  researchPointBalance: 0,
} as const;
