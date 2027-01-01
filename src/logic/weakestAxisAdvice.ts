import type { BreakdownBar } from "./resultBreakdownSections";

export interface WeakestAxisAdvice {
  readonly axisKey: string;
  readonly textJa: string;
}

const AXIS_ADVICE_JA: Readonly<Record<string, string>> = {
  dough: "生地をもう少し丸く均等に広げるとアップ！",
  sauce: "ソースをふち近くまで均一に塗るとアップ！",
  count: "具材の数をレシピに合わせるとアップ！",
  ingredients: "具材の数をレシピに合わせるとアップ！",
  layout: "具材をバランスよく散らすとアップ！",
  placement: "具材をバランスよく散らすとアップ！",
  bake: "緑のゾーンの真ん中を狙って取り出そう！",
  cutDeduction: "中心を通るように均等に切るとアップ！",
};

/** At or above this effective percentage, every axis is already near-perfect so no improvement tip is needed. */
export const WEAKEST_ADVICE_PERFECT_THRESHOLD = 95;

/**
 * Issue #1437 (Item 3): picks the single weakest scoring axis from `ScoreBreakdownPanel`'s bars
 * and returns a one-line actionable tip for it. Returns `null` when every axis is already near-perfect.
 */
export function buildWeakestAxisAdvice(bars: readonly BreakdownBar[]): WeakestAxisAdvice | null {
  if (bars.length === 0) return null;

  let weakestKey: string | null = null;
  let weakestScore = Infinity;

  for (const bar of bars) {
    if (!AXIS_ADVICE_JA[bar.key]) continue;
    const effective = bar.deduction
      ? (bar.points ?? 0) > 0
        ? Math.max(0, 100 - bar.value)
        : 100
      : Number.isFinite(bar.value)
        ? Math.max(0, Math.min(100, bar.value))
        : 0;
    if (effective < weakestScore) {
      weakestScore = effective;
      weakestKey = bar.key;
    }
  }

  if (weakestKey === null || weakestScore >= WEAKEST_ADVICE_PERFECT_THRESHOLD) return null;
  return { axisKey: weakestKey, textJa: AXIS_ADVICE_JA[weakestKey] };
}
