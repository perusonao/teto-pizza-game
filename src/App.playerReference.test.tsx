import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import App from "./App";
import { STARTER_INGREDIENT_IDS } from "./data/ingredients";
import type { RecipeId } from "./data/recipes";
import { completeDough2Step, seedShopSave, takeBoardOrder } from "./test/shopEntry";

/**
 * Issue #47 Slice B (Findings F/H) integration coverage: the persistent mini Reference
 * thumbnail during Making PREPARE, its tap-to-expand popover, and its lifecycle across
 * reset/retry/recipe-switch, end to end through the real `App`.
 *
 * B2 (Reference coverage 7/7, see docs/reports/TETO_SCORING2-B2_REFERENCE-COVERAGE_Result.md):
 * this file originally paired one recipe with a Scoring 2.0 Reference fixture (Margherita)
 * against one genuinely without one (Bismarck), to prove both the precise `ReferencePreview`
 * and the generic `PlayerReferencePreview` paths render correctly end to end. Now that every
 * real recipe has a reviewed Reference fixture, Bismarck also takes the precise-panel path --
 * kept here as a *second* concrete recipe proving that path generalizes correctly (not just a
 * Margherita special case; this is exactly the bug this same B2 pass found and fixed --
 * `ReferencePreview` used to hardcode "マルゲリータ" in its title/caption regardless of which
 * recipe was open, invisible while only Margherita ever reached it). The generic
 * `PlayerReferencePreview` panel itself is unit-tested directly elsewhere
 * (`PlayerReferencePreview.test.tsx`) and remains real, working code -- it is simply not
 * reachable through this integration test's real `App` flow for any of the current 7 recipes,
 * since none of them lack a Reference fixture anymore.
 */
beforeEach(() => {
  window.localStorage.clear();
});

afterEach(() => {
  cleanup();
  window.localStorage.clear();
});

/** Phase 5 (Q11, Issue #901): the shop model's entry. Bismarck and margherita are on the menu (stage 1) and on the order board,
 *  their materials owned with stock; a round starts from HOME 「注文を受ける」 → the recipe's 「この注文を作る」 (the legacy
 *  HOME's Pizza Select pick). What this suite pins -- the Reference during PREPARE -- is unchanged. */
function seedShopMenu(): void {
  const finite = ["mushroom", "garlic", "oregano", "egg"];
  seedShopSave({
    discovered: ["margherita", "funghi", "marinara", "bismarck"],
    ownedIngredientIds: [...STARTER_INGREDIENT_IDS, ...finite],
    inventory: Object.fromEntries(finite.map((id) => [id, 30])),
    boardRecipeIds: ["bismarck", "margherita"],
  });
}

async function enterMakingWith(user: ReturnType<typeof userEvent.setup>, recipeId: RecipeId) {
  seedShopMenu();
  render(<App />);
  await takeBoardOrder(user, recipeId);
}

/** Issue #33 D1: a fresh round now starts at DOUGH, whose own "次へ" stays disabled until the
 *  size-completion threshold is met. Simulates enough taps around the dough's full radius to
 *  clear it (a stretch applies on pointerdown itself -- see PizzaStage's own DOUGH gesture
 *  branch -- so a tap at each of the 8 control-point angles is enough, no drag needed). */
function completeDoughStep() {
  // Phase 5 (Q11): the shop model's DOUGH step is Dough Shaping 2.0 (./test/shopEntry.ts).
  completeDough2Step();
}

// Pizza Cutting 1.0 Phase 4B: bismarck is now CUT-eligible (../data/cookingProfiles.ts), so
// 取り出す！ lands on POST_BAKE/CUT instead of RESULT directly. Mirrors App.test.tsx's own
// `completeCutStepIfPresent` helper.
async function completeCutStepIfPresent(user: ReturnType<typeof userEvent.setup>) {
  if (!screen.queryByRole("button", { name: /切り終わる/ })) return;
  const dough = document.querySelector<HTMLElement>('[data-pizza-drop-target="true"]');
  if (!dough) throw new Error("Pizza dough missing");
  dough.getBoundingClientRect = () =>
    ({ left: 0, top: 0, width: 300, height: 300, right: 300, bottom: 300, x: 0, y: 0, toJSON: () => {} }) as DOMRect;
  const center = 150;
  const radius = 140;
  for (const angleDeg of [0, 60, 120]) {
    const angle = (angleDeg * Math.PI) / 180;
    const dx = Math.cos(angle) * radius;
    const dy = Math.sin(angle) * radius;
    const startX = center - dx;
    const startY = center - dy;
    const endX = center + dx;
    const endY = center + dy;
    const pointerId = Math.floor(Math.random() * 1_000_000);
    fireEvent.pointerDown(dough, { pointerId, isPrimary: true, pointerType: "touch", clientX: startX, clientY: startY });
    fireEvent.pointerMove(dough, { pointerId, isPrimary: true, pointerType: "touch", clientX: endX, clientY: endY });
    fireEvent.pointerUp(dough, { pointerId, isPrimary: true, pointerType: "touch", clientX: endX, clientY: endY });
  }
  await user.click(screen.getByRole("button", { name: /切り終わる/ }));
}

