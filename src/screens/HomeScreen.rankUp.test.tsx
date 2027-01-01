import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { HomeScreen } from "./HomeScreen";
import { EMPTY_DEX } from "../state/dex";
import { FRESH_HOME_SHOP_PROPS } from "./homeScreenTestFixtures";
import { shopReputationStatus } from "../logic/progression/shopStatus";
import { rankUpStatus } from "../logic/progression/rankUpConditions";
import { MENU_CATALOG } from "../data/menuCatalog";
import { DEFAULT_SHOP_GROWTH_SAVE } from "../state/save/shopGrowthSave";
import { homeRankUpView, type HomeRankUpView } from "../state/rankUpView";
import { EMPTY_SHOP_PROGRESS } from "../logic/progression/shopProgress";

afterEach(cleanup);

/** #1002 PR-C (design §6.1): HOME's rank part while the promotion is active, and unchanged without the prop (N-5). */

const kinds = (n: number) => MENU_CATALOG.slice(0, n).map((e) => e.recipeId as string);

function viewFor(reputation: number, pitz: number, served: number, dinner: string[]): HomeRankUpView {
  const growth = { ...DEFAULT_SHOP_GROWTH_SAVE, rank: 3, servedOrderRecipeIds: kinds(served) };
  const status = rankUpStatus({ growth, reputation, pitzBalance: pitz, isKeyPizzaOnMenu: () => true, dinnerClearedMissionIds: dinner, regularMilestoneLevels: null });
  return homeRankUpView(status, 3, reputation, pitz);
}

function renderHome(reputation: number, rankUp?: HomeRankUpView | "NEWER_VERSION", onRankUp = vi.fn()) {
  render(
    <HomeScreen
      {...FRESH_HOME_SHOP_PROPS}
      shopStatus={shopReputationStatus({ ...EMPTY_SHOP_PROGRESS, reputation })}
      pitzBalance={650}
      dex={EMPTY_DEX}
      onTakeOrder={vi.fn()}
      onStartLunchRush={vi.fn()}
      onOpenDex={vi.fn()}
      onOpenShop={vi.fn()}
      onOpenSettings={vi.fn()}
      rankUp={rankUp}
      onRankUp={onRankUp}
    />,
  );
  return onRankUp;
}

