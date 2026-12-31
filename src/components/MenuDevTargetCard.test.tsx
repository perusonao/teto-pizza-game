import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MenuDevTargetCard, ResearchTargetPicker } from "./MenuDevTargetCard";
import type { MenuDevTargetView } from "../state/menuDevTargetView";

afterEach(cleanup);

const TARGET_VIEW: MenuDevTargetView = {
  status: {
    kind: "TARGET",
    recipeId: "funghi",
    targetLabelJa: "？？？ピザ（マッシュルーム）",
    chips: [
      { kind: "SHAPE", icon: "dough", labelJa: "生地：まる型" },
      { kind: "SAUCE", ingredientId: "tomato-sauce", labelJa: "ソース：トマトソース" },
      { kind: "INGREDIENT", ingredientId: "mushroom", labelJa: "マッシュルーム" },
    ],
    stockShortage: false,
  },
  researchPointBalance: 3,
  pickerOptions: [
    {
      recipeId: "funghi",
      labelJa: "？？？ピザ（マッシュルーム）",
      chips: [{ kind: "INGREDIENT", ingredientId: "mushroom", labelJa: "マッシュルーム" }],
      maskedDescription: "香り豊かなきのこのピザ。",
      selected: true,
    },
    {
      recipeId: "bismarck",
      labelJa: "？？？ピザ（たまご）",
      chips: [{ kind: "INGREDIENT", ingredientId: "egg", labelJa: "たまご" }],
      maskedDescription: "とろーりたまごがのったピザ。",
      selected: false,
    },
  ],
  requiresSelection: false,
  canChangeTarget: true,
};

