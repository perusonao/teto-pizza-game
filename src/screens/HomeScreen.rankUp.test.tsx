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
  const status = rankUpStatus({ growth, reputation, pitzBalance: pitz, isKeyPizzaOnMenu: () => true, dinnerClearedMissionIds: dinner });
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

  it("the bar (full with ✓ once reached) and the unmet rows only", () => {
    renderHome(120, viewFor(120, 650, 9, []));
    expect(screen.getByTestId("home-rank-up")).toHaveTextContent("次は 職人（人気店）");
    expect(screen.getByTestId("home-rank-up-reputation")).toHaveTextContent("120/110 ✓");
    const rows = screen.getAllByRole("listitem").filter((li) => li.hasAttribute("data-rank-up-row"));
    expect(rows.map((r) => r.getAttribute("data-rank-up-row"))).toEqual(["DINNER", "SERVED_KINDS"]);
    expect(rows[1]).toHaveTextContent("提供したピザの種類9/10 種");
    expect(screen.queryByTestId("home-rank-up-button")).toBeNull();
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
