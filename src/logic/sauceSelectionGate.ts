import { isFreeCookRecipe } from "../data/freeCook";
import { getIngredient } from "../data/ingredients";
import { recipeMaterials } from "../data/recipeMaterials";
import type { Recipe } from "../data/recipes";
import type { PizzaState } from "../state/pizzaState";
import type { RoundKind } from "../state/roundKind";

function preBakeSauceIdsOf(recipe: Pick<Recipe, "id" | "requiredIngredients">): string[] {
  if (isFreeCookRecipe(recipe)) return [];
  return recipeMaterials(recipe as Recipe)
    .filter((m) => m.category === "sauce" && m.phase === "PRE_BAKE")
    .map((m) => m.ingredientId);
}

/**
 * SAUCE 工程に入った時に自動で選択しておく初期ソース（Issue #1432）。
 *
 * - 通常注文・ランチラッシュ・練習など実レシピのラウンド: レシピの最初の焼く前ソース。
 * - 特別注文（`DINNER`）の汎用ラウンド: 残っている未完了ターゲットがすべて同じ最初の焼く前ソースを使う場合だけ
 *   そのソースを自動選択して通常注文と揃える。ソース不要のターゲットが含まれる場合やソース種別が分かれる場合は
 *   `null`（未選択のままにし、`missingSauceWarning` 側で保護する）。
 * - メニュー開発（`FREE_COOK`）: ヒントを漏らさないため常に `null`。
 */
export function findInitialSauceIdForRound(input: {
  roundKind: RoundKind;
  recipe: Pick<Recipe, "id" | "requiredIngredients">;
  dinnerTargetRecipes?: readonly Pick<Recipe, "id" | "requiredIngredients">[];
}): string | null {
  if (input.roundKind === "FREE_COOK") return null;
  if (!isFreeCookRecipe(input.recipe)) {
    return preBakeSauceIdsOf(input.recipe)[0] ?? null;
  }
  if (input.roundKind === "DINNER" && input.dinnerTargetRecipes && input.dinnerTargetRecipes.length > 0) {
    let sharedPrimary: string | null = null;
    for (const target of input.dinnerTargetRecipes) {
      const primary = preBakeSauceIdsOf(target)[0] ?? null;
      if (primary === null) return null;
      if (sharedPrimary === null) sharedPrimary = primary;
      else if (sharedPrimary !== primary) return null;
    }
    return sharedPrimary;
  }
  return null;
}

function preBakeCategoryIdsOf(
  recipe: Pick<Recipe, "id" | "requiredIngredients">,
  category: "cheese" | "topping",
): string[] {
  if (isFreeCookRecipe(recipe)) return [];
  return recipeMaterials(recipe as Recipe)
    .filter((m) => m.category === category && m.phase === "PRE_BAKE")
    .map((m) => m.ingredientId);
}

/**
 * 各 PREPARE 工程に入った時に自動で選択しておく初期材料（Issue #1432 / #1446）。
 *
 * - `SAUCE`: 既存の {@link findInitialSauceIdForRound} をそのまま使う。
 * - `CHEESE` / `TOPPING`: 通常注文・常連リクエスト・ランチラッシュ・練習などの実レシピラウンドでは、
 *   その工程で必要な最初の焼く前材料を自動選択する（ソースなしレシピで DOUGH → CHEESE に直行しても
 *   タップ即配置できるようにする）。`ownedIngredientIds` が渡された場合は所持済みの最初の材料を選ぶ。
 * - メニュー開発（`FREE_COOK`）・特別注文（`DINNER`）の汎用ラウンド（`isFreeCookRecipe`）では
 *   ヒントを漏らさないため常に `null`。
 */
export function findInitialIngredientIdForStep(input: {
  makingStep: string;
  roundKind: RoundKind;
  recipe: Pick<Recipe, "id" | "requiredIngredients">;
  dinnerTargetRecipes?: readonly Pick<Recipe, "id" | "requiredIngredients">[];
  ownedIngredientIds?: readonly string[];
}): string | null {
  if (input.makingStep === "SAUCE") {
    return findInitialSauceIdForRound({
      roundKind: input.roundKind,
      recipe: input.recipe,
      dinnerTargetRecipes: input.dinnerTargetRecipes,
    });
  }
  if (input.makingStep !== "CHEESE" && input.makingStep !== "TOPPING") return null;
  if (input.roundKind === "FREE_COOK" || isFreeCookRecipe(input.recipe)) return null;
  const category = input.makingStep === "CHEESE" ? "cheese" : "topping";
  const ids = preBakeCategoryIdsOf(input.recipe, category);
  if (ids.length === 0) return null;
  if (!input.ownedIngredientIds) return ids[0] ?? null;
  return ids.find((id) => input.ownedIngredientIds!.includes(id)) ?? null;
}

