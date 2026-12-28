/**
 * M3A Bake Judgment Phase 1: the Guide fade curve, split out of ../components/BakeOverlay.tsx
 * itself only so it stays a pure, independently testable function (oxlint's
 * `react/only-export-components` flags a component file exporting anything else, since it
 * breaks fast refresh) -- see BakeOverlay.tsx's own file header for the full fade contract
 * (why it's elapsed BAKE-phase time, not needle proximity to the target zone).
 */

import { ADVANCED_BAKE_GUIDE_FADE_END_S, ADVANCED_BAKE_GUIDE_FADE_START_S } from "../state/advancedOrdersTuning";

/** ~1 full 0->100->0 needle sweep at BakeOverlay's own SPEED, so the zone is seen whole at
 *  least once before the Guide starts fading. */
export const GUIDE_FADE_START_S = 3.6;
/** ~2 full sweeps; the Guide is fully hidden from here on. */
export const GUIDE_FADE_END_S = 7.2;

/** 1 up to `GUIDE_FADE_START_S`, linearly down to 0 by `GUIDE_FADE_END_S`, 0 after --
 *  monotonically non-increasing in elapsed time. */
export function computeGuideOpacity(
  elapsedSeconds: number,
  startS: number = GUIDE_FADE_START_S,
  endS: number = GUIDE_FADE_END_S,
): number {
  if (!Number.isFinite(elapsedSeconds) || !Number.isFinite(startS) || !Number.isFinite(endS)) return 1;
  if (elapsedSeconds <= startS) return 1;
  if (elapsedSeconds >= endS || endS <= startS) return 0;
  return 1 - (elapsedSeconds - startS) / (endS - startS);
}

/**
 * 上級注文 1.0 PR-4（焼き上級・設計書 §5.2.3）: 焼きのゾーンの不透明度。`elapsedSeconds` は焼きの時計（BakeOverlay の `elapsed` =
 * 針の位置の元になる経過時間）そのもので、実時間ではない。時計が止まっている間（タブの切り替え・画像読み込み待ち・モーダル）は進まない
 * ので、フェードも進まない。針と目標の近さでは決めない（M3A）。
 */
export function computeAdvancedBakeZoneOpacity(elapsedSeconds: number): number {
  return computeGuideOpacity(elapsedSeconds, ADVANCED_BAKE_GUIDE_FADE_START_S, ADVANCED_BAKE_GUIDE_FADE_END_S);
}
