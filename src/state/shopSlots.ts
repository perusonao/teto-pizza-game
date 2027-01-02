/**
 * 店の規模 P3: メニュー枠・仕入れ枠の「有効な選択」（設計書 §4.9、M-5・M-6・M-7・M-8）。純関数だけ。
 *
 * - 保存するのはプレイヤーが決めた意図だけ（`shopSetup`、./save/shopSetupSave.ts）。ここで資格（メニューにある・市場に並ぶ）と
 *   枠の数を当てはめる。
 * - 保存が無い間は「自動」: 候補が枠に収まれば全部。超えていれば、プレイヤーが選ぶまで待つ（F-6、自動で削らない）。
 * - 呼び出し側は `shopScaleEnabled` のときだけ使う。`shopGrowth` が無い（新しいビルドのセーブ）ときは枠を当てはめない。
 */
import { INGREDIENTS, getIngredient } from "../data/ingredients";
import { findOrderForRecipe } from "../data/orders";
import { RECIPES, getRecipe, type RecipeId } from "../data/recipes";
import { marketOfferView, type MarketContext } from "../logic/marketCart";
import { activeProgressionModel, type MenuInputs } from "../logic/progression/progressionModel";
import { shopScaleForRank, type ShopScale } from "../logic/progression/shopScale";
import { getDexEntry, type DexState } from "./dex";
import type { InventoryState } from "./inventory";
import type { ShopSelection, ShopSetupSaveState } from "./save/shopSetupSave";
import { isStarterIngredient } from "./starterPantry";

export type ShopSlotKind = "menu" | "supply";

export interface ShopSlotInputs extends MenuInputs {
  shopScaleEnabled: boolean;
  shopSetup?: ShopSetupSaveState;
  ownedIngredientIds: readonly string[];
  unlockedForShopIngredientIds: readonly string[];
}

export interface ShopSlotView {
  kind: ShopSlotKind;
  scale: ShopScale;
  slots: number;
  /** 選べるもの（メニュー: メニューにあるレシピ。仕入れ: 市場に並ぶ非スターター食材）。 */
  candidateIds: readonly string[];
  /** いま有効な選択。`needsSelection` のときは、保存済みのうち今も選べるもの（画面の初期表示用）。 */
  selectedIds: readonly string[];
  /** プレイヤーに選んでもらう必要がある（超過していて未決定、または決めた内容が使えなくなった）。 */
  needsSelection: boolean;
}

function menuCandidates(inputs: ShopSlotInputs): string[] {
  return activeProgressionModel()
    .menuRecipeIds(inputs)
    .filter((id) => findOrderForRecipe(id));
}

function supplyCandidates(inputs: ShopSlotInputs): string[] {
  // 「市場に並ぶ」の判定は市場と同じもの（`starterForSale: false` でスターターは外れる、M-8）。
  const ctx: MarketContext = {
    ownedIngredientIds: inputs.ownedIngredientIds,
    unlockedForShopIngredientIds: inputs.unlockedForShopIngredientIds,
    starterForSale: false,
  };
  return INGREDIENTS.filter((ingredient) => marketOfferView(ingredient, ctx) !== null).map((i) => i.id);
}

/** 枠を当てはめないとき（フラグ OFF・`shopGrowth` なし）は `null`。 */
export function shopSlotView(kind: ShopSlotKind, inputs: ShopSlotInputs): ShopSlotView | null {
  if (!inputs.shopScaleEnabled || !inputs.shopGrowth) return null;
  const scale = shopScaleForRank(inputs.shopGrowth.rank);
  const slots = kind === "menu" ? scale.menuSlots : scale.supplySlots;
  const candidateIds = kind === "menu" ? menuCandidates(inputs) : supplyCandidates(inputs);
  const stored = inputs.shopSetup?.[kind];
  const base = { kind, scale, slots, candidateIds };
  if (!stored) {
    const over = candidateIds.length > slots;
    return { ...base, selectedIds: over ? [] : candidateIds, needsSelection: over };
  }
  const candidates = new Set(candidateIds);
  const selectedIds = stored.ids.filter((id) => candidates.has(id));
  // メニューは 0 品だと注文が出せないので、選び直してもらう。仕入れは 0 種でも決定として扱う。
  const emptyMenu = kind === "menu" && selectedIds.length === 0 && candidateIds.length > 0;
  return { ...base, selectedIds, needsSelection: selectedIds.length > slots || emptyMenu };
}

/** 注文ボードの抽選元になるメニュー。`null` = 絞らない。選択待ちの間は空（注文は出ない、Q-9c）。 */
export function boardMenuSelection(inputs: ShopSlotInputs): readonly RecipeId[] | null {
  const view = shopSlotView("menu", inputs);
  if (!view) return null;
  if (view.needsSelection) return [];
  const selected = new Set(view.selectedIds);
  // `RECIPES` 順を保つ（絞らないときのメニューと同じ並び）。
  return view.candidateIds.filter((id) => selected.has(id)) as RecipeId[];
}

/** 市場で買える非スターター食材。`null` = 絞らない（フラグ OFF・自動・選択待ち）。 */
export function supplyRestriction(inputs: ShopSlotInputs): readonly string[] | null {
  const view = shopSlotView("supply", inputs);
  if (!view || view.needsSelection || !inputs.shopSetup?.supply) return null;
  return view.selectedIds;
}

/** 仕入れ枠の外で、市場で買えない食材か（スターターは常に枠の外で買える、M-8）。 */
export function isOutsideSupply(ingredientId: string, restriction: readonly string[] | null): boolean {
  if (restriction === null) return false;
  const ingredient = getIngredient(ingredientId);
  return !!ingredient && !isStarterIngredient(ingredient) && !restriction.includes(ingredientId);
}