/**
 * Issue #1432: 「ソース未塗布・未選択のまま次の工程へ進んで最後にゲート失敗する」のを防ぐ事前確認判定。
 *
 * - 通常注文（`GUIDED`）・ランチラッシュ（`LUNCH_RUSH`）・練習（`PRACTICE`）:
 *   レシピに焼く前のソースが必要なら警告対象。ソースなしが正解のレシピは警告しない（`null`）。
 * - 特別注文（`DINNER`）:
 *   実レシピならその材料表から判定。ターゲット選択ラウンド（汎用 `free-cook`）では、残っている未完了
 *   ターゲット（`dinnerTargetRecipes`）の**すべて**が焼く前のソースを必要とする場合だけ警告対象にする
 *   （1品でもソースなしが正解のターゲットが残っていれば警告しない）。
 * - メニュー開発（`FREE_COOK`）:
 *   開発対象の中身は伏せられているため、ヒントや既知食材ですでに開示されたソース（`disclosedSauceIds`）だけを
 *   根拠にする。開示前に出すとソースの要否という手がかりを漏らしてしまう。
 *
 * 警告するのは SAUCE 工程を出ようとした時で、ソースが 1 つも塗られていない（`sauceIds` も `sauceDeposits` も空）場合だけ。
 * 返すのは必要なソースの材料 id（空にならない）か、警告不要の `null`。
 */
export function missingSauceWarning(input: {
  roundKind: RoundKind;
  recipe: Pick<Recipe, "id" | "requiredIngredients">;
  makingStep: string;
  pizza: Pick<PizzaState, "sauceIds" | "sauceDeposits">;
  disclosedSauceIds?: readonly string[];
  dinnerTargetRecipes?: readonly Pick<Recipe, "id" | "requiredIngredients">[];
}): string[] | null {
  if (input.makingStep !== "SAUCE") return null;
  if (input.pizza.sauceIds.length > 0 || (input.pizza.sauceDeposits?.length ?? 0) > 0) return null;

  let needed: string[];
  if (input.roundKind === "FREE_COOK") {
    needed = [...new Set(input.disclosedSauceIds ?? [])];
  } else if (input.roundKind === "DINNER") {
    if (!isFreeCookRecipe(input.recipe)) {
      needed = preBakeSauceIdsOf(input.recipe);
    } else if (input.dinnerTargetRecipes && input.dinnerTargetRecipes.length > 0) {
      const perTarget = input.dinnerTargetRecipes.map(preBakeSauceIdsOf);
      if (perTarget.some((ids) => ids.length === 0)) return null;
      needed = [...new Set(perTarget.flat())];
    } else {
      return null;
    }
  } else {
    if (isFreeCookRecipe(input.recipe)) return null;
    needed = preBakeSauceIdsOf(input.recipe);
  }
  return needed.length > 0 ? needed : null;
}

/**
 * Issue #1446: 「チーズ0個のまま次の工程へ進む／焼成して最後にゲート失敗する」のを防ぐ事前確認判定。
 *
 * - `timing: "STEP_EXIT"`: CHEESE 工程を出ようとした時にチーズが 0 個なら警告。
 * - `timing: "BAKE"`: 焼く前（PREPARE の最終工程で「焼く！」を押した時）にチーズが 0 個なら警告。
 * - 通常注文（`GUIDED`）・ランチラッシュ（`LUNCH_RUSH`）・練習（`PRACTICE`）:
 *   レシピに焼く前のチーズが必要なら警告対象。チーズなしレシピは警告しない（`null`）。
 * - 特別注文（`DINNER`）:
 *   実レシピならその材料表から判定。汎用ラウンドでは残っている未完了ターゲットのすべてが焼く前のチーズを
 *   必要とする場合だけ警告対象にする。
 * - メニュー開発（`FREE_COOK`）:
 *   ヒントや既知食材ですでに開示されたチーズ（`disclosedCheeseIds`）だけを根拠にし、未開示ヒントを漏らさない。
 */
export function missingCheeseWarning(input: {
  timing: "STEP_EXIT" | "BAKE";
  roundKind: RoundKind;
  recipe: Pick<Recipe, "id" | "requiredIngredients">;
  makingStep: string;
  pizza: Pick<PizzaState, "toppings">;
  disclosedCheeseIds?: readonly string[];
  dinnerTargetRecipes?: readonly Pick<Recipe, "id" | "requiredIngredients">[];
}): string[] | null {
  if (input.timing === "STEP_EXIT" && input.makingStep !== "CHEESE") return null;
  const hasAnyCheese = input.pizza.toppings.some((t) => getIngredient(t.ingredientId)?.category === "cheese");
  if (hasAnyCheese) return null;

  let needed: string[];
  if (input.roundKind === "FREE_COOK") {
    needed = [...new Set(input.disclosedCheeseIds ?? [])];
  } else if (input.roundKind === "DINNER") {
    if (!isFreeCookRecipe(input.recipe)) {
      needed = preBakeCategoryIdsOf(input.recipe, "cheese");
    } else if (input.dinnerTargetRecipes && input.dinnerTargetRecipes.length > 0) {
      const perTarget = input.dinnerTargetRecipes.map((r) => preBakeCategoryIdsOf(r, "cheese"));
      if (perTarget.some((ids) => ids.length === 0)) return null;
      needed = [...new Set(perTarget.flat())];
    } else {
      return null;
    }
  } else {
    if (isFreeCookRecipe(input.recipe)) return null;
    needed = preBakeCategoryIdsOf(input.recipe, "cheese");
  }
  return needed.length > 0 ? needed : null;
}
