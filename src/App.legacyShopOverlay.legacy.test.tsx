import "./test/legacyProgression";
// Phase 5 Q11 (Issue #901): cases moved verbatim from ./App.test.tsx. They pin the LEGACY HOME / Shop overlay (the Discovery Ladder shop:
// 「お店」 with restock rows and shelf chips, HOME's 「ランキング」 menu card). The shop model's market and HOME are different screens, so
// the shop model cannot build their preconditions; they stay legacy-pinned until the Owner decides whether they have a shop counterpart.
// They are not deleted. (Shop-model market / ranking coverage: shopModelUi.* and the Lunch Rush screen's own ranking section.)
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { BAKE_SPEED_PCT_PER_S } from "./logic/bakeProgress";
import userEvent from "@testing-library/user-event";
import App from "./App";
import { SAVE_STORAGE_KEY } from "./state/persistence";
import { INGREDIENTS, STARTER_INGREDIENT_IDS } from "./data/ingredients";
import { RECIPES } from "./data/recipes";
import { materialOffer } from "./logic/materialShop";

/** Issue #33 D1: a fresh round now starts at DOUGH, whose own "次へ" stays disabled until the
 *  size-completion threshold is met. Simulates enough taps around the dough's full radius to
 *  clear it (a stretch applies on pointerdown itself -- see PizzaStage's own DOUGH gesture
 *  branch -- so a tap at each of the 8 control-point angles is enough, no drag needed). */
function completeDoughStep() {
  const dough = document.querySelector<HTMLElement>('[data-pizza-drop-target="true"]');
  if (!dough) throw new Error("Pizza dough missing");
  dough.getBoundingClientRect = () =>
    ({ left: 0, top: 0, width: 300, height: 300, right: 300, bottom: 300, x: 0, y: 0, toJSON: () => {} }) as DOMRect;

  const center = 150; // 50% of a 300px box
  const radius = 140; // safely inside DOUGH_RADIUS (48%) to avoid float rounding at the rim
  for (let i = 0; i < 8; i += 1) {
    const angle = (i / 8) * Math.PI * 2;
    const clientX = center + Math.cos(angle) * radius;
    const clientY = center + Math.sin(angle) * radius;
    const pointerId = 1000 + i;
    fireEvent.pointerDown(dough, { pointerId, isPrimary: true, pointerType: "touch", clientX, clientY });
    fireEvent.pointerUp(dough, { pointerId, isPrimary: true, pointerType: "touch", clientX, clientY });
  }
}

/** Completion Gate Phase 1: a tap-select-then-tap-dough placement, reusing PizzaStage's own
 *  "pointerdown+pointerup at the same point with no movement in between reads as a tap"
 *  contract (see PizzaStage.tsx's `handlePointerUp`, the same one `completeDoughStep` above
 *  already relies on for DOUGH) -- `onTap` then routes to APPLY_SAUCE/PLACE_TOPPING exactly
 *  like App.tsx's own `handleTapPizza`. Needed now because a round with no sauce/cheese/
 *  topping at all is a FAILED round (../logic/completionGate.ts), not merely a low-scoring
 *  one, so this suite's real-round tests need an actual pizza, not just three "次へ" taps.
 */
async function selectAndTapPizza(
  user: ReturnType<typeof userEvent.setup>,
  ingredientNameJa: string,
  xPercent: number,
  yPercent: number,
) {
  // The chip's accessible name is its full text content (emoji + name + stock, e.g.
  // "🍅トマトソース∞"), never just `nameJa` alone, so this matches by substring.
  await user.click(screen.getByRole("button", { name: new RegExp(ingredientNameJa) }));
  const dough = document.querySelector<HTMLElement>('[data-pizza-drop-target="true"]');
  if (!dough) throw new Error("Pizza dough missing");
  dough.getBoundingClientRect = () =>
    ({ left: 0, top: 0, width: 300, height: 300, right: 300, bottom: 300, x: 0, y: 0, toJSON: () => {} }) as DOMRect;
  const clientX = (xPercent / 100) * 300;
  const clientY = (yPercent / 100) * 300;
  const pointerId = Math.floor(Math.random() * 1_000_000);
  fireEvent.pointerDown(dough, { pointerId, isPrimary: true, pointerType: "touch", clientX, clientY });
  fireEvent.pointerUp(dough, { pointerId, isPrimary: true, pointerType: "touch", clientX, clientY });
}

