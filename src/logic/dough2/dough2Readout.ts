/**
 * Dough Shaping 2.0 (design §6.3, Q7): what the DOUGH dock says -- words and bars only, never a number (#474's contract).
 * Pure: the gauge component and the status line read these, tests pin them.
 */
import { COMPLETE_SIZE } from "./dough2Params";
import { SQUARE_COMPLETE_COVERAGE } from "./doughModel";
import type { Dough2Readout } from "./dough2Session";

export const DOUGH2_TEXT = {
  offDough: "生地の上から触ってね",
  press: "まんなかを押してつぶそう（長押しで広がる）",
  spread: "中心から外へなでて、リングまで広げよう",
  gather: "うすい所は、外から内へなでて寄せよう",
  ready: "いい大きさ！「次へ」で進めよう",
  gathering: "内へ寄せているよ",
  holding: "押したまま…じわじわ広がっているよ",
  gatheredRounder: "寄せて丸くなった！",
  squareCorners: "四すみに向かって外へなでよう",
  squareFill: "すき間をうめるように外へなでよう",
  squareReady: "いっぱいに広がった！「次へ」で進めよう",
} as const;

/** The ring / frame turns "done" from the live read-out (the 「次へ」 gate itself is App's, from the committed shape -- the same numbers). */
export function isDough2ReadoutComplete(r: Dough2Readout): boolean {
  return r.square ? r.cornersReached >= 4 && r.coverage >= SQUARE_COMPLETE_COVERAGE : r.size >= COMPLETE_SIZE;
}

/** Below this size the dough is still a ball to be pressed flat (the press is the right tool). */
export const PRESS_STAGE_SIZE = 0.6;

/** The status line (one line, under the pizza). `complete` is the step's own completion (the 「次へ」 gate). */
export function dough2StatusText(r: Dough2Readout, complete: boolean): string {
  if (r.offDoughHint) return DOUGH2_TEXT.offDough;
  // round 3: a long press says it is working, for as long as the finger stays down
  if (r.holding) return DOUGH2_TEXT.holding;
  // round 2: a gather says what it is doing, and that it worked
  if (!r.square && r.gathering) return r.roundnessUp ? DOUGH2_TEXT.gatheredRounder : DOUGH2_TEXT.gathering;
  if (!r.square && r.roundnessUp) return DOUGH2_TEXT.gatheredRounder;
  if (r.holeCells > 0) return DOUGH2_TEXT.gather;
  if (r.square) {
    if (complete) return DOUGH2_TEXT.squareReady;
    if (r.size < PRESS_STAGE_SIZE) return DOUGH2_TEXT.press;
    return r.cornersReached < 4 ? DOUGH2_TEXT.squareCorners : DOUGH2_TEXT.squareFill;
  }
  if (complete) return DOUGH2_TEXT.ready;
  return r.size < PRESS_STAGE_SIZE ? DOUGH2_TEXT.press : DOUGH2_TEXT.spread;
}

/** The size bar's full scale (a little past the ring, so "大きめ" is visible) and its goal tick (Q3). */
export const SIZE_BAR_MAX = 1.15;
export const SIZE_BAR_GOAL = COMPLETE_SIZE / SIZE_BAR_MAX;

export function sizeWord(size: number): string {
  if (size < PRESS_STAGE_SIZE) return "まだ小さい";
  if (size < COMPLETE_SIZE) return "もう少し";
  if (size <= 1.05) return "いい大きさ";
  return "大きめ";
}

export function roundnessWord(roundness: number): string {
  if (roundness >= 0.9) return "まんまる";
  if (roundness >= 0.75) return "まるい";
  if (roundness >= 0.55) return "少しいびつ";
  return "いびつ";
}

export function cornersWord(cornersReached: number): string {
  return cornersReached >= 4 ? "とどいた" : "まだ";
}

export function coverageWord(coverage: number): string {
  if (coverage >= 0.95) return "いっぱい";
  if (coverage >= 0.8) return "もう少し";
  return "すき間あり";
}

/** Bar fill (0..1) for each gauge. */
export function sizeBarFill(size: number): number {
  return Math.max(0, Math.min(1, size / SIZE_BAR_MAX));
}
export function unitBarFill(value: number): number {
  return Math.max(0, Math.min(1, value));
}
