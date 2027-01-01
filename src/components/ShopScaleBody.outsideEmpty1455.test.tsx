import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { getIngredient, INGREDIENTS, STARTER_INGREDIENT_IDS } from "../data/ingredients";
import { EMPTY_DEX } from "../state/dex";
import { ShopScaleBody, type ShopScaleBodyProps } from "./ShopScaleBody";

afterEach(cleanup);

const finiteIds = INGREDIENTS.filter((i) => i.unlockCondition).map((i) => i.id);
const inside = finiteIds[0];

function renderBody(props: Partial<ShopScaleBodyProps> = {}) {
  return render(
    <ShopScaleBody
      dex={EMPTY_DEX}
      ownedIngredientIds={[...STARTER_INGREDIENT_IDS, inside, "squid"]}
      unlockedForShopIngredientIds={[inside, "squid"]}
      pitzBalance={5000}
      inventory={{ [inside]: 5, squid: 0 }}
      starterStock={{}}
      nowMs={0}
      highlightIngredientIds={[]}
      onPurchaseCart={vi.fn()}
      {...props}
    />,
  );
}

const supply = (onEdit = vi.fn(), restrictionIds: readonly string[] | null = [inside]) => ({
  restrictionIds,
  selected: restrictionIds?.length ?? 0,
  slots: 10,
  onEdit,
});

describe("Issue #1455: 在庫0かつ仕入れ枠外の材料（例: イカ）の市場補充導線", () => {
  it("shows a notice with the 0-stock outside-supply ingredient name (イカ) and a direct supply-edit button", () => {
    const onEdit = vi.fn();
    renderBody({ supply: supply(onEdit) });
    const notice = screen.getByTestId("shop-outside-empty-supply");
    expect(notice).toHaveTextContent(getIngredient("squid")!.nameJa);
    expect(notice).toHaveTextContent("仕入れ枠に入れ替えると市場で補充できるよ");
    fireEvent.click(screen.getByTestId("shop-outside-empty-edit-supply"));
    expect(onEdit).toHaveBeenCalledTimes(1);
  });

  it("does not show the notice when the outside-supply owned ingredient still has stock > 0", () => {
    renderBody({ supply: supply(), inventory: { [inside]: 5, squid: 2 } });
    expect(screen.queryByTestId("shop-outside-empty-supply")).toBeNull();
  });

  it("does not show the notice when the 0-stock ingredient is inside supply slots", () => {
    renderBody({ supply: supply(vi.fn(), [inside, "squid"]), inventory: { [inside]: 5, squid: 0 } });
    expect(screen.queryByTestId("shop-outside-empty-supply")).toBeNull();
  });

  it("does not duplicate an ingredient already shown in shop-outside-supply (highlightIngredientIds)", () => {
    renderBody({ supply: supply(), highlightIngredientIds: ["squid"] });
    expect(screen.getByTestId("shop-outside-supply")).toHaveTextContent(getIngredient("squid")!.nameJa);
    expect(screen.queryByTestId("shop-outside-empty-supply")).toBeNull();
  });

  it("does not show the notice when supply slots are inactive or unrestricted", () => {
    renderBody({ supply: null });
    expect(screen.queryByTestId("shop-outside-empty-supply")).toBeNull();

    cleanup();
    renderBody({ supply: supply(vi.fn(), null) });
    expect(screen.queryByTestId("shop-outside-empty-supply")).toBeNull();
  });

  it("truncates cleanly with ほかN種 when more than 5 outside-supply owned ingredients have 0 stock", () => {
    const sevenOutside = finiteIds.slice(1, 8);
    renderBody({
      ownedIngredientIds: [...STARTER_INGREDIENT_IDS, inside, ...sevenOutside],
      unlockedForShopIngredientIds: [inside, ...sevenOutside],
      inventory: { [inside]: 5, ...Object.fromEntries(sevenOutside.map((id) => [id, 0])) },
      supply: supply(),
    });
    const notice = screen.getByTestId("shop-outside-empty-supply");
    expect(notice).toHaveTextContent("ほか2種");
  });

  it("hides the market-tab notice when switching to the pantry tab", () => {
    renderBody({ supply: supply() });
    expect(screen.getByTestId("shop-outside-empty-supply")).toBeInTheDocument();
    fireEvent.click(screen.getByTestId("shop-pane-tab-pantry"));
    expect(screen.queryByTestId("shop-outside-empty-supply")).toBeNull();
  });
});
