import { afterEach, describe, expect, it, vi } from "vitest";

/**
 * 本編購入 1.0 PR-2（docs/design/TETO_PURCHASE_1.0_DESIGN_2026-12-14.md §3・§4）: 鍵の配線。
 * 購入の機能フラグは本番 OFF のまま。ここでは判定を `setFullGameAccessOverride` で差し替えて、未購入と購入済みの両方を確かめる。
 */
import { MENU_CATALOG } from "../../data/menuCatalog";
import { STARTER_INGREDIENT_IDS } from "../../data/ingredients";
import { activeProgressionModel, completeReputationTable } from "../../logic/progression/progressionModel";
import { activeShopCatalog, settleAwaitingMenu } from "../../logic/progression/shopProgression";
import { EMPTY_SHOP_PROGRESS, type ShopProgressState } from "../../logic/progression/shopProgress";
import type { DexEntry } from "../dex";
import { createInitialGameState, gameReducer, type GameState } from "../gameReducer";
import { regularForRecipe } from "../regulars";
import { DEFAULT_SHOP_GROWTH_SAVE, type ShopGrowthSaveState } from "../save/shopGrowthSave";
import { isShopHintTarget } from "../shopHintState";
import { hasFullGameAccess } from "./entitlement";
import { FREE_CHAPTER_MAX, FREE_REGULARS_MAX } from "./freeScope";
import {
  canExpandToRankLevel,
  currentFullGameAccess,
  installFullGameAccessResolver,
  isMenuChapterAllowed,
  menuChapterLimit,
  refreshFullGameAccess,
  setFullGameAccessOverride,
} from "./fullGameAccess";

// 他の拡張テストと同じく、旧（OFF）経路の店の規模・常連で拡張だけを見る。
vi.mock("../shopScaleFlag", () => import("../../test/legacyShopScaleOff"));
vi.mock("../regularsFlag", () => import("../../test/legacyRegularsOff"));

afterEach(() => {
  setFullGameAccessOverride(null);
});

const chapterOf = (id: string) => MENU_CATALOG.find((e) => e.recipeId === id)?.chapter ?? null;
const CHAPTER_1 = MENU_CATALOG.filter((e) => e.chapter === 1).map((e) => e.recipeId as string);
const CHAPTER_2 = MENU_CATALOG.filter((e) => e.chapter === 2).map((e) => e.recipeId as string);

/** 全 60 品が図鑑にあり、評判は最後の段階まで届いている（保存された段位なし = 段階は評判どおり）。 */
const everything = (): { dex: DexEntry[]; shop: ShopProgressState } => ({
  dex: MENU_CATALOG.map((e) => ({ recipeId: e.recipeId, discovered: true, bestScore: 10, bestStars: 1, timesMade: 1 })),
  shop: { ...EMPTY_SHOP_PROGRESS, reputation: 400 },
});

describe("判定と鍵の表", () => {
  it("判定が渡されていない間（e2e・単体テスト）は、差し替えが無いかぎり常に本編を持っている扱い", () => {
    expect(currentFullGameAccess()).toBe(true);
    expect(refreshFullGameAccess()).toBe(true);
    expect(menuChapterLimit()).toBe(Number.POSITIVE_INFINITY);
  });

  it("渡された判定を最初に要ったとき 1 回だけ読み、refresh で読み直す", () => {
    let answer = false;
    let reads = 0;
    installFullGameAccessResolver(() => {
      reads++;
      return answer;
    });
    try {
      expect(currentFullGameAccess()).toBe(false);
      expect(currentFullGameAccess()).toBe(false);
      expect(reads).toBe(1);
      answer = true;
      expect(currentFullGameAccess()).toBe(false);
      expect(refreshFullGameAccess()).toBe(true);
      expect(reads).toBe(2);
    } finally {
      installFullGameAccessResolver(null);
    }
  });

  it("本番の判定（hasFullGameAccess）を渡しても、購入の機能が OFF なら true", () => {
    installFullGameAccessResolver(() => hasFullGameAccess(null));
    try {
      expect(currentFullGameAccess()).toBe(true);
    } finally {
      installFullGameAccessResolver(null);
    }
  });

  it("未購入: メニューは第1章まで、拡張は一人前（level 3）まで。カタログ外のレシピは鍵の対象外", () => {
    expect(menuChapterLimit(false)).toBe(FREE_CHAPTER_MAX);
    expect(isMenuChapterAllowed(1, false)).toBe(true);
    expect(isMenuChapterAllowed(2, false)).toBe(false);
    expect(isMenuChapterAllowed(null, false)).toBe(true);
    expect(canExpandToRankLevel(3, false)).toBe(true);
    expect(canExpandToRankLevel(4, false)).toBe(false);
    expect(canExpandToRankLevel(6, false)).toBe(false);
  });

  it("購入済み: どの章もどの段位も鍵なし", () => {
    expect(isMenuChapterAllowed(5, true)).toBe(true);
    expect(canExpandToRankLevel(6, true)).toBe(true);
  });

  it("差し替えは currentFullGameAccess と、既定の引数を読む関数すべてに効く", () => {
    setFullGameAccessOverride(false);
    expect(currentFullGameAccess()).toBe(false);
    expect(isMenuChapterAllowed(2)).toBe(false);
    expect(canExpandToRankLevel(4)).toBe(false);
    setFullGameAccessOverride(null);
    expect(currentFullGameAccess()).toBe(true);
  });
});

