/**
 * Phase 4A-1A (Post-Codex-Fix): framework-independent "how long has the dispenser been
 * squeezed, and where was the finger at each instant" state machine. PizzaStage only wires
 * pointer events and an animation-frame loop to this -- every rule about "does holding
 * longer add sauce, at a rate independent of pointer-event frequency or refresh rate, at a
 * position that follows the finger's actual path rather than wherever it happens to be when
 * a batch of ticks is processed" lives here, so it can be unit tested with plain function
 * calls and fake timestamps instead of a real DOM/React render (this repo has no
 * component-test harness).
 *
 * Codex Broad Review MUST FIX 4 (Spatial Sampling): a slow frame can leave several ticks due
 * at once. Depositing all of them at the *current* position (wherever the finger is by the
 * time the batch is processed) would make the sauce's spatial distribution depend on frame
 * cadence -- a fast device deposits along a smooth path, a slow one dumps clumps at fewer,
 * further-apart points, even though *total* quantity (already frame-rate-independent) is
 * identical. Each due tick is instead placed by linearly interpolating the finger's recorded
 * path at that tick's own exact timestamp.
 *
 * Play-test fix (2026-12-11, "a quick swipe puts almost no sauce down"): time alone used to be the
 * only source of ticks, so a swipe across the whole pizza that took 150ms laid three dots while a
 * 2-second still hold laid forty. A session now deposits `max(time ticks, trail ticks)` regular
 * ticks, where a trail tick is earned for every `SAUCE_TRAIL_UNITS_PER_TICK` of path the finger
 * actually travelled (./sauceQuantity.ts). The two never add up: whichever source is ahead lays
 * the next tick and the other one's matching tick is skipped, so
 *   - a still hold or a slow, careful coat (time ahead) deposits exactly what it always did;
 *   - a fast swipe (trail ahead) lays a tick every ~12 units along its own path, placed at the
 *     exact point on the path where that length was reached -- never at "wherever the finger is
 *     now", and never depending on how many pointer events the browser delivered for that path;
 *   - every tick still goes through the same per-kind/total headroom check, so the bottle cap and
 *     the yogurt "presence only" rule are untouched.
 */
import {
  clampQuantity,
  computeDueTicks,
  SAUCE_RATE_PER_TICK,
  SAUCE_TICK_MS,
  SAUCE_TRAIL_UNITS_PER_TICK,
  tickDepositAmount,
  type DueTicksResult,
} from "./sauceQuantity";

export interface SauceDispensePoint {
  x: number;
  y: number;
}

export interface SauceDeposit extends SauceDispensePoint {
  amount: number;
}

interface TimedPoint extends SauceDispensePoint {
  t: number;
}

export interface SauceDispenseControllerOptions {
  /** Called once per generated tick with the deposit to commit. Phase 4A-1A's cancel-
   *  transaction model (MUST FIX 7) means this appends to a *local, uncommitted* buffer,
   *  not canonical game state directly -- see PizzaStage's session handling. */
  onDeposit: (deposit: SauceDeposit) => void;
  /** Sum of every deposit's `amount` already accounted for this sauce application --
   *  already-committed strokes plus whatever this in-progress session has buffered so far
   *  (inside the dough plus overflow both), read fresh at the start of every `step()`/
   *  `start()` call. The controller holds no running total of its own so it can never drift
   *  from the caller's own bookkeeping. */
  getTotalDispensed: () => number;
  /**
   * Sauce B1 (per-kind ledger): how much more THIS session's sauce kind may dispense right now -- the smaller of its own
   * 100% headroom and the pizza's total headroom (./sauceQuantity.ts `SAUCE_TOTAL_MAX_QUANTITY`), already net of
   * everything buffered, read fresh for every tick. Optional: without it the controller caps at `SAUCE_MAX_QUANTITY`
   * from `getTotalDispensed` exactly as it always has.
   */
  getHeadroom?: () => number;
}