/**
 * プレイヤーの決定を `shopSetup` に反映する。受け付けられない内容（候補外・重複・枠超え・メニュー 0 品）は `null`。
 * 今は候補でない保存済み id（資格を一時的に失ったもの）は後ろに残さない: 決定はその画面に出た内容の全部。
 */
export function decideShopSelection(kind: ShopSlotKind, ids: readonly string[], inputs: ShopSlotInputs): ShopSetupSaveState | null {
  const view = shopSlotView(kind, inputs);
  if (!view) return null;
  const candidates = new Set(view.candidateIds);
  if (new Set(ids).size !== ids.length || ids.some((id) => !candidates.has(id))) return null;
  if (ids.length > view.slots) return null;
  if (kind === "menu" && ids.length === 0) return null;
  const previous = inputs.shopSetup?.[kind];
  const next: ShopSelection = { rev: (previous?.rev ?? 0) + 1, ids: [...ids] };
  return { ...inputs.shopSetup, [kind]: next };
}

/** §4.9 (2): この回で増えたレシピのうち、枠が満杯で（または選び直し待ちで）メニューに入っていないもの。 */
export function recipesLeftOutOfMenu(view: ShopSlotView | null, newRecipeIds: readonly string[]): string[] {
  if (!view) return [];
  const selected = new Set(view.selectedIds);
  return newRecipeIds.filter((id) => view.candidateIds.includes(id) && !selected.has(id));
}

/**
 * M-6: 新しく候補になったものは、決定済みの選択に空き枠があれば自動で入れる。満杯なら入れない（入れ替えは編集画面で）。
 * 何も変わらなければ `after.shopSetup` をそのまま返す。
 */
export function autoAddNewCandidates(before: ShopSlotInputs, after: ShopSlotInputs): ShopSetupSaveState | undefined {
  let setup = after.shopSetup;
  for (const kind of ["menu", "supply"] as const) {
    const stored = setup?.[kind];
    if (!stored) continue;
    const prev = shopSlotView(kind, before);
    const next = shopSlotView(kind, after);
    if (!prev || !next || next.needsSelection) continue;
    const had = new Set(prev.candidateIds);
    const added = next.candidateIds.filter((id) => !had.has(id) && !stored.ids.includes(id));
    const free = next.slots - next.selectedIds.length;
    if (added.length === 0 || free <= 0) continue;
    setup = { ...setup, [kind]: { rev: stored.rev + 1, ids: [...stored.ids, ...added.slice(0, free)] } };
  }
  return setup;
}

// ---------------------------------------------------------------------------------------------
// 選択画面の提案と警告
// ---------------------------------------------------------------------------------------------

const timesMadeOf = (dex: DexState, recipeId: string) => getDexEntry(dex, recipeId as RecipeId)?.timesMade ?? 0;

/** Q-9b: メニューの「よく作った順」（同数は元の並び）。この画面の提案にだけ使う。 */
export function menuIdsByTimesMade(ids: readonly string[], dex: DexState): string[] {
  return [...ids].sort((a, b) => timesMadeOf(dex, b) - timesMadeOf(dex, a));
}

/** その食材を使う、`menuIds` の中のレシピ数。 */
export function menuUseCount(ingredientId: string, menuIds: readonly string[]): number {
  return menuIds.filter((id) => getRecipe(id as RecipeId)?.requiredIngredients.some((r) => r.ingredientId === ingredientId)).length;
}

/** 仕入れの「よく作った順」: メニューのレシピの作った回数の合計が多い順、次にメニューで使う数が多い順。 */
export function supplyIdsByTimesMade(ids: readonly string[], menuIds: readonly string[], dex: DexState): string[] {
  const score = new Map<string, { made: number; uses: number }>(ids.map((id) => [id, { made: 0, uses: 0 }]));
  const menu = new Set(menuIds);
  for (const recipe of RECIPES) {
    if (!menu.has(recipe.id)) continue;
    for (const { ingredientId } of recipe.requiredIngredients) {
      const entry = score.get(ingredientId);
      if (!entry) continue;
      entry.made += timesMadeOf(dex, recipe.id);
      entry.uses += 1;
    }
  }
  return [...ids].sort((a, b) => score.get(b)!.made - score.get(a)!.made || score.get(b)!.uses - score.get(a)!.uses);
}

/** Issue #1458: 仕入れ枠の「在庫が少ない順」。在庫0の材料を先頭にし、同数ならメニュー使用数が多い順。 */
export function supplyIdsByLowStock(ids: readonly string[], inventory: InventoryState, menuIds: readonly string[]): string[] {
  const stockOf = (id: string) => {
    const raw = inventory[id];
    return typeof raw === "number" && Number.isFinite(raw) && raw > 0 ? Math.floor(raw) : 0;
  };
  const uses = new Map<string, number>(ids.map((id) => [id, menuUseCount(id, menuIds)]));
  return [...ids].sort((a, b) => stockOf(a) - stockOf(b) || uses.get(b)! - uses.get(a)!);
}

/** §4.9: 選んだメニューに要る材料が仕入れ枠の外で、在庫も 0（作れなくなる）もの。 */
export function supplyWarningIngredientIds(
  chosenSupplyIds: readonly string[],
  candidateIds: readonly string[],
  menuIds: readonly string[],
  inventory: InventoryState,
): string[] {
  const chosen = new Set(chosenSupplyIds);
  return candidateIds.filter((id) => !chosen.has(id) && (inventory[id] ?? 0) <= 0 && menuUseCount(id, menuIds) > 0);
}
