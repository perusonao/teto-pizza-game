import { getIngredient } from "./ingredients";
import { recipeMaterialsOfCategory } from "./recipeMaterials";
import type { Recipe } from "./recipes";
import { isRequiredSauceTooThin } from "../logic/completionGate";
import { countUsedIngredient } from "../logic/scoring";
import { isSqueezeIngredientId } from "../logic/squeeze";
import type { PizzaState } from "../state/pizzaState";
import type { MakingStep } from "../state/gameReducer";
import type { DialogueLine } from "./dialogue";
import { isFreeCookRecipe } from "./freeCook";

/** Progression 2.0 Phase 3-2 (Issue #194): a free-cook round has no recipe, so its hint names
 *  no target ingredient -- it only explains the current step and that skipping it is allowed. */
const FREE_COOK_STEP_HINTS: Partial<Record<MakingStep, { text: string; explicit: string }>> = {
  SAUCE: {
    text: "好きなソースを選んでぬろう（なしでもOK）",
    explicit: "ソースを選んで、ピザを指でなぞるとぬれるよ。ぬらずに「次へ」でもOK！",
  },
  CHEESE: {
    text: "好きなチーズをのせよう（なしでもOK）",
    explicit: "チーズを選んでピザをタップするとのせられるよ。何枚でもOK！",
  },
  TOPPING: {
    text: "好きな具をのせて「焼く！」",
    explicit: "持っている材料なら何でものせられるよ。組み合わせ次第で新しいピザが見つかるかも！",
  },
};
const FREE_COOK_FALLBACK_HINT = "好きな材料を組み合わせて、新しいレシピを試してみよう！";

/** Progression 2.0 Phase 3-3 (Issue #198): pre-first-discovery hint escalation. Reuses the
 *  existing Free Cooking hint slot (`buildHintLine`'s free-cook branch below) -- no separate
 *  hint/discovery system. Index 0 is never read (level 0 keeps the untouched
 *  `FREE_COOK_STEP_HINTS`/`FREE_COOK_FALLBACK_HINT` copy above, so a brand-new player's very
 *  first free-cook attempt, and any player who has already discovered something, sees exactly
 *  the pre-existing text). `GameState.preDiscoveryFreeCookAttempts` counts non-matching
 *  (ORIGINAL/AMBIGUOUS/INCOMPLETE_MATCH/FAILED) free-cook rounds while the Dex is still
 *  completely empty (../state/gameReducer.ts's CONFIRM_BAKE); `Math.min(attempts, 3)` caps the
 *  escalation at the most explicit line rather than growing forever. Each level still leaves
 *  something for the player to do themselves -- level 1/2 never name an ingredient outright,
 *  and even level 3's concrete steps require the player to actually place them. */
const FREE_COOK_DISCOVERY_HINT_LEVELS: readonly string[] = [
  "",
  "気になる色の材料が3つあるよ…赤・白・緑を探してみよう！",
  "赤いソース、とろける白いチーズ、香る緑のハーブを合わせてみたら？",
  "トマトソースを塗って、モッツァレラをのせて、バジルをちらして焼いてみよう！",
];

/** Dough Shaping 2.0: the DOUGH step's own hint copy (press / spread / gather, design §6.3) -- concise, and distinct from every recipe's
 *  sauce copy so it never silently falls through to a misleading "塗ろう" (sauce) line before sauce is even reachable. */
export const DOUGH2_HINT = "押してつぶして、外へなでて広げよう";
export const DOUGH2_HINT_EXPLICIT =
  "まんなかを押してつぶし、中心から外へなでて広げよう。うすくなった所は、外から内へなでると寄せられるよ！";

/** The pre-Dough-2.0 DOUGH hint lines (radial stretch / shrink). Phase 5 (K6 = a): nothing writes them any more -- `buildHintLine`
 *  returns the two lines above -- but a save or a pending-round journal written earlier can still carry one in `state.hint`, so
 *  GameScreen keeps mapping these two texts to the lines above at display time. */
export const LEGACY_DOUGH_HINT = "生地を伸ばしたり縮めたりして形を整えよう";
export const LEGACY_DOUGH_HINT_EXPLICIT =
  "指で外側へなぞると伸び、内側へ戻すと縮むよ。伸ばしすぎても、縮めてやり直せるよ！";

