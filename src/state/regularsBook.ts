/**
 * 常連 1.0 PR-4 — 常連帳（設計書 §5.4）に出す値を作る純関数。
 *
 * 画面（../screens/RegularsBookScreen.tsx）はここが返す値をそのまま描く。数値の計算は ./regulars.ts と ./regularsTuning.ts が持ち、
 * ここは「10 人をどう並べ、誰をシルエットにし、詳細シートに何を出すか」だけを決める（読み取り専用。状態は変えない）。
 */
import { ORDER_CUSTOMERS, orderCustomerByKey, type OrderCustomerKey } from "../data/orderCustomers";
import { regularByKey, regularHeartLevel, regularRecordOf } from "./regulars";
import { MILESTONES } from "./regularsTuning";
import type { RegularsSaveState } from "./save/regularsSave";
import { t } from "../i18n";
import { ja } from "../i18n/ja";

/** 登場段階 1..5 の呼び名（シルエットの「有名店で会える」用。../logic/progression/shopRank.ts の stage と同じ語）。 */
export const STAGE_NAMES_JA: readonly [string, string, string, string, string] = Object.freeze([...ja.stateCopy.regularsBook.stageNames]) as readonly [
  string,
  string,
  string,
  string,
  string,
];

export interface RegularsBookInputs {
  /** 店の段階 1..5（評判から決まる。登場段階に届いた常連が「会える」）。 */
  playerStage: number;
  /** メニューにある（発見済みの）レシピ ID。詳細シートの担当レシピを「色つき／？」に分ける。 */
  menuRecipeIds: readonly string[];
}

export interface RegularsBookNext {
  nameJa: string;
  /** 次の節目までの満足度の残り（0 以上）。 */
  remaining: number;
  reputation: number;
  pitz: number;
}

export interface RegularsBookRecipe {
  recipeId: string;
  /** メニューにある（色つき）。無ければ「？」。 */
  inMenu: boolean;
}

export interface RegularsBookEntry {
  key: OrderCustomerKey;
  nameJa: string;
  debutStage: number;
  /** 会える（登場段階に届いた、または既に提供したことがある）。false ならシルエット。 */
  met: boolean;
  /** シルエットの下の文（「有名店で会える」）。会えるときは null。 */
  lockedHintJa: string | null;
  /** ハートの段階 0..4（届いた節目の最高。下がらない）。 */
  hearts: number;
  /** 現在の呼び名（節目の名前。まだ届いていなければ「はじめまして」）。 */
  levelNameJa: string;
  satisfaction: number;
  served: number;
  requestsCompleted: number;
  /** 最後の節目（大ファン）に届いていれば null。 */
  next: RegularsBookNext | null;
  /** 次の節目へのバー 0..100（直前の閾値からの割合。最後の節目に届いていれば 100）。 */
  progressPercent: number;
  /** 好みの傾向（詳細シートで初めて見せる）。 */
  tasteJa: string;
  recipes: readonly RegularsBookRecipe[];
}

export interface RegularsBookView {
  entries: readonly RegularsBookEntry[];
  /** 会える常連の人数。 */
  metCount: number;
  /** 届いた節目の合計（全員）。 */
  milestonesTotal: number;
}

export const NOT_YET_MET_LEVEL_JA = t("stateCopy.regularsBook.notYetMet");

export function regularsBookView(regulars: RegularsSaveState, inputs: RegularsBookInputs): RegularsBookView {
  const inMenu = new Set(inputs.menuRecipeIds);
  const entries = ORDER_CUSTOMERS.map((c): RegularsBookEntry => {
    const record = regularRecordOf(regulars, c.key);
    const hearts = regularHeartLevel(record);
    const met = c.debutStage <= inputs.playerStage || record.served > 0;
    const upcoming = MILESTONES.find((m) => record.sat < m.at && !record.ms.includes(m.level)) ?? null;
    const previousAt = upcoming ? (MILESTONES.find((m) => m.level === upcoming.level - 1)?.at ?? 0) : 0;
    const span = upcoming ? Math.max(1, upcoming.at - previousAt) : 1;
    const progress = upcoming ? Math.min(1, Math.max(0, (record.sat - previousAt) / span)) : 1;
    return {
      key: c.key,
      nameJa: c.nameJa,
      debutStage: c.debutStage,
      met,
      lockedHintJa: met ? null : t("stateCopy.regularsBook.lockedHint", { stage: STAGE_NAMES_JA[c.debutStage - 1] }),
      hearts,
      levelNameJa: hearts > 0 ? (MILESTONES.find((m) => m.level === hearts)?.nameJa ?? NOT_YET_MET_LEVEL_JA) : NOT_YET_MET_LEVEL_JA,
      satisfaction: record.sat,
      served: record.served,
      requestsCompleted: record.req,
      next: upcoming ? { nameJa: upcoming.nameJa, remaining: Math.max(0, upcoming.at - record.sat), reputation: upcoming.reputation, pitz: upcoming.pitz } : null,
      progressPercent: Math.round(progress * 100),
      tasteJa: orderCustomerByKey(c.key).tasteJa,
      recipes: regularByKey(c.key).recipeIds.map((recipeId) => ({ recipeId, inMenu: inMenu.has(recipeId) })),
    };
  });
  return {
    entries,
    metCount: entries.filter((e) => e.met).length,
    milestonesTotal: entries.reduce((n, e) => n + e.hearts, 0),
  };
}