/**
 * Completion Gate Phase 1: BakeOverlay drives its needle position from its own internal
 * `requestAnimationFrame` loop against real wall-clock time (see BakeOverlay.tsx's own file
 * header) -- left uncontrolled, an immediate "取り出す！" tap in a test captures whatever
 * position a handful of real jsdom animation frames happened to reach, which is both far too
 * low to land inside any recipe's PASS band and not deterministic. Stubbing
 * `requestAnimationFrame`/`performance.now` (mirrors BakeOverlay.test.tsx's own approach) lets
 * a test drive the needle to an exact, chosen value before confirming the bake.
 *
 * Call `stub()` BEFORE clicking "焼く" (so BakeOverlay's mount effect registers its first
 * `requestAnimationFrame` call against the stub, not the real one), then `driveTo(value)` right
 * before clicking "取り出す！", then `unstub()` afterward.
 */
function controlBakeNeedle() {
  let now = 0;
  let rafCallback: FrameRequestCallback | null = null;
  return {
    stub() {
      vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
        rafCallback = callback;
        return 1;
      });
      vi.stubGlobal("cancelAnimationFrame", () => {});
      vi.stubGlobal("performance", { now: () => now });
    },
    driveTo(targetPosition: number) {
      // #419: the needle is one-way (BAKE_SPEED_PCT_PER_S) and one frame adds at most
      // BAKE_MAX_FRAME_DT_S, so the target is reached by many small frames, not one big jump.
      const BAKE_NEEDLE_SPEED = BAKE_SPEED_PCT_PER_S;
      const FRAME_MS = 50;
      let remainingMs = (targetPosition / BAKE_NEEDLE_SPEED) * 1000;
      while (remainingMs > 1e-6) {
        const step = Math.min(FRAME_MS, remainingMs);
        remainingMs -= step;
        now += step;
        const callback = rafCallback;
        rafCallback = null;
        callback?.(now);
      }
    },
    unstub() {
      vi.unstubAllGlobals();
    },
  };
}

/**
 * Pizza Cutting 1.0 Phase 2: margherita (the only recipe available from a fresh Dex, and
 * therefore always this suite's first FREE/Mission order) now carries a CUT-enabled profile
 * (../data/cookingProfiles.ts) -- CONFIRM_BAKE lands the round on POST_BAKE/CUT instead of
 * straight to RESULT, and nothing advances further until the player draws the required cut
 * lines and confirms. This walks that step through 3 real edge-to-edge pointer drags (the same
 * gesture PizzaStage.tsx's own CUT-mode handling expects, not a synthetic dispatch) and taps
 * "切り終わる" -- a safe no-op for any other (CUT-free) recipe a repeat Lunch Rush order might
 * land on (../mission/lunchRush.ts's own repeat-avoidance, see bakeMissionOrderPass's own doc
 * comment above), since that button only ever renders during CUT.
 */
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
    fireEvent.pointerDown(dough, {
      pointerId,
      isPrimary: true,
      pointerType: "touch",
      clientX: startX,
      clientY: startY,
    });
    fireEvent.pointerMove(dough, {
      pointerId,
      isPrimary: true,
      pointerType: "touch",
      clientX: endX,
      clientY: endY,
    });
    fireEvent.pointerUp(dough, {
      pointerId,
      isPrimary: true,
      pointerType: "touch",
      clientX: endX,
      clientY: endY,
    });
  }
  await user.click(screen.getByRole("button", { name: /切り終わる/ }));
}


beforeEach(() => {
  window.localStorage.clear();
});

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  vi.restoreAllMocks();
});

