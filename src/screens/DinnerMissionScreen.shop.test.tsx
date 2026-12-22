import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { INGREDIENTS } from "../data/ingredients";
import { RECIPES } from "../data/recipes";
import { EMPTY_SHOP_PROGRESS, type ShopProgressState } from "../logic/progression/shopProgress";
import { dinnerMenuMembership } from "../state/dinnerProgression";
import type { DexEntry } from "../state/dex";
import { DinnerMissionScreen } from "./DinnerMissionScreen";

/** Issue #965: shop-mode Special Order locked screen -- separated condition rows, stage progress panel, and privacy. */

afterEach(cleanup);

const ALL_IDS = INGREDIENTS.map((i) => i.id);
const DM_A_IDS = ["margherita", "bismarck", "breakfast-pizza", "funghi"];
const DM_B_EXTRA_IDS = ["melanzane-pizza", "parmigiana-pizza"];

const dexOf = (ids: readonly string[]): DexEntry[] =>
  ids.map((recipeId) => ({ recipeId, discovered: true, bestScore: 80, bestStars: 4 as const, timesMade: 1 }));

function renderShopScreen(discovered: readonly string[], shop: ShopProgressState = EMPTY_SHOP_PROGRESS) {
  const dex = dexOf(discovered);
  const handlers = { onStart: vi.fn(), onBack: vi.fn(), onOpenShop: vi.fn() };
  const view = render(
    <DinnerMissionScreen
      dex={dex}
      shop={shop}
      isOnMenu={dinnerMenuMembership({ dex, shop })}
      ownedIngredientIds={ALL_IDS}
      inventory={{ egg: 5, bacon: 5, mushroom: 5, eggplant: 5, parmigiano: 5 }}
      durationFor={() => 360_000}
      minimumStarsFor={() => 3}
      {...handlers}
    />,
  );
  return { ...view, ...handlers };
}

function domStrings(container: HTMLElement): string {
  const parts: string[] = [container.textContent ?? ""];
  for (const el of container.querySelectorAll("*")) for (const a of el.attributes) parts.push(a.value);
  return parts.join("\n");
}