/** Shared fallback / step-completion copy for guided rounds (Issue #954). */
export const SAUCE_FALLBACK_HINT = "まずはソースを塗ってみて！ピザを指でなぞると塗れるよ。";
export const SAUCE_FALLBACK_HINT_EXPLICIT = "ピザを指でなぞると、ソースが塗れるよ。ふちの近くまで広げてみて！";
export const SAUCE_DONE_HINT = "ソースが塗れたよ！準備ができたら「次へ」を押そう。";
/** Play-test fix (2026-12-11): the required sauce is on the pizza but still below the amount the bake check asks for
 *  (../logic/completionGate.ts `isRequiredSauceTooThin`), so the hint never says "塗れたよ" while baking would refuse. */
export const SAUCE_THIN_HINT = "ソースがまだ少ないよ。もっと広く塗ってみよう！";
export const SAUCE_THIN_HINT_EXPLICIT = "ソースがまだ少ないよ。指をはなさずに、ふちの近くまでくるくる広げてみて！";
export const CHEESE_DONE_HINT = "チーズがのったよ！準備ができたら「次へ」を押そう。";
/** #883: a required cheese is past the amount the recipe asks for (the same `minCount` the Reference / quantity score uses). A warning only -- placing is never blocked (extra cheese is allowed and only costs a little, see scoringV2/quantityComponent.ts). */
export const CHEESE_EXCESS_HINT = "チーズがのりすぎかも。多いと少し点が下がるよ。準備ができたら「次へ」を押そう。";
export const STEP_NEXT_FALLBACK_HINT = "準備ができたら「次へ」を押そう。";
export const DEFAULT_READY_HINT = "いい感じ！「焼く！」を押してみよう。";

function defaultCheeseExplicitHint(nameJa: string): string {
  return `${nameJa}を選んでピザをタップするとのせられるよ。まんべんなく広げてみて！`;
}

function defaultToppingExplicitHint(ingredientId: string, nameJa: string): string {
  if (isSqueezeIngredientId(ingredientId)) {
    return `${nameJa}を選んで、ピザをタップかなぞるとのせられるよ！`;
  }
  return `${nameJa}を選んでピザをタップするとのせられるよ。バランスよく並べてみて！`;
}

interface RecipeHintSet {
  empty: string;
  emptyHint: string;
  missing: Record<string, string>;
  missingHint?: Record<string, string>;
  ready: string;
}

