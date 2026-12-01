/**
 * Dough Shaping 2.0: which DOUGH step a round gets. The shop model (the production default) gets the new press / spread / gather
 * step; the legacy model keeps the old radial 8-point stretch and the old square sheet untouched until Phase 5 removes legacy.
 * One switch, resolved once per page load like `SHOP_MODEL_ACTIVE` itself.
 */
import { SHOP_MODEL_ACTIVE } from "../progression/shopStatus";

export const DOUGH2_ACTIVE: boolean = SHOP_MODEL_ACTIVE;
