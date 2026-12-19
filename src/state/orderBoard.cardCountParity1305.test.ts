import { describe, expect, it } from "vitest";
import { RECIPES, type Recipe } from "../data/recipes";
import { INGREDIENTS, getIngredient } from "../data/ingredients";
import { getReferencePizza } from "../data/referencePizza";
import { getPlayerReferencePizza } from "../data/playerReference";
import { completionPolicyForRound } from "./roundKind";
import { evaluatePizzaCompletion } from "../logic/completionGate";
import { computeScoringV2 } from "../logic/scoringV2";
import { createEmptyPizza, type PizzaState } from "./pizzaState";
import { buildIdealSauceFixture } from "../data/referencePizza";
import { orderBoardCardView, orderFeasibility, type OrderBoardInputs } from "./orderBoard";

/**
 * Issue #1305 (定期テストプレイ #57): 「注文カードに出る材料の個数」と「実際に必要な個数・提供時の判定」が
 * 食い違わないことを、全レシピで固定する。現行 main では食い違いは再現しなかったため、再発検知の回帰テスト。
 *
 * 表示（カードの必要数）= 在庫判定（orderFeasibility）= 見本の配置数 = 採点の理想量 = 完成ゲート（order 方針）の最低数。
 */

const OWNED_ALL: OrderBoardInputs = {
  dex: [],
  ownedIngredientIds: INGREDIENTS.map((i) => i.id),
  unlockedForShopIngredientIds: [],
  inventory: Object.fromEntries(INGREDIENTS.map((i) => [i.id, 99])),
  pitzBalance: 9999,
};

function card(recipe: Recipe, inputs: OrderBoardInputs = OWNED_ALL) {
  const view = orderBoardCardView({ id: "board-1", recipeId: recipe.id, condition: null }, inputs, 1);
  if (!view) throw new Error(`no card for ${recipe.id}`);
  return view;
}

describe("#1305 注文カードの材料個数 = 判定", () => {
  it("カードの必要数は、見本の配置数（採点の理想量・プレイヤー見本）と全レシピで一致する", () => {
    const mismatches: string[] = [];
    for (const recipe of RECIPES) {
      const view = card(recipe);
      const scoring = getReferencePizza(recipe.id);
      const player = getPlayerReferencePizza(recipe);
      for (const row of view.ingredients) {
        const ingredient = getIngredient(row.ingredientId);
        if (ingredient?.placement !== "scatter") continue;
        const s = scoring?.pieceGroups.find((g) => g.ingredientId === row.ingredientId)?.positions.length;
        const p = player.pieceGroups.find((g) => g.ingredientId === row.ingredientId)?.positions.length;
        if ((s !== undefined && s !== row.need) || (p !== undefined && p !== row.need)) {
          mismatches.push(`${recipe.id}/${row.ingredientId}: card=${row.need} scoring=${s} player=${p}`);
        }
      }
    }
    expect(mismatches).toEqual([]);
  });

  it("在庫を必要数ちょうど／1 個不足／十分にしたとき、カードの ✓✗・在庫・不足数と orderFeasibility が一致する", () => {
    const mismatches: string[] = [];
    for (const recipe of RECIPES) {
      for (const req of recipe.requiredIngredients) {
        const ingredient = getIngredient(req.ingredientId);
        if (!ingredient?.unlockCondition) continue; // 常備材料は無制限（個数を出さない）
        const need = ingredient.placement === "scatter" ? Math.max(1, req.minCount) : 1;
        for (const have of [0, need - 1, need, need + 2]) {
          const inputs: OrderBoardInputs = { ...OWNED_ALL, inventory: { ...OWNED_ALL.inventory, [req.ingredientId]: have } };
          const row = card(recipe, inputs).ingredients.find((r) => r.ingredientId === req.ingredientId)!;
          const feasibility = orderFeasibility(recipe, inputs);
          const shortage = feasibility.shortages.find((s) => s.ingredientId === req.ingredientId);
          const ok = have >= need;
          const consistent =
            row.ok === ok && row.need === need && row.have === have &&
            (ok ? shortage === undefined : shortage?.need === need && shortage.have === have);
          if (!consistent) mismatches.push(`${recipe.id}/${req.ingredientId} have=${have} need=${need}`);
        }
      }
    }
    expect(mismatches).toEqual([]);
  });

  it("カード表示どおりの個数で作ると、完成ゲート（recipe / order 両方針）は PASS し、量係数は 1（減点なし）", () => {
    const failures: string[] = [];
    let checked = 0;
    for (const recipe of RECIPES) {
      const reference = getReferencePizza(recipe.id);
      if (!reference?.sauce) continue; // 見本のない／ソースなしの行は採点側の固定対象外
      const view = card(recipe);
      const toppings = view.ingredients.flatMap((row) => {
        const ingredient = getIngredient(row.ingredientId);
        if (ingredient?.placement !== "scatter") return [];
        const positions = reference.pieceGroups.find((g) => g.ingredientId === row.ingredientId)?.positions ?? [];
        // カードの個数ぶんだけ、見本の位置に置く（位置は理想、個数は表示どおり）。
        return Array.from({ length: row.need }, (_, i) => ({ id: `${recipe.id}-${row.ingredientId}-${i}`, ingredientId: row.ingredientId, ...(positions[i] ?? { x: 50, y: 50 }) }));
      });
      // spread 系（ソース・オイル・はちみつ等）は sauceIds に入れて 1 個として数える（カード表示も 1）。
      const spreadIds = view.ingredients.filter((row) => getIngredient(row.ingredientId)?.placement === "spread").map((row) => row.ingredientId);
      const pizza: PizzaState = { ...createEmptyPizza(), sauceIds: [...new Set([reference.sauce.ingredientId, ...spreadIds])], sauceDeposits: buildIdealSauceFixture(), toppings };
      for (const policy of ["recipe", "order"] as const) {
        const verdict = evaluatePizzaCompletion(recipe, pizza, policy);
        if (verdict.status === "FAILED" && !["UNDERBAKED", "OVERBAKED", "UNDERSEARED", "OVERSEARED", "INSUFFICIENT_SAUCE"].includes(verdict.reason)) {
          failures.push(`${recipe.id} ${policy}: ${verdict.reason}/${verdict.ingredientId ?? ""}`);
        }
      }
      const quantity = computeScoringV2(recipe, pizza).components.quantity;
      if (!("factor" in quantity)) failures.push(`${recipe.id}: quantity unavailable`);
      else if (quantity.factor !== 1) failures.push(`${recipe.id}: quantity factor ${quantity.factor}`);
      checked += 1;
    }
    expect(checked).toBeGreaterThan(50); // 空振り（全レシピ skip）で緑にならないこと
    expect(failures).toEqual([]);
  });

  it("ボード注文のラウンド種別は GUIDED（完成は各材料 1 個〜、理想量は表示個数）で、order 方針は Lunch Rush / Dinner だけ", () => {
    expect(completionPolicyForRound({ roundKind: "GUIDED" })).toBe("recipe");
    expect(completionPolicyForRound({ roundKind: "LUNCH_RUSH" })).toBe("order");
    expect(completionPolicyForRound({ roundKind: "DINNER" })).toBe("order");
  });
});