describe("MenuDevTargetCard", () => {
  it("renders silhouette, anonymous target title, revealed condition chips, RP balance, and change button", () => {
    const onChangeTarget = vi.fn();
    const { container } = render(<MenuDevTargetCard view={TARGET_VIEW} onChangeTarget={onChangeTarget} />);
    const card = screen.getByTestId("dev-target-card");
    expect(card).toContainElement(screen.getByTestId("dev-target-title"));
    expect(screen.getByTestId("dev-target-title")).toHaveTextContent("開発中のレシピ：？？？ピザ（マッシュルーム）");
    expect(screen.getByTestId("dev-target-research-points")).toHaveTextContent("研究ポイント3");

    const strip = screen.getByTestId("shop-hint-strip");
    expect(strip).toHaveTextContent("生地：まる型");
    expect(strip).toHaveTextContent("ソース：トマトソース");
    expect(strip).toHaveTextContent("マッシュルーム");
    expect(strip).not.toHaveTextContent("？");

    // Anti-spoiler: recipe id / real name never appears in DOM
    expect(container.innerHTML).not.toContain("funghi");
    expect(container.textContent).not.toContain("フンギ");

    fireEvent.click(screen.getByTestId("dev-target-change-button"));
    expect(onChangeTarget).toHaveBeenCalledTimes(1);
  });

  it("Issue #1134: renders condition chip icons via dedicated UiIcon SVG without raw emojis", () => {
    const allIconChips = [
      { kind: "SHAPE" as const, icon: "dough" as const, labelJa: "生地：まる型" },
      { kind: "SAUCE" as const, icon: "ban" as const, labelJa: "ソース：なし" },
      { kind: "METHOD" as const, icon: "flame" as const, labelJa: "焼き方：ふつう生地" },
      { kind: "COUNT" as const, icon: "count" as const, labelJa: "ほか×2" },
    ];
    const viewWithAllChips: MenuDevTargetView = {
      ...TARGET_VIEW,
      status: {
        kind: "TARGET",
        recipeId: "funghi",
        targetLabelJa: "？？？ピザ（マッシュルーム）",
        chips: allIconChips,
        stockShortage: false,
      },
      pickerOptions: [
        {
          ...TARGET_VIEW.pickerOptions[0],
          chips: allIconChips,
        },
      ],
    };

    const { container: cardContainer } = render(<MenuDevTargetCard view={viewWithAllChips} />);
    const strip = screen.getByTestId("shop-hint-strip");
    for (const iconName of ["dough", "ban", "flame", "count"]) {
      const iconEl = strip.querySelector(`[data-ui-icon="${iconName}"]`);
      expect(iconEl).not.toBeNull();
      expect(iconEl).toHaveAttribute("aria-hidden", "true");
      expect(iconEl?.querySelector("svg")).not.toBeNull();
      expect(iconEl?.parentElement).toHaveAttribute("aria-hidden", "true");
    }
    for (const rawEmoji of ["\u{1FAD3}", "\u{1F6AB}", "\u{1F525}", "\u{1F522}"]) {
      expect(cardContainer.textContent).not.toContain(rawEmoji);
    }

    cleanup();
    const { container: pickerContainer } = render(
      <ResearchTargetPicker
        view={viewWithAllChips}
        mandatory={false}
        onSelectTarget={vi.fn()}
        onGoHome={vi.fn()}
        onClose={vi.fn()}
      />,
    );
    const picker = screen.getByTestId("research-target-picker");
    for (const iconName of ["dough", "ban", "flame", "count"]) {
      const iconEl = picker.querySelector(`[data-ui-icon="${iconName}"]`);
      expect(iconEl).not.toBeNull();
      expect(iconEl).toHaveAttribute("aria-hidden", "true");
      expect(iconEl?.querySelector("svg")).not.toBeNull();
    }
    for (const rawEmoji of ["\u{1FAD3}", "\u{1F6AB}", "\u{1F525}", "\u{1F522}"]) {
      expect(pickerContainer.textContent).not.toContain(rawEmoji);
    }
  });

  it("shows a calm hint prompt when no condition chips are revealed yet", () => {
    render(
      <MenuDevTargetCard
        view={{
          status: { kind: "TARGET", recipeId: "margherita", targetLabelJa: "？？？", chips: [], stockShortage: false },
          researchPointBalance: 0,
          pickerOptions: [],
          requiresSelection: false,
          canChangeTarget: false,
        }}
      />,
    );
    expect(screen.getByTestId("dev-target-title")).toHaveTextContent("開発中のレシピ：？？？");
    expect(screen.getByTestId("dev-target-empty-chips")).toHaveTextContent("ヒント");
    expect(screen.queryByTestId("shop-hint-strip")).toBeNull();
    expect(screen.queryByTestId("dev-target-change-button")).toBeNull();
  });
});