export const RECIPE_HINTS: Record<string, RecipeHintSet> = {
  margherita: {
    empty: "指でくるくるなぞってトマトソースを塗ろう！",
    emptyHint: "ピザを指でなぞると、トマトソースが塗れるよ。ふちの近くまで大胆に広げてみて！",
    missing: {
      // Issue #954: every cheese/topping (including mozzarella/basil) is placed universally by
      // selecting the chip and tapping the pizza (tray-drag is only an optional extra for
      // mozzarella/basil in reference mode, never on-pizza drag). Match the real tap gesture.
      mozzarella: "とろっとしたモッツァレラを選んで、タップでのせよう！",
      basil: "香り高いバジルを選んで、タップでのせたら完成に近いよ！",
    },
    missingHint: {
      mozzarella: "モッツァレラを選んでピザをタップするとのせられるよ。まんべんなく広げてみて！",
      basil: "バジルを選んでピザをタップするとのせられるよ。バランスよく並べてみて！",
    },
    ready: DEFAULT_READY_HINT,
  },
  marinara: {
    empty: "指でくるくるなぞってトマトソースを塗ろう！",
    emptyHint: "指でくるくるなぞると塗れるよ。ふちの近くまで大胆に広げてみて！",
    missing: {
      garlic: "にんにくをぱらぱらっと散らしてみて！香りが決め手だよ。",
      oregano: "オレガノを振ったら、ナポリの下町の味になるよ！",
    },
    ready: "シンプルだけど本格的！そろそろ焼いちゃおう。",
  },
  "quattro-formaggi": {
    empty: "指でくるくるなぞってオリーブオイルを塗ろう！",
    emptyHint: "指でなぞるとオリーブオイルが広がるよ。ふちの近くまでしっかり塗ってみて！",
    missing: {
      mozzarella: "まずはモッツァレラをのせて土台を作ろう！",
      gorgonzola: "ゴルゴンゾーラも忘れずに、少しクセのある香りが決め手だよ！",
      parmigiano: "パルミジャーノを削ってのせると香ばしくなるよ！",
      fontina: "とろけるフォンティーナで仕上げよう！",
    },
    ready: "4種のチーズが勢ぞろい！とろとろに焼き上げよう！",
  },
  genovese: {
    empty: "指でくるくるなぞって緑のソースを塗ろう！",
    emptyHint: "指でなぞると緑のソースが広がるよ。ふちの近くまで大胆に塗ってみて！",
    missing: {
      mozzarella: "モッツァレラをのせて、まろやかさをプラスしよう！",
      "cherry-tomato": "チェリートマトを散らすと彩りがぐっと良くなるよ！",
    },
    ready: "彩り鮮やかになった！そろそろ焼いてみよう。",
  },
  bismarck: {
    empty: "指でくるくるなぞってトマトソースを塗ろう！",
    emptyHint: "指でくるくるなぞると塗れるよ。ふちの近くまで大胆に広げてみて！",
    missing: {
      mozzarella: "モッツァレラをたっぷりのせよう！",
      egg: "まんなかに卵をのせたら、ビスマルクらしくなるよ！",
    },
    ready: "卵がまんなかで輝いてる！焼いてみよう。",
  },
  funghi: {
    empty: "指でくるくるなぞってトマトソースを塗ろう！",
    emptyHint: "指でなぞるとトマトソースが塗れるよ。ふちの近くまで大胆に広げてみて！",
    missing: {
      mozzarella: "モッツァレラをのせて土台を作ろう！",
      mushroom: "マッシュルームをたっぷりのせて、香り豊かに仕上げよう！",
    },
    ready: "きのこの香りがいい感じ！そろそろ焼いてみよう。",
  },
  // Multi-Sauce S3 / Square Dough E-2: two required sauces. The first (tomato-sauce) uses empty / emptyHint, the second (olive-oil) uses missing["olive-oil"].
  "grandma-pizza": {
    empty: "指でくるくるなぞってトマトソースを塗ろう！",
    emptyHint: "指でくるくるなぞると塗れるよ。ふちの近くまで広げてみて！",
    missing: {
      "olive-oil": "オリーブオイルも塗ってみよう！",
    },
    ready: DEFAULT_READY_HINT,
  },
  // Expansion Batch 19 (#774): two required sauces, as grandma-pizza. The first sauce uses empty / emptyHint, the second (olive-oil) uses missing["olive-oil"]. The wording names no recipe (Anti-Oracle).
  "pesto-burrata-pizza": {
    empty: "指でくるくるなぞってソースを塗ろう！",
    emptyHint: "指でくるくるなぞると塗れるよ。ふちの近くまで広げてみて！",
    missing: {
      "olive-oil": "オリーブオイルも塗ってみよう！",
    },
    ready: DEFAULT_READY_HINT,
  },
  "pizza-alla-crudaiola": {
    empty: "指でくるくるなぞってソースを塗ろう！",
    emptyHint: "指でくるくるなぞると塗れるよ。ふちの近くまで広げてみて！",
    missing: {
      "olive-oil": "オリーブオイルも塗ってみよう！",
    },
    ready: DEFAULT_READY_HINT,
  },
  // Expansion Batch 20-A (#790): two required sauces, as the Batch 19 recipes. The second sauce (honey) uses missing["honey"]. The wording names no recipe (Anti-Oracle).
  "pesto-noci-pizza": {
    empty: "指でくるくるなぞってソースを塗ろう！",
    emptyHint: "指でくるくるなぞると塗れるよ。ふちの近くまで広げてみて！",
    missing: {
      honey: "はちみつも塗ってみよう！",
    },
    ready: DEFAULT_READY_HINT,
  },
};

