/**
 * 常連システム 1.0 の数値（docs/design/TETO_REGULARS-SYSTEM_1.0_DESIGN_2026-12-06.md §6。Owner 判断 D-1〜D-20 は
 * PR #1056 のコメント 2026-12-07 で「すべて推奨どおり、D-1 は B」と確定）。
 *
 * 定数だけを置く（関数は ./regulars.ts）。値を変えるときは、ここと設計書 §6 の表を同じ PR で直し、
 * ./regularsTuning.gate.test.ts の期待値も Owner 決定の記録つきで更新する（§6.6）。
 *
 * 満足度の上限と節目の数はセーブ層（./save/regularsSave.ts）が読み込みの検証に使う値と同じものを参照する（二重管理しない）。
 */
import { REGULAR_MILESTONE_COUNT, REGULAR_SATISFACTION_MAX } from "./save/regularsSave";

// ---------------------------------------------------------------------------------------------
// 満足度（§6.1・D-2・D-19）
// ---------------------------------------------------------------------------------------------

/** ★1〜★5 の満足度の増減（添字 = ★ − 1）。下げ幅（最大 2）は上げ幅（最小 3）より小さい（P3）。 */
export const SATISFACTION_BY_STARS: readonly [number, number, number, number, number] = Object.freeze([-2, -1, 3, 4, 5]) as readonly [
  number,
  number,
  number,
  number,
  number,
];

/** ボードの条件を達成した通常の注文への上乗せ。 */
export const SATISFACTION_CONDITION_BONUS = 1;

/** リクエスト（こだわり注文）成功への上乗せ。リクエストでは条件の上乗せ（上）は付かない（置き換え）。 */
export const SATISFACTION_REQUEST_BONUS = 4;

/** 満足度の上限（D-19: 最後の節目と同じ 130）。下限は 0（P3。定数にしない）。 */
export const SATISFACTION_MAX = REGULAR_SATISFACTION_MAX;

// ---------------------------------------------------------------------------------------------
// 節目（§6.2・D-3・D-4）
// ---------------------------------------------------------------------------------------------

export interface RegularMilestone {
  /** 節目の番号 1..4（セーブの `ms` に入る値）。 */
  readonly level: 1 | 2 | 3 | 4;
  /** 節目の名前（D-3）。 */
  readonly nameJa: string;
  /** 満足度の閾値。 */
  readonly at: number;
  /** 初めて届いたときに 1 回だけ入る評判。 */
  readonly reputation: number;
  /** 初めて届いたときに 1 回だけ入る Pitz。 */
  readonly pitz: number;
}

/** 4 段階（D-3）。節目 1 でその常連からリクエストが来るようになる（D-4）。 */
export const MILESTONES: readonly RegularMilestone[] = Object.freeze(
  (
    [
      { level: 1, nameJa: "顔なじみ", at: 15, reputation: 2, pitz: 0 },
      { level: 2, nameJa: "常連", at: 40, reputation: 4, pitz: 100 },
      { level: 3, nameJa: "お得意さま", at: 80, reputation: 6, pitz: 200 },
      { level: 4, nameJa: "大ファン", at: 130, reputation: 10, pitz: 300 },
    ] satisfies RegularMilestone[]
  ).map((m) => Object.freeze(m)),
);

/** リクエストを出せるようになる節目（D-4: 節目 1）。 */
export const REQUEST_UNLOCK_MILESTONE = 1;

/** 節目の数（セーブ層と同じ値。./regularsTuning.gate.test.ts が MILESTONES の長さと一致することを固定する）。 */
export const MILESTONE_COUNT = REGULAR_MILESTONE_COUNT;

// ---------------------------------------------------------------------------------------------
// 常連リクエスト（こだわり注文）（§6.4・D-6・D-7・D-8）
// ---------------------------------------------------------------------------------------------

/** ボードの枠を補充する（提供・断る）たびに 1 回だけ抽選する発生確率。 */
export const REQUEST_CHANCE_PER_REFILL = 0.2;

/** ボード上に同時に出せるリクエストの数。 */
export const REQUEST_MAX_ON_BOARD = 1;

/** 1 人ごとの待ち: リクエストが終わってから（成功・未達・断る）ボードの注文をこの件数提供するまで、その常連は次を出さない。 */
export const REQUEST_COOLDOWN_PER_REGULAR = 6;

/** 全体の間隔: 前のリクエストが終わってからボードの注文をこの件数提供するまで、誰もリクエストを出さない。 */
export const REQUEST_GLOBAL_GAP = 3;

/**
 * リクエストの条件（プレイヤーの到達段階で決める）。
 * - 到達段階 1〜2: ★4 以上。
 * - 到達段階 3 以上: ★4 以上 50%・時間 50%。時間は通常の時間条件（`orderTimeLimitMs`）の 85% を 5 秒単位で切り上げ。
 */
export const REQUEST_CONDITION_TABLE = Object.freeze({
  minStars: 4 as const,
  /** この到達段階から時間条件も出る。 */
  timeFromStage: 3,
  /** 時間条件が出る段階での、時間条件の割合。 */
  timeShare: 0.5,
  /** 通常の時間条件に掛ける割合。 */
  timeFactor: 0.85,
  /** 切り上げの単位（ms）。 */
  timeRoundMs: 5_000,
});

/** リクエスト成功の報酬（未達は通常の注文として精算し、これは付かない）。Pitz は注文レシピの段階係数を掛けて丸める。 */
export const REQUEST_REWARD = Object.freeze({ pitz: 60, reputation: 2 });

// ---------------------------------------------------------------------------------------------
// 断る（§6.5・D-1 B）
// ---------------------------------------------------------------------------------------------

/** 通常の注文を断る権利（貯めは 1 回）は、使ってからボードの注文をこの件数提供すると回復する。リクエストを断るのは制限なし。 */
export const DECLINE_RECHARGE_ORDERS = 2;