describe("DinnerMissionScreen (shop mode, Issue #965)", () => {
  it("separates 作るピザ and 解放条件 on locked cards, shows 見習い 1/12 progress, and leaks no undiscovered recipe", () => {
    const { container } = renderShopScreen(["margherita"], { ...EMPTY_SHOP_PROGRESS, reputation: 10 });

    const lockedCards = container.querySelectorAll(".dinner-mission-card--locked");
    expect(lockedCards).toHaveLength(2);
    expect(container.querySelectorAll(".dinner-mission-card--locked button")).toHaveLength(0);
    for (const card of lockedCards) {
      expect(within(card as HTMLElement).getByText("作るピザ")).toBeInTheDocument();
      expect(within(card as HTMLElement).getByText("ピザ 4 種類")).toBeInTheDocument();
      expect(within(card as HTMLElement).getByText("解放条件")).toBeInTheDocument();
      expect(within(card as HTMLElement).getByText("あと3品メニュー開発すると解放")).toBeInTheDocument();
      const missionProgress = within(card as HTMLElement).getByTestId("dinner-mission-progress");
      expect(missionProgress).toHaveTextContent("メニュー入り 1/4品");
      expect(missionProgress).toHaveTextContent("あと3品");
      expect(card.querySelectorAll(".dinner-mission-card__segment")).toHaveLength(4);
      expect(card.querySelectorAll(".dinner-mission-card__segment--done")).toHaveLength(1);
    }

    const panel = screen.getByTestId("dinner-locked-progress");
    expect(panel).toHaveTextContent("メニュー開発の進み具合");
    expect(panel).toHaveTextContent("1 / 12品");
    expect(panel).toHaveTextContent("見習いのメニュー");
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "1");
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuemax", "12");
    expect(screen.getByTestId("dinner-next-unlock-pill")).toHaveTextContent("あと3品で特別注文 1が解放");
    expect(screen.getByTestId("dinner-next-preview")).toHaveTextContent("次の解放：特別注文 1");
    expect(panel).toHaveTextContent("見習いメニュー完成まであと11品！頑張ろう！");

    const dom = domStrings(container);
    for (const r of RECIPES.filter((x) => x.id !== "margherita")) {
      expect(dom, r.id).not.toContain(r.nameJa);
      expect(dom, r.id).not.toContain(r.description);
      expect(dom, r.id).not.toMatch(new RegExp(`\\b${r.id}\\b`));
    }
  });

  it("matches real menu-membership unlock on brand-new save (empty dex) and granted menu recipes (Issue #982)", () => {
    const { container } = renderShopScreen([], { ...EMPTY_SHOP_PROGRESS, reputation: 0 });
    const lockedCards = container.querySelectorAll(".dinner-mission-card--locked");
    expect(lockedCards).toHaveLength(2);
    for (const card of lockedCards) {
      const missionProgress = within(card as HTMLElement).getByTestId("dinner-mission-progress");
      // Margherita is already on the starter shop menu even before cooking it once.
      expect(missionProgress).toHaveTextContent("メニュー入り 1/4品");
      expect(missionProgress).toHaveTextContent("あと3品");
    }

    cleanup();
    const granted = renderShopScreen(["bismarck"], {
      ...EMPTY_SHOP_PROGRESS,
      reputation: 0,
      grantedMenuRecipeIds: ["funghi"],
    });
    const cards = granted.container.querySelectorAll(".dinner-mission-card--locked");
    expect(within(cards[0] as HTMLElement).getByTestId("dinner-mission-progress")).toHaveTextContent("メニュー入り 3/4品");
    expect(within(cards[0] as HTMLElement).getByTestId("dinner-mission-progress")).toHaveTextContent("あと1品");
    expect(within(cards[1] as HTMLElement).getByTestId("dinner-mission-progress")).toHaveTextContent("メニュー入り 2/4品");
    expect(within(cards[1] as HTMLElement).getByTestId("dinner-mission-progress")).toHaveTextContent("あと2品");
  });

  it("shows 5/12 stage progress and distinct per-mission progress (特別注文 1: 3/4 あと1品, 特別注文 2: 2/4 あと2品)", () => {
    const { container } = renderShopScreen(["margherita", "funghi", "bismarck", "marinara", "pepperoni"], {
      ...EMPTY_SHOP_PROGRESS,
      reputation: 25,
    });

    const lockedCards = container.querySelectorAll(".dinner-mission-card--locked");
    expect(within(lockedCards[0] as HTMLElement).getByTestId("dinner-mission-progress")).toHaveTextContent("メニュー入り 3/4品");
    expect(within(lockedCards[0] as HTMLElement).getByTestId("dinner-mission-progress")).toHaveTextContent("あと1品");
    expect(lockedCards[0].querySelectorAll(".dinner-mission-card__segment--done")).toHaveLength(3);

    expect(within(lockedCards[1] as HTMLElement).getByTestId("dinner-mission-progress")).toHaveTextContent("メニュー入り 2/4品");
    expect(within(lockedCards[1] as HTMLElement).getByTestId("dinner-mission-progress")).toHaveTextContent("あと2品");
    expect(lockedCards[1].querySelectorAll(".dinner-mission-card__segment--done")).toHaveLength(2);

    const panel = screen.getByTestId("dinner-locked-progress");
    expect(panel).toHaveTextContent("5 / 12品");
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "5");
    expect(screen.getByTestId("dinner-next-unlock-pill")).toHaveTextContent("あと1品で特別注文 1が解放");
    expect(panel).toHaveTextContent("見習いメニュー完成まであと7品！頑張ろう！");
  });

  it("keeps unlocked card and Detail intact when 特別注文 1 is unlocked and previews 特別注文 2", () => {
    const { container } = renderShopScreen(DM_A_IDS, { ...EMPTY_SHOP_PROGRESS, reputation: 30 });

    const unlockedBtn = screen.getByRole("button", { name: /特別注文 1/ });
    expect(unlockedBtn).toHaveTextContent("マルゲリータ・ビスマルク・ブレックファストピザ・フンギ");
    expect(unlockedBtn).toHaveTextContent("くわしく見る");
    expect(unlockedBtn.textContent).not.toContain("→");
    expect(unlockedBtn.querySelector('.dinner-mission-card__cta [data-ui-icon="arrowRight"][aria-hidden="true"] svg')).not.toBeNull();

    const lockedCards = container.querySelectorAll(".dinner-mission-card--locked");
    expect(lockedCards).toHaveLength(1);
    expect(within(lockedCards[0] as HTMLElement).getByTestId("dinner-mission-progress")).toHaveTextContent("メニュー入り 2/4品");
    expect(within(lockedCards[0] as HTMLElement).getByTestId("dinner-mission-progress")).toHaveTextContent("あと2品");

    expect(screen.getByTestId("dinner-next-unlock-pill")).toHaveTextContent("あと2品で特別注文 2が解放");
    expect(screen.getByTestId("dinner-next-preview")).toHaveTextContent("次の解放：特別注文 2");

    const dom = domStrings(container);
    for (const id of DM_B_EXTRA_IDS) {
      const r = RECIPES.find((x) => x.id === id)!;
      expect(dom).not.toContain(r.nameJa);
      expect(dom).not.toContain(id);
    }

    fireEvent.click(unlockedBtn);
    expect(screen.getByText("この 4 種類を、時間内に全部作ろう！")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /スタート/ })).toBeEnabled();
  });

  it("hides the locked progress panel once all Special Orders are unlocked", () => {
    renderShopScreen([...DM_A_IDS, ...DM_B_EXTRA_IDS], { ...EMPTY_SHOP_PROGRESS, reputation: 35 });

    expect(screen.queryByTestId("dinner-locked-progress")).toBeNull();
    expect(screen.getByRole("button", { name: /特別注文 1/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /特別注文 2/ })).toBeInTheDocument();
  });

  it("excludes stage-closed 判明 recipes from the stage developed count, matching Home and Dex", () => {
    renderShopScreen(["margherita", "tonno-e-cipolla"], { ...EMPTY_SHOP_PROGRESS, reputation: 10 });
    expect(screen.getByTestId("dinner-locked-progress")).toHaveTextContent("1 / 12品");
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "1");
  });
});
