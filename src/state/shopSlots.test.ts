import { describe, expect, it } from "vitest";
import { INGREDIENTS, STARTER_INGREDIENT_IDS } from "../data/ingredients";
import { findOrderForRecipe } from "../data/orders";
import { getRecipe, RECIPES } from "../data/recipes";
import { materialShopState } from "../logic/materialShop";
import { completeReputationTable } from "../logic/progression/progressionModel";
import { EMPTY_SHOP_PROGRESS } from "../logic/progression/shopProgress";
import { SHOP_SCALES, shopScaleForRank } from "../logic/progression/shopScale";
import type { DexEntry, DexState } from "./dex";
import { DEFAULT_SHOP_GROWTH_SAVE } from "./save/shopGrowthSave";
import {
  autoAddNewCandidates,
  boardMenuSelection,
  decideShopSelection,
  isOutsideSupply,
  menuIdsByTimesMade,
  recipesLeftOutOfMenu,
  shopSlotView,
  supplyRestriction,
  supplyWarningIngredientIds,
  type ShopSlotInputs,
} from "./shopSlots";

const dexOf = (ids: readonly string[]): DexState =>
  ids.map((recipeId, i): DexEntry => ({ recipeId: recipeId as DexEntry["recipeId"], discovered: true, bestScore: 90, bestStars: 4, timesMade: i + 1 }));

const ALL_RECIPE_IDS = RECIPES.filter((r) => findOrderForRecipe(r.id)).map((r) => r.id);
const NON_STARTERS = INGREDIENTS.filter((i) => i.unlockCondition).map((i) => i.id);
const TOP_REPUTATION = Math.max(...Object.values(completeReputationTable().chapterFloors).map(Number)) + 1000;

function inputs(options: Partial<ShopSlotInputs> & { rank?: number; discovered?: readonly string[] } = {}): ShopSlotInputs {
  const { rank = 1, discovered = ALL_RECIPE_IDS, ...rest } = options;
  return {
    dex: dexOf(discovered),
    shop: { ...EMPTY_SHOP_PROGRESS, reputation: TOP_REPUTATION },
    shopGrowth: { ...DEFAULT_SHOP_GROWTH_SAVE, rank },
    shopScaleEnabled: true,
    ownedIngredientIds: STARTER_INGREDIENT_IDS,
    unlockedForShopIngredientIds: NON_STARTERS,
    ...rest,
  };
}

/** 実際にメニューに載るレシピ（図鑑の全部が載るわけではないので、テストの材料はここから取る）。 */
const MENU_IDS = shopSlotView("menu", inputs())!.candidateIds;

describe("店の規模の枠（確定値）", () => {
  it("メニュー枠は 8/16/26/38/52、仕入れ枠は 10/20/32/50/68", () => {
    expect(SHOP_SCALES.map((s) => s.menuSlots)).toEqual([8, 16, 26, 38, 52]);
    expect(SHOP_SCALES.map((s) => s.supplySlots)).toEqual([10, 20, 32, 50, 68]);
    expect(SHOP_SCALES.map((s) => s.nameJa)).toEqual(["屋台", "小さな店", "人気店", "有名店", "伝説の店"]);
  });

  it("保存したランクから規模が決まる（見習い・駆け出しは屋台）", () => {
    expect([1, 2, 3, 4, 5, 6].map((r) => shopScaleForRank(r).nameJa)).toEqual(["屋台", "屋台", "小さな店", "人気店", "有名店", "伝説の店"]);
  });
});

describe("フラグ OFF・shopGrowth なしでは何も絞らない", () => {
  const stored = { menu: { rev: 1, ids: ["margherita"] }, supply: { rev: 1, ids: [] } };
  it.each([
    ["フラグ OFF", inputs({ shopScaleEnabled: false, shopSetup: stored })],
    ["shopGrowth なし", { ...inputs({ shopSetup: stored }), shopGrowth: undefined }],
  ])("%s", (_label, value) => {
    expect(shopSlotView("menu", value)).toBeNull();
    expect(shopSlotView("supply", value)).toBeNull();
    expect(boardMenuSelection(value)).toBeNull();
    expect(supplyRestriction(value)).toBeNull();
    expect(decideShopSelection("menu", ["margherita"], value)).toBeNull();
  });
});

