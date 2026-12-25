import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { FAMILY_DISPLAY } from "../data/familyDisplay";
import { INGREDIENTS } from "../data/ingredients";
import { ingredientAttributeFamily } from "../data/ingredientTaxonomy";
import { FamilyTag } from "./FamilyTag";

afterEach(cleanup);

describe("FamilyTag (#1134: class mark is a UiIcon SVG, not an emoji)", () => {
  it("draws one decorative SVG and the family label for every classified topping, with no emoji text", () => {
    const seen = new Set<string>();
    for (const ingredient of INGREDIENTS) {
      const family = ingredientAttributeFamily(ingredient.id);
      if (!family) continue;
      seen.add(family);
      const { container, unmount } = render(<FamilyTag ingredientId={ingredient.id} />);
      const mark = container.querySelector('.family-tag__symbol[aria-hidden="true"] [data-ui-icon] svg');
      expect(mark, ingredient.id).not.toBeNull();
      expect(container.textContent, ingredient.id).toBe(FAMILY_DISPLAY[family].labelJa);
      unmount();
    }
    expect([...seen].sort()).toEqual(Object.keys(FAMILY_DISPLAY).sort());
  });

  it("gives each family its own mark", () => {
    const icons = new Map<string, string>();
    for (const ingredient of INGREDIENTS) {
      const family = ingredientAttributeFamily(ingredient.id);
      if (!family || icons.has(family)) continue;
      const { container, unmount } = render(<FamilyTag ingredientId={ingredient.id} />);
      icons.set(family, container.querySelector("[data-ui-icon]")!.getAttribute("data-ui-icon")!);
      unmount();
    }
    expect(new Set(icons.values()).size).toBe(icons.size);
  });
});
