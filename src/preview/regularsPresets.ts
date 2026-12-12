/**
 * 常連 1.0 PR-4（設計書 §6.6-5）: 検証用プリセットの中身（Preview／DEV 限定。`./regularsPreview.ts` の `?regularsPreset=<名前>`）。
 * 節目到達・リクエスト・断る・常連帳を短時間で見るための状態だけを持つ。数値は ../state/regularsTuning.ts の閾値（15/40/80/130）に合わせてある。
 */
import type { RegularRecord, RegularsSaveState } from "../state/save/regularsSave";
import { EMPTY_REGULARS_SAVE } from "../state/save/regularsSave";

const rec = (sat: number, served: number, ms: readonly number[], req = 0): RegularRecord => ({ sat, served, ms, req, reqAt: 0 });

function preset(byCustomer: RegularsSaveState["byCustomer"], extra: Partial<RegularsSaveState> = {}): RegularsSaveState {
  return Object.freeze({ ...EMPTY_REGULARS_SAVE, byCustomer: Object.freeze(byCustomer), ...extra });
}

/** 各プリセットは関数（呼ばれるまで何も作らない）。本番ビルドでは呼び出し側ごと静的に除去されるので、モジュール全体が捨てられる。 */
const BUILDERS: Readonly<Record<string, () => RegularsSaveState>> = {
  /** フミさん 満足度 28（節目 2「常連」まであと 12）・リクエスト待ち 0。節目到達とリクエストを短時間で見る（設計書 §6.6-5 の例）。 */
  "fumi-28": () => preset({ fumi: rec(28, 8, [1]) }, { boardServed: 12 }),
  /** フミさん 満足度 38（あと 2 で「常連」）。1 回の提供で節目に届く。 */
  "fumi-38": () => preset({ fumi: rec(38, 10, [1]) }, { boardServed: 14 }),
  /** 10 人が揃った常連帳（会えている人は全員。節目 0〜4 がばらける）。常連帳の HV 用。 */
  "book-full": () => preset({
    fumi: rec(130, 50, [1, 2, 3, 4], 4),
    sota: rec(85, 30, [1, 2, 3], 2),
    kenji: rec(45, 14, [1, 2], 1),
    takuya: rec(28, 9, [1]),
    yui: rec(16, 5, [1]),
    ren: rec(8, 3, []),
    mika: rec(0, 1, []),
    akari: rec(42, 12, [1, 2], 1),
  }, { boardServed: 124 }), // = 各常連の提供回数の合計（保存層が引き上げる下限と同じ）
  /** 「断れる」を使い切った状態（あと 2 件で回復）。断るの案内を見る。 */
  "decline-spent": () => preset({ fumi: rec(20, 6, [1]) }, { boardServed: 10, declineAt: 12 }),
};

export const REGULARS_PRESET_NAMES: readonly string[] = Object.keys(BUILDERS);

/** 名前のプリセットを作る（未知・null は null。`toString` などの継承キーも拾わない）。 */
export function regularsPresetByName(name: string | null): RegularsSaveState | null {
  if (name === null || !Object.prototype.hasOwnProperty.call(BUILDERS, name)) return null;
  return BUILDERS[name]();
}