describe("メニュー枠", () => {
  it("枠に収まる間は自動（全部）で、選択を求めない", () => {
    const view = shopSlotView("menu", inputs({ discovered: ["margherita"] }))!;
    expect(view.needsSelection).toBe(false);
    expect(view.selectedIds).toEqual(view.candidateIds);
  });

  it("超過して未決定なら選択待ちで、注文の抽選元は空（自動で削らない、F-6・Q-9c）", () => {
    const value = inputs();
    const view = shopSlotView("menu", value)!;
    expect(view.candidateIds.length).toBeGreaterThan(view.slots);
    expect(view.needsSelection).toBe(true);
    expect(view.selectedIds).toEqual([]);
    expect(boardMenuSelection(value)).toEqual([]);
  });

  it("決めた内容が抽選元になる。枠超え・0 品・重複・候補外は受け付けない", () => {
    const value = inputs();
    const { candidateIds, slots } = shopSlotView("menu", value)!;
    expect(decideShopSelection("menu", candidateIds.slice(0, slots + 1), value)).toBeNull();
    expect(decideShopSelection("menu", [], value)).toBeNull();
    expect(decideShopSelection("menu", [candidateIds[0], candidateIds[0]], value)).toBeNull();
    expect(decideShopSelection("menu", ["not-a-recipe"], value)).toBeNull();
    const shopSetup = decideShopSelection("menu", candidateIds.slice(0, slots), value)!;
    expect(shopSetup.menu).toEqual({ rev: 1, ids: candidateIds.slice(0, slots) });
    expect(boardMenuSelection({ ...value, shopSetup })).toEqual(candidateIds.slice(0, slots));
  });

  it("選び直すたびに rev が上がり、もう片方の選択は残る", () => {
    const value = inputs({ shopSetup: { menu: { rev: 4, ids: ["margherita"] }, supply: { rev: 2, ids: [] } } });
    expect(decideShopSelection("menu", ["margherita"], value)).toEqual({
      menu: { rev: 5, ids: ["margherita"] },
      supply: { rev: 2, ids: [] },
    });
  });

  it("よく作った順は作った回数の多い順（同数は元の並び）", () => {
    // dexOf は後ろの id ほど多く作った扱い。d・e は未作成（0 回）。
    expect(menuIdsByTimesMade(["d", "a", "b", "e", "c"], dexOf(["a", "b", "c"]))).toEqual(["c", "b", "a", "d", "e"]);
  });
});

describe("仕入れ枠", () => {
  it("超過して未決定の間は市場を絞らない（選ぶまで勝手に削らない）", () => {
    const value = inputs();
    expect(shopSlotView("supply", value)!.needsSelection).toBe(true);
    expect(supplyRestriction(value)).toBeNull();
  });

  it("決めたあとは選んだ材料とスターターだけが市場の対象（M-7・M-8）", () => {
    const value = inputs();
    const chosen = shopSlotView("supply", value)!.candidateIds.slice(0, 10);
    const shopSetup = decideShopSelection("supply", chosen, value)!;
    const restriction = supplyRestriction({ ...value, shopSetup });
    expect(restriction).toEqual(chosen);
    const outside = NON_STARTERS.find((id) => !chosen.includes(id))!;
    expect(isOutsideSupply(outside, restriction)).toBe(true);
    expect(isOutsideSupply(chosen[0], restriction)).toBe(false);
    for (const starter of STARTER_INGREDIENT_IDS) expect(isOutsideSupply(starter, restriction)).toBe(false);
  });

  it("スターターは仕入れ枠の候補に数えない", () => {
    const { candidateIds } = shopSlotView("supply", inputs())!;
    for (const starter of STARTER_INGREDIENT_IDS) expect(candidateIds).not.toContain(starter);
    for (const id of candidateIds) {
      const ingredient = INGREDIENTS.find((i) => i.id === id)!;
      expect(["NEW", "OWNED"]).toContain(materialShopState(ingredient, STARTER_INGREDIENT_IDS, NON_STARTERS));
    }
  });

  it("0 種も決定として扱う", () => {
    const value = inputs();
    const shopSetup = decideShopSelection("supply", [], value)!;
    expect(shopSlotView("supply", { ...value, shopSetup })!.needsSelection).toBe(false);
    expect(supplyRestriction({ ...value, shopSetup })).toEqual([]);
  });

  it("メニューに要る材料が枠外で在庫 0 のときだけ警告の対象", () => {
    const recipe = getRecipe(ALL_RECIPE_IDS.find((id) => getRecipe(id)!.requiredIngredients.some((r) => NON_STARTERS.includes(r.ingredientId)))!)!;
    const needed = recipe.requiredIngredients.map((r) => r.ingredientId).filter((id) => NON_STARTERS.includes(id));
    expect(supplyWarningIngredientIds([], NON_STARTERS, [recipe.id], {}).sort()).toEqual([...needed].sort());
    expect(supplyWarningIngredientIds(needed, NON_STARTERS, [recipe.id], {})).toEqual([]);
    expect(supplyWarningIngredientIds([], NON_STARTERS, [recipe.id], Object.fromEntries(needed.map((id) => [id, 1])))).toEqual([]);
  });
});