describe("HomeScreen rank-up card", () => {
  it("without the prop: the countdown line as before (badge from the reputation)", () => {
    renderHome(120);
    expect(screen.getByTestId("home-rank-next")).toHaveTextContent("次のランクまで");
    expect(screen.getByTestId("home-rank-badge")).toHaveTextContent("職人（人気店）");
    expect(screen.queryByTestId("home-rank-up")).toBeNull();
  });

  it("the badge and the shop picture follow the saved rank, not the reputation", () => {
    renderHome(120, viewFor(120, 650, 9, []));
    expect(screen.getByTestId("home-rank-badge")).toHaveTextContent("一人前（小さな店）");
    expect(screen.getByTestId("home-rank-badge")).toHaveAttribute("data-shop-rank", "3");
    expect(screen.queryByTestId("home-rank-next")).toBeNull();
  });

  it("the bar (full with check icon once reached) and the unmet rows only", () => {
    renderHome(120, viewFor(120, 650, 9, []));
    expect(screen.getByTestId("home-rank-up")).toHaveTextContent("次は 職人（人気店）");
    const rep = screen.getByTestId("home-rank-up-reputation");
    expect(rep).toHaveTextContent("評判達成");
    expect(rep.textContent).not.toContain("120/110");
    expect(rep.querySelector('[data-ui-icon="check"]')).not.toBeNull();
    expect(screen.getByLabelText("達成")).toBeInTheDocument();
    const rows = screen.getAllByRole("listitem").filter((li) => li.hasAttribute("data-rank-up-row"));
    expect(rows.map((r) => r.getAttribute("data-rank-up-row"))).toEqual(["DINNER", "SERVED_KINDS"]);
    expect(rows[1]).toHaveTextContent("提供したピザの種類9/10 種");
    const bar = screen.getByRole("progressbar");
    expect(Number(bar.getAttribute("aria-valuenow"))).toBeLessThan(100);
    expect(bar).not.toHaveClass("home-rank-up__track--met");
    expect(screen.queryByTestId("home-rank-up-button")).toBeNull();
  });

  it("unmet reputation bar shows remaining count to next title instead of denominator fraction", () => {
    renderHome(90, viewFor(90, 650, 9, []));
    const rep = screen.getByTestId("home-rank-up-reputation");
    expect(rep).toHaveTextContent("あと 20");
    expect(rep.textContent).not.toContain("90/110");
    expect(rep.querySelector('[data-ui-icon="check"]')).toBeNull();
  });

  it("high reputation well above next rank floor (e.g. 2460 vs 340) shows 評判達成 instead of 2460/340", () => {
    const growth = { ...DEFAULT_SHOP_GROWTH_SAVE, rank: 5, servedOrderRecipeIds: kinds(5) };
    const status = rankUpStatus({ growth, reputation: 2460, pitzBalance: 1500, isKeyPizzaOnMenu: () => false, dinnerClearedMissionIds: [], regularMilestoneLevels: null });
    renderHome(2460, homeRankUpView(status, 5, 2460, 1500));
    const rep = screen.getByTestId("home-rank-up-reputation");
    expect(rep).toHaveTextContent("評判達成");
    expect(rep.textContent).not.toContain("2460/340");
    expect(rep.querySelector('[data-ui-icon="check"]')).not.toBeNull();
  });

  it("all met but Pitz short: the button is disabled with 「あと N Pitz」", () => {
    const onRankUp = renderHome(120, viewFor(120, 650, 10, ["dm-a"]));
    const button = screen.getByTestId("home-rank-up-button");
    expect(button).toHaveTextContent("職人に昇格する（拡張費 800 Pitz）");
    expect(button).toBeDisabled();
    expect(screen.getByTestId("home-rank-up-short")).toHaveTextContent("拡張費 800 Pitz（あと 150 Pitz）");
    fireEvent.click(button);
    expect(onRankUp).not.toHaveBeenCalled();
  });

  it("all met and affordable: the button opens the confirm", () => {
    const onRankUp = renderHome(120, viewFor(120, 900, 10, ["dm-a"]));
    fireEvent.click(screen.getByTestId("home-rank-up-button"));
    expect(onRankUp).toHaveBeenCalledTimes(1);
  });

  it("a newer build's save: one line, no checklist", () => {
    renderHome(120, "NEWER_VERSION");
    expect(screen.getByTestId("home-rank-up-newer")).toHaveTextContent("新しいバージョンで保存されたデータです");
    expect(screen.queryByTestId("home-rank-up")).toBeNull();
  });
});

