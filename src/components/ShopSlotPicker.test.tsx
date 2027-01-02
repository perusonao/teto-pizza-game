import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SHOP_SCALES } from "../logic/progression/shopScale";
import { EMPTY_DEX } from "../state/dex";
import { ShopSlotPicker, type ShopSlotPickerProps } from "./ShopSlotPicker";
import { MenuSlotScreen, SupplySlotScreen } from "./ShopSlotScreens";

afterEach(cleanup);

const IDS = ["a", "b", "c"];
const STRAY_EMOJI = /\p{Extended_Pictographic}/u;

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
    expect(card("a").querySelector('[data-ui-icon="check"]')).not.toBeNull();
    expect(card("b").querySelector('[data-ui-icon="check"]')).toBeNull();
    expect(card("c").querySelector('[data-ui-icon="check"]')).not.toBeNull();
    expect(onConfirm).not.toHaveBeenCalled();
    expect(screen.queryByTestId("slot-picker-intro")).toBeNull();
    expect(confirmButton().textContent).toBe("この内容で決める");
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

  it("Issue #1221: SupplySlotScreen は初回のみ市場への案内と「この内容で市場へ」を表示し、編集時は従来どおり", () => {
    const scale = SHOP_SCALES[0];
    const baseView = {
      kind: "supply" as const,
      scale,
      slots: 10,
      candidateIds: ["egg", "bacon"],
      selectedIds: ["egg"],
    };

    const { rerender } = render(
      <SupplySlotScreen
        view={{ ...baseView, needsSelection: true }}
        dex={EMPTY_DEX}
        menuIds={["margherita"]}
        inventory={{ egg: 10, bacon: 10 }}
        onConfirm={vi.fn()}
        onClose={vi.fn()}
      />,
    );

    const intro = screen.getByTestId("slot-picker-intro");
    expect(intro.textContent).toContain("市場を開く前に");
    expect(intro.textContent).toContain("10種まで");
    expect(intro.textContent).toContain("決めると市場に入れるよ");
    expect(intro.textContent).not.toMatch(STRAY_EMOJI);
    expect(intro.querySelector('[data-ui-icon="cart"]')).not.toBeNull();

    expect(confirmButton().textContent).toBe("この内容で市場へ");
    expect(confirmButton().querySelector('[data-ui-icon="cart"]')).not.toBeNull();

    rerender(
      <SupplySlotScreen
        view={{ ...baseView, needsSelection: false }}
        dex={EMPTY_DEX}
        menuIds={["margherita"]}
        inventory={{ egg: 10, bacon: 10 }}
        onConfirm={vi.fn()}
        onClose={vi.fn()}
      />,
    );

    expect(screen.queryByTestId("slot-picker-intro")).toBeNull();
    expect(confirmButton().textContent).toBe("この内容で決める");
    expect(confirmButton().querySelector("[data-ui-icon]")).toBeNull();
  });

  it("Issue #1221: MenuSlotScreen も初回のみ注文ボードへの案内と「この内容で注文ボードへ」を表示し、編集時は従来どおり", () => {
    const scale = SHOP_SCALES[0];
    const baseView = {
      kind: "menu" as const,
      scale,
      slots: 8,
      candidateIds: ["margherita", "marinara"],
      selectedIds: ["margherita"],
    };

    const { rerender } = render(
      <MenuSlotScreen
        view={{ ...baseView, needsSelection: true }}
        dex={EMPTY_DEX}
        onConfirm={vi.fn()}
        onClose={vi.fn()}
      />,
    );

    const intro = screen.getByTestId("slot-picker-intro");
    expect(intro.textContent).toContain("注文を受ける前に");
    expect(intro.textContent).toContain("8品まで");
    expect(intro.textContent).toContain("注文ボードが開くよ");
    expect(intro.textContent).not.toMatch(STRAY_EMOJI);
    expect(intro.querySelector('[data-ui-icon="receipt"]')).not.toBeNull();

    expect(confirmButton().textContent).toBe("この内容で注文ボードへ");
    expect(confirmButton().querySelector('[data-ui-icon="receipt"]')).not.toBeNull();

    rerender(
      <MenuSlotScreen
        view={{ ...baseView, needsSelection: false }}
        dex={EMPTY_DEX}
        onConfirm={vi.fn()}
        onClose={vi.fn()}
      />,
    );

    expect(screen.queryByTestId("slot-picker-intro")).toBeNull();
    expect(confirmButton().textContent).toBe("この内容で決める");
    expect(confirmButton().querySelector("[data-ui-icon]")).toBeNull();
  });

  it("Issue #1458: SupplySlotScreen displays current stock per ingredient and supports sorting by low stock", () => {
    const scale = SHOP_SCALES[0];
    render(
      <SupplySlotScreen
        view={{
          kind: "supply",
          scale,
          slots: 2,
          candidateIds: ["egg", "bacon", "squid"],
          selectedIds: ["egg", "bacon"],
          needsSelection: false,
        }}
        dex={EMPTY_DEX}
        menuIds={["bismarck"]}
        inventory={{ egg: 12, bacon: 3, squid: 0 }}
        onConfirm={vi.fn()}
        onClose={vi.fn()}
      />,
    );

    expect(card("egg").textContent).toContain("在庫 12・メニュー1品");
    expect(card("bacon").textContent).toContain("在庫 3");
    expect(card("squid").textContent).toContain("在庫 0");

    fireEvent.change(screen.getByTestId("slot-picker-sort"), { target: { value: "lowStock" } });
    const orderedIds = [...document.querySelectorAll<HTMLButtonElement>("[data-slot-id]")].map(
      (el) => el.dataset.slotId,
    );
    expect(orderedIds).toEqual(["squid", "bacon", "egg"]);
  });
});
