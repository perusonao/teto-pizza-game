/**
 * #1002 PR-C (docs/design/TETO_RANK-UP-CONDITIONS_1.0_DESIGN_2026-12-09.md §6): what the screens say about the next rank-up while the
 * promotion is active -- the home status card (§6.1), the order board's bar (§6.2) and RESULT's one line (§6.4). Pure: every number
 * comes from `rankUpStatus` (./rankUpState.ts) and the saved rank; nothing here decides whether a promotion is allowed (the verified
 * commit does, `runShopExpansion`).
 *
 * The copy is the design's (§6.1-§6.4). Rows are the unmet conditions other than the reputation and the fee, in the table's order;
 * every rank has at most 3 (§4.1), so the card never overflows. The regulars row (R-1 B) came with PR-E.
 */
import { getRecipe } from "../data/recipes";
import { SHOP_RANKS, rankLabel, type ShopRank } from "../logic/progression/shopRank";
import type { RankUpRow, RankUpStatus } from "../logic/progression/rankUpConditions";
import type { RankUpReadyNotice } from "./rankUpState";
import { t } from "../i18n";

/** The rank a saved `shopGrowth.rank` names (clamped to the ladder). */
export function shopRankOfLevel(level: number): ShopRank {
  const i = Math.max(1, Math.min(SHOP_RANKS.length, Math.floor(level))) - 1;
  return SHOP_RANKS[i];
}

export interface RankUpKeyPizzaItem {
  recipeId: string;
  nameJa: string;
  met: boolean;
}

export interface RankUpChecklistRow {
  kind: Exclude<RankUpRow["kind"], "REPUTATION">;
  /** 「特別注文をクリア」 / 「キーピザ：ビスマルク・フンギ・ペパロニ（1/3）」 */
  labelJa: string;
  /** 「0/1 種類」; empty for the key pizzas (their count is in the label). */
  countJa: string;
  /** KEY_PIZZAS only: each key pizza and whether it is on the menu, so HomeScreen renders the dedicated check SVG. */
  keyPizzas?: readonly RankUpKeyPizzaItem[];
  /** KEY_PIZZAS only: progress counts matching `rankUp.keyPizzas`. */
  keyPizzaProgress?: { current: number; target: number };
}

export interface RankUpButtonView {
  /** 「職人に昇格する（拡張費 800 Pitz）」 */
  labelJa: string;
  fee: number;
  affordable: boolean;
  /** Pitz still missing (0 when affordable). */
  shortBy: number;
  /** 「拡張費 800 Pitz（あと 150 Pitz）」 when short; null otherwise. */
  shortJa: string | null;
}

export type HomeRankUpView =
  /** 匠: 「最高ランク 匠（伝説の店）」 only. */
  | { kind: "TOP"; rank: ShopRank; lineJa: string }
  /** 見習い: 駆け出し comes by itself (reputation 15), so the card keeps the reputation countdown. */
  | { kind: "AUTO"; rank: ShopRank; next: ShopRank; remaining: number }
  | {
      kind: "PROGRESS";
      rank: ShopRank;
      target: ShopRank;
      /** 「次は 職人（人気店）」 */
      targetJa: string;
      bar: { from: number; to: number; current: number; percent: number; met: boolean };
      /** Unmet rows only (§6.1); empty when the button shows. */
      rows: readonly RankUpChecklistRow[];
      button: RankUpButtonView | null;
    };

function recipeNameJa(recipeId: string): string {
  return getRecipe(recipeId as Parameters<typeof getRecipe>[0])?.nameJa ?? recipeId;
}