describe("HomeScreen rank-up card without the full game (本編購入 1.0 PR-4)", () => {
  function renderLocked(view: HomeRankUpView, needsPurchase: boolean) {
    const onRankUp = vi.fn();
    const onOpenPurchase = vi.fn();
    render(
      <HomeScreen
        {...FRESH_HOME_SHOP_PROPS}
        shopStatus={shopReputationStatus({ ...EMPTY_SHOP_PROGRESS, reputation: 120 })}
        pitzBalance={900}
        dex={EMPTY_DEX}
        onTakeOrder={vi.fn()}
        onStartLunchRush={vi.fn()}
        onOpenDex={vi.fn()}
        onOpenShop={vi.fn()}
        onOpenSettings={vi.fn()}
        rankUp={view}
        onRankUp={onRankUp}
        rankUpNeedsPurchase={needsPurchase}
        onOpenPurchase={onOpenPurchase}
      />,
    );
    return { onRankUp, onOpenPurchase };
  }

  it("the conditions met: 「本編を見る（職人への昇格）」 opens the purchase sheet instead of promoting", () => {
    const { onRankUp, onOpenPurchase } = renderLocked(viewFor(120, 900, 10, ["dm-a"]), true);
    expect(screen.queryByTestId("home-rank-up-button")).toBeNull();
    const button = screen.getByTestId("home-rank-up-purchase");
    expect(button).toHaveTextContent("本編を見る（職人への昇格）");
    fireEvent.click(button);
    expect(onOpenPurchase).toHaveBeenCalledTimes(1);
    expect(onRankUp).not.toHaveBeenCalled();
  });

  it("the conditions unmet: the rows as before", () => {
    renderLocked(viewFor(120, 900, 9, []), true);
    expect(screen.queryByTestId("home-rank-up-purchase")).toBeNull();
    expect(screen.getByTestId("home-rank-up-rows")).toBeInTheDocument();
  });

  it("with the full game (or the feature off): the promotion button as before", () => {
    renderLocked(viewFor(120, 900, 10, ["dm-a"]), false);
    expect(screen.queryByTestId("home-rank-up-purchase")).toBeNull();
    expect(screen.getByTestId("home-rank-up-button")).toBeEnabled();
  });

  it("Issue #1221 item 9: promotion buttons and unmet condition rows use dedicated UiIcon SVGs instead of emoji", () => {
    renderLocked(viewFor(120, 900, 9, []), true);
    const rows = screen.getByTestId("home-rank-up-rows");
    expect(rows.querySelectorAll('[data-ui-icon="checkbox"] svg').length).toBeGreaterThan(0);
    expect(rows.textContent).not.toContain("\u{2610}");

    cleanup();
    renderLocked(viewFor(120, 900, 10, ["dm-a"]), false);
    const promoteBtn = screen.getByTestId("home-rank-up-button");
    expect(promoteBtn.querySelector('[data-ui-icon="home"] svg')).not.toBeNull();
    expect(promoteBtn.textContent).not.toContain("\u{1F3E0}");

    cleanup();
    renderLocked(viewFor(120, 900, 10, ["dm-a"]), true);
    const purchaseBtn = screen.getByTestId("home-rank-up-purchase");
    expect(purchaseBtn.querySelector('[data-ui-icon="shop"] svg')).not.toBeNull();
    expect(purchaseBtn.textContent).not.toContain("\u{1F3EA}");
  });

  it("Issue #1134: met key pizzas in the rank-up checklist use dedicated check UiIcon SVG instead of raw ✓", () => {
    const growth = { ...DEFAULT_SHOP_GROWTH_SAVE, rank: 2 };
    const status = rankUpStatus({
      growth,
      reputation: 30,
      pitzBalance: 120,
      isKeyPizzaOnMenu: (id) => id === "bismarck",
      dinnerClearedMissionIds: [],
      regularMilestoneLevels: null,
    });
    renderHome(30, homeRankUpView(status, 2, 30, 120));

    const row = screen.getByTestId("home-rank-up-rows").querySelector('[data-rank-up-row="KEY_PIZZAS"]')!;
    expect(row).not.toBeNull();
    expect(row.textContent).toContain("キーピザ：");
    expect(row.textContent).toContain("ビスマルク");
    expect(row.textContent).toContain("・フンギ・ペパロニ（1/3）");
    expect(row.textContent).not.toContain("✓");

    const metItem = row.querySelector('[data-key-pizza-id="bismarck"]')!;
    expect(metItem).toHaveAttribute("data-key-pizza-met", "true");
    expect(metItem.querySelector('[data-ui-icon="check"][aria-hidden="true"] svg')).not.toBeNull();
    expect(metItem.querySelector('.home-rank-up__check[aria-label="達成"]')).not.toBeNull();

    const unmetFunghi = row.querySelector('[data-key-pizza-id="funghi"]')!;
    expect(unmetFunghi).toHaveAttribute("data-key-pizza-met", "false");
    expect(unmetFunghi.querySelector('[data-ui-icon="check"]')).toBeNull();

    const unmetPepperoni = row.querySelector('[data-key-pizza-id="pepperoni"]')!;
    expect(unmetPepperoni).toHaveAttribute("data-key-pizza-met", "false");
    expect(unmetPepperoni.querySelector('[data-ui-icon="check"]')).toBeNull();
  });
});