describe("M-6: 新しく候補になったものは空き枠があれば自動で入る", () => {
  const base = MENU_IDS.slice(0, 3);
  const added = MENU_IDS[3];
  const stored = { menu: { rev: 1, ids: base } };

  it("空きがあれば末尾に入り rev が上がる", () => {
    const before = inputs({ discovered: base, shopSetup: stored });
    const after = inputs({ discovered: [...base, added], shopSetup: stored });
    expect(autoAddNewCandidates(before, after)!.menu).toEqual({ rev: 2, ids: [...base, added] });
  });

  it("満杯なら入れない（入れ替えは選択画面で）", () => {
    const eight = MENU_IDS.slice(0, 8);
    const shopSetup = { menu: { rev: 1, ids: eight } };
    const before = inputs({ discovered: eight, shopSetup });
    const after = inputs({ discovered: MENU_IDS.slice(0, 9), shopSetup });
    expect(autoAddNewCandidates(before, after)).toBe(shopSetup);
  });

  it("プレイヤーが外したレシピは戻さない", () => {
    const shopSetup = { menu: { rev: 1, ids: base.slice(0, 2) } };
    const value = inputs({ discovered: base, shopSetup });
    expect(autoAddNewCandidates(value, value)).toBe(shopSetup);
  });

  it("未決定（自動）のときは何も保存しない", () => {
    expect(autoAddNewCandidates(inputs({ discovered: base }), inputs({ discovered: [...base, added] }))).toBeUndefined();
  });
});

describe("§4.9 (2): 結果画面の「メニューに入れる？」の対象", () => {
  const eight = MENU_IDS.slice(0, 8);
  const ninth = MENU_IDS[8];
  const nine = MENU_IDS.slice(0, 9);

  it("満杯で入らなかった新しいレシピだけを返す", () => {
    const view = shopSlotView("menu", inputs({ discovered: nine, shopSetup: { menu: { rev: 1, ids: eight } } }));
    expect(recipesLeftOutOfMenu(view, [ninth])).toEqual([ninth]);
    expect(recipesLeftOutOfMenu(view, [eight[0]])).toEqual([]);
  });

  it("自動のまま枠を超えた（選び直し待ち）ときも返す", () => {
    expect(recipesLeftOutOfMenu(shopSlotView("menu", inputs({ discovered: nine })), [ninth])).toEqual([ninth]);
  });

  it("枠に空きがある・フラグ OFF では何も返さない", () => {
    expect(recipesLeftOutOfMenu(shopSlotView("menu", inputs({ discovered: eight })), [eight[7]])).toEqual([]);
    expect(recipesLeftOutOfMenu(null, [ninth])).toEqual([]);
  });
});
