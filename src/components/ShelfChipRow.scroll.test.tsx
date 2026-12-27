import { cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ShelfChipRow, type ShelfChipOption } from "./ShelfChipRow";

/**
 * Issue #554: the non-compact rows (Pantry / Inventory / Shop) keep the active chip inside their own scrollport.
 * In the real layout the row is not the chips' offsetParent, so `offsetLeft` also carries the row's own left
 * position (16px in the Shop). jsdom has no layout, so that geometry is stubbed here: 8 chips of 54px on a 60px
 * pitch in a 150px row that sits 16px from its offsetParent.
 */
const ROW_LEFT = 16;
const ROW_WIDTH = 150;
const OPTIONS: ShelfChipOption[] = Array.from({ length: 8 }, (_, i) => ({ id: `f${i}`, label: `chip${i}` }));
const scrollLefts = new WeakMap<Element, number>();
const isRow = (el: Element) => el.classList.contains("shelf-chips");
const indexOf = (el: Element) => Array.prototype.indexOf.call(el.parentElement?.children ?? [], el) as number;

beforeEach(() => {
  const define = (name: string, descriptor: PropertyDescriptor) =>
    Object.defineProperty(HTMLElement.prototype, name, { configurable: true, ...descriptor });
  define("getBoundingClientRect", {
    value(this: HTMLElement) {
      const row = isRow(this);
      const left = row ? ROW_LEFT : ROW_LEFT + indexOf(this) * 60 - (scrollLefts.get(this.parentElement!) ?? 0);
      const width = row ? ROW_WIDTH : 54;
      return { left, top: 0, width, height: 44, right: left + width, bottom: 44, x: left, y: 0, toJSON: () => ({}) };
    },
  });
  define("offsetLeft", { get(this: HTMLElement) { return ROW_LEFT + indexOf(this) * 60; } });
  define("offsetWidth", { get() { return 54; } });
  define("clientWidth", { get(this: HTMLElement) { return isRow(this) ? ROW_WIDTH : 0; } });
  define("scrollLeft", {
    get(this: HTMLElement) { return scrollLefts.get(this) ?? 0; },
    set(this: HTMLElement, v: number) { scrollLefts.set(this, v); },
  });
});

afterEach(() => {
  cleanup();
  for (const k of ["getBoundingClientRect", "offsetLeft", "offsetWidth", "clientWidth", "scrollLeft"]) {
    delete (HTMLElement.prototype as unknown as Record<string, unknown>)[k];
  }
});

function select(from: string, to: string, scrollLeft: number): number {
  const props = { options: OPTIONS, onChange: vi.fn(), ariaLabel: "分類", dataAttr: "data-shelf" as const };
  const view = render(<ShelfChipRow {...props} active={from} />);
  const row = view.getByRole("group", { name: "分類" });
  row.scrollLeft = scrollLeft;
  view.rerender(<ShelfChipRow {...props} active={to} />);
  return row.scrollLeft;
}

describe("ShelfChipRow: keeping the active chip in view (non-compact)", () => {
  it("brings a chip that is partly hidden on the left fully into view", () => {
    // chip2 starts at 120 in scroll coordinates; 10px of it are hidden.
    expect(select("f0", "f2", 130)).toBe(120);
  });

  it("aligns a chip that is off to the left with the row's edge", () => {
    expect(select("f5", "f1", 300)).toBe(60);
  });

  it("scrolls just far enough for a chip off to the right", () => {
    // chip4 spans 240..294 in a 150px row.
    expect(select("f0", "f4", 0)).toBe(144);
  });

  it("leaves a fully visible chip where it is", () => {
    expect(select("f0", "f2", 100)).toBe(100);
  });
});