describe("legacy HOME: Shop overlay and Weekly Ranking route", () => {
  it("opens the Shop overlay from HOME without leaving HOME underneath", async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole("button", { name: /お店/ }));
    expect(document.querySelector(".dex-overlay")).toBeInTheDocument(); // ShopOverlay reuses this container class
    expect(document.querySelector(".home-screen")).toBeInTheDocument();
  });

  it("HOME Weekly Ranking route: opens WeeklyRankingOverlay from HOME without leaving HOME underneath", async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole("button", { name: /ランキング/ }));
    expect(document.querySelector(".ranking-overlay__panel")).toBeInTheDocument();
    expect(document.querySelector(".home-screen")).toBeInTheDocument();
  });

  it("HOME Weekly Ranking route: closing the overlay returns to HOME", async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole("button", { name: /ランキング/ }));
    await user.click(within(document.querySelector(".ranking-overlay__panel")!).getByRole("button", { name: "閉じる" }));
    expect(document.querySelector(".ranking-overlay__panel")).not.toBeInTheDocument();
    expect(document.querySelector(".home-screen")).toBeInTheDocument();
  });
});

/** Economy & Progression 1.0 EP3: seeds a v2 save directly (rather than `seedSave`'s v1 shape)
 *  so `inventory` can be set to an exact value -- a v1 seed would migrate onion's stock to the
 *  fixed `DEFAULT_MIGRATION_RESTOCK_QTY` (4) via `backfillInventoryForMigratedSave`, which these
 *  Shop-UI tests need to control precisely (e.g. a specific low stock, or exactly enough/not
 *  enough Pitz for one restock). */
function seedSaveV2(overrides: {
  pitzBalance?: number;
  ownedIngredientIds?: string[];
  inventory?: Record<string, number>;
  dex?: Array<{
    recipeId: string;
    discovered: boolean;
    bestScore: number;
    bestStars: 1 | 2 | 3 | 4 | 5;
    timesMade: number;
  }>;
}): void {
  const save = {
    schemaVersion: 2,
    dex: overrides.dex ?? [],
    pitzBalance: overrides.pitzBalance ?? 0,
    ownedIngredientIds: overrides.ownedIngredientIds ?? [...STARTER_INGREDIENT_IDS],
    missionBest: {},
    inventory: overrides.inventory ?? {},
  };
  window.localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(save));
}

