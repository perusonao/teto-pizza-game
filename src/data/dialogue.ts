import type { BakeLevel5, BakeState } from "../logic/bake";
import type { Order, OrderRequester } from "./orders";
import { recipeMaterialsOfCategory } from "./recipeMaterials";
import { getRecipeIndex, type Recipe } from "./recipes";

export type Speaker = "teto" | OrderRequester;

export interface DialogueLine {
  speaker: Speaker;
  id: string;
  textJa: string;
}

/**
 * Deterministically rotates through `variants` using `seed`. No randomness and no
 * play-history state — the same (recipe, outcome) always maps to the same seed, but
 * different recipes/outcomes land on different variants so lines don't feel identical
 * across a run of several pizzas.
 */
function pickVariant<T>(variants: readonly T[], seed: number): T {
  const index = ((seed % variants.length) + variants.length) % variants.length;
  return variants[index];
}

const TETO_ORDER_VARIANTS = [
  (name: string) => `よし！${name}を作ろう！生地にソースを塗って好きなトッピングを選んでね。`,
  (name: string) => `${name}か、腕が鳴るな！まずは生地にソースを塗るところからだ。`,
  (name: string) => `よーし、今日は${name}に挑戦だ！トッピングは好きに選んでいいぞ。`,
] as const;

const TETO_NO_SAUCE_ORDER_VARIANTS = [
  (name: string) => `よし！${name}を作ろう！生地を広げて好きなトッピングをのせてね。`,
  (name: string) => `${name}か、腕が鳴るな！まずは生地を広げるところからだ。`,
  (name: string) => `よーし、今日は${name}に挑戦だ！トッピングは好きに選んでいいぞ。`,
] as const;

export function buildTetoOrderLine(recipe: Recipe): DialogueLine {
  const hasPreBakeSauce = recipeMaterialsOfCategory(recipe, "sauce", { preBakeOnly: true }).length > 0;
  const variants = hasPreBakeSauce ? TETO_ORDER_VARIANTS : TETO_NO_SAUCE_ORDER_VARIANTS;
  const template = pickVariant(variants, getRecipeIndex(recipe.id));
  return { speaker: "teto", id: `order.teto.${recipe.id}`, textJa: template(recipe.nameJa) };
}

/** Issue #212: Teto's line on a Lunch Rush order that cannot be made with the stock on hand. */
export function buildTetoShortageLine(recipe: Recipe): DialogueLine {
  return {
    speaker: "teto",
    id: `order.teto.shortage.${recipe.id}`,
    textJa: `うーん、${recipe.nameJa}の材料が足りないな…。この注文は今回はスキップしよう！`,
  };
}

const TETO_BAKE_VARIANTS = [
  (name: string) =>
    `${name}、いい香りがしてきたぞ…色の変化をよく見て、ちょうどいいタイミングで取り出そう！`,
  (name: string) => `おっ、${name}のいい匂いだ！色をしっかり見て、ベストな瞬間で取り出すぞ！`,
] as const;

export function buildTetoBakeLine(recipe: Recipe): DialogueLine {
  const template = pickVariant(TETO_BAKE_VARIANTS, getRecipeIndex(recipe.id));
  return { speaker: "teto", id: `bake.teto.${recipe.id}`, textJa: template(recipe.nameJa) };
}

const TETO_RESULT_VARIANTS: Record<BakeState, readonly ((name: string) => string)[]> = {
  perfect: [
    (name) => `${name}、いい焼き色だ！これはうまく焼けたぞ！`,
    (name) => `よし、${name}が完璧に焼けた！我ながらいい仕事だ！`,
  ],
  raw: [
    (name) => `${name}、もう少し焼いてもよかったかもな…`,
    (name) => `うーん、${name}はちょっと早く出しすぎたか…次はもう少し粘ってみよう。`,
  ],
  burnt: [
    (name) => `${name}、ちょっと焼きすぎたな…次はうまくやろう！`,
    (name) => `おっと、${name}が香ばしくなりすぎた…！次は早めに取り出すぞ。`,
  ],
};

/** Issue #1447: at ★5 (top rating), even if bake is near-miss (惜しい), praise the finished pizza instead of emitting a negative regret line. */
const TETO_RESULT_STAR5_NEAR_VARIANTS = [
  (name: string) => `${name}、すごくおいしく仕上がったぞ！最高の出来だ！`,
  (name: string) => `よし、${name}は大成功だ！自信をもって出せる一枚だな！`,
] as const;

export function buildTetoResultLine(
  recipe: Recipe,
  bakeState: BakeState,
  bakeResult: number | null,
  bakeLevel5: BakeLevel5 | null = null,
  stars: number | null = null,
): DialogueLine {
  const seed = getRecipeIndex(recipe.id) + Math.floor(bakeResult ?? 0);
  if (
    stars !== null &&
    stars >= 5 &&
    bakeState === "perfect" &&
    (bakeLevel5 === "underdone" || bakeLevel5 === "overdone")
  ) {
    const template = pickVariant(TETO_RESULT_STAR5_NEAR_VARIANTS, seed);
    return {
      speaker: "teto",
      id: `result.teto.${bakeState}.${recipe.id}`,
      textJa: template(recipe.nameJa),
    };
  }
  // Issue #968: the RESULT pill uses the finer five-level bake judgement. When that pill says
  // 「惜しい」, select an existing direction-specific correction instead of praising the bake
  // merely because the coarser scoring/dialogue state is still `perfect`.
  const commentState = bakeLevel5 === "underdone" ? "raw" : bakeLevel5 === "overdone" ? "burnt" : bakeState;
  const variants = TETO_RESULT_VARIANTS[commentState];
  const template = pickVariant(variants, seed);
  return {
    speaker: "teto",
    id: `result.teto.${bakeState}.${recipe.id}`,
    textJa: template(recipe.nameJa),
  };
}

const REPEAT_ORDER_VARIANTS = [
  (name: string) => `また${name}が食べたいな！今日もお願いしてもいい？`,
  (name: string) => `${name}、また食べたくなっちゃった！今日はそれでお願い！`,
  (name: string) => `今日の気分は${name}かな。また作ってくれる？`,
] as const;

/**
 * Order-time line for the regular who requested it. Undiscovered recipes keep their existing hand-written
 * flavor text from ORDERS (unchanged, including the first-play Margherita intro).
 * Once a recipe is already in the dex, a rotating "repeat order" line is used instead
 * so replaying the same recipe doesn't show the exact same request every time.
 */
export function buildCustomerOrderLine(
  order: Order,
  recipe: Recipe,
  dex: string[],
): DialogueLine {
  const alreadyDiscovered = dex.includes(recipe.id);
  if (!alreadyDiscovered) {
    return { speaker: order.requestedBy, id: order.id, textJa: order.lineJa };
  }
  const template = pickVariant(REPEAT_ORDER_VARIANTS, getRecipeIndex(recipe.id));
  return { speaker: order.requestedBy, id: `${order.id}.repeat`, textJa: template(recipe.nameJa) };
}
