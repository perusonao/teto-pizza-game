/**
 * 上級注文 1.0 の数値の固定（設計書 §6.5-1）。Owner 判断 A-1〜A-23 は PR #1137 のコメント 2026-12-11 で「すべて推奨案」と確定。
 * 値を変える PR は ./advancedOrdersTuning.ts・設計書の表・このテストを同時に、Owner 決定の記録つきで直す。
 */
import { describe, expect, it } from "vitest";
import { completeReputationTable } from "../logic/progression/progressionModel";
import { chapterForReputation } from "../logic/progression/shopProgression";
import { ADVANCED_ORDERS_ENABLED, isAdvancedOrdersEnabled } from "./advancedOrdersFlag";
import {
  ADVANCED_BAKE_GUIDE_FADE_END_S,
  ADVANCED_BAKE_GUIDE_FADE_START_S,
  ADVANCED_BONUS_PITZ_BY_STARS,
  ADVANCED_BONUS_REPUTATION_BY_STARS,
  ADVANCED_CHANCE_PER_NEW_ORDER,
  ADVANCED_KIND_WEIGHTS,
  ADVANCED_MAX_ON_BOARD,
  ADVANCED_MET_MIN_STARS,
  ADVANCED_ORDER_KINDS,
  ADVANCED_UNLOCK_PLAYER_STAGE,
} from "./advancedOrdersTuning";

describe("上級注文 1.0 の数値（仮置き・Owner 決定 2026-12-11）", () => {
  it("フラグは本番 ON（A-19・Owner 決定 2026-12-14）", () => {
    expect(ADVANCED_ORDERS_ENABLED).toBe(true);
    expect(isAdvancedOrdersEnabled()).toBe(true);
  });

  it("種類は記憶注文と焼き上級の 2 つ", () => {
    expect([...ADVANCED_ORDER_KINDS]).toEqual(["MEMORY", "BAKE"]);
  });

  it("A-1: 一人前（評判 40、ボードの段階 2）から解放", () => {
    expect(ADVANCED_UNLOCK_PLAYER_STAGE).toBe(2);
    const floors = completeReputationTable().chapterFloors;
    // 一人前の床（評判 40）でちょうど段階 2、その手前（駆け出し）は段階 1。
    expect(chapterForReputation(40, floors)).toBe(ADVANCED_UNLOCK_PLAYER_STAGE);
    expect(chapterForReputation(39, floors)).toBe(ADVANCED_UNLOCK_PLAYER_STAGE - 1);
  });

  it("A-2〜A-5: 新しく引く注文 1 件ごとに 25%・同時 1 枚・記憶 50：焼き 50", () => {
    expect(ADVANCED_CHANCE_PER_NEW_ORDER).toBe(0.25);
    expect(ADVANCED_MAX_ON_BOARD).toBe(1);
    expect({ ...ADVANCED_KIND_WEIGHTS }).toEqual({ MEMORY: 50, BAKE: 50 });
  });

  it("A-9: 焼き上級のフェードは 0.6 秒 → 1.2 秒", () => {
    expect(ADVANCED_BAKE_GUIDE_FADE_START_S).toBe(0.6);
    expect(ADVANCED_BAKE_GUIDE_FADE_END_S).toBe(1.2);
    expect(ADVANCED_BAKE_GUIDE_FADE_START_S).toBeLessThan(ADVANCED_BAKE_GUIDE_FADE_END_S);
  });

  it("A-12・A-13: ★3 以上で達成、★3 +40／★4 +60／★5 +90 Pitz・評判 +1／+2／+2", () => {
    expect(ADVANCED_MET_MIN_STARS).toBe(3);
    expect([...ADVANCED_BONUS_PITZ_BY_STARS]).toEqual([0, 0, 40, 60, 90]);
    expect([...ADVANCED_BONUS_REPUTATION_BY_STARS]).toEqual([0, 0, 1, 2, 2]);
  });

  it("未達の★（★1・★2）にはボーナスが無く、★が上がるほど減らない", () => {
    for (let i = 0; i < ADVANCED_MET_MIN_STARS - 1; i++) {
      expect(ADVANCED_BONUS_PITZ_BY_STARS[i]).toBe(0);
      expect(ADVANCED_BONUS_REPUTATION_BY_STARS[i]).toBe(0);
    }
    for (let i = 1; i < 5; i++) {
      expect(ADVANCED_BONUS_PITZ_BY_STARS[i]).toBeGreaterThanOrEqual(ADVANCED_BONUS_PITZ_BY_STARS[i - 1]);
      expect(ADVANCED_BONUS_REPUTATION_BY_STARS[i]).toBeGreaterThanOrEqual(ADVANCED_BONUS_REPUTATION_BY_STARS[i - 1]);
    }
  });
});
