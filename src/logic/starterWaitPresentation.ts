/**
 * 店の規模＋食材庫・在庫ライン P2 — R-1「待ちの見せ方」（設計書 §4.13 (e)・Q-16e: 「実装時に工夫する」）。
 *
 * **仮置き（推奨案 A）**: 注文ボードに「補充までの時間＋一言＋市場への導線」を出す。
 * Owner が見せ方を変えるときは、このファイルの**文言（`STARTER_WAIT_COPY`）と表示条件（`shouldShowStarterWaitNotice`・
 * `starterWaitMarketIds`）だけ**を差し替える。注文ボードの画面（`OrderBoardScreen`）は、ここが返す表示用データを描くだけで、
 * 文言も条件も持たない。待ちの判定そのもの（いつ・どの食材が足りないか）は `starterRefillWaitView`（`state/starterPantry.ts`）の役目。
 */
import type { StarterRefillWaitInfo } from "../state/starterPantry";
import { t } from "../i18n";

/** 現在の見せ方。別案に差し替えたらここも更新する（テスト・HV の記録に残すための識別子）。 */
export const STARTER_WAIT_PRESENTATION_VARIANT = "R-1/A (provisional)";

/** 表示の文言。**ここだけ**を書き換えれば言い回しが変わる。 */
export const STARTER_WAIT_COPY = {
  /** 作れる注文が 1 件もなく、スターターの補充を待っているとき（見出し）。 */
  blockedTitle: (countdownJa: string) => t("logicLabels.starterWait.blockedTitle", { countdown: countdownJa }),
  /** 同上（一言）。待つ間も遊べるモードがあることを伝える（C-3）。 */
  blockedText: t("logicLabels.starterWait.blockedText"),
  /** 一部の注文だけスターター不足のとき（一言のみ）。 */
  partialText: (countdownJa: string) =>
    t("logicLabels.starterWait.partialText", { countdown: countdownJa }),
  /** 市場への導線（ボタンの文言）。 */
  marketLinkLabel: t("logicLabels.starterWait.marketLink"),
} as const;

export interface StarterWaitNoticeView {
  /** `true`: 作れる注文が無い（強い表示）。`false`: 一部だけ不足（弱い表示）。 */
  blocked: boolean;
  /** 見出し（弱い表示では `null`）。 */
  title: string | null;
  text: string;
  marketLinkLabel: string;
  /** 市場を開くときにカートへ入れておくスターターの食材 ID（空なら入れずに市場を開く）。 */
  marketIngredientIds: readonly string[];
}

/** 表示条件: 待ちの情報があるときだけ出す（フラグ OFF・満タン・不足なしのときは `starterRefillWaitView` が `null`）。 */
export function shouldShowStarterWaitNotice(wait: StarterRefillWaitInfo | null | undefined): wait is StarterRefillWaitInfo {
  return wait !== null && wait !== undefined;
}

/** 市場の導線で先にカートへ入れる食材: 在庫 0 のスターター（無ければ入れない）。 */
export function starterWaitMarketIds(wait: StarterRefillWaitInfo): readonly string[] {
  return wait.depletedStarterIds;
}

export function starterWaitNoticeView(wait: StarterRefillWaitInfo | null | undefined): StarterWaitNoticeView | null {
  if (!shouldShowStarterWaitNotice(wait)) return null;
  return wait.allOrdersBlocked
    ? {
        blocked: true,
        title: STARTER_WAIT_COPY.blockedTitle(wait.countdownJa),
        text: STARTER_WAIT_COPY.blockedText,
        marketLinkLabel: STARTER_WAIT_COPY.marketLinkLabel,
        marketIngredientIds: starterWaitMarketIds(wait),
      }
    : {
        blocked: false,
        title: null,
        text: STARTER_WAIT_COPY.partialText(wait.countdownJa),
        marketLinkLabel: STARTER_WAIT_COPY.marketLinkLabel,
        marketIngredientIds: starterWaitMarketIds(wait),
      };
}
