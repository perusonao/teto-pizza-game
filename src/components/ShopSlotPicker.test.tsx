import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ShopSlotPicker, type ShopSlotPickerProps } from "./ShopSlotPicker";

afterEach(cleanup);

const IDS = ["a", "b", "c"];

function renderPicker(props: Partial<ShopSlotPickerProps> = {}) {
  const onConfirm = vi.fn();
  const onClose = vi.fn();
  render(
    <ShopSlotPicker
      titleJa="メニューを選ぼう"
      scaleLabelJa="屋台"
      unitJa="品"
      slots={2}
      minSelected={1}
      items={IDS.map((id) => ({ id, nameJa: `ピザ${id}` }))}
      sorts={[{ id: "made", labelJa: "よく作った順", orderedIds: ["c", "a", "b"] }]}
      hintJa="あとからいつでも入れ替えられるよ"
      onConfirm={onConfirm}
      onClose={onClose}
      closeLabelJa="やめる"
      {...props}
    />,
  );
  return { onConfirm, onClose };
}

const card = (id: string) => document.querySelector<HTMLButtonElement>(`[data-slot-id="${id}"]`)!;
const confirmButton = () => screen.getByTestId("slot-picker-confirm") as HTMLButtonElement;

describe("ShopSlotPicker（§4.9）", () => {
  it("初回はおすすめの先頭から枠の数だけチェックし、決めるまで何も呼ばない（Q-9b）", () => {
    const { onConfirm } = renderPicker();
    expect(IDS.map((id) => card(id).getAttribute("aria-pressed"))).toEqual(["true", "false", "true"]);
    expect(onConfirm).not.toHaveBeenCalled();
    fireEvent.click(confirmButton());
    expect(onConfirm).toHaveBeenCalledWith(["c", "a"]);
  });

  it("超えた状態では決められず、はずす数を伝える", () => {
    renderPicker();
    fireEvent.click(card("b"));
    expect(confirmButton().disabled).toBe(true);
    expect(screen.getByText("あと1品はずしてね")).toBeTruthy();
  });

  it("最小の数に足りないと決められない", () => {
    renderPicker();
    fireEvent.click(card("a"));
    fireEvent.click(card("c"));
    expect(confirmButton().disabled).toBe(true);
    expect(screen.getByText("あと1品えらんでね")).toBeTruthy();
  });

  it("編集では保存済みの内容から始まり、閉じても決定は呼ばない", () => {
    const { onConfirm, onClose } = renderPicker({ initialIds: ["b"] });
    expect(IDS.map((id) => card(id).getAttribute("aria-pressed"))).toEqual(["false", "true", "false"]);
    fireEvent.click(screen.getByTestId("slot-picker-close"));
    expect(onClose).toHaveBeenCalled();
    expect(onConfirm).not.toHaveBeenCalled();
  });
});
