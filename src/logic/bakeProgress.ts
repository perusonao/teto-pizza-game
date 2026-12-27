/**
 * Issue #419 (Bake Human Feel): the one-way bake clock, split out of ../components/BakeOverlay.tsx
 * so it stays pure and independently testable.
 *
 * Bake progress is a pure function of *elapsed active BAKE time*: 0 -> 100 in `BAKE_DURATION_S`,
 * linear, then it holds at 100 (it never returns). `BakeOverlay` feeds the position straight to
 * `CONFIRM_BAKE` and to `PizzaStage`'s continuous `computeBakeHeat`, so the same monotonic value
 * keeps the bake visual from ever running backwards. Scoring (`classifyBake`, Scoring 2.0) is
 * unchanged -- it still receives a 0..100 number.
 *
 * The clock is shared by every mode (FREE / Lunch Rush / Dinner); nothing here reads a recipe,
 * so the speed cannot depend on the correct position.
 */

/** Seconds from 0% to 100%. A provisional comparison value (Owner HV on a real iPhone decides: 10s, 7s and 5s all felt long,
 *  3s is the current candidate) -- change it here only; every test and e2e helper derives from it. */
export const BAKE_DURATION_S = 3;

/** Percent per second, derived from `BAKE_DURATION_S`. */
export const BAKE_SPEED_PCT_PER_S = 100 / BAKE_DURATION_S;

/**
 * Longest slice of real time one frame may add to the bake clock. A backgrounded tab (or a long
 * main-thread stall) delivers a single rAF callback with a huge `dt` on return; one-way progress
 * would jump straight to 100% (burnt). Clamping makes that frame cost at most this much.
 *
 * Play-test fix (2026-12-11, "on a slow device the bar runs late and unevenly"): this was 0.1s, so every frame slower than 10fps
 * silently dropped the rest of its time -- on a device that redraws slowly the needle fell behind the clock by a different amount
 * each frame, i.e. the bake's speed depended on the frame rate. At 0.25s, frames down to 4fps count in full and the needle keeps
 * to `BAKE_DURATION_S`. Returning from the background is still safe: BakeOverlay pauses on hidden / blur and re-measures from
 * "now" when it resumes, so this cap only ever meets a genuine stall, where one frame can now move the needle at most ~8%.
 * Speed (`BAKE_DURATION_S`) and every window are unchanged.
 */
export const BAKE_MAX_FRAME_DT_S = 0.25;

/** `dt` actually added to the clock: NaN / negative -> 0, otherwise capped at `BAKE_MAX_FRAME_DT_S`. */
export function clampBakeFrameDt(dtSeconds: number): number {
  if (!Number.isFinite(dtSeconds) || dtSeconds <= 0) return 0;
  return Math.min(dtSeconds, BAKE_MAX_FRAME_DT_S);
}

/** Bake position 0..100 for an elapsed active time; monotonic non-decreasing, holds at 100. */
export function bakePositionAt(elapsedSeconds: number): number {
  if (!Number.isFinite(elapsedSeconds) || elapsedSeconds <= 0) return 0;
  return Math.min(100, elapsedSeconds * BAKE_SPEED_PCT_PER_S);
}