describe("Mini Reference (Margherita, Scoring 2.0 fixture)", () => {
  it("is visible during PREPARE without pressing anything", async () => {
    const user = userEvent.setup();
    await enterMakingWith(user, "margherita");
    expect(document.querySelector(".mini-reference")).toBeInTheDocument();
  });

  it("tapping it opens the existing unchanged Margherita popover", async () => {
    const user = userEvent.setup();
    await enterMakingWith(user, "margherita");
    await user.click(screen.getByRole("button", { name: /マルゲリータの見本を拡大表示/ }));
    expect(screen.getByRole("dialog", { name: /マルゲリータの見本/ })).toBeInTheDocument();
    // No numeric-precision content was lost for Margherita -- its own reviewed sauce bars
    // still render, unlike the generic panel used for recipes with no Scoring 2.0 fixture.
    expect(document.querySelector(".reference-preview__bar-row")).toBeInTheDocument();
  });

  it("closing the popover leaves the mini reference in place", async () => {
    const user = userEvent.setup();
    await enterMakingWith(user, "margherita");
    await user.click(screen.getByRole("button", { name: /マルゲリータの見本を拡大表示/ }));
    await user.click(screen.getByRole("button", { name: "閉じる" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(document.querySelector(".mini-reference")).toBeInTheDocument();
  });

  it("RESET_PIZZA (やり直す) preserves the same-recipe mini reference", async () => {
    const user = userEvent.setup();
    await enterMakingWith(user, "margherita");
    expect(document.querySelector(".mini-reference")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "生地からやり直す" }));
    expect(document.querySelector(".mini-reference")).toBeInTheDocument();
    expect(document.querySelector(".order-card")).toHaveTextContent("マルゲリータ");
  });
});

describe("Mini Reference (Bismarck, B2 PART C2 -- also a Scoring 2.0 fixture recipe now)", () => {
  it("is visible during PREPARE", async () => {
    const user = userEvent.setup();
    await enterMakingWith(user, "bismarck");
    expect(document.querySelector(".mini-reference")).toBeInTheDocument();
  });

  it("tapping it opens Bismarck's own precise popover, not a leftover Margherita title/caption", async () => {
    const user = userEvent.setup();
    await enterMakingWith(user, "bismarck");
    await user.click(screen.getByRole("button", { name: /ビスマルクの見本を拡大表示/ }));
    // B2 found and fixed a real bug here: ReferencePreview used to hardcode "マルゲリータ"
    // in its title/aria-label/caption regardless of which recipe was actually open, invisible
    // while Margherita was the only recipe that ever reached this panel. This dialog query
    // itself is the regression pin -- it fails again immediately if that ever comes back.
    expect(screen.getByRole("dialog", { name: /ビスマルクの見本/ })).toBeInTheDocument();
    expect(screen.queryByText(/マルゲリータ/)).not.toBeInTheDocument();
    // The precise panel (real Scoring 2.0 Reference data) shows numeric quantity/coverage bars
    // -- the opposite of the old generic-panel expectation, since Bismarck now has real data.
    expect(document.querySelector(".reference-preview__bar-row")).toBeInTheDocument();
    expect(screen.queryByText(/採点の基準座標ではありません/)).not.toBeInTheDocument();
  });

  it("RESET_PIZZA preserves the same-recipe mini reference", async () => {
    const user = userEvent.setup();
    await enterMakingWith(user, "bismarck");
    await user.click(screen.getByRole("button", { name: "生地からやり直す" }));
    expect(document.querySelector(".mini-reference")).toBeInTheDocument();
    expect(document.querySelector(".order-card")).toHaveTextContent("ビスマルク");
  });

  it("RETRY_SAME_RECIPE (もう一度つくる) preserves the same-recipe reference", async () => {
    const user = userEvent.setup();
    await enterMakingWith(user, "bismarck");
    completeDoughStep();
    await user.click(screen.getByRole("button", { name: /次へ/ })); // DOUGH -> SAUCE
    await user.click(screen.getByRole("button", { name: /次へ/ })); // SAUCE -> CHEESE (confirms Issue #1432 guard)
    await user.click(screen.getByRole("button", { name: "ソースなしで進む" }));
    await user.click(screen.getByRole("button", { name: /次へ/ })); // CHEESE -> TOPPING (confirms Issue #1446 guard)
    await user.click(screen.getByRole("button", { name: "チーズなしで進む" }));
    await user.click(screen.getByRole("button", { name: /焼く/ }));
    await user.click(screen.getByRole("button", { name: "チーズなしで焼く" }));
    // RESULT 2.0 Slice 1: REGISTER_TO_DEX now applies automatically at BAKE -> RESULT, so this
    // lands directly on the merged Hero result screen -- no separate registration tap.
    await user.click(screen.getByRole("button", { name: "取り出す！" }));
    await completeCutStepIfPresent(user);

    // Phase 5 (Q11): after an order the shop RESULT offers RETRY_SAME_RECIPE as 「🔁 同じピザを練習」 (a practice round).
    await user.click(screen.getByRole("button", { name: /同じピザを練習/ }));

    expect(document.querySelector(".order-card")).toHaveTextContent("ビスマルク");
    expect(
      screen.getByRole("button", { name: /ビスマルクの見本を拡大表示/ }),
    ).toBeInTheDocument();
  });
});

describe("Selecting a different recipe updates the reference", () => {
  it("Pizza Select -> a different recipe swaps the mini/expanded reference accordingly", async () => {
    const user = userEvent.setup();
    await enterMakingWith(user, "bismarck");
    expect(
      screen.getByRole("button", { name: /ビスマルクの見本を拡大表示/ }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /ホーム/ }));
    // Phase 5 (Q11): the other recipe is the board's margherita order.
    await takeBoardOrder(user, "margherita");

    expect(
      screen.queryByRole("button", { name: /ビスマルクの見本を拡大表示/ }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /マルゲリータの見本を拡大表示/ }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /マルゲリータの見本を拡大表示/ }));
    expect(screen.getByRole("dialog", { name: /マルゲリータの見本/ })).toBeInTheDocument();
  });
});
