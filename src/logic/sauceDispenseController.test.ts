import { describe, expect, it } from "vitest";
import { SauceDispenseController, type SauceDeposit } from "./sauceDispenseController";
import {
  MAX_TICKS_PER_STEP,
  SAUCE_MAX_QUANTITY,
  SAUCE_RATE_PER_TICK,
  SAUCE_TICK_MS,
  SAUCE_TRAIL_UNITS_PER_TICK,
} from "./sauceQuantity";

function makeController(alreadyDispensed = 0) {
  const deposits: SauceDeposit[] = [];
  const controller = new SauceDispenseController({
    onDeposit: (d) => deposits.push(d),
    getTotalDispensed: () => alreadyDispensed + deposits.reduce((sum, d) => sum + d.amount, 0),
  });
  return { controller, deposits };
}

describe("SauceDispenseController: hold time increases quantity", () => {
  it("deposits a starter dab immediately on start() (quick tap still applies sauce)", () => {
    const { controller, deposits } = makeController();
    controller.start(0, { x: 50, y: 50 });
    expect(deposits).toHaveLength(1);
    expect(deposits[0].amount).toBeCloseTo(SAUCE_RATE_PER_TICK);
  });

  it("a longer hold (more step() calls over more elapsed time) deposits strictly more than a short one", () => {
    const short = makeController();
    short.controller.start(0, { x: 50, y: 50 });
    short.controller.step(SAUCE_TICK_MS); // one more tick's worth

    const long = makeController();
    long.controller.start(0, { x: 50, y: 50 });
    for (let t = SAUCE_TICK_MS; t <= SAUCE_TICK_MS * 20; t += SAUCE_TICK_MS) {
      long.controller.step(t);
    }

    const shortTotal = short.deposits.reduce((s, d) => s + d.amount, 0);
    const longTotal = long.deposits.reduce((s, d) => s + d.amount, 0);
    expect(longTotal).toBeGreaterThan(shortTotal);
  });

  it("stays flat while pointer is down but not moving, for as long as time keeps passing", () => {
    const { controller, deposits } = makeController();
    controller.start(0, { x: 20, y: 20 });
    controller.step(SAUCE_TICK_MS * 4); // no move() calls at all
    expect(deposits.length).toBeGreaterThan(1);
    expect(deposits.every((d) => d.x === 20 && d.y === 20)).toBe(true);
  });
});

describe("SauceDispenseController: pointer-event count does not drive quantity", () => {
  it("many move() calls with no elapsed time between step()s produce no extra deposits", () => {
    const { controller, deposits } = makeController();
    controller.start(0, { x: 50, y: 50 });
    const afterStart = deposits.length;
    for (let i = 0; i < 500; i += 1) {
      controller.move({ x: 50 + i * 0.001, y: 50 }, i); // timestamps barely advance
    }
    expect(deposits.length).toBe(afterStart); // move() alone never deposits
  });

  it("the same wall-clock hold produces the same total quantity whether step() is called often (many small steps) or rarely (few large steps)", () => {
    const frequent = makeController();
    frequent.controller.start(0, { x: 50, y: 50 });
    for (let t = 5; t <= 200; t += 5) frequent.controller.step(t); // ~"120Hz"

    const sparse = makeController();
    sparse.controller.start(0, { x: 50, y: 50 });
    for (let t = 40; t <= 200; t += 40) sparse.controller.step(t); // ~"25Hz"

    const frequentTotal = frequent.deposits.reduce((s, d) => s + d.amount, 0);
    const sparseTotal = sparse.deposits.reduce((s, d) => s + d.amount, 0);
    expect(frequentTotal).toBeCloseTo(sparseTotal, 5);
  });
});

