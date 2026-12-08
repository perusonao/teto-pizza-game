import { describe, expect, it, vi } from "vitest";

vi.mock("../logic/progression/progressionModelFlag", () => ({
  PROGRESSION_MODEL_ID: "shop",
  PROGRESSION_MODEL_DEV_KEY: "teto.dev.progressionModel",
  progressionModelId: () => "shop",
}));

import { getIngredient, INGREDIENTS } from "../data/ingredients";
import { descriptionAliasesFor } from "../data/ingredientDescriptionAliases";
import { MENU_CATALOG } from "../data/menuCatalog";
import { getRecipe, type RecipeId } from "../data/recipes";
import { EMPTY_SHOP_PROGRESS } from "../logic/progression/shopProgress";
import { shopHintBoardFor, type ShopHintStateInputs } from "../state/shopHintState";
import {
  MASKED_INGREDIENT_PLACEHOLDER,
  maskRecipeDescription,
  maskRecipeDescriptionForBoard,
  revealedIngredientIdsFromBoard,
} from "./dexDescriptionMask";

function boardInputs(
  overrides: Partial<Omit<ShopHintStateInputs, "shop">> & { shop?: Partial<ShopHintStateInputs["shop"]> } = {},
): ShopHintStateInputs {
  return {
    dex: overrides.dex ?? [{ recipeId: "margherita", discovered: true, bestScore: 60, bestStars: 2, timesMade: 1 }],
    ownedIngredientIds: overrides.ownedIngredientIds ?? ["tomato-sauce", "mozzarella", "basil"],
    discoveryHintFacts: overrides.discoveryHintFacts ?? {},
    discoveryHintPurchases: overrides.discoveryHintPurchases ?? {},
    shop: { ...EMPTY_SHOP_PROGRESS, reputation: 400, ...overrides.shop },
  };
}

