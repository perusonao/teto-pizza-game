import { ingredientFamilyDisplay } from "../data/familyDisplay";
import type { AttributeFamilyId } from "../data/ingredientTaxonomy";
import { UiIcon, type UiIconName } from "./UiIcon";

/** Issue #1134: the card draws the class mark as a dedicated SVG instead of the OS emoji. `FAMILY_DISPLAY.symbol`
 *  stays the text authority for the places that still print it (Research board, Hint ladder lines). */
const FAMILY_ICON: Readonly<Record<AttributeFamilyId, UiIconName>> = {
  meat: "familyMeat",
  seafood: "familySeafood",
  vegetable: "familyVegetable",
  herb: "familyHerb",
  spice: "familySpice",
  fruit: "familyFruit",
  other: "sparkle",
};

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
        <UiIcon name={FAMILY_ICON[family.id]} size="text" />
      </span>
      <span className="family-tag__label">{family.labelJa}</span>
    </span>
  );
}