describe("SauceDispenseController: spatial sampling (Codex MUST FIX 4)", () => {
  it("a batch of several ticks due at once is placed along the recorded path via interpolation, not all dumped at the endpoint", () => {
    const { controller, deposits } = makeController();
    controller.start(0, { x: 0, y: 0 }); // nextDueAt = 50 (i.e. tick 1 already consumed by start)
    // Several moves recorded well before the next step() call processes the batch. A slow drag
    // (9 units in total, under one SAUCE_TRAIL_UNITS_PER_TICK), so every regular tick here is a
    // time tick and this test keeps pinning time-tick interpolation alone.
    controller.move({ x: 3, y: 0 }, 60);
    controller.move({ x: 6, y: 0 }, 120);
    controller.move({ x: 9, y: 0 }, 180);
    controller.step(200); // due ticks at 100, 150, 200 -- one call, one 3-tick batch

    const regularTicks = deposits.slice(1); // drop the start() starter dab
    expect(regularTicks.length).toBe(3);
    const xs = regularTicks.map((d) => d.x);
    // Strictly increasing -- each tick landed at its own interpolated point along the path.
    // The old (pre-fix) behavior would have dumped all of them at whatever position the
    // finger happened to be at when step() ran (9) -- distinct values disprove that.
    for (let i = 1; i < xs.length; i += 1) {
      expect(xs[i]).toBeGreaterThan(xs[i - 1]);
    }
    expect(new Set(xs).size).toBe(xs.length); // no two ticks collapsed onto the same point
    expect(xs[0]).toBeGreaterThan(0); // the earliest due tick did not stay at the start point
  });

  it("holding still (no move() between ticks) deposits every tick at the same held position", () => {
    const { controller, deposits } = makeController();
    controller.start(0, { x: 10, y: 10 });
    controller.step(SAUCE_TICK_MS * 4);
    const regularTicks = deposits.slice(1);
    expect(regularTicks.length).toBe(3);
    expect(regularTicks.every((d) => d.x === 10 && d.y === 10)).toBe(true);
  });

  it("a tick due before any move() has been recorded falls back to the start position", () => {
    const { controller, deposits } = makeController();
    controller.start(100, { x: 5, y: 5 });
    controller.step(100 + SAUCE_TICK_MS * 2);
    expect(deposits[deposits.length - 1]).toMatchObject({ x: 5, y: 5 });
  });
});

describe("SauceDispenseController: cap/clamp", () => {
  it("never lets total dispensed exceed SAUCE_MAX_QUANTITY however long it's held", () => {
    const { controller, deposits } = makeController();
    controller.start(0, { x: 50, y: 50 });
    for (let t = SAUCE_TICK_MS; t <= SAUCE_TICK_MS * 500; t += SAUCE_TICK_MS) {
      controller.step(t);
    }
    const total = deposits.reduce((s, d) => s + d.amount, 0);
    expect(total).toBeLessThanOrEqual(SAUCE_MAX_QUANTITY + 1e-9);
    expect(total).toBeCloseTo(SAUCE_MAX_QUANTITY, 5);
  });

  it("stops appending deposits once the cap is reached instead of pushing zero-amount entries", () => {
    const { controller, deposits } = makeController();
    controller.start(0, { x: 50, y: 50 });
    for (let t = SAUCE_TICK_MS; t <= SAUCE_TICK_MS * 500; t += SAUCE_TICK_MS) {
      controller.step(t);
    }
    expect(deposits.every((d) => d.amount > 0)).toBe(true);
  });

  it("respects the cap even across many consecutive batches (repeated large jumps, each capped by MAX_TICKS_PER_STEP)", () => {
    const { controller, deposits } = makeController();
    controller.start(0, { x: 50, y: 50 });
    // Each call jumps far enough to be capped by MAX_TICKS_PER_STEP on its own -- repeated
    // enough times to reach SAUCE_MAX_QUANTITY, still never overshooting it.
    for (let t = SAUCE_TICK_MS * 1000; t <= SAUCE_TICK_MS * 20_000; t += SAUCE_TICK_MS * 1000) {
      controller.step(t);
    }
    const total = deposits.reduce((s, d) => s + d.amount, 0);
    expect(total).toBeLessThanOrEqual(SAUCE_MAX_QUANTITY + 1e-9);
    expect(total).toBeCloseTo(SAUCE_MAX_QUANTITY, 5);
  });
});

describe("SauceDispenseController: background/stall safety (Codex MUST FIX 3)", () => {
  it("a single step() after a huge elapsed gap deposits at most MAX_TICKS_PER_STEP ticks, not the whole gap", () => {
    const { controller, deposits } = makeController();
    controller.start(0, { x: 50, y: 50 });
    controller.step(SAUCE_TICK_MS * 10_000); // e.g. tab was backgrounded for ~8 minutes
    // starter tick + at most MAX_TICKS_PER_STEP regular ticks from the one step() call.
    expect(deposits.length).toBeLessThanOrEqual(1 + MAX_TICKS_PER_STEP);
  });

  it("does not deposit a backlog burst on the very next step() after a capped stall", () => {
    const { controller, deposits } = makeController();
    controller.start(0, { x: 50, y: 50 });
    controller.step(SAUCE_TICK_MS * 10_000);
    const countAfterStall = deposits.length;
    controller.step(SAUCE_TICK_MS * 10_000 + SAUCE_TICK_MS * 2); // one more tick's worth, not a backlog
    expect(deposits.length).toBe(countAfterStall + 1);
  });
});

