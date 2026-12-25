import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { IconText } from "./IconText";
import { UiIcon, type UiIconName } from "./UiIcon";

const NAMES: UiIconName[] = [
  "pizza",
  "star",
  "coin",
  "menu",
  "flag",
  "microscope",
  "receipt",
  "palette",
  "cart",
  "stopwatch",
  "moon",
  "home",
  "bell",
  "bag",
  "gear",
  "lock",
  "book",
  "notebook",
  "regulars",
  "search",
  "flame",
  "basket",
  "trophy",
  "bulb",
  "flask",
  "sparkle",
  "pan",
  "box",
  "warning",
  "target",
  "scissors",
  "shop",
  "chart",
  "check",
  "ruler",
  "retry",
  "smoke",
  "megaphone",
  "ban",
  "clock",
  "chef",
  "drop",
  "arrowLeft",
  "arrowRight",
  "soon",
  "medal1",
  "medal2",
  "medal3",
  "share",
  "truck",
  "checkbox",
  "gradCap",
  "cross",
  "starEmpty",
  "heart",
  "heartEmpty",
  "triangle",
  "arrowUp",
  "close",
  "circle",
  "undo",
  "chevronLeft",
  "chevronRight",
  "chevronDown",
  "disclosureRight",
  "tomato",
  "dough",
  "grid",
  "count",
  "newBadge",
  "pinch",
  "familyMeat",
  "familySeafood",
  "familyVegetable",
  "familyHerb",
  "familySpice",
  "familyFruit",
];

describe("UiIcon (#1134 pilot)", () => {
  it.each(NAMES)("%s renders a decorative inline SVG with no text", (name) => {
    const { container } = render(<UiIcon name={name} size="button" />);
    const box = container.querySelector(`[data-ui-icon=${name}]`)!;
    expect(box).toHaveAttribute("aria-hidden", "true");
    expect(box.querySelector("svg")).not.toBeNull();
    expect(box.querySelector("svg")!.getAttribute("focusable")).toBe("false");
    expect(box.textContent).toBe("");
  });

  it("uses a fixed box class per use (button / status)", () => {
    const { container } = render(
      <>
        <UiIcon name="star" size="button" />
        <UiIcon name="star" size="status" />
      </>,
    );
    expect(container.querySelector(".ui-icon--button")).not.toBeNull();
    expect(container.querySelector(".ui-icon--status")).not.toBeNull();
  });

  it("IconText renders ♥ as decorative heart UiIcon SVG without raw ♥", () => {
    const { container } = render(<IconText text="成功で +60 Pitz・評判 +1・♥ +3" size="text" />);
    const heart = container.querySelector('[data-ui-icon="heart"][aria-hidden="true"] svg');
    expect(heart).not.toBeNull();
    expect(container.textContent).not.toContain("♥");
    expect(container.textContent).toContain("成功で +60 Pitz・評判 +1・");
    expect(container.textContent).toContain("+3");
  });
});