/**
 * One dispense session runs from `start()` to `stop()`. `stop()` is always safe to call,
 * including when the session was never started or has already been stopped -- pointerup,
 * pointercancel, `lostpointercapture`, `visibilitychange`/`blur`, a BAKE-triggered abort, an
 * ingredient change mid-hold, opening the Reference overlay, and component unmount all call
 * it unconditionally as their cleanup (see PizzaStage's `DispenseSession` wrapper, which
 * also invalidates any in-flight `requestAnimationFrame` callback via a session token so a
 * stale frame can never call back into a stopped or superseded controller).
 */
export class SauceDispenseController {
  private path: TimedPoint[] = [];
  private nextDueAt = 0;
  private active = false;
  /** Regular (non-starter) ticks that time has made due this session. */
  private timeTicks = 0;
  /** Total length of the finger's recorded path this session, in dough-percent units. */
  private trailLength = 0;
  /** Regular ticks actually laid this session (from either source). */
  private emitted = 0;
  private readonly options: SauceDispenseControllerOptions;

  constructor(options: SauceDispenseControllerOptions) {
    this.options = options;
  }

  get isActive(): boolean {
    return this.active;
  }

  /**
   * Begins a session and immediately deposits one starter tick at `pos` -- so a quick tap
   * (pointerdown immediately followed by pointerup, no time for `step()` to ever run) still
   * lays down a small dab of sauce, matching the pre-4A-1A "tap applies sauce" affordance,
   * rather than requiring a deliberate hold to see anything happen at all.
   */
  start(now: number, pos: SauceDispensePoint): void {
    if (!Number.isFinite(now) || !Number.isFinite(pos.x) || !Number.isFinite(pos.y)) return;
    this.active = true;
    this.path = [{ t: now, x: pos.x, y: pos.y }];
    this.nextDueAt = now + SAUCE_TICK_MS; // the first *regular* tick, one full period out.
    this.timeTicks = 0;
    this.trailLength = 0;
    this.emitted = 0;

    const amount = this.tickAmount(this.options.getTotalDispensed());
    if (amount > 0) this.options.onDeposit({ x: pos.x, y: pos.y, amount });
  }

  /**
   * Records where the finger is *now*, timestamped, so `step()` can place each due time tick
   * where the finger actually was at that instant (see class doc comment). It also extends the
   * trail: when the path's total length passes the next `SAUCE_TRAIL_UNITS_PER_TICK` mark and
   * time has not already laid that tick, the tick is laid here, at the exact point on this
   * segment where the mark was crossed. What counts is the distance travelled, never the number
   * of move events -- a drag reported as 300 tiny samples lays exactly as many trail ticks as the
   * same drag reported as 3 long ones.
   */
  move(pos: SauceDispensePoint, now: number): void {
    if (!this.active || !Number.isFinite(now) || !Number.isFinite(pos.x) || !Number.isFinite(pos.y)) return;
    const prev = this.path[this.path.length - 1];
    this.path.push({ t: now, x: pos.x, y: pos.y });
    if (!prev) return;

    const dx = pos.x - prev.x;
    const dy = pos.y - prev.y;
    const segment = Math.hypot(dx, dy);
    if (!Number.isFinite(segment) || segment <= 0) return;
    const startLength = this.trailLength;
    this.trailLength += segment;

    const trailTicks = Math.floor(this.trailLength / SAUCE_TRAIL_UNITS_PER_TICK);
    if (trailTicks <= this.emitted) return;

    let runningTotal = this.options.getTotalDispensed();
    while (this.emitted < trailTicks) {
      const amount = this.tickAmount(runningTotal);
      if (amount <= 0) break; // capped -- stays capped for the rest of this session's ticks.
      // `emitted` is always >= floor(startLength / unit), so the next mark lies inside this segment.
      const mark = (this.emitted + 1) * SAUCE_TRAIL_UNITS_PER_TICK;
      const ratio = Math.min(1, Math.max(0, (mark - startLength) / segment));
      this.options.onDeposit({ x: prev.x + dx * ratio, y: prev.y + dy * ratio, amount });
      runningTotal = clampQuantity(runningTotal + amount);
      this.emitted += 1;
    }
  }