export function buildHintLine(
  recipe: Recipe,
  pizza: PizzaState,
  makingStep: MakingStep,
  isExplicitHint = false,
  preDiscoveryFreeCookAttempts = 0,
  /** Issue #1375: replaces the TOPPING step's ready line while baking would still fail (../state/searNotice.ts `searHintJa`). */
  notReadyText?: string | null,
): DialogueLine {
  if (makingStep === "DOUGH") {
    return {
      speaker: "yui",
      id: `hint.dough.${recipe.id}`,
      textJa: isExplicitHint ? DOUGH2_HINT_EXPLICIT : DOUGH2_HINT,
    };
  }

  if (isFreeCookRecipe(recipe)) {
    const discoveryHintLevel = Math.min(Math.max(preDiscoveryFreeCookAttempts, 0), 3);
    if (discoveryHintLevel > 0) {
      return {
        speaker: "yui",
        id: `hint.free-cook.discovery-level-${discoveryHintLevel}`,
        textJa: FREE_COOK_DISCOVERY_HINT_LEVELS[discoveryHintLevel],
      };
    }
    const stepHint = FREE_COOK_STEP_HINTS[makingStep];
    return {
      speaker: "yui",
      id: `hint.free-cook.${makingStep}`,
      textJa: stepHint ? (isExplicitHint ? stepHint.explicit : stepHint.text) : FREE_COOK_FALLBACK_HINT,
    };
  }

  const hints = RECIPE_HINTS[recipe.id];
  const readyText = hints?.ready ?? DEFAULT_READY_HINT;
  const sauceReqs = recipeMaterialsOfCategory(recipe, "sauce", { preBakeOnly: true });
  const cheeseReqs = recipeMaterialsOfCategory(recipe, "cheese", { preBakeOnly: true });
  const toppingReqs = recipeMaterialsOfCategory(recipe, "topping", { preBakeOnly: true });

  // Issue #954: each PREPARE step only inspects its own category's pre-bake requirements, so an
  // untouched earlier step never bleeds forward (e.g. SAUCE text lingering on CHEESE) and a
  // satisfied current step never bleeds ahead (e.g. CHEESE text showing on SAUCE before 次へ).
  let text: string;
  if (makingStep === "SAUCE") {
    // Issue #521 S2: EVERY required sauce is checked, in requirement order.
    const missingSauce = sauceReqs.find((req) => !pizza.sauceIds.includes(req.ingredientId));
    if (missingSauce) {
      if (missingSauce === sauceReqs[0]) {
        text = isExplicitHint ? (hints?.emptyHint ?? SAUCE_FALLBACK_HINT_EXPLICIT) : (hints?.empty ?? SAUCE_FALLBACK_HINT);
      } else {
        const name = getIngredient(missingSauce.ingredientId)?.nameJa ?? "ソース";
        const base = hints?.missing[missingSauce.ingredientId] ?? `${name}も塗ってみよう！`;
        text = isExplicitHint ? (hints?.missingHint?.[missingSauce.ingredientId] ?? base) : base;
      }
    } else if (sauceReqs.length > 0 && isRequiredSauceTooThin(recipe, pizza)) {
      text = isExplicitHint ? SAUCE_THIN_HINT_EXPLICIT : SAUCE_THIN_HINT;
    } else if (cheeseReqs.length > 0 || toppingReqs.length > 0) {
      text = sauceReqs.length > 0 ? SAUCE_DONE_HINT : STEP_NEXT_FALLBACK_HINT;
    } else {
      text = readyText;
    }
  } else if (makingStep === "CHEESE") {
    const missingCheese = cheeseReqs.find((req) => countUsedIngredient(pizza, req.ingredientId) < req.minCount);
    if (missingCheese) {
      const name = getIngredient(missingCheese.ingredientId)?.nameJa ?? "チーズ";
      text = isExplicitHint
        ? (hints?.missingHint?.[missingCheese.ingredientId] ?? defaultCheeseExplicitHint(name))
        : (hints?.missing[missingCheese.ingredientId] ?? `${name}をのせてみよう！`);
    } else if (cheeseReqs.some((req) => countUsedIngredient(pizza, req.ingredientId) > req.minCount)) {
      // #883: over the target -- say so during the step, not only on the RESULT screen.
      text = CHEESE_EXCESS_HINT;
    } else if (toppingReqs.length > 0) {
      text = cheeseReqs.length > 0 ? CHEESE_DONE_HINT : STEP_NEXT_FALLBACK_HINT;
    } else {
      text = readyText;
    }
  } else if (makingStep === "TOPPING") {
    const missingTopping = toppingReqs.find((req) => countUsedIngredient(pizza, req.ingredientId) < req.minCount);
    if (missingTopping) {
      const name = getIngredient(missingTopping.ingredientId)?.nameJa ?? "具材";
      text = isExplicitHint
        ? (hints?.missingHint?.[missingTopping.ingredientId] ?? defaultToppingExplicitHint(missingTopping.ingredientId, name))
        : (hints?.missing[missingTopping.ingredientId] ?? `${name}をのせてみよう！`);
    } else {
      text = notReadyText ?? readyText;
    }
  } else {
    text = readyText;
  }

  return { speaker: "yui", id: `hint.${recipe.id}`, textJa: text };
}
