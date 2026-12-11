/**
 * 店の規模 P3: reducer の配線（注文ボードの抽選元・市場の絞り込み・選択の保存・フラグ OFF 不変）。
 */
import { beforeEach, describe, expect, it } from "vitest";
import { INGREDIENTS, STARTER_INGREDIENT_IDS } from "../data/ingredients";
import { findOrderForRecipe } from "../data/orders";
import { DOUGH_CENTER, DOUGH_RADIUS } from "../logic/pizzaCoordinates";
import { getRecipe, RECIPES } from "../data/recipes";
import { completeReputationTable } from "../logic/progression/progressionModel";
import { EMPTY_SHOP_PROGRESS } from "../logic/progression/shopProgress";
import type { DexEntry, DexState } from "./dex";
import { createInitialGameState, gameReducer, type GameState } from "./gameReducer";
import { isOrderExecutable } from "./orderBoard";
import { loadSave, persistProgress } from "./persistence";
import { progressionSnapshotOf } from "./roundCommit";
import { DEFAULT_SHOP_GROWTH_SAVE } from "./save/shopGrowthSave";
import type { ShopSetupSaveState } from "./save/shopSetupSave";
import { resetSaveDiagnosticsForTests } from "./saveDiagnostics";
import { resetSaveSessionsForTests } from "./saveSession";
import { shopSlotView } from "./shopSlots";
import { applyStarterInitialGrant, starterStockMapOf } from "./starterPantry";
import { buildStartup } from "./startup";
import { memoryStorage } from "./testSupport/memoryStorage";

const NOW = Date.UTC(2026, 11, 11, 3, 0, 0);
const ALL_RECIPE_IDS = RECIPES.filter((r) => findOrderForRecipe(r.id)).map((r) => r.id as string);
const NON_STARTERS = INGREDIENTS.filter((i) => i.unlockCondition).map((i) => i.id);
const TOP_REPUTATION = Math.max(...Object.values(completeReputationTable().chapterFloors).map(Number)) + 1000;
const FULL_INVENTORY = Object.fromEntries(NON_STARTERS.map((id) => [id, 99]));

const dexOf = (ids: readonly string[]): DexState =>
  ids.map((recipeId): DexEntry => ({ recipeId: recipeId as DexEntry["recipeId"], discovered: true, bestScore: 90, bestStars: 4, timesMade: 2 }));

function makeState(
  options: {
    shopScaleEnabled?: boolean;
    discovered?: readonly string[];
    inventory?: Record<string, number>;
    owned?: readonly string[];
    pitz?: number;
    shopSetup?: ShopSetupSaveState;
  } = {},
): GameState {
  const owned = options.owned ?? [...STARTER_INGREDIENT_IDS, ...NON_STARTERS];
  return createInitialGameState(
    dexOf(options.discovered ?? ALL_RECIPE_IDS),
    owned,
    options.pitz ?? 100000,
    options.inventory ?? FULL_INVENTORY,
    NON_STARTERS,
    [],
    {},
    {},
    undefined,
    [],
    {},
    { ...EMPTY_SHOP_PROGRESS, reputation: TOP_REPUTATION },
    null,
    applyStarterInitialGrant(DEFAULT_SHOP_GROWTH_SAVE, 0).shopGrowth,
    undefined,
    options.shopScaleEnabled ?? true,
    null,
    undefined,
    options.shopSetup,
  );
}

const openBoard = (s: GameState) => gameReducer(s, { type: "OPEN_ORDER_BOARD", now: NOW });
const boardRecipes = (s: GameState) => (s.orderBoard?.orders ?? []).map((o) => o.recipeId as string);
const menuCandidatesOf = (s: GameState) => shopSlotView("menu", s)!.candidateIds;

function chooseMenu(s: GameState, ids: readonly string[]): GameState {
  return gameReducer(s, { type: "SET_SHOP_SELECTION", kind: "menu", ids });
}

