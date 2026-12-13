import { describe, expect, it } from "vitest";
import { isRegularsEnabled, REGULARS_ENABLED } from "./regularsFlag";
import {
  DECLINE_RECHARGE_ORDERS,
  MILESTONE_COUNT,
  MILESTONES,
  REQUEST_CHANCE_PER_REFILL,
  REQUEST_CONDITION_TABLE,
  REQUEST_COOLDOWN_PER_REGULAR,
  REQUEST_GLOBAL_GAP,
  REQUEST_MAX_ON_BOARD,
  REQUEST_REWARD,
  REQUEST_UNLOCK_MILESTONE,
  SATISFACTION_BY_STARS,
  SATISFACTION_CONDITION_BONUS,
  SATISFACTION_MAX,
  SATISFACTION_REQUEST_BONUS,
} from "./regularsTuning";
import { REGULAR_MILESTONE_COUNT, REGULAR_SATISFACTION_MAX } from "./save/regularsSave";

/**
 * 常連システム 1.0 §6.6-2（docs/design/TETO_REGULARS-SYSTEM_1.0_DESIGN_2026-12-06.md）: 数値は Owner 決定
 * （判断表 D-1〜D-20、PR #1056 のコメント 2026-12-07「すべて推奨どおり、D-1 は B」）。ここで全部の値を固定し、うっかりの変更を CI で止める。
 * 値を変えるときは regularsTuning.ts・設計書 §6 の表・このテストを同じ PR で、Owner 決定の記録つきで直す。
 */
describe("regulars tuning gate (Owner 2026-12-07)", () => {
  it("フラグ REGULARS_ENABLED は本番 ON（Owner 決定 2026-12-13）", () => {
    expect(REGULARS_ENABLED).toBe(true);
    expect(isRegularsEnabled()).toBe(true);
  });

  it("D-2: ★1 −2／★2 −1／★3 +3／★4 +4／★5 +5、条件 +1、リクエスト成功 +4", () => {
    expect([...SATISFACTION_BY_STARS]).toEqual([-2, -1, 3, 4, 5]);
    expect(SATISFACTION_CONDITION_BONUS).toBe(1);
    expect(SATISFACTION_REQUEST_BONUS).toBe(4);
    expect(Object.isFrozen(SATISFACTION_BY_STARS)).toBe(true);
  });

  it("D-19: 上限 130（セーブ層の検証値と同じ）", () => {
    expect(SATISFACTION_MAX).toBe(130);
    expect(SATISFACTION_MAX).toBe(REGULAR_SATISFACTION_MAX);
  });

  it("D-3 / D-4: 4 段階 15/40/80/130、評判 +2/+4/+6/+10・Pitz 0/100/200/300、節目 1 でリクエスト解放", () => {
    expect(MILESTONES.map((m) => [m.level, m.nameJa, m.at, m.reputation, m.pitz])).toEqual([
      [1, "顔なじみ", 15, 2, 0],
      [2, "常連", 40, 4, 100],
      [3, "お得意さま", 80, 6, 200],
      [4, "大ファン", 130, 10, 300],
    ]);
    expect(MILESTONE_COUNT).toBe(4);
    expect(MILESTONES).toHaveLength(REGULAR_MILESTONE_COUNT);
    expect(MILESTONES[MILESTONES.length - 1].at).toBe(SATISFACTION_MAX);
    expect(REQUEST_UNLOCK_MILESTONE).toBe(1);
    expect(Object.isFrozen(MILESTONES)).toBe(true);
    for (const m of MILESTONES) expect(Object.isFrozen(m)).toBe(true);
  });

  it("D-8: リクエストは補充ごと 20%・同時 1 件・1 人ごと待ち 6 件・全体の間隔 3 件・成功で Pitz +60×段階係数・評判 +2", () => {
    expect(REQUEST_CHANCE_PER_REFILL).toBe(0.2);
    expect(REQUEST_MAX_ON_BOARD).toBe(1);
    expect(REQUEST_COOLDOWN_PER_REGULAR).toBe(6);
    expect(REQUEST_GLOBAL_GAP).toBe(3);
    expect(REQUEST_REWARD).toEqual({ pitz: 60, reputation: 2 });
    expect(REQUEST_CONDITION_TABLE).toEqual({ minStars: 4, timeFromStage: 3, timeShare: 0.5, timeFactor: 0.85, timeRoundMs: 5000 });
  });

  it("D-1 B: 通常の注文を断る権利は 2 件提供ごとに 1 回（貯め 1）", () => {
    expect(DECLINE_RECHARGE_ORDERS).toBe(2);
  });
});
