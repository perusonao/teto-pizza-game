import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MenuDevTargetCard, ResearchTargetPicker } from "./MenuDevTargetCard";
import { HintSheet } from "./HintSheet";
import { menuDevTargetView } from "../state/menuDevTargetView";
import { shopPoolState } from "../state/testSupport/shopResearch";

describe("Issue #1444 (1): Menu development next-step guidance & market/home CTA", () => {
  it("STAGE_LOCKED computes concrete next-rank conditions instead of generic lock-only text", () => {
    const base = shopPoolState(0, 0);
    const view = menuDevTargetView({ ...base, freeCook: true });
    expect(view).not.toBeNull();
    expect(view!.status).toEqual({ kind: "EMPTY", emptyKind: "STAGE_LOCKED" });
    expect(view!.nextStep?.hintJa).toBeTruthy();
    expect(view!.nextStep?.hintJa).toMatch(/評判あと|条件|昇格/);
    expect(["HOME", "PROMOTE"]).toContain(view!.nextStep?.action);
  });

  it("MenuDevTargetCard renders concrete STAGE_LOCKED next-step hint and Home action button", () => {
    const base = shopPoolState(0, 0);
    const view = menuDevTargetView({ ...base, freeCook: true })!;
    const onGoHome = vi.fn();

    render(<MenuDevTargetCard view={view} onGoHome={onGoHome} />);
    expect(screen.getByTestId("dev-target-empty-status").textContent).toMatch(/評判あと|条件|昇格/);
    const actionBtn = screen.getByTestId("dev-target-next-action-button");
    fireEvent.click(actionBtn);
    expect(onGoHome).toHaveBeenCalledTimes(1);
  });

  it("MenuDevTargetCard renders 市場へ行く CTA when REFILL / SHOP_NEW and invokes onOpenShop", () => {
    const onOpenShop = vi.fn();
    render(
      <MenuDevTargetCard
        view={{
          status: { kind: "EMPTY", emptyKind: "REFILL" },
          researchPointBalance: 3,
          pickerOptions: [],
          requiresSelection: false,
          canChangeTarget: false,
          nextStep: { hintJa: null, action: "SHOP" },
        }}
        onOpenShop={onOpenShop}
      />,
    );
    const marketBtn = screen.getByTestId("dev-target-market-button");
    expect(marketBtn.textContent).toContain("市場へ行く");
    fireEvent.click(marketBtn);
    expect(onOpenShop).toHaveBeenCalledTimes(1);
  });

  it("ResearchTargetPicker renders clickable 市場へ行く button when an option has stockShortage", () => {
    const onOpenShop = vi.fn();
    render(
      <ResearchTargetPicker
        view={{
          status: { kind: "NEEDS_SELECTION" },
          researchPointBalance: 2,
          pickerOptions: [
            {
              recipeId: "funghi",
              labelJa: "？？？ピザ（マッシュルーム）",
              chips: [],
              maskedDescription: null,
              selected: false,
              stockShortage: true,
            },
          ],
          requiresSelection: false,
          canChangeTarget: false,
        }}
        mandatory={false}
        onSelectTarget={() => {}}
        onGoHome={() => {}}
        onOpenShop={onOpenShop}
        onClose={() => {}}
      />,
    );
    const marketBtn = screen.getByTestId("research-picker-market-button");
    fireEvent.click(marketBtn);
    expect(onOpenShop).toHaveBeenCalledTimes(1);
  });

  it("HintSheet displays stageLockedDetailJa on STAGE_LOCKED and 市場へ行く button on REFILL", () => {
    const onOpenShop = vi.fn();
    const onClose = vi.fn();
    const { rerender } = render(
      <HintSheet
        view={{ kind: "STAGE_LOCKED" }}
        shopHint={{ board: null }}
        stageLockedDetailJa="🔒 「一人前」条件：評判あと15・キーピザ1/3"
        onClose={onClose}
      />,
    );
    expect(screen.getByTestId("hint-sheet-stage-locked-detail").textContent).toContain("一人前");

    rerender(
      <HintSheet
        view={{ kind: "REFILL" }}
        shopHint={{ board: null }}
        onOpenShop={onOpenShop}
        onClose={onClose}
      />,
    );
    fireEvent.click(screen.getByTestId("hint-sheet-market-button"));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onOpenShop).toHaveBeenCalledTimes(1);
  });
});