function cookAndBakeMargherita(start: GameState): GameState {
  let s = start;
  s = gameReducer(s, { type: "CONFIRM_MAKING_STEP", now: 1 });
  s = gameReducer(s, { type: "APPLY_SAUCE", ingredientId: "tomato-sauce", x: 50, y: 50 });
  s = gameReducer(s, { type: "CONFIRM_MAKING_STEP", now: 2 });
  for (const [x, y] of [[40, 40], [60, 40], [50, 60]]) s = gameReducer(s, { type: "PLACE_TOPPING", ingredientId: "mozzarella", x, y });
  s = gameReducer(s, { type: "CONFIRM_MAKING_STEP", now: 3 });
  s = gameReducer(s, { type: "PLACE_TOPPING", ingredientId: "basil", x: 45, y: 50 });
  s = gameReducer(s, { type: "PLACE_TOPPING", ingredientId: "basil", x: 55, y: 50 });
  s = gameReducer(s, { type: "START_BAKE", now: 4 });
  s = gameReducer(s, { type: "CONFIRM_BAKE", value: 70, now: 5 });
  // CUT: 中心を通る 3 本。
  for (let i = 0; i < 3; i += 1) {
    const angle = (Math.PI * i) / 3;
    const dx = Math.cos(angle) * DOUGH_RADIUS;
    const dy = Math.sin(angle) * DOUGH_RADIUS;
    s = gameReducer(s, {
      type: "ADD_CUT_LINE",
      line: { start: { x: DOUGH_CENTER - dx, y: DOUGH_CENTER - dy }, end: { x: DOUGH_CENTER + dx, y: DOUGH_CENTER + dy } },
    });
  }
  return gameReducer(s, { type: "CONFIRM_MAKING_STEP", now: 6 });
}

beforeEach(() => {
  resetSaveDiagnosticsForTests();
  resetSaveSessionsForTests();
});

describe("注文ボードの抽選元（§3.3・M-5・Q-9c）", () => {
  it("超過して未決定の間は注文を出さず、保存済みの注文も書き換えない", () => {
    const state = makeState();
    expect(shopSlotView("menu", state)!.needsSelection).toBe(true);
    expect(openBoard(state).orderBoard).toBe(state.orderBoard);
  });

  it("決めたメニューの中からだけ注文が出る", () => {
    const state = makeState();
    const menu = menuCandidatesOf(state).slice(0, 8);
    const board = openBoard(chooseMenu(state, menu));
    expect(boardRecipes(board).length).toBe(3);
    for (const id of boardRecipes(board)) expect(menu).toContain(id);
  });

  it("メニューから外した注文はボードから外れ、受けられない", () => {
    const state = makeState();
    const menu = menuCandidatesOf(state);
    const first = openBoard(chooseMenu(state, menu.slice(0, 8)));
    const removed = first.orderBoard!.orders[0];
    const edited = chooseMenu(first, menu.slice(8, 16));
    expect(gameReducer(edited, { type: "TAKE_BOARD_ORDER", orderId: removed.id, now: NOW })).toBe(edited);
    for (const id of boardRecipes(openBoard(edited))) expect(menu.slice(8, 16)).toContain(id);
  });

  it("作れないレシピは新しい注文にならない（F-5）", () => {
    const state = makeState({ inventory: {}, owned: STARTER_INGREDIENT_IDS, pitz: 0 });
    const others = menuCandidatesOf(state).filter((id) => id !== "margherita").slice(0, 7);
    const board = openBoard(chooseMenu(state, ["margherita", ...others]));
    const inputs = { ...board, starterStock: starterStockMapOf(board.shopGrowth) };
    for (const id of boardRecipes(board)) expect(isOrderExecutable(id, inputs)).toBe(true);
    expect(boardRecipes(board)).toContain("margherita");
  });

  it("仕入れ枠の外で在庫が無い材料のレシピは注文にならないが、在庫が残っていれば出る（C-2・M-7）", () => {
    const needsNonStarter = ALL_RECIPE_IDS.find((id) => getRecipe(id as never)!.requiredIngredients.some((r) => NON_STARTERS.includes(r.ingredientId)))!;
    const setup = { menu: { rev: 1, ids: [needsNonStarter] }, supply: { rev: 1, ids: [] } };
    expect(boardRecipes(openBoard(makeState({ inventory: {}, shopSetup: setup })))).toEqual([]);
    expect(boardRecipes(openBoard(makeState({ shopSetup: setup })))).toEqual([needsNonStarter]);
  });
});