describe("メニュー（進行モデル）", () => {
  it("未購入: 全 60 品を判明していても、メニューは第1章の 12 品だけ", () => {
    setFullGameAccessOverride(false);
    const model = activeProgressionModel();
    const menu = model.menuRecipeIds(everything());
    expect([...menu].sort()).toEqual([...CHAPTER_1].sort());
    expect(menu).toHaveLength(12);
    expect(model.isOnMenu(CHAPTER_1[0], everything())).toBe(true);
    expect(model.isOnMenu(CHAPTER_2[0], everything())).toBe(false);
  });

  it("購入済み（と機能 OFF）: 今と同じく全 60 品", () => {
    const model = activeProgressionModel();
    expect(model.menuRecipeIds(everything())).toHaveLength(60);
    setFullGameAccessOverride(true);
    expect(model.menuRecipeIds(everything())).toHaveLength(60);
  });

  it("権利が外れたら第2章以降はメニューから外れ、戻れば戻る。セーブ（図鑑・評判）は何も変えない", () => {
    const model = activeProgressionModel();
    const inputs = everything();
    setFullGameAccessOverride(true);
    expect(model.isOnMenu(CHAPTER_2[0], inputs)).toBe(true);
    setFullGameAccessOverride(false);
    expect(model.isOnMenu(CHAPTER_2[0], inputs)).toBe(false);
    setFullGameAccessOverride(true);
    expect(model.isOnMenu(CHAPTER_2[0], inputs)).toBe(true);
    expect(inputs).toEqual(everything());
  });

  it("未購入: 第2章のレシピは「段階がまだ開いていない」と読む（研究・ヒントの候補にならず、作れば判明として待つ）", () => {
    setFullGameAccessOverride(false);
    const model = activeProgressionModel();
    expect(model.isRecipeStageOpen(CHAPTER_1[0], everything())).toBe(true);
    expect(model.isRecipeStageOpen(CHAPTER_2[0], everything())).toBe(false);
  });

  it("未購入でも第2章の材料は段階どおり開く（D-4: Pitz で買える）", () => {
    const model = activeProgressionModel();
    const inputs = { ...everything(), ownedIngredientIds: STARTER_INGREDIENT_IDS, unlockedForShopIngredientIds: [], inventory: {} };
    const owned = model.resolveEntitlement(inputs).unlockedForShopIngredientIds;
    setFullGameAccessOverride(false);
    expect(model.resolveEntitlement(inputs).unlockedForShopIngredientIds).toEqual(owned);
    expect(model.isChapterOpen(2, inputs)).toBe(true);
  });

  it("未購入のメニューに出る常連は 3 人まで（第1章のレシピの担当がちょうど 3 人）", () => {
    setFullGameAccessOverride(false);
    const menu = activeProgressionModel().menuRecipeIds(everything());
    const regulars = new Set(menu.map((id) => regularForRecipe(id)).filter((k) => k !== null));
    expect(regulars.size).toBe(FREE_REGULARS_MAX);
  });
});