describe("Shop 2.0 restock (Economy & Progression 1.0 EP3)", () => {
  const ownedWithOnion = [...STARTER_INGREDIENT_IDS, "onion"];

  it("shows a restock row (stock/qty/price/CTA) for an owned finite ingredient, not a plain 購入済み checkmark", async () => {
    const user = userEvent.setup();
    seedSaveV2({ pitzBalance: 200, ownedIngredientIds: ownedWithOnion, inventory: { onion: 2 } });
    render(<App />);
    await user.click(screen.getByRole("button", { name: /お店/ }));
    const shop = document.querySelector<HTMLElement>(".dex-overlay")!;
    // I4b-4 (REC-04): onion is ladder step 10 (T2) -> refill 40 Pitz for one 10-pizza pack
    // (10 x k, k = 4 -> 40 pieces), all read from the same `materialOffer` the reducer charges.
    expect(within(shop).getByText(/在庫 2/)).toBeInTheDocument();
    expect(within(shop).getByText(/10ピザ分（40個）/)).toBeInTheDocument();
    expect(within(shop).getByText(/補充 .*40 Pitz/)).toBeInTheDocument();
    expect(within(shop).getByRole("button", { name: "補充する" })).toBeInTheDocument();
    expect(within(shop).queryByText("購入済み")).not.toBeInTheDocument();
  });

  // I4b-3/4 (REC-04 OD-REC04-3): the refill is the Discovery Ladder Shop's -- onion is ladder
  // step 10 (T2), so a refill is -40 Pitz and +40 stock (10 x k, k = 4), exactly as labelled.
  it("補充する credits inventory by +40 (10 x k) and debits Pitz by 40 (T2 refill) in one atomic tap", async () => {
    const user = userEvent.setup();
    seedSaveV2({ pitzBalance: 200, ownedIngredientIds: ownedWithOnion, inventory: { onion: 2 } });
    render(<App />);
    await user.click(screen.getByRole("button", { name: /お店/ }));
    const shop = document.querySelector<HTMLElement>(".dex-overlay")!;
    await user.click(within(shop).getByRole("button", { name: "補充する" }));
    expect(within(shop).getByText(/在庫 42/)).toBeInTheDocument(); // 2 + 40
    expect(within(shop).getByText(/補充しました/)).toBeInTheDocument();
    expect(within(shop).getByText(/160 Pitz/)).toBeInTheDocument(); // 200 - 40
  });

  it("disables 補充する when Pitz balance is insufficient for the restock price", async () => {
    const user = userEvent.setup();
    seedSaveV2({ pitzBalance: 39, ownedIngredientIds: ownedWithOnion, inventory: { onion: 2 } });
    render(<App />);
    await user.click(screen.getByRole("button", { name: /お店/ }));
    const shop = document.querySelector<HTMLElement>(".dex-overlay")!;
    const button = within(shop).getByRole("button", { name: "補充する" });
    expect(button).toBeDisabled();
    expect(within(shop).getByText("あと 1 Pitz たりません")).toBeInTheDocument();
    await user.click(button);
    // A disabled button never fires a click handler -- stock/Pitz must stay exactly as seeded.
    expect(within(shop).getByText(/在庫 2/)).toBeInTheDocument();
  });

  it("an ingredient the player doesn't own yet never shows a restock row", async () => {
    const user = userEvent.setup();
    // I4b-4: with an empty Dex nothing is unlocked by the Discovery Ladder, so onion is LOCKED
    // and LOCKED rows are never listed at all.
    seedSaveV2({ pitzBalance: 999, ownedIngredientIds: [...STARTER_INGREDIENT_IDS] });
    render(<App />);
    await user.click(screen.getByRole("button", { name: /お店/ }));
    const shop = document.querySelector<HTMLElement>(".dex-overlay")!;
    expect(within(shop).queryByRole("button", { name: "補充する" })).not.toBeInTheDocument();
    expect(within(shop).queryByText(/在庫/)).not.toBeInTheDocument();
  });
});

/**
 * Visual Polish 1C (AI UI/UX Visual Review 1.0, P1-3 / P2-5): Shop guidance + category filter.
 * Progression 2.0 I4b-4: the old early-game "レシピを解放すると…" hint is replaced by the Discovery
 * Ladder progress line ("あと1つ発見で新しい材料が入荷"), shown whenever a next ladder step exists
 * and gone once every step is reached.
 */