describe("提供・断るでメニューが選び直し待ちになったとき", () => {
  function servingMargherita(): GameState {
    const state = makeState();
    const others = menuCandidatesOf(state).filter((id) => id !== "margherita").slice(0, 2);
    const board = openBoard(chooseMenu(state, ["margherita", ...others]));
    const order = board.orderBoard!.orders.find((o) => o.recipeId === "margherita")!;
    return cookAndBakeMargherita(gameReducer(board, { type: "TAKE_BOARD_ORDER", orderId: order.id, now: NOW }));
  }

  it("提供した注文だけが外れ、ほかの注文は残る（Q-9c: ボードを書き換えない）", () => {
    // 提供の直前にメニューが枠を超えて未決定になった状態。
    const baked = { ...servingMargherita(), shopSetup: undefined };
    const servedId = baked.activeBoardOrder!.orderId;
    const rest = baked.orderBoard!.orders.filter((o) => o.id !== servedId);
    expect(rest.length).toBe(2);
    const registered = gameReducer(baked, { type: "REGISTER_TO_DEX" });
    expect(registered.phase).toBe("DISCOVERED");
    expect(registered.orderBoard!.orders).toEqual(rest);
    expect(registered.activeBoardOrder).toBeNull();
  });

  it("選び直し待ちでなければ、提供した枠は従来どおり補充される", () => {
    const registered = gameReducer(servingMargherita(), { type: "REGISTER_TO_DEX" });
    expect(registered.orderBoard!.orders.length).toBe(3);
  });
});

describe("市場の絞り込み（M-7）", () => {
  const supplyState = () => {
    const state = makeState({ inventory: {} });
    const chosen = shopSlotView("supply", state)!.candidateIds.slice(0, 10);
    const outside = NON_STARTERS.find((id) => !chosen.includes(id))!;
    return { state: gameReducer(state, { type: "SET_SHOP_SELECTION", kind: "supply", ids: chosen }), chosen, outside };
  };

  it("仕入れ枠の外は 1 品購入もカートも受け付けない（カートは全部か無しか）", () => {
    const { state, chosen, outside } = supplyState();
    expect(gameReducer(state, { type: "RESTOCK_INGREDIENT", ingredientId: outside })).toBe(state);
    expect(gameReducer(state, { type: "PURCHASE_CART", lines: [{ ingredientId: chosen[0], packs: 1 }, { ingredientId: outside, packs: 1 }] })).toBe(state);
  });

  it("枠の中とスターターは買える（M-8）", () => {
    const { state, chosen } = supplyState();
    const bought = gameReducer(state, {
      type: "PURCHASE_CART",
      lines: [{ ingredientId: chosen[0], packs: 1 }, { ingredientId: STARTER_INGREDIENT_IDS[0], packs: 1 }],
    });
    expect(bought.pitzBalance).toBeLessThan(state.pitzBalance);
    expect(bought.inventory[chosen[0]]).toBeGreaterThan(0);
  });
});

describe("選択の保存", () => {
  it("決めた内容はセーブされ、起動し直しても残る", () => {
    const storage = memoryStorage();
    const state = makeState();
    const chosen = chooseMenu(state, menuCandidatesOf(state).slice(0, 8));
    persistProgress(progressionSnapshotOf(chosen, null), storage);
    expect(loadSave(storage).shopSetup?.menu).toEqual(chosen.shopSetup?.menu);
    expect(buildStartup(storage, { shopScaleEnabled: true }).state.shopSetup?.menu).toEqual(chosen.shopSetup?.menu);
    // フラグ OFF の起動は読み込まない。
    expect(buildStartup(storage, { shopScaleEnabled: false }).state.shopSetup).toBeUndefined();
  });
});

describe("フラグ OFF は現行どおり", () => {
  it("枠を超えていても注文が出て、選択の操作は何もしない", () => {
    const state = makeState({ shopScaleEnabled: false });
    expect(shopSlotView("menu", state)).toBeNull();
    expect(boardRecipes(openBoard(state)).length).toBe(3);
    expect(gameReducer(state, { type: "SET_SHOP_SELECTION", kind: "menu", ids: ["margherita"] }).shopSetup).toBeUndefined();
  });

  it("保存済みの選択があっても市場と注文を絞らない", () => {
    const state = makeState({ shopScaleEnabled: false, shopSetup: { menu: { rev: 1, ids: ["margherita"] }, supply: { rev: 1, ids: [] } } });
    expect(boardRecipes(openBoard(state)).length).toBe(3);
    expect(gameReducer(state, { type: "RESTOCK_INGREDIENT", ingredientId: NON_STARTERS[0] }).pitzBalance).toBeLessThan(state.pitzBalance);
  });
});