describe("SauceDispenseController: stop()", () => {
  it("stops producing deposits after stop(), even if step() keeps being called", () => {
    const { controller, deposits } = makeController();
    controller.start(0, { x: 50, y: 50 });
    controller.step(SAUCE_TICK_MS);
    const countAtStop = deposits.length;
    controller.stop();
    controller.step(SAUCE_TICK_MS * 2);
    controller.step(SAUCE_TICK_MS * 3);
    expect(deposits.length).toBe(countAtStop);
    expect(controller.isActive).toBe(false);
  });

  it("is safe to call before start() and safe to call twice", () => {
    const { controller } = makeController();
    expect(() => controller.stop()).not.toThrow();
    controller.start(0, { x: 50, y: 50 });
    controller.stop();
    expect(() => controller.stop()).not.toThrow();
    expect(controller.isActive).toBe(false);
  });

  it("move() after stop() is a no-op that cannot resurrect the session", () => {
    const { controller, deposits } = makeController();
    controller.start(0, { x: 50, y: 50 });
    controller.stop();
    controller.move({ x: 99, y: 99 }, 1000);
    controller.step(SAUCE_TICK_MS);
    expect(deposits.every((d) => d.x !== 99)).toBe(true);
  });

  it("a fresh start() after stop() begins a clean session unaffected by the previous one's path", () => {
    const { controller, deposits } = makeController();
    controller.start(0, { x: 0, y: 0 });
    controller.move({ x: 100, y: 100 }, 10);
    controller.stop();

    controller.start(1000, { x: 5, y: 5 });
    controller.step(1000 + SAUCE_TICK_MS * 2);
    const afterRestart = deposits.slice(-2); // starter + one regular tick of the new session
    expect(afterRestart.every((d) => d.x === 5 && d.y === 5)).toBe(true);
  });
});

describe("SauceDispenseController: trail ticks (play-test fix, quick swipe)", () => {
  function regularTotal(deposits: { amount: number }[]): number {
    return deposits.slice(1).reduce((sum, d) => sum + d.amount, 0);
  }

  it("a quick swipe across the dough lays a tick every SAUCE_TRAIL_UNITS_PER_TICK along its path", () => {
    const { controller, deposits } = makeController();
    controller.start(0, { x: 10, y: 50 });
    // 80 units in 100ms: time alone would have made only 2 ticks due.
    for (let i = 1; i <= 10; i += 1) controller.move({ x: 10 + i * 8, y: 50 }, i * 10);
    controller.step(100);
    controller.stop();

    const regular = deposits.slice(1);
    expect(regular.length).toBe(Math.floor(80 / SAUCE_TRAIL_UNITS_PER_TICK));
    // Each trail tick sits at the exact point on the path where its length mark was crossed.
    regular.forEach((d, i) => {
      expect(d.x).toBeCloseTo(10 + (i + 1) * SAUCE_TRAIL_UNITS_PER_TICK, 6);
      expect(d.y).toBe(50);
    });
  });

  it("counts distance, not move events: the same path as 4 or 400 samples lays the same sauce", () => {
    const coarse = makeController();
    coarse.controller.start(0, { x: 10, y: 50 });
    for (let i = 1; i <= 4; i += 1) coarse.controller.move({ x: 10 + i * 20, y: 50 }, i * 25);
    coarse.controller.step(100);

    const fine = makeController();
    fine.controller.start(0, { x: 10, y: 50 });
    for (let i = 1; i <= 400; i += 1) fine.controller.move({ x: 10 + i * 0.2, y: 50 }, i * 0.25);
    fine.controller.step(100);

    expect(fine.deposits.length).toBe(coarse.deposits.length);
    expect(regularTotal(fine.deposits)).toBeCloseTo(regularTotal(coarse.deposits), 6);
  });

  it("a slow, careful coat deposits exactly what time alone did (trail and time never add up)", () => {
    const { controller, deposits } = makeController();
    controller.start(0, { x: 50, y: 50 });
    // 1 unit every 50ms: the clock is always well ahead of the trail.
    for (let t = 10; t <= 1000; t += 10) {
      controller.move({ x: 50 + t / 50, y: 50 }, t);
      controller.step(t);
    }
    // Time-only reference: the first regular tick is one period after start()'s own (see start()).
    const timeOnly = makeController();
    timeOnly.controller.start(0, { x: 50, y: 50 });
    for (let t = 10; t <= 1000; t += 10) timeOnly.controller.step(t);
    expect(deposits.length).toBe(timeOnly.deposits.length);
    expect(deposits.length - 1).toBe(1000 / SAUCE_TICK_MS - 1);
  });

  it("when trail and clock alternate the lead, the session lays max(time, trail) ticks, not their sum", () => {
    const { controller, deposits } = makeController();
    controller.start(0, { x: 0, y: 50 });
    controller.move({ x: 36, y: 50 }, 20); // trail: 3 ticks, clock: 0
    expect(deposits.length - 1).toBe(3);
    controller.step(200); // clock: 3 due (100, 150, 200) -- all already laid by the trail
    expect(deposits.length - 1).toBe(3);
    controller.step(350); // clock: 6 due -- 3 new
    expect(deposits.length - 1).toBe(6);
    controller.move({ x: 36 + 12 * 4, y: 50 }, 360); // trail: 7 -- 1 new
    expect(deposits.length - 1).toBe(7);
  });

  it("trail ticks respect the bottle cap", () => {
    const { controller, deposits } = makeController(SAUCE_MAX_QUANTITY - SAUCE_RATE_PER_TICK * 2);
    controller.start(0, { x: 0, y: 50 }); // starter uses 1 of the 2 remaining ticks
    controller.move({ x: 96, y: 50 }, 10); // 8 trail ticks wanted, 1 left in the bottle
    const total = deposits.reduce((sum, d) => sum + d.amount, 0);
    expect(total).toBeCloseTo(SAUCE_RATE_PER_TICK * 2, 6);
  });

  it("a kind with no headroom (presence-only yogurt) lays nothing on a swipe either", () => {
    const deposits: { amount: number }[] = [];
    const controller = new SauceDispenseController({
      onDeposit: (d) => deposits.push(d),
      getTotalDispensed: () => 0,
      getHeadroom: () => 0,
    });
    controller.start(0, { x: 0, y: 50 });
    controller.move({ x: 96, y: 50 }, 10);
    controller.step(100);
    expect(deposits).toHaveLength(0);
  });

  it("stop() then start() begins a fresh trail", () => {
    const { controller, deposits } = makeController();
    controller.start(0, { x: 0, y: 50 });
    controller.move({ x: 11, y: 50 }, 10); // just under one tick
    controller.stop();
    controller.start(100, { x: 0, y: 50 });
    controller.move({ x: 11, y: 50 }, 110); // the old 11 units are not carried over
    expect(deposits.length).toBe(2); // two starter dabs only
  });
});