describe("Shop Visual Polish 1C: empty state + scalability", () => {
  const FEW = ["mushroom"]; // funghi's own grant -- 1 shop product, topping category
  // Every shop-eligible ingredient id (finite with a material offer), in catalog order.
  const MANY = INGREDIENTS.filter((i) => materialOffer(i) !== null).map((i) => i.id);
  // Progression 2.0 I5a: finite catalog materials with no offer yet (the W1 materials).
  const UNOFFERED = INGREDIENTS.filter((i) => i.unlockCondition && materialOffer(i) === null).map((i) => i.id);

  it("A/B. fresh game (0 products) shows only the big empty-shop message, no hint/filter/list", async () => {
    const user = userEvent.setup();
    seedSaveV2({ pitzBalance: 0, ownedIngredientIds: [...STARTER_INGREDIENT_IDS] });
    render(<App />);
    await user.click(screen.getByRole("button", { name: /お店/ }));
    const shop = document.querySelector<HTMLElement>(".dex-overlay")!;
    expect(within(shop).getByText("新しいピザを発見すると、材料が入荷します")).toBeInTheDocument();
    expect(within(shop).getByText(/あと1つ発見で新しい材料が入荷/)).toBeInTheDocument();
    expect(within(shop).queryByText(/腕前|★/)).not.toBeInTheDocument();
    expect(within(shop).queryByRole("group", { name: "材料の大分類" })).not.toBeInTheDocument();
  });

  it("C. an early Shop shows the ladder progress hint alongside the real row (not instead of it)", async () => {
    const user = userEvent.setup();
    seedSaveV2({
      pitzBalance: 200,
      ownedIngredientIds: [...STARTER_INGREDIENT_IDS, ...FEW],
      inventory: { mushroom: 3 },
    });
    render(<App />);
    await user.click(screen.getByRole("button", { name: /お店/ }));
    const shop = document.querySelector<HTMLElement>(".dex-overlay")!;
    expect(within(shop).getByText(/あと1つ発見で新しい材料が入荷/)).toBeInTheDocument();
    expect(within(shop).getByText("マッシュルーム")).toBeInTheDocument();
    expect(within(shop).getByRole("group", { name: "材料の大分類" })).toBeInTheDocument();
  });

  it("D. once every ladder step is reached (all 27 credited recipes discovered) the progress hint is gone", async () => {
    const user = userEvent.setup();
    seedSaveV2({
      dex: RECIPES.map((r) => ({ recipeId: r.id, discovered: true, bestScore: 60, bestStars: 1, timesMade: 1 })),
      pitzBalance: 500,
      ownedIngredientIds: [...STARTER_INGREDIENT_IDS, ...MANY, ...UNOFFERED],
      inventory: Object.fromEntries([...MANY, ...UNOFFERED].map((id) => [id, 5])),
    });
    render(<App />);
    await user.click(screen.getByRole("button", { name: /お店/ }));
    const shop = document.querySelector<HTMLElement>(".dex-overlay")!;
    expect(within(shop).queryByText(/発見で新しい材料が入荷/)).not.toBeInTheDocument();
    expect(within(shop).getAllByRole("button", { name: "補充する" }).length).toBe(MANY.length);
    // Since the 25-recipe ladder (W1 I5b-3) every finite material has an offer, so every owned one
    // is a refill row.
    expect(UNOFFERED).toEqual([]);
  });

  it("E. shelf filtering narrows the visible list to that shelf only", async () => {
    const user = userEvent.setup();
    seedSaveV2({
      pitzBalance: 500,
      ownedIngredientIds: [...STARTER_INGREDIENT_IDS, "olive-oil", "gorgonzola", "mushroom", "onion"],
      inventory: { "olive-oil": 3, gorgonzola: 6, mushroom: 9, onion: 12 },
    });
    render(<App />);
    await user.click(screen.getByRole("button", { name: /お店/ }));
    const shop = document.querySelector<HTMLElement>(".dex-overlay")!;

    await user.click(within(shop).getByRole("button", { name: "ソース" }));
    expect(within(shop).getByText("オリーブオイル")).toBeInTheDocument();
    expect(within(shop).queryByText("ゴルゴンゾーラ")).not.toBeInTheDocument();
    expect(within(shop).queryByText("マッシュルーム")).not.toBeInTheDocument();

    await user.click(within(shop).getByRole("button", { name: "具材" }));
    await user.click(within(shop).getByRole("button", { name: "野菜・きのこ系" }));
    expect(within(shop).getByText("マッシュルーム")).toBeInTheDocument();
    expect(within(shop).getByText("たまねぎ")).toBeInTheDocument();
    expect(within(shop).queryByText("オリーブオイル")).not.toBeInTheDocument();

    await user.click(within(within(shop).getByRole("group", { name: "材料の大分類" })).getByRole("button", { name: "すべて" }));
    expect(within(shop).getByText("オリーブオイル")).toBeInTheDocument();
    expect(within(shop).getByText("ゴルゴンゾーラ")).toBeInTheDocument();
    expect(within(shop).getByText("マッシュルーム")).toBeInTheDocument();
  });

  it("F. a shelf with no listed material has no chip at all (not an empty tab), and 「トッピング」 is gone", async () => {
    const user = userEvent.setup();
    // Owns sauce/cheese products only: no topping shelf is listable yet.
    seedSaveV2({
      pitzBalance: 200,
      ownedIngredientIds: [...STARTER_INGREDIENT_IDS, "olive-oil", "gorgonzola"],
      inventory: { "olive-oil": 3, gorgonzola: 6 },
    });
    render(<App />);
    await user.click(screen.getByRole("button", { name: /お店/ }));
    const shop = document.querySelector<HTMLElement>(".dex-overlay")!;

    const chips = within(shop).getByRole("group", { name: "材料の大分類" });
    expect(within(chips).getAllByRole("button").map((b) => b.textContent)).toEqual(["すべて", "ソース", "チーズ"]);
    for (const name of ["トッピング", "具材", "肉系", "魚介系", "野菜・きのこ系", "果物系", "ハーブ・香味系", "スパイス・薬味系", "ちょっと変わった材料"]) {
      expect(within(shop).queryByRole("button", { name })).not.toBeInTheDocument();
      expect(shop.textContent).not.toContain(name);
    }
  });

  it("G/H. restock still works after filtering, at the exact same price/quantity as unfiltered", async () => {
    const user = userEvent.setup();
    seedSaveV2({
      pitzBalance: 200,
      ownedIngredientIds: [...STARTER_INGREDIENT_IDS, "onion", "olive-oil"],
      inventory: { onion: 2, "olive-oil": 3 },
    });
    render(<App />);
    await user.click(screen.getByRole("button", { name: /お店/ }));
    const shop = document.querySelector<HTMLElement>(".dex-overlay")!;

    await user.click(within(shop).getByRole("button", { name: "具材" }));
    await user.click(within(shop).getByRole("button", { name: "野菜・きのこ系" }));
    expect(within(shop).queryByText("オリーブオイル")).not.toBeInTheDocument();
    expect(within(shop).getByText(/補充 .*40 Pitz/)).toBeInTheDocument(); // onion's T2 refill, unchanged by filtering
    await user.click(within(shop).getByRole("button", { name: "補充する" }));
    // I4b-3: the same REC-04 refill as unfiltered (T2 onion: +40 stock, -40 Pitz).
    expect(within(shop).getByText(/在庫 42/)).toBeInTheDocument(); // 2 + 40
    expect(within(shop).getByText(/160 Pitz/)).toBeInTheDocument(); // 200 - 40
  });

  it("I/J. a starterGrantOnly ingredient the player doesn't own stays hidden under every shelf", async () => {
    const user = userEvent.setup();
    // onion not owned -- starterGrantOnly means it must never show as LOCKED/AVAILABLE_TO_BUY,
    // under any chip, even the 野菜・きのこ shelf it belongs to.
    seedSaveV2({
      pitzBalance: 999,
      ownedIngredientIds: [...STARTER_INGREDIENT_IDS, "mushroom"],
      inventory: { mushroom: 9 },
    });
    render(<App />);
    await user.click(screen.getByRole("button", { name: /お店/ }));
    const shop = document.querySelector<HTMLElement>(".dex-overlay")!;

    await user.click(within(shop).getByRole("button", { name: "すべて" }));
    expect(within(shop).queryByText("たまねぎ")).not.toBeInTheDocument();
    await user.click(within(shop).getByRole("button", { name: "具材" }));
    await user.click(within(shop).getByRole("button", { name: "野菜・きのこ系" }));
    expect(within(shop).queryByText("たまねぎ")).not.toBeInTheDocument();
    expect(within(shop).getByText("マッシュルーム")).toBeInTheDocument();
  });

  it("K. switching shelf chips never mutates Pitz balance, stock, or ownership", async () => {
    const user = userEvent.setup();
    seedSaveV2({
      pitzBalance: 321,
      ownedIngredientIds: [...STARTER_INGREDIENT_IDS, "onion", "olive-oil"],
      inventory: { onion: 7, "olive-oil": 3 },
    });
    render(<App />);
    await user.click(screen.getByRole("button", { name: /お店/ }));
    const shop = document.querySelector<HTMLElement>(".dex-overlay")!;

    await user.click(within(shop).getByRole("button", { name: "ソース" }));
    await user.click(within(shop).getByRole("button", { name: "具材" }));
    await user.click(within(shop).getByRole("button", { name: "野菜・きのこ系" }));
    await user.click(within(within(shop).getByRole("group", { name: "材料の大分類" })).getByRole("button", { name: "すべて" }));

    expect(screen.getByLabelText("Pitz残高 321")).toBeInTheDocument();
    expect(within(shop).getByText(/在庫 7/)).toBeInTheDocument();
    expect(within(shop).getByText(/在庫 3/)).toBeInTheDocument();
  });
});