describe("maskRecipeDescription (Phase 4 UI P7)", () => {
  it("masks every unrevealed required ingredient with fixed 3-char 「？？？」 (no length leak)", () => {
    const margherita = getRecipe("margherita")!;
    const masked = maskRecipeDescription(margherita, new Set());
    expect(masked).toBe("？？？・？？？・？？？だけで作る、いちばんシンプルで奥が深いピザ。");
    expect(MASKED_INGREDIENT_PLACEHOLDER).toHaveLength(3);
  });

  it("longest-match priority: revealing 「トマトソース」 does not corrupt it when 「トマト」 is still unrevealed", () => {
    const veggie = getRecipe("veggie-supreme-pizza")!;
    // tomato-sauce revealed, fresh-tomato (トマト) unrevealed
    const withSauce = maskRecipeDescription(veggie, new Set(["tomato-sauce"]));
    expect(withSauce).toContain("トマトソースと？？？に、？？？、？？？、");
    expect(withSauce).not.toContain("？？？ソース");

    // fresh-tomato (トマト) revealed, tomato-sauce unrevealed
    const withTomato = maskRecipeDescription(veggie, new Set(["fresh-tomato"]));
    expect(withTomato).toContain("？？？と？？？に、？？？、トマト、");
    expect(withTomato).not.toContain("トマトソース");
  });

  it("longest-match priority: 「フレッシュトマト」 is masked as a whole, never leaving 「フレッシュ？？？」", () => {
    const chilean = getRecipe("chilean-napolitana")!;
    const masked = maskRecipeDescription(chilean, new Set());
    expect(masked).toBe("？？？に？？？と？？？をのせた、チリ風のさっぱりした一枚。");
    expect(masked).not.toContain("フレッシュ");
  });

  it("longest-match priority: 「生ハム」 vs 「ハム」 and 「オリーブオイル」 vs 「オリーブ」 never partially corrupt", () => {
    const synthetic = {
      description: "オリーブオイルと生ハムに、ハムとオリーブをのせた一枚。",
      requiredIngredients: [
        { ingredientId: "olive-oil", minCount: 1 },
        { ingredientId: "prosciutto-crudo", minCount: 1 },
        { ingredientId: "ham", minCount: 1 },
        { ingredientId: "black-olive", minCount: 1 },
      ],
    };
    const masked = maskRecipeDescription(synthetic, new Set(["olive-oil", "prosciutto-crudo"]));
    expect(masked).toBe("オリーブオイルと生ハムに、？？？と？？？をのせた一枚。");
  });

  it("descriptionAliases: masks alternate spellings and reveals them when the ingredient is revealed", () => {
    const cases: readonly [RecipeId, string, string][] = [
      ["bismarck", "egg", "卵"],
      ["aussie", "onion", "玉ねぎ"],
      ["chilean-napolitana", "fresh-tomato", "フレッシュトマト"],
      ["veggie-supreme-pizza", "black-olive", "オリーブ"],
      ["yuzu-shrimp-pizza", "shrimp", "えび"],
      ["diavola-pizza", "spicy-salami", "サラミ"],
      ["goulash-pizza", "paprika-powder", "パプリカ"],
    ];
    for (const [recipeId, ingredientId, alias] of cases) {
      const recipe = getRecipe(recipeId)!;
      const hidden = maskRecipeDescription(recipe, new Set())!;
      expect(hidden, `${recipeId}: alias ${alias} must be masked`).not.toContain(alias);
      const shown = maskRecipeDescription(recipe, new Set([ingredientId]))!;
      expect(shown, `${recipeId}: alias ${alias} must appear once ${ingredientId} is revealed`).toContain(alias);
    }
  });

  it("the recipe's own name never appears in an undiscovered recipe's public description (all ingredients revealed or not)", () => {
    const recipe = { nameJa: "カレーピザ", description: "カレーケチャップを塗った生地に、チキンをのせた、日本風のカレーピザ。", requiredIngredients: [], mysteryLock: false };
    expect(maskRecipeDescription(recipe, new Set())).not.toContain("カレーピザ");
    expect(maskRecipeDescription(recipe, new Set())).toContain("日本風の？？？。");
    const withIngredient = { ...recipe, requiredIngredients: [{ ingredientId: "tomato-sauce", minCount: 1 }] };
    expect(maskRecipeDescription(withIngredient, new Set(["tomato-sauce"]))).not.toContain("カレーピザ");
  });

  it("primary proposal (a): negative statements about absent ingredients stay visible", () => {
    const marinara = getRecipe("marinara")!;
    expect(maskRecipeDescription(marinara, new Set())).toBe(
      "？？？と？？？、？？？だけ。チーズを使わない、ナポリ生まれの下町ピザ。",
    );

    const bianca = getRecipe("pizza-bianca")!;
    expect(maskRecipeDescription(bianca, new Set())).toBe(
      "トマトソースを使わない、？？？と？？？だけのシンプルな白いピザ。ローマ生まれの飾らない一枚。",
    );

    const porcini = getRecipe("porcini-pizza")!;
    expect(maskRecipeDescription(porcini, new Set())).toBe(
      "ソースを使わず、？？？と？？？、？？？、？？？をのせた、きのこの香りの一枚。",
    );
  });

  it("primary proposal (b): mysteryLock recipe (fugazza) hides the description completely", () => {
    const fugazza = getRecipe("fugazza")!;
    expect(fugazza.mysteryLock).toBe(true);
    expect(maskRecipeDescription(fugazza, new Set())).toBeNull();
    expect(maskRecipeDescription(fugazza, new Set(["olive-oil", "onion", "oregano"]))).toBeNull();
  });

  it("primary proposal (d): sauce is masked until SAUCE is revealed; dough shape / cooking method words are never masked", () => {
    const boardBefore = shopHintBoardFor(boardInputs(), "bismarck")!;
    const before = maskRecipeDescriptionForBoard(boardBefore)!;
    expect(before).toBe("？？？と？？？の上に？？？をのせて焼き上げる、まんなかがとろ〜り輝くピザ。");
    expect(before).toContain("焼き上げる");

    const boardWithSauce = shopHintBoardFor(
      boardInputs({ shop: { hintRevealsByRecipe: { bismarck: ["sauce"] } } }),
      "bismarck",
    )!;
    expect(maskRecipeDescriptionForBoard(boardWithSauce)).toBe(
      "トマトソースと？？？の上に？？？をのせて焼き上げる、まんなかがとろ〜り輝くピザ。",
    );
  });

  it("reveal linkage: research hints, carried-over Pitz hints, and Research Entry unlock facts all unmask their ingredients", () => {
    // Carried-over Pitz hint (ing:bacon) + shop hint (ing:mozzarella) + Research unlock fact (egg, acquired last) on aussie
    const board = shopHintBoardFor(
      boardInputs({
        ownedIngredientIds: ["tomato-sauce", "mozzarella", "basil", "onion", "bacon", "egg"],
        discoveryHintFacts: { aussie: ["ing:bacon"] },
        shop: { hintRevealsByRecipe: { aussie: ["ing:mozzarella"] } },
      }),
      "aussie",
    )!;
    const revealed = revealedIngredientIdsFromBoard(board);
    expect(revealed.has("bacon")).toBe(true);
    expect(revealed.has("mozzarella")).toBe(true);
    expect(revealed.has("egg")).toBe(true);
    expect(revealed.has("onion")).toBe(false);
    expect(maskRecipeDescription(getRecipe("aussie")!, revealed)).toBe(
      "モッツァレラにベーコン、卵、？？？をのせた、ボリュームたっぷりの一枚。",
    );
  });

  it("sweep across all 60 MENU_CATALOG recipes: with 0 reveals, no required ingredient name or alias leaks", () => {
    for (const entry of MENU_CATALOG) {
      const recipe = getRecipe(entry.recipeId)!;
      const masked = maskRecipeDescription(recipe, new Set(), INGREDIENTS);
      if (recipe.mysteryLock) {
        expect(masked, recipe.id).toBeNull();
        continue;
      }
      expect(masked, recipe.id).not.toBeNull();
      for (const req of recipe.requiredIngredients) {
        const ing = getIngredient(req.ingredientId)!;
        const terms = [ing.nameJa, ...descriptionAliasesFor(ing.id)];
        for (const term of terms) {
          expect(masked!, `${recipe.id} leaked ${ing.id} (${term}) -> ${masked}`).not.toContain(term);
        }
      }
    }
  });
});
