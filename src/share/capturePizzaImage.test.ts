// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { buildCaptureSvg, cloneForCapture, inlineStyleText, pizzaCropRect, unionRect } from "./capturePizzaImage";

describe("pizza crop", () => {
  it("is the parts' union made square and padded, in stage coordinates", () => {
    const stage = { x: 10, y: 100, width: 390, height: 400 };
    const dough = { x: 60, y: 150, width: 300, height: 280 };
    const crop = pizzaCropRect(stage, [dough], 0.05)!;
    expect(crop.width).toBeCloseTo(330);
    expect(crop.height).toBeCloseTo(330);
    // centred on the dough's centre (210, 290) -> stage coordinates (200, 190)
    expect(crop.x + crop.width / 2).toBeCloseTo(200);
    expect(crop.y + crop.height / 2).toBeCloseTo(190);
  });

  it("covers the post-bake layer too, and nothing when there is no pizza", () => {
    expect(unionRect([{ x: 0, y: 0, width: 10, height: 10 }, { x: 5, y: -5, width: 10, height: 10 }])).toEqual({ x: 0, y: -5, width: 15, height: 15 });
    expect(pizzaCropRect({ x: 0, y: 0, width: 1, height: 1 }, [{ x: 0, y: 0, width: 0, height: 0 }])).toBeNull();
  });
});

describe("inline style", () => {
  it("copies every computed property but custom properties, animations and transitions, and freezes motion", () => {
    const props = ["color", "--piece-rotation", "animation-name", "transition-duration", "opacity", "transform"];
    const values: Record<string, string> = { color: "rgb(1, 2, 3)", "--piece-rotation": "4deg", opacity: "0.5", transform: "matrix(1, 0, 0, 1, 2, 3)" };
    const style = Object.assign([...props], {
      getPropertyValue: (n: string) => values[n] ?? "x",
      getPropertyPriority: () => "",
    }) as unknown as Parameters<typeof inlineStyleText>[0];
    expect(inlineStyleText(style)).toBe("color:rgb(1, 2, 3);opacity:0.5;transform:matrix(1, 0, 0, 1, 2, 3);animation:none;transition:none;");
  });
});

describe("cloneForCapture", () => {
  it("keeps the pizza, drops the parts that are not the pizza, and lists images to inline", () => {
    document.body.innerHTML = `
      <div class="pizza-stage">
        <ul class="sr-only"><li>トマトソース ×1</li></ul>
        <div class="pizza-dough"><span class="topping">🍅</span><img src="/basil.png" srcset="x 2x"><svg class="pizza-paint-trail"></svg></div>
        <div class="pizza-stage__sauce-gauge">gauge</div>
        <p class="pizza-stage__interaction-hint">hint</p>
      </div>`;
    const root = document.querySelector(".pizza-stage")!;
    const { clone, images } = cloneForCapture(root);
    expect(clone.querySelector(".sr-only")).toBeNull();
    expect(clone.querySelector(".pizza-stage__sauce-gauge")).toBeNull();
    expect(clone.querySelector(".pizza-stage__interaction-hint")).toBeNull();
    expect(clone.querySelector(".pizza-paint-trail")).toBeNull();
    expect(clone.querySelector(".topping")?.textContent).toBe("🍅");
    expect(images).toHaveLength(1);
    expect(images[0].hasAttribute("srcset")).toBe(false);
    expect(clone.querySelector(".topping")?.getAttribute("style")).toContain("animation:none;");
    // the page itself is untouched
    expect(root.querySelector(".sr-only")).not.toBeNull();
  });

  it("drops a canvas it cannot read rather than leaving an empty box", () => {
    document.body.innerHTML = `<div class="pizza-stage"><div class="pizza-dough"><canvas width="0" height="0"></canvas></div></div>`;
    const { clone } = cloneForCapture(document.querySelector(".pizza-stage")!);
    expect(clone.querySelector("canvas")).toBeNull();
    expect(clone.querySelector("img")).toBeNull();
  });
});

describe("buildCaptureSvg", () => {
  it("sizes the SVG to the crop times the scale and scales the content to match", () => {
    const svg = buildCaptureSvg("<div></div>", { x: -12, y: 4, width: 200, height: 200 }, 4.3);
    expect(svg).toMatch(/^<svg xmlns="http:\/\/www.w3.org\/2000\/svg" width="860" height="860" viewBox="0 0 860 860">/);
    expect(svg).toContain('<foreignObject x="0" y="0" width="860" height="860">');
    expect(svg).toContain("width:200px;height:200px;transform:scale(4.3)");
  });
});