// Issue #212 H cases: "nothing discovered is cookable" cannot be built on the shop model (the first menu is always cookable).
describe("Lunch Rush material shortage (Issue #212): legacy H cases", () => {
  const entry = (recipeId: string) => ({ recipeId, discovered: true, bestScore: 60, bestStars: 1, timesMade: 1 });

  function seedV2(dex: readonly string[], owned: readonly string[], inventory: Record<string, number>): void {
    window.localStorage.setItem(
      SAVE_STORAGE_KEY,
      JSON.stringify({
        schemaVersion: 2,
        dex: dex.map(entry),
        pitzBalance: 120,
        ownedIngredientIds: [...STARTER_INGREDIENT_IDS, ...owned],
        missionBest: {},
        inventory,
      }),
    );
  }

  /** margherita + bismarck discovered, egg owned at 0: the first Lunch Rush order is always the
   *  short bismarck (avoidRepeat excludes the initial margherita round). */

  async function startRun(user: ReturnType<typeof userEvent.setup>) {
    await user.click(screen.getByRole("button", { name: /ランチラッシュ/ }));
    await user.click(screen.getByRole("button", { name: "スタート" }));
  }


  it("H: HOME keeps Lunch Rush closed while nothing discovered is cookable", async () => {
    seedV2(["bismarck"], ["egg"], { egg: 0 });
    const user = userEvent.setup();
    render(<App />);
    const lunchRush = screen.getByRole("button", { name: /ランチラッシュ/ });
    expect(lunchRush).toBeDisabled();
    expect(screen.getByText(/材料不足でランチラッシュできません/)).toBeInTheDocument();
    await user.click(lunchRush);
    expect(document.querySelector(".mission-overlay")).not.toBeInTheDocument();
    expect(document.querySelector(".home-screen")).toBeInTheDocument();
  });

  it("H: using up the last cookable stock ends the run into RESULT (never PREPARE, never Free Cooking); retry is blocked", async () => {
    // bismarck (egg 1) is the only cookable recipe; genovese is short. The first order is the
    // short genovese (avoidRepeat excludes the initial bismarck round).
    seedV2(["bismarck", "genovese"], ["egg", "pesto", "cherry-tomato"], { egg: 1, pesto: 0, "cherry-tomato": 0 });
    const user = userEvent.setup();
    render(<App />);
    await startRun(user);
    expect(screen.getByLabelText("ジェノベーゼソース 在庫0 必要1")).toBeInTheDocument();
    expect(screen.getByLabelText("チェリートマト 在庫0 必要3")).toBeInTheDocument(); // C: several at once
    await user.click(screen.getByRole("button", { name: "この注文をスキップ" }));

    // bismarck, made with its only egg (and no sauce: a FAILED pizza -- still consumes the egg).
    completeDoughStep();
    await user.click(screen.getByRole("button", { name: /次へ/ })); // DOUGH -> SAUCE
    await user.click(screen.getByRole("button", { name: /次へ/ })); // SAUCE -> CHEESE
    await user.click(screen.getByRole("button", { name: /次へ/ })); // CHEESE -> TOPPING
    await selectAndTapPizza(user, "たまご", 50, 50);
    const needle = controlBakeNeedle();
    needle.stub();
    await user.click(screen.getByRole("button", { name: /焼く/ }));
    needle.driveTo(65);
    await user.click(screen.getByRole("button", { name: "取り出す！" }));
    needle.unstub();
    await completeCutStepIfPresent(user);
    await user.click(screen.getByRole("button", { name: "次の注文へ" }));

    expect(screen.getByText("作れるピザがなくなったので終了しました")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "もう一度" })).toBeDisabled();
    expect(screen.getByText(/お店で材料を補充すると再挑戦できます/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "この注文をスキップ" })).not.toBeInTheDocument();
    expect(screen.getByText(/\+0 Pitz/)).toBeInTheDocument();
    const stored = JSON.parse(window.localStorage.getItem(SAVE_STORAGE_KEY)!);
    expect(stored.inventory.egg).toBe(0);
  });
});
