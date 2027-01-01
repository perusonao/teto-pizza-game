import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import App from "./App";
import { DOUGH2_HINT } from "./data/hints";
import { completeDough2Step, seedShopSave, takeBoardOrder } from "./test/shopEntry";

/**
 * Human Feel Fix 3 (PREPARE 1-screen layout + Compact Evaluation UI) integration coverage.
 * jsdom has no real box layout engine, so the actual "fits 390x844 without scrolling" claim
 * is verified in a real browser (see the Fix 3 result report's Browser Verification section,
 * with screenshots) -- what's testable here, and regresses just as easily, is the DOM
 * structure that layout depends on: the compact order-card replacing the old
 * character-portrait hint dialogue, the fixed-position Bake CTA bar, and the Sauce-category-
 * only gating on SauceMetricsPanel. Renders the real `App` end-to-end (same pattern as
 * App.test.tsx), not a mock of GameScreen's ~30-prop interface.
 */

beforeEach(() => {
  window.localStorage.clear();
});

afterEach(() => {
  cleanup();
  window.localStorage.clear();
});

/** Phase 5 (Q11, Issue #901): the shop model's entry -- HOME 「注文を受ける」 → the order board → margherita's 「この注文を作る」
 *  (a GUIDED order round at PREPARE / DOUGH). This suite tests PREPARE mechanics, not the entry. */
async function enterFreePlayPrepare() {
  seedShopSave();
  const user = userEvent.setup();
  render(<App />);
  await takeBoardOrder(user, "margherita");
  return user;
}

/** The shop model's DOUGH step is Dough Shaping 2.0: shape the dough to the completion size (./test/shopEntry.ts). */
function completeDoughStep() {
  completeDough2Step();
}

async function enterFreePlayAtSauce() {
  const user = await enterFreePlayPrepare();
  completeDoughStep();
  await user.click(screen.getByRole("button", { name: /次へ/ })); // DOUGH -> SAUCE
  return user;
}

describe("PREPARE 1-screen layout (Human Feel Fix 3)", () => {
  it("renders a single compact order-card (recipe name + hint + 見本) instead of the old character-portrait hint dialogue", async () => {
    await enterFreePlayAtSauce();

    const orderCard = document.querySelector(".order-card");
    expect(orderCard).toBeInTheDocument();
    expect(orderCard).toHaveTextContent("マルゲリータ");
    // buildHintLine's empty-sauce message for Margherita -- see data/hints.ts.
    expect(orderCard).toHaveTextContent("指でくるくるなぞってトマトソースを塗ろう");
    expect(screen.getByRole("button", { name: /見本/ })).toBeInTheDocument();

    // The old per-phase dialogue-area (character portrait + speech bubble) must not also be
    // rendering the hint redundantly during PREPARE.
    expect(document.querySelector(".dialogue-area")).not.toBeInTheDocument();
  });

  it("Issue #33 D1: the order-card shows DOUGH's own concise hint while DOUGH is the active step", async () => {
    await enterFreePlayPrepare();

    const orderCard = document.querySelector(".order-card");
    expect(orderCard).toBeInTheDocument();
    // Phase 5 (Q11): the shop model's DOUGH step is Dough Shaping 2.0, whose concise line is DOUGH2_HINT (data/hints.ts).
    expect(orderCard).toHaveTextContent(DOUGH2_HINT);
  });

  it("the Reference popover (existing modal, unchanged) still opens from the compact card's 見本 button", async () => {
    const user = await enterFreePlayPrepare();
    await user.click(screen.getByRole("button", { name: /見本/ }));
    expect(screen.getByRole("dialog", { name: /マルゲリータの見本/ })).toBeInTheDocument();
  });

  it("the PREPARE action row (やり直す/焼く/ヒント) uses the fixed-position Bake CTA bar class", async () => {
    const user = await enterFreePlayAtSauce();
    // Issue #32 Phase 2 / Issue #33 D1: 焼く only appears once the making flow has reached
    // TOPPING (DOUGH/SAUCE/CHEESE all show the "次へ" step-confirm CTA in the same slot
    // instead); this harness is already past DOUGH (enterFreePlayAtSauce), so two more clicks.
    await user.click(screen.getByRole("button", { name: /次へ/ })); // SAUCE -> CHEESE (confirms Issue #1432 guard)
    await user.click(screen.getByRole("button", { name: "ソースなしで進む" }));
    await user.click(screen.getByRole("button", { name: /次へ/ })); // CHEESE -> TOPPING (confirms Issue #1446 guard)
    await user.click(screen.getByRole("button", { name: "チーズなしで進む" }));
    const bakeButton = screen.getByRole("button", { name: /焼く/ });
    const actionRow = bakeButton.closest(".action-row");
    expect(actionRow).toHaveClass("prepare-bake-bar");
  });

  it("Ingredient Palette stays a fixed 3x2 grid (Fix 2 architecture untouched by Fix 3)", async () => {
    await enterFreePlayAtSauce();
    const tray = document.querySelector(".ingredient-tray");
    expect(tray).toBeInTheDocument();
    expect(tray!.className).not.toMatch(/scroll/i);
  });

  it("Issue #33 D1: the Ingredient Palette is hidden entirely while DOUGH is the active step", async () => {
    await enterFreePlayPrepare();
    expect(document.querySelector(".ingredient-tray")).not.toBeInTheDocument();
  });

  it("Issue #33 D1: DOUGH's own 次へ is disabled before the size threshold and enabled once stretched", async () => {
    await enterFreePlayPrepare();
    const nextButton = screen.getByRole("button", { name: /次へ/ });
    expect(nextButton).toBeDisabled();

    completeDoughStep();
    expect(nextButton).toBeEnabled();
  });
});