describe("non-finite input resilience (#521)", () => {
  it("start() ignores non-finite timestamps or coordinates and stays inactive", () => {
    const { controller, deposits } = makeController();
    controller.start(Number.NaN, { x: 50, y: 50 });
    expect(controller.isActive).toBe(false);
    controller.start(0, { x: Number.NaN, y: 50 });
    expect(controller.isActive).toBe(false);
    controller.start(0, { x: 50, y: Number.POSITIVE_INFINITY });
    expect(controller.isActive).toBe(false);
    expect(deposits).toHaveLength(0);
  });

  it("move() ignores non-finite coordinates or timestamps without draining the bottle or emitting NaN", () => {
    const { controller, deposits } = makeController();
    controller.start(0, { x: 50, y: 50 });
    expect(deposits).toHaveLength(1);

    controller.move({ x: Number.NaN, y: 50 }, 10);
    controller.move({ x: Number.POSITIVE_INFINITY, y: 50 }, 20);
    controller.move({ x: 60, y: 50 }, Number.NaN);

    expect(deposits).toHaveLength(1);
    expect(deposits.every((d) => Number.isFinite(d.x) && Number.isFinite(d.y) && Number.isFinite(d.amount))).toBe(true);

    // Subsequent valid move and step still work cleanly.
    controller.move({ x: 74, y: 50 }, 30);
    controller.step(100);
    expect(deposits.length).toBeGreaterThan(1);
    expect(deposits.every((d) => Number.isFinite(d.x) && Number.isFinite(d.y) && Number.isFinite(d.amount))).toBe(true);
  });

  it("step() ignores non-finite timestamps without corrupting nextDueAt", () => {
    const { controller, deposits } = makeController();
    controller.start(0, { x: 50, y: 50 });
    controller.step(Number.NaN);
    controller.step(Number.POSITIVE_INFINITY);
    expect(deposits).toHaveLength(1);

    controller.step(SAUCE_TICK_MS * 2);
    expect(deposits).toHaveLength(2);
  });

  it("ignores non-finite getHeadroom() values without emitting NaN deposits", () => {
    const deposits: { x: number; y: number; amount: number }[] = [];
    const controller = new SauceDispenseController({
      onDeposit: (d) => deposits.push(d),
      getTotalDispensed: () => 0,
      getHeadroom: () => Number.NaN,
    });
    controller.start(0, { x: 50, y: 50 });
    controller.move({ x: 80, y: 50 }, 10);
    controller.step(SAUCE_TICK_MS * 3);
    expect(deposits).toHaveLength(0);
  });
});
