import { INGREDIENTS } from "./ingredients";
import type { OrderBoardInputs } from "../state/orderBoard";

export const ALL_INGREDIENT_IDS_FOR_TEST = INGREDIENTS.map((i) => i.id);
/** Everything owned and stocked, so a card prints each material's full `need`. */
export const STOCKED: OrderBoardInputs = {
  dex: {} as OrderBoardInputs["dex"],
  ownedIngredientIds: ALL_INGREDIENT_IDS_FOR_TEST,
  unlockedForShopIngredientIds: ALL_INGREDIENT_IDS_FOR_TEST,
  inventory: Object.fromEntries(ALL_INGREDIENT_IDS_FOR_TEST.map((id) => [id, 99])),
  pitzBalance: 99999,
};