describe("Sauce evaluation panel: Sauce-category-only (Human Feel Fix 3 brief section F)", () => {
  it("is hidden while DOUGH is the active step (before sauce is even reachable)", async () => {
    await enterFreePlayPrepare();
    expect(document.querySelector(".sauce-metrics-panel")).not.toBeInTheDocument();
  });

  it("shows the compact ソースのでき panel once SAUCE is reached", async () => {
    await enterFreePlayAtSauce();
    expect(document.querySelector(".sauce-metrics-panel")).toBeInTheDocument();
    expect(screen.getByText("ソースのでき")).toBeInTheDocument();
  });

  it("hides the panel entirely on the Cheese tab", async () => {
    // Issue #32 Phase 2: category tabs are locked to the current making step -- reaching
    // CHEESE now goes through the real "次へ" step-confirm CTA, not a free tab click.
    const user = await enterFreePlayAtSauce();
    await user.click(screen.getByRole("button", { name: /次へ/ })); // SAUCE -> CHEESE (confirms Issue #1432 guard)
    await user.click(screen.getByRole("button", { name: "ソースなしで進む" }));
    expect(document.querySelector(".sauce-metrics-panel")).not.toBeInTheDocument();
    expect(screen.queryByText("ソースのでき")).not.toBeInTheDocument();
  });

  it("hides the panel entirely on the Topping tab", async () => {
    const user = await enterFreePlayAtSauce();
    await user.click(screen.getByRole("button", { name: /次へ/ })); // SAUCE -> CHEESE (confirms Issue #1432 guard)
    await user.click(screen.getByRole("button", { name: "ソースなしで進む" }));
    await user.click(screen.getByRole("button", { name: /次へ/ })); // CHEESE -> TOPPING
    expect(document.querySelector(".sauce-metrics-panel")).not.toBeInTheDocument();
  });

  it("shows the panel again only after a whole-pizza discard/restart back to DOUGH, then reaching SAUCE again", async () => {
    // Issue #32 Phase 2: the making flow is one-way -- there is no backward-editing path from
    // CHEESE to SAUCE. The only way back (and to the Sauce-only panel) is the explicit
    // whole-pizza discard/restart ("やり直す"), never a free tab click. Issue #33 D1: that
    // discard now returns to DOUGH, not directly to SAUCE, so the panel stays hidden until
    // DOUGH is completed and confirmed again too.
    const user = await enterFreePlayAtSauce();
    await user.click(screen.getByRole("button", { name: /次へ/ })); // SAUCE -> CHEESE (confirms Issue #1432 guard)
    await user.click(screen.getByRole("button", { name: "ソースなしで進む" }));
    expect(document.querySelector(".sauce-metrics-panel")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "生地からやり直す" }));
    expect(document.querySelector(".sauce-metrics-panel")).not.toBeInTheDocument();

    completeDoughStep();
    await user.click(screen.getByRole("button", { name: /次へ/ })); // DOUGH -> SAUCE
    expect(document.querySelector(".sauce-metrics-panel")).toBeInTheDocument();
  });
});
