import { activeProgressionModel, type MenuInputs } from "../logic/progression/progressionModel";
import type { DinnerMenuMembership } from "../mission/dinner/dinnerMission";

/** Keep Dinner on the same menu as the rest of the shop, including Phase 3b's stage rule. */
export function dinnerMenuMembership(state: MenuInputs): DinnerMenuMembership {
  const progression = activeProgressionModel();
  return (recipeId) => progression.isOnMenu(recipeId, state);
}
