import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { INGREDIENTS } from "../data/ingredients";
import { EMPTY_SHOP_PROGRESS } from "../logic/progression/shopProgress";
import { dinnerMenuMembership } from "../state/dinnerProgression";
import { DinnerMissionScreen } from "./DinnerMissionScreen";

afterEach(cleanup);

/** Duet playtest: a new shop's menu is just the first recipe (margherita) with an empty Dex. The card and the stage panel must agree on it. */
describe("DinnerMissionScreen menu count (regression)", () => {
  it("counts the on-menu first recipe in both the card (1/4品) and the stage panel (1 / 12品)", () => {
    const dex: never[] = [];
    const shop = EMPTY_SHOP_PROGRESS;
    const { container } = render(
      <DinnerMissionScreen
        dex={dex}
        shop={shop}
        isOnMenu={dinnerMenuMembership({ dex, shop })}
        ownedIngredientIds={INGREDIENTS.map((i) => i.id)}
        inventory={{}}
        durationFor={() => 360_000}
        minimumStarsFor={() => 3}
        onStart={() => {}}
        onBack={() => {}}
        onOpenShop={() => {}}
      />,
    );
    expect(screen.getAllByTestId("dinner-mission-progress")[0]).toHaveTextContent("1/4品");
    expect(container.textContent).toContain("1 / 12品");
    expect(container.textContent).not.toContain("0 / 12品");
  });
});