function checklistRow(row: RankUpRow): RankUpChecklistRow | null {
  switch (row.kind) {
    case "REPUTATION":
      return null;
    case "KEY_PIZZAS": {
      const keyPizzas = (row.keyPizzas ?? []).map((k) => ({
        recipeId: k.recipeId,
        nameJa: recipeNameJa(k.recipeId),
        met: k.met,
      }));
      const names = keyPizzas.map((k) => k.nameJa).join(t("rankUp.separator"));
      return {
        kind: row.kind,
        labelJa: t("rankUp.keyPizzas", { names, current: row.current, target: row.target }),
        countJa: "",
        keyPizzas,
        keyPizzaProgress: { current: row.current, target: row.target },
      };
    }
    case "DINNER":
      return { kind: row.kind, labelJa: t("rankUp.dinner.label"), countJa: t("rankUp.dinner.count", { current: row.current, target: row.target }) };
    case "SERVED_KINDS":
      return { kind: row.kind, labelJa: t("rankUp.served.label"), countJa: t("rankUp.served.count", { current: row.current, target: row.target }) };
    case "LUNCH_RUSH":
      return { kind: row.kind, labelJa: t("rankUp.lunch.label"), countJa: t("rankUp.lunch.count", { current: Math.min(row.current, row.target), target: row.target }) };
    case "REGULARS":
      // Design §4.3: the regulars book's own words -- 顔なじみ (milestone 1) / 常連 (milestone 2 and above).
      return {
        kind: row.kind,
        labelJa: (row.regularsMilestone ?? 1) >= 2 ? t("rankUp.regulars.labelRegular") : t("rankUp.regulars.labelFamiliar"),
        countJa: t("rankUp.regulars.count", { current: Math.min(row.current, row.target), target: row.target }),
      };
  }
}

/**
 * Issue #1447: overall progress across all rank-up conditions (0..100).
 * When reputation is already met but other conditions (e.g. SERVED_KINDS) remain unmet,
 * caps at 90% so the next-title bar never looks 100% full alongside unmet requirements.
 */
function overallConditionPercent(status: RankUpStatus, repPercent: number): number {
  if (status.conditionsMet) return 100;
  if (status.rows.length === 0) return Math.min(90, repPercent);
  const sum = status.rows.reduce((acc, row) => {
    if (row.kind === "REPUTATION") return acc + Math.max(0, Math.min(1, repPercent / 100));
    if (row.met) return acc + 1;
    return acc + Math.max(0, Math.min(1, row.current / Math.max(1, row.target)));
  }, 0);
  return Math.min(90, Math.round((sum / status.rows.length) * 100));
}

/** §6.1: the home card's rank part. `savedRank` is `shopGrowth.rank`; `status` is `rankUpStatusOf(state)` (not null). */
export function homeRankUpView(status: RankUpStatus, savedRank: number, reputation: number, pitzBalance: number): HomeRankUpView {
  const rank = shopRankOfLevel(savedRank);
  if (status.targetRank === null || status.fee === null) {
    const next = SHOP_RANKS.find((r) => r.level === rank.level + 1) ?? null;
    if (next === null) return { kind: "TOP", rank, lineJa: t("rankUp.top", { rank: rankLabel(rank) }) };
    return { kind: "AUTO", rank, next, remaining: Math.max(0, next.floor - reputation) };
  }
  const target = shopRankOfLevel(status.targetRank);
  const from = rank.floor;
  const to = target.floor;
  const met = reputation >= to;
  const current = Math.min(reputation, to);
  const repPercent = met ? 100 : Math.round(Math.max(0, Math.min(1, (reputation - from) / Math.max(1, to - from))) * 100);
  const percent = met && !status.conditionsMet ? overallConditionPercent(status, repPercent) : repPercent;
  const otherRows = status.rows.filter((r) => r.kind !== "REPUTATION");
  const rows = status.conditionsMet ? [] : otherRows.filter((r) => !r.met).map(checklistRow).filter((r): r is RankUpChecklistRow => r !== null);
  let button: RankUpButtonView | null = null;
  if (status.conditionsMet) {
    const shortBy = Math.max(0, status.fee - pitzBalance);
    button = {
      labelJa: t("rankUp.button", { title: target.title, fee: status.fee.toLocaleString() }),
      fee: status.fee,
      affordable: shortBy === 0,
      shortBy,
      shortJa: shortBy > 0 ? t("rankUp.feeShort", { fee: status.fee.toLocaleString(), short: shortBy.toLocaleString() }) : null,
    };
  }
  return { kind: "PROGRESS", rank, target, targetJa: t("rankUp.next", { rank: rankLabel(target) }), bar: { from, to, current, percent, met }, rows, button };
}