  /**
   * Advances the fixed-timestep simulation to `now`, depositing one tick's worth of sauce
   * for every tick due since the last call -- each at its own interpolated position, each
   * checked against the dispensed-total cap in order (so a cap reached partway through a
   * multi-tick batch is respected for the rest of that same batch). At most
   * `MAX_TICKS_PER_STEP` ticks are ever produced by one call, however large the gap since
   * the last one -- see ./sauceQuantity.ts's `computeDueTicks` for the background/stall
   * safety this guarantees independent of PizzaStage's own visibilitychange/blur abort.
   */
  step(now: number): void {
    if (!this.active || !Number.isFinite(now)) return;
    const { dueAts, nextDueAt }: DueTicksResult = computeDueTicks(this.nextDueAt, now);
    this.nextDueAt = nextDueAt;
    if (dueAts.length === 0) return;

    let runningTotal = this.options.getTotalDispensed();
    for (const dueAt of dueAts) {
      this.timeTicks += 1;
      // The trail already laid this tick (a fast swipe is ahead of the clock): skip, never double up.
      if (this.timeTicks <= this.emitted) continue;
      const amount = this.tickAmount(runningTotal);
      if (amount <= 0) break; // total is monotonic -- once capped, stays capped this batch.
      const pos = this.interpolate(dueAt);
      this.options.onDeposit({ x: pos.x, y: pos.y, amount });
      runningTotal = clampQuantity(runningTotal + amount);
      this.emitted += 1;
    }

    this.trimPath();
  }

  /** One tick's amount: the per-kind + total headroom when the caller supplies it (read fresh, so it already counts
   *  what this batch buffered), otherwise the classic single-bottle cap from the running total. */
  private tickAmount(runningTotal: number): number {
    const headroom = this.options.getHeadroom;
    if (!headroom) return tickDepositAmount(runningTotal);
    const available = headroom();
    return Number.isFinite(available) ? Math.min(SAUCE_RATE_PER_TICK, Math.max(0, available)) : 0;
  }

  /** Ends the session. Idempotent and safe at any time (see class doc comment). */
  stop(): void {
    this.active = false;
    this.path = [];
    this.timeTicks = 0;
    this.trailLength = 0;
    this.emitted = 0;
  }

  /** Linear interpolation of the recorded path at time `t`. Before the first sample or
   *  after the last one, holds at that end's position (a still hold, or a tick due before
   *  any move() has been recorded yet). */
  private interpolate(t: number): SauceDispensePoint {
    const path = this.path;
    if (path.length === 0) return { x: 0, y: 0 }; // unreachable: start() always seeds path.
    if (t <= path[0].t) return { x: path[0].x, y: path[0].y };

    for (let i = 1; i < path.length; i += 1) {
      if (t <= path[i].t) {
        const a = path[i - 1];
        const b = path[i];
        const span = b.t - a.t;
        const ratio = span <= 0 ? 1 : (t - a.t) / span;
        return { x: a.x + (b.x - a.x) * ratio, y: a.y + (b.y - a.y) * ratio };
      }
    }

    const last = path[path.length - 1];
    return { x: last.x, y: last.y };
  }

  /** Drops path samples old enough that no future tick can ever need them as an
   *  interpolation bracket, keeping the buffer bounded across a long hold. Always leaves at
   *  least one sample so `interpolate` never runs out of anchors. */
  private trimPath(): void {
    const cutoff = this.nextDueAt - SAUCE_TICK_MS * 2; // a little slack past one tick period.
    while (this.path.length > 1 && this.path[1].t <= cutoff) {
      this.path.shift();
    }
  }
}
