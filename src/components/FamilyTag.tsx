import { ingredientFamilyDisplay, type IngredientFamilyDisplay } from "../data/familyDisplay";
import { UiIcon, type UiIconName } from "./UiIcon";

/** Issue #1134: the class mark is a dedicated SVG instead of the OS emoji. `FAMILY_DISPLAY.symbol` is unchanged data
 *  (still carried by the Hint 5.0 view model, which no screen renders). */
const FAMILY_ICON: Readonly<Record<IngredientFamilyDisplay["id"], UiIconName>> = {
  meat: "familyMeat",
  seafood: "familySeafood",
  vegetable: "familyVegetable",
  herb: "familyHerb",
  spice: "familySpice",
  fruit: "familyFruit",
  other: "sparkle",
};

/** The decorative class mark alone (card line and Research Board chip). */
export function FamilyMark({ familyId }: { familyId: IngredientFamilyDisplay["id"] }) {
  return <UiIcon name={FAMILY_ICON[familyId]} size="text" />;
}

/**
 * The family line on a 具材 card (Market row / Inventory card / Shop item): the class mark (SVG) + the family label
 * from the `familyDisplay` authority (the same label Hint 5.0 shows). Always shown for a topping that has a
 * family, whatever filter is active (OD-3). A sauce, a cheese, an unclassified topping or an unknown id renders
 * nothing (`ingredientFamilyDisplay` is null). The mark is decorative (`aria-hidden`); the label is read.
 */
export function FamilyTag({ ingredientId, className }: { ingredientId: string; className?: string }) {
  const family = ingredientFamilyDisplay(ingredientId);
  if (!family) return null;
  return (
    <span className={`family-tag${className ? ` ${className}` : ""}`} data-family={family.id}>
      <span className="family-tag__symbol" aria-hidden="true">
        <FamilyMark familyId={family.id} />
      </span>
      <span className="family-tag__label">{family.labelJa}</span>
    </span>
  );
}