describe("判明済みレシピのメニュー入り（settleAwaitingMenu）", () => {
  const table = completeReputationTable();
  const awaiting: ShopProgressState = {
    ...EMPTY_SHOP_PROGRESS,
    reputation: 120,
    awaitingMenuRecipeIds: [CHAPTER_2[0], CHAPTER_2[1]],
  };

  it("未購入（第1章まで）: 第2章の段階が開いていても待ったまま。ボーナスも払わない", () => {
    const settled = settleAwaitingMenu(awaiting, table, activeShopCatalog(), Number.POSITIVE_INFINITY, menuChapterLimit(false));
    expect(settled.enteredRecipeIds).toEqual([]);
    expect(settled.shop).toBe(awaiting);
  });

  it("購入後: 待っていたレシピがメニューに入り、そのとき 1 回だけボーナスを払う（いつもの判明のボーナス）", () => {
    const settled = settleAwaitingMenu(awaiting, table, activeShopCatalog(), Number.POSITIVE_INFINITY, menuChapterLimit(true));
    expect(settled.enteredRecipeIds).toEqual([CHAPTER_2[0], CHAPTER_2[1]]);
    expect(settled.reputationGained).toBe(table.menuDevelopmentBonus * 2);
    const again = settleAwaitingMenu(settled.shop, table, activeShopCatalog(), Number.POSITIVE_INFINITY, menuChapterLimit(true));
    expect(again.enteredRecipeIds).toEqual([]);
  });

  it("上限を渡さなければ今と同じ（既定は上限なし）", () => {
    expect(settleAwaitingMenu(awaiting, table, activeShopCatalog()).enteredRecipeIds).toHaveLength(2);
  });
});

describe("店の拡張（EXPAND_SHOP）", () => {
  const growth = (rank: number): ShopGrowthSaveState => ({ ...DEFAULT_SHOP_GROWTH_SAVE, rank });
  function fresh(rank: number, reputation: number, pitz = 5000): GameState {
    const dex: DexEntry[] = [{ recipeId: "margherita", discovered: true, bestScore: 10, bestStars: 1, timesMade: 1 }];
    const shop = { ...EMPTY_SHOP_PROGRESS, reputation };
    const unlocked = activeProgressionModel().resolveEntitlement({
      dex,
      ownedIngredientIds: STARTER_INGREDIENT_IDS,
      unlockedForShopIngredientIds: [],
      inventory: {},
      shop,
    }).unlockedForShopIngredientIds;
    return createInitialGameState(dex, STARTER_INGREDIENT_IDS, pitz, {}, [], unlocked, {}, {}, undefined, [], {}, shop, null, growth(rank));
  }
  const expand = (s: GameState, targetRank: number) => gameReducer(s, { type: "EXPAND_SHOP", targetRank });

  it("未購入: 一人前（level 3）へは今どおり拡張できる", () => {
    setFullGameAccessOverride(false);
    const next = expand(fresh(2, 45), 3);
    expect(next.shopGrowth?.rank).toBe(3);
  });

  it("未購入: 職人（level 4）へは拡張しない（状態はそのまま、Pitz も減らない）", () => {
    setFullGameAccessOverride(false);
    const s = fresh(3, 120);
    expect(expand(s, 4)).toBe(s);
  });

  it("購入済み: 職人へ拡張でき、拡張費は今どおり払う（D-1）", () => {
    setFullGameAccessOverride(true);
    const s = fresh(3, 120);
    const next = expand(s, 4);
    expect(next.shopGrowth?.rank).toBe(4);
    expect(next.pitzBalance).toBeLessThan(s.pitzBalance);
  });
});

describe("ヒントの対象", () => {
  const state = { shop: { ...EMPTY_SHOP_PROGRESS, reputation: 120 } };

  it("未購入: 第2章のレシピはヒントの対象にしない。第1章は今どおり", () => {
    // 機能 OFF（今）: 評判 120 なら第1章・第2章とも対象（鍵が効いたから false になる、を確かめるための陽性対照）。
    expect(chapterOf(CHAPTER_2[0])).toBe(2);
    expect(isShopHintTarget(state, CHAPTER_1[0])).toBe(true);
    expect(isShopHintTarget(state, CHAPTER_2[0])).toBe(true);
    setFullGameAccessOverride(false);
    expect(isShopHintTarget(state, CHAPTER_1[0])).toBe(true);
    expect(isShopHintTarget(state, CHAPTER_2[0])).toBe(false);
  });
});