/** §6.3: the confirm dialog's question. */
export function rankUpConfirmJa(targetRank: number, fee: number): string {
  return t("rankUp.confirm", { fee: fee.toLocaleString(), title: rankLabel(shopRankOfLevel(targetRank)) });
}

/** Unmet conditions other than the fee, the reputation included (the order board / RESULT count them). */
function unmetCount(status: RankUpStatus): number {
  return status.rows.filter((r) => !r.met).length;
}

function reputationRow(status: RankUpStatus): RankUpRow | null {
  return status.rows.find((r) => r.kind === "REPUTATION") ?? null;
}

export interface OrderBoardRankUpView {
  /** The bar's left text. */
  textJa: string;
  /** 0..100 (overall progress toward next rank; capped < 100 while non-reputation conditions remain unmet). */
  percent: number;
  /** The bar's right text: 「一人前 → 職人」 / 「匠」. */
  rightJa: string;
  top: boolean;
}

/** §6.2: the order board's bar under the promotion. */
export function orderBoardRankUpView(status: RankUpStatus, savedRank: number, reputation: number): OrderBoardRankUpView {
  const home = homeRankUpView(status, savedRank, reputation, 0);
  if (home.kind === "TOP") return { textJa: t("rankUp.topTitle", { title: home.rank.title }), percent: 100, rightJa: home.rank.title, top: true };
  if (home.kind === "AUTO") {
    const span = Math.max(1, home.next.floor - home.rank.floor);
    const percent = Math.round(Math.max(0, Math.min(1, (reputation - home.rank.floor) / span)) * 100);
    return { textJa: t("rankUp.untilReputation", { title: home.next.title, remaining: home.remaining }), percent, rightJa: `${home.rank.title} → ${home.next.title}`, top: false };
  }
  const rightJa = `${home.rank.title} → ${home.target.title}`;
  const rep = reputationRow(status);
  if (rep && !rep.met) {
    return { textJa: t("rankUp.untilReputation", { title: home.target.title, remaining: rep.target - rep.current }), percent: home.bar.percent, rightJa, top: false };
  }
  if (!status.conditionsMet) {
    return { textJa: t("rankUp.conditionsLeft", { title: home.target.title, left: unmetCount(status) }), percent: home.bar.percent, rightJa, top: false };
  }
  return { textJa: t("rankUp.promotableAtHome", { title: home.target.title }), percent: 100, rightJa, top: false };
}

export type ResultRankUpLine =
  /** Every condition but the fee is met (`lastRankUpReady`): an event-slot line. */
  | { kind: "READY"; textJa: string }
  /** This round's reputation reached the target's floor, other conditions remain: an event-slot line. */
  | { kind: "REPUTATION_REACHED"; textJa: string }
  /** Otherwise: the reputation still missing (replaces 「次のランクまで あと N」 where RESULT shows it). */
  | { kind: "REMAINING"; textJa: string };

/**
 * §6.4: RESULT's rank-up line after a settlement whose reputation went `before` -> `after`. `ready` is `lastRankUpReady`; `status` is
 * the check after the settlement. Null at 匠 / 見習い (no expansion target) and when nothing applies.
 */
export function resultRankUpLine(
  status: RankUpStatus | null,
  ready: RankUpReadyNotice | null,
  reputationBefore: number,
  reputationAfter: number,
): ResultRankUpLine | null {
  if (!status || status.targetRank === null) return null;
  const target = shopRankOfLevel(status.targetRank);
  if (ready && ready.targetRank === status.targetRank && status.conditionsMet) {
    return { kind: "READY", textJa: t("rankUp.promotable", { title: target.title, fee: ready.fee.toLocaleString() }) };
  }
  // Ready without the notice (dismissed by a later transition, or ready since before this session): no event line.
  if (status.conditionsMet) return null;
  const rep = reputationRow(status);
  if (!rep) return null;
  if (rep.met && reputationBefore < rep.target && reputationAfter >= rep.target) {
    const left = unmetCount(status);
    return { kind: "REPUTATION_REACHED", textJa: t("rankUp.reputationReached", { title: target.title, left }) };
  }
  if (!rep.met) return { kind: "REMAINING", textJa: t("rankUp.untilReputation", { title: target.title, remaining: rep.target - reputationAfter }) };
  return null;
}