describe("ResearchTargetPicker", () => {
  it("mandatory mode blocks Escape/backdrop close, allows returning HOME or selecting a target", () => {
    const onSelect = vi.fn();
    const onGoHome = vi.fn();
    const onClose = vi.fn();
    const { container } = render(
      <ResearchTargetPicker
        view={{ ...TARGET_VIEW, status: { kind: "NEEDS_SELECTION" }, requiresSelection: true }}
        mandatory
        onSelectTarget={onSelect}
        onGoHome={onGoHome}
        onClose={onClose}
      />,
    );

    const dialog = screen.getByTestId("research-target-picker");
    expect(dialog).toHaveAttribute("data-mandatory", "true");
    fireEvent.keyDown(dialog, { key: "Escape" });
    fireEvent.click(container.querySelector(".research-picker__backdrop")!);
    expect(onClose).not.toHaveBeenCalled();

    // Anti-spoiler: no raw recipe ids in DOM
    expect(container.innerHTML).not.toContain("funghi");
    expect(container.innerHTML).not.toContain("bismarck");

    fireEvent.click(screen.getByRole("button", { name: "？？？ピザ（たまご）を研究する" }));
    expect(onSelect).toHaveBeenCalledWith("bismarck");

    fireEvent.click(screen.getByRole("button", { name: "ホームへ戻る" }));
    expect(onGoHome).toHaveBeenCalledTimes(1);
  });

  it("voluntary mode allows closing with 閉じる button or Escape", () => {
    const onClose = vi.fn();
    render(
      <ResearchTargetPicker
        view={TARGET_VIEW}
        mandatory={false}
        onSelectTarget={vi.fn()}
        onGoHome={vi.fn()}
        onClose={onClose}
      />,
    );
    const dialog = screen.getByTestId("research-target-picker");
    expect(dialog).toHaveTextContent("選択中");
    fireEvent.keyDown(dialog, { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole("button", { name: "閉じる" }));
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it("renders arrowRight UiIcon SVG on the develop CTA pill without raw →", () => {
    render(
      <ResearchTargetPicker
        view={TARGET_VIEW}
        mandatory={false}
        onSelectTarget={vi.fn()}
        onGoHome={vi.fn()}
        onClose={vi.fn()}
      />,
    );
    const developBtn = screen.getByRole("button", { name: "？？？ピザ（たまご）を研究する" });
    const developCta = developBtn.querySelector(".research-picker__cta")!;
    expect(developCta).toHaveTextContent("開発する");
    expect(developCta.textContent).not.toContain("→");
    expect(developCta.querySelector('[data-ui-icon="arrowRight"][aria-hidden="true"] svg')).not.toBeNull();

    const selectedBtn = screen.getByRole("button", { name: "？？？ピザ（マッシュルーム）を研究する" });
    const selectedCta = selectedBtn.querySelector(".research-picker__cta")!;
    expect(selectedCta).toHaveTextContent("続ける");
    expect(selectedCta.querySelector('[data-ui-icon="arrowRight"]')).toBeNull();
  });

  it("closes on window Escape even when focus is outside the dialog, respects defaultPrevented, and calls preventDefault (#1002)", () => {
    const onClose = vi.fn();
    render(
      <ResearchTargetPicker
        view={TARGET_VIEW}
        mandatory={false}
        onSelectTarget={vi.fn()}
        onGoHome={vi.fn()}
        onClose={onClose}
      />,
    );

    // Move focus outside the dialog (e.g., to document.body).
    (document.activeElement as HTMLElement | null)?.blur?.();

    const alreadyHandled = new KeyboardEvent("keydown", { key: "Escape", cancelable: true });
    alreadyHandled.preventDefault();
    window.dispatchEvent(alreadyHandled);
    expect(onClose).not.toHaveBeenCalled();

    const freshEscape = new KeyboardEvent("keydown", { key: "Escape", cancelable: true });
    window.dispatchEvent(freshEscape);
    expect(freshEscape.defaultPrevented).toBe(true);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("Issue #1433: renders stock-shortage candidates as disabled with 在庫不足 badge and focuses the first cookable option", () => {
    const onSelect = vi.fn();
    const viewWithShortage: MenuDevTargetView = {
      ...TARGET_VIEW,
      pickerOptions: [
        { ...TARGET_VIEW.pickerOptions[0], selected: false, stockShortage: true },
        { ...TARGET_VIEW.pickerOptions[1], selected: false, stockShortage: false },
      ],
    };
    render(
      <ResearchTargetPicker
        view={viewWithShortage}
        mandatory={false}
        onSelectTarget={onSelect}
        onGoHome={vi.fn()}
        onClose={vi.fn()}
      />,
    );

    const shortageBtn = screen.getByRole("button", { name: "？？？ピザ（マッシュルーム）（在庫不足）" });
    expect(shortageBtn).toBeDisabled();
    expect(shortageBtn).toHaveClass("research-picker__card--shortage");
    expect(screen.getByTestId("research-picker-shortage-badge")).toHaveTextContent("在庫不足");
    expect(shortageBtn.querySelector(".research-picker__cta")).toHaveTextContent("市場で補充");

    fireEvent.click(shortageBtn);
    expect(onSelect).not.toHaveBeenCalled();

    const cookableBtn = screen.getByRole("button", { name: "？？？ピザ（たまご）を研究する" });
    expect(cookableBtn).not.toBeDisabled();
    expect(document.activeElement).toBe(cookableBtn);
    fireEvent.click(cookableBtn);
    expect(onSelect).toHaveBeenCalledWith("bismarck");
  });
});

