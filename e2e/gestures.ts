import { expect, type Page } from "@playwright/test";
import { JUST_HALF_WIDTH_PT } from "../src/logic/bake";
import { BAKE_SPEED_PCT_PER_S } from "../src/logic/bakeProgress";
import { cutMarkCount, diagMouse, installPointerTrace, reportCutCommit } from "./support/diag";
import { startBoardOrder } from "./support/orderBoard";

/**
 * Real-mouse (not synthetic PointerEvent dispatch) gesture helpers for driving a FREE round
 * through PizzaStage in a real browser. Mirrors src/App.test.tsx's own jsdom `fireEvent`-based
 * helpers (`completeDoughStep`/`selectAndTapPizza`/`paintSauceRing`/`completeCutStepIfPresent`)
 * but drives them via `page.mouse` at the dough element's *real* `boundingBox()` instead of a
 * mocked `getBoundingClientRect` + dispatched `PointerEvent` -- real Chromium's
 * `setPointerCapture` throws for a pointerId that was never associated with a live input
 * device, which a hand-rolled synthetic pointer session hits but a real mouse session never
 * does (see docs/reports/TETO_VIEWPORT-1SCREEN_Result.md's own audit notes on this).
 */

/** `BakeOverlay`'s own needle speed (`src/components/BakeOverlay.tsx`'s `SPEED` constant,
 *  percent per second) -- the one real-time fact `bakeToTarget` below needs to convert a target
 *  needle position into a virtual-clock duration. */
// One source of truth with BakeOverlay (src/logic/bakeProgress.ts): a retuned bake duration needs no e2e edit.
const BAKE_NEEDLE_SPEED_PCT_PER_S = BAKE_SPEED_PCT_PER_S;

/**
 * Pizza Cutting 1.0 Phase 4B: clicks 焼く, drives `BakeOverlay`'s needle to the exact center of
 * `target` using Playwright's `page.clock`, then confirms with 取り出す！ and resumes real time
 * before returning.
 *
 * Three approaches were tried before this one landed; the first two both failed real WebKit CI:
 * (1) a fixed `waitForTimeout` tuned against one recipe's own midpoint drifted under CI load/
 * parallelism for every other recipe's differently-positioned target; (2) polling the live
 * `.bake-gauge__needle` DOM style for "inside/near-center of the target" and then clicking still
 * failed under simulated CI load (verified locally via CDP `Emulation.setCPUThrottlingRate`),
 * reproducing the exact same "焦げすぎて提供できません" OVERBAKED failure -- `BakeOverlay`'s own
 * tick loop computes `dt` from real `performance.now()` deltas between animation frames (`src/
 * components/BakeOverlay.tsx`), so a single delayed frame under a throttled/loaded runner can
 * jump the needle by a large, unpredictable amount that no polling margin can reliably outrun.
 *
 * A third attempt -- `page.clock.install()` then `runFor(durationMs)` -- *also* failed, still
 * OVERBAKED, and a direct diagnostic (reading `.bake-gauge__needle`'s own live position before
 * and after `runFor`) proved why: `install()` alone does not freeze time -- real time keeps
 * flowing through the faked implementation until the clock is explicitly paused (`page.clock`'s
 * own doc comment: "Fake timers are used to manually control the flow of time" describes
 * `pauseAt`/`runFor`/`fastForward`, not `install` by itself). So `runFor(1273)` was adding 1273ms
 * of virtual advance *on top of* however much real time had already elapsed since `install()` --
 * confirmed directly: under throttle, the needle was already at 19% (real time, ~350ms elapsed)
 * before `runFor` even started, then `runFor` itself took several real seconds to execute under
 * throttle (each faked callback still costs real CPU), landing near 100% by the time it resolved.
 *
 * The actual fix has two parts, both confirmed by direct diagnostics (reading
 * `.bake-gauge__needle`'s own live position at each step under CDP CPU throttling):
 *
 * 1. `pauseAt` an exact *current* instant (`Date.now()` read from Node, no extra page round
 *    trip) doesn't work either -- `pauseAt`'s own Playwright/CDP round trip takes long enough
 *    (worse under throttle) that by the time it executes, that already-past instant makes the
 *    clock controller throw ("Cannot fast-forward to the past"). Pausing at a small *future*
 *    buffer (Node-measured `Date.now() + 150`) avoids that error, but still lets real time flow
 *    for those extra ~150ms before the pause actually lands.
 * 2. So the target duration can never be computed up front from a known start (there isn't one,
 *    real time has already been flowing since the 焼く click) -- instead, once paused, this
 *    reads the needle's own actual live position and computes the *remaining* virtual duration
 *    from wherever it really landed to the target center, then `runFor`s exactly that. This is
 *    adaptive by construction, so it is correct regardless of how much real time the mount +
 *    pause round trip actually cost on a given run. Confirmed landing within ~1 point of the
 *    exact target center across repeated runs at 10x CPU throttle.
 */
export async function bakeToTarget(page: Page, target: { start: number; end: number }, options: TakeOutOptions = {}) {
  await enterBakePaused(page);
  await landNeedleAndTakeOut(page, target, options);
}

/**
 * E5 (Free Cooking FINISH is ON in Production): a Free Cooking round does not end at 取り出す！ -- it waits in the FINISH step until 完成 is
 * pressed, and the pizza is identified there. By default the take-out helpers therefore press 完成 with nothing placed when the round
 * is in FINISH, which is the single "bake, then see the RESULT" step every Free Cooking spec below the FINISH specs was written for.
 * A spec about the FINISH step itself (or R8's mid-FINISH quit) passes `{ finish: false }` and drives 完成 itself.
 */
export interface TakeOutOptions {
  finish?: boolean;
}

/** Presses 完成 (nothing placed) when the round is in the FINISH step; a no-op for a round that is not (Guided, Lunch Rush, Dinner, failed bake). */
export async function completeEmptyFinishIfOffered(page: Page) {
  // 取り出す！ unmounts the bake overlay; after that the next screen is either the FINISH step or the RESULT / CUT one.
  // (A take-out that did not go through -- e.g. R8's save failure keeps the round at BAKE -- leaves the overlay; do not wait for it.)
  await page.locator(".bake-gauge__needle").waitFor({ state: "detached", timeout: 3_000 }).catch(() => undefined);
  const complete = page.getByTestId("finish-complete");
  if (await complete.count()) await complete.click();
}

/**
 * Progression 2.0 W1 I5b-5 (Preflight §3 / R-3): the first half of `bakeToTarget` -- installs the
 * clock, clicks 焼く and pauses virtual time right after BAKE mounts, so the Layout Contract can
 * cycle viewport profiles while the needle (and the Lunch Rush timer) stand still. Resume with
 * `page.clock.runFor` (e.g. past the Guide fade) and finish with `landNeedleAndTakeOut`.
 */
export async function enterBakePaused(page: Page) {
  await page.clock.install();
  await page.getByRole("button", { name: /焼く/ }).click();
  const confirmBakeWithoutCheese = page.getByRole("button", { name: "チーズなしで焼く" });
  if (await confirmBakeWithoutCheese.count()) {
    await confirmBakeWithoutCheese.click();
  }
  const confirmBakeUnseared = page.getByRole("button", { name: "このまま焼く" });
  if (await confirmBakeUnseared.count()) {
    await confirmBakeUnseared.click();
  }
  await page.waitForSelector(".bake-gauge__needle");
  // A short future buffer -- pausing at an already-past instant throws; this just needs to be
  // comfortably longer than the pauseAt round trip itself, not a precise duration (see above).
  // I5b-5: a loaded WebKit runner occasionally took longer than 150ms ("Cannot fast-forward to
  // the past", run 36221528804), so a rejected pause retries with a longer buffer; the landing
  // below is computed from wherever the needle really is, so the extra time is harmless.
  for (const buffer of [150, 500, 1500]) {
    try {
      await page.clock.pauseAt(Date.now() + buffer);
      return;
    } catch (error) {
      if (!String(error).includes("to the past")) throw error;
    }
  }
  throw new Error("enterBakePaused: clock.pauseAt kept landing in the past");
}

/** Needle landing accepts a stop within `target`, widened to at least this many points either
 *  side of its center -- single-point targets (e.g. `{ start: 2, end: 2 }`) can only be hit to
 *  within one animation frame (~0.56 pt at BakeOverlay's ~33.3 pt/s). */
const NEEDLE_LANDING_MIN_TOLERANCE_PT = 1.5;
/** Upper bound for the measure -> run -> verify landing loop below. */
const NEEDLE_LANDING_MAX_ATTEMPTS = 5;

/**
 * Resolves once React has committed everything already scheduled. `BakeOverlay`'s needle style is
 * written by a render that React's Scheduler runs from a `MessageChannel` task, which
 * `page.clock` does not fake -- so one round trip through a fresh channel (queued behind the
 * Scheduler's own message) is a state signal, where a fixed `waitForTimeout` was only a guess at
 * how long the commit takes. Twice, so a render that chains further work is covered as well.
 */
async function flushReactCommit(page: Page) {
  for (let i = 0; i < 2; i += 1) {
    await page.evaluate(
      () =>
        new Promise<void>((resolve) => {
          const channel = new MessageChannel();
          channel.port1.onmessage = () => {
            channel.port1.close();
            resolve();
          };
          channel.port2.postMessage(null);
        }),
    );
  }
}

/**
 * The second half of `bakeToTarget`: from the paused clock, runs virtual time until the needle
 * reaches `target`'s center, clicks 取り出す！ and resumes real time. Since Issue #419 the needle
 * moves one way only (0 -> 100 in BAKE_DURATION_S, then holds), so the landing is a single forward run; a
 * needle that is already past the window cannot come back, which is reported as an explicit error
 * (a caller that pauses too long, or aims too close to 0, has a test bug, not a flake).
 *
 * #394 Phase 1: a closed loop on committed state instead of one open-loop plan. Every read of
 * `.bake-gauge__needle`'s `style.left` first flushes React's commit (`flushReactCommit`; virtual
 * time stays paused, so the committed style then equals `BakeOverlay`'s `positionRef`, the value
 * 取り出す！ scores). The landing is measured, run, and *verified* to be inside `target` before
 * the click; a miss re-plans from where the needle really is (bounded by
 * `NEEDLE_LANDING_MAX_ATTEMPTS`, then an explicit error rather than a silent bad take-out).
 */
export async function landNeedleAndTakeOut(page: Page, target: { start: number; end: number }, options: TakeOutOptions = {}) {
  const center = (target.start + target.end) / 2;
  // The take-out is judged on the JUST band (center +- JUST_HALF_WIDTH_PT, src/logic/bake.ts), not on the whole
  // window: a stop inside the window but outside that band reads 惜しい. Accepting the half-window (+-10 on the
  // Free Cooking 48-88) let a load-shortened run (observed 59.6-62.3) through as "landed", and the RESULT badge then
  // differed between two otherwise identical cards. The tolerance is only ever tightened to the JUST band; a miss
  // re-plans from where the needle really is (bounded below), never retries blindly.
  const tolerance = Math.min(Math.max((target.end - target.start) / 2, NEEDLE_LANDING_MIN_TOLERANCE_PT), JUST_HALF_WIDTH_PT);
  const needle = page.locator(".bake-gauge__needle");
  const read = async () => {
    await flushReactCommit(page);
    return needle.evaluate((el) => Number.parseFloat((el as HTMLElement).style.left) || 0);
  };
  const landed = (position: number) => Math.abs(position - center) <= tolerance;

  const trail: number[] = [];
  for (let attempt = 1; attempt <= NEEDLE_LANDING_MAX_ATTEMPTS; attempt += 1) {
    let position = await read();
    trail.push(position);
    if (!landed(position)) {
      if (position > center + tolerance) {
        throw new Error(
          `landNeedleAndTakeOut: the one-way needle is already at ${position.toFixed(1)}, past the ` +
            `window ${target.start}-${target.end} (it cannot return); pause earlier or widen the window`,
        );
      }
      const remainingMs = Math.max(1, Math.round(((center - position) / BAKE_NEEDLE_SPEED_PCT_PER_S) * 1000));
      // Issue #1450: BakeOverlay clamps each rAF frame to BAKE_MAX_FRAME_DT_S (250ms). Stepping in <=200ms
      // fastForward chunks advances the exact same BakeOverlay clock with ~10 frames instead of ~125 16ms
      // rAF re-renders, cutting several seconds of WebKit main-thread overhead without changing any timing or assertion.
      const MAX_STEP_MS = 200;
      let leftMs = remainingMs;
      while (leftMs > 0) {
        const step = Math.min(leftMs, MAX_STEP_MS);
        await page.clock.fastForward(step);
        leftMs -= step;
      }
      position = await read();
      trail.push(position);
    }

    if (landed(position)) {
      await page.getByRole("button", { name: "取り出す！" }).click();
      await page.clock.resume();
      if (options.finish !== false) await completeEmptyFinishIfOffered(page);
      return;
    }
  }
  throw new Error(
    `landNeedleAndTakeOut: needle never settled within ${tolerance} of ${center} in ` +
      `${NEEDLE_LANDING_MAX_ATTEMPTS} attempts (committed positions: ${trail.map((p) => p.toFixed(1)).join(", ")})`,
  );
}

const DOUGH_SELECTOR = '[data-pizza-drop-target="true"]';

/**
 * #394 Phase 1: whether a `page.mouse` press (at `point`, viewport coordinates, when given) would
 * reach the dough *and count*. A single in-page predicate, polled from Node by
 * `waitUntilDoughReady` (so it needs no page timer or animation frame, which the faked clock
 * can affect):
 *  - `.pizza-dough--interactive` is present: it mirrors the `interactive` prop that
 *    `PizzaStage.handlePointerDown` silently gates on (a press while it is off is dropped);
 *  - the dough is visible and has a usable box;
 *  - `document.elementFromPoint(point)` is the dough or one of its descendants. Pointer handlers
 *    live on the dough root and its decorative layers are `pointer-events: none`, so a hit
 *    inside the dough bubbles to them, while a covering element (sheet, popover, backdrop) does
 *    not.
 * Deliberately NOT Playwright's `hover()`/stable actionability: a tap re-reads the box for every
 * press and a press takes milliseconds, so the dough holding still for two animation frames is
 * not a precondition -- and that wait timed out on WebKit CI (#395 first push,
 * `original-result-duplicate-notice.spec.ts:241`, "waiting for element to be visible and stable").
 */
async function isDoughReady(page: Page, point?: { x: number; y: number }) {
  return page.evaluate(
    ({ selector, point: at }) => {
      const dough = document.querySelector(selector);
      if (!(dough instanceof HTMLElement) || !dough.classList.contains("pizza-dough--interactive")) return false;
      const rect = dough.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0 || getComputedStyle(dough).visibility === "hidden") return false;
      if (!at) return true;
      const hit = document.elementFromPoint(at.x, at.y);
      return hit !== null && dough.contains(hit);
    },
    { selector: DOUGH_SELECTOR, point },
  );
}

/** Waits (bounded only by the test's own timeout, like the `locator.waitFor` it replaces) until
 *  `isDoughReady` holds -- no sleep, no extra timeout. */
async function waitUntilDoughReady(page: Page, point?: { x: number; y: number }) {
  const where = point ? ` at (${point.x.toFixed(1)}, ${point.y.toFixed(1)})` : "";
  await expect
    .poll(() => isDoughReady(page, point), {
      message: `pizza dough never became ready for a press${where} (interactive, visible, hit-testable)`,
      timeout: 0,
    })
    .toBe(true);
}

async function doughBox(page: Page) {
  await waitUntilDoughReady(page);
  const box = await page.locator(DOUGH_SELECTOR).boundingBox();
  if (!box || box.width <= 0 || box.height <= 0) throw new Error("Pizza dough has no usable box");
  return { cx: box.x + box.width / 2, cy: box.y + box.height / 2, r: box.width * 0.46, box };
}

/** Single-evaluate readiness + hit-test + coordinate resolution for a dough-percent tap (#1450). */
async function resolveReadyDoughPoint(page: Page, xPercent: number, yPercent: number): Promise<{ x: number; y: number }> {
  let resolved: { x: number; y: number } | null = null;
  await expect
    .poll(
      async () => {
        resolved = await page.evaluate(
          ({ selector, xp, yp }) => {
            const dough = document.querySelector(selector);
            if (!(dough instanceof HTMLElement) || !dough.classList.contains("pizza-dough--interactive")) return null;
            const rect = dough.getBoundingClientRect();
            if (rect.width <= 0 || rect.height <= 0 || getComputedStyle(dough).visibility === "hidden") return null;
            const x = rect.x + (xp / 100) * rect.width;
            const y = rect.y + (yp / 100) * rect.height;
            const hit = document.elementFromPoint(x, y);
            return hit !== null && dough.contains(hit) ? { x, y } : null;
          },
          { selector: DOUGH_SELECTOR, xp: xPercent, yp: yPercent },
        );
        return resolved !== null;
      },
      {
        message: `pizza dough never became ready for a press at (${xPercent}%, ${yPercent}%) (interactive, visible, hit-testable)`,
        timeout: 0,
      },
    )
    .toBe(true);
  return resolved!;
}

export async function tapDoughPercent(page: Page, xPercent: number, yPercent: number) {
  const mouse = diagMouse(page, "tap");
  const { x, y } = await resolveReadyDoughPoint(page, xPercent, yPercent);
  await mouse.move(x, y);
  await mouse.down();
  await mouse.up();
}

/**
 * Expansion Batch 13 (#708, Owner 案A): one stroke of a squeezable topping (mayo) across the dough -- press at `from`, drag to `to` in several moves, release.
 * Both points are dough percent of the dough's box; one stroke places ONE piece.
 */
export async function squeezeDoughStroke(page: Page, from: [number, number], to: [number, number], steps = 10) {
  const mouse = diagMouse(page, "squeeze");
  const { box } = await doughBox(page);
  const at = (p: [number, number]) => ({ x: box.x + (p[0] / 100) * box.width, y: box.y + (p[1] / 100) * box.height });
  const a = at(from);
  const b = at(to);
  await waitUntilDoughReady(page, a);
  await mouse.move(a.x, a.y);
  await mouse.down();
  for (let i = 1; i <= steps; i += 1) {
    await mouse.move(a.x + ((b.x - a.x) * i) / steps, a.y + ((b.y - a.y) * i) / steps);
    if (process.env.HV_VIDEO) await page.waitForTimeout(60); // a human-speed stroke on the review video
  }
  await mouse.up();
}

/** Like `squeezeDoughStroke`, through any number of dough-percent waypoints (a wavy stroke), `stepsPerLeg` moves between each pair. */
export async function squeezeDoughPath(page: Page, waypoints: readonly [number, number][], stepsPerLeg = 6) {
  const mouse = diagMouse(page, "squeeze-path");
  const { box } = await doughBox(page);
  const at = (p: [number, number]) => ({ x: box.x + (p[0] / 100) * box.width, y: box.y + (p[1] / 100) * box.height });
  const first = at(waypoints[0]);
  await waitUntilDoughReady(page, first);
  await mouse.move(first.x, first.y);
  await mouse.down();
  for (let leg = 1; leg < waypoints.length; leg += 1) {
    const a = at(waypoints[leg - 1]);
    const b = at(waypoints[leg]);
    for (let i = 1; i <= stepsPerLeg; i += 1) {
      await mouse.move(a.x + ((b.x - a.x) * i) / stepsPerLeg, a.y + ((b.y - a.y) * i) / stepsPerLeg);
      if (process.env.HV_VIDEO) await page.waitForTimeout(45); // a human-speed stroke on the review video
    }
  }
  await mouse.up();
}

export async function completeDoughStep(page: Page) {
  const { cx, cy, r, box } = await doughBox(page);
  // Dough Shaping 2.0 (shop model): the press / spread step has its own canvas; the radial taps below are the legacy model's.
  if ((await page.locator('[data-testid="dough2-canvas"]').count()) > 0) {
    await completeDough2Step(page);
    return;
  }
  const mouse = diagMouse(page, "dough");
  // An oval dough (3:2) keeps the circular percent space, so the ring is an ellipse with the box's own aspect; a round dough has ry === r.
  const ry = r * (box.height / box.width);
  for (let i = 0; i < 8; i += 1) {
    const angle = (i / 8) * Math.PI * 2;
    const x = cx + Math.cos(angle) * r;
    const y = cy + Math.sin(angle) * ry;
    await waitUntilDoughReady(page, { x, y });
    await mouse.move(x, y);
    await mouse.down();
    await mouse.up();
  }
}

/**
 * Dough Shaping 2.0 (docs/design/TETO_DOUGH-SHAPING-2.0_DESIGN.md): finishes the shop model's DOUGH step the way a player does --
 * a few taps in the middle (press), then outward strokes all round (spread) until 「次へ」 opens. Taps and strokes only (no long press),
 * so it also works under a faked page clock. A square pan's strokes reach for the corners.
 */
export async function completeDough2Step(page: Page) {
  const mouse = diagMouse(page, "dough");
  const { box } = await doughBox(page);
  const square = (await page.locator(".pizza-dough--square-pan").count()) > 0;
  const at = (x: number, y: number) => ({ x: box.x + (box.width * x) / 100, y: box.y + (box.height * y) / 100 });
  const next = page.getByRole("button", { name: /^次へ/ });
  await waitUntilDoughReady(page, at(50, 50));
  for (let i = 0; i < 5; i += 1) {
    const p = at(50 + (i % 2), 50);
    await mouse.move(p.x, p.y);
    await mouse.down();
    await mouse.up();
  }
  const reach = square ? 62 : 46;
  for (let k = 0; k < 48; k += 1) {
    if (k >= 4 && k % 2 === 0 && (await next.isEnabled())) return;
    const angle = (k / 8) * Math.PI * 2 + Math.floor(k / 8) * 0.39;
    const from = at(50 + Math.cos(angle) * 8, 50 + Math.sin(angle) * 8);
    const to = at(50 + Math.cos(angle) * reach, 50 + Math.sin(angle) * reach);
    await mouse.move(from.x, from.y);
    await mouse.down();
    await mouse.move(to.x, to.y, { steps: square ? 10 : 6 });
    await mouse.up();
  }
}

export async function paintSauceRing(page: Page, radiusPercent: number, count: number) {
  if (count <= 0) return;
  const mouse = diagMouse(page, "tap");
  const { box } = await doughBox(page);
  const firstPoint = {
    x: box.x + ((50 + radiusPercent) / 100) * box.width,
    y: box.y + 0.5 * box.height,
  };
  await waitUntilDoughReady(page, firstPoint);
  for (let i = 0; i < count; i += 1) {
    const angle = (i / count) * Math.PI * 2;
    const x = box.x + ((50 + Math.cos(angle) * radiusPercent) / 100) * box.width;
    const y = box.y + ((50 + Math.sin(angle) * radiusPercent) / 100) * box.height;
    await mouse.move(x, y);
    await mouse.down();
    await mouse.up();
  }
}

/**
 * PR-A (Issue #167 §7/Merge Gate follow-up): a real physical-drag mouse gesture -- pointerdown
 * on a tray chip, move past the drag-intent threshold (src/logic/pieceDrag.ts,
 * PIECE_DRAG_THRESHOLD_PX), then glide to a dough-percent target and release to commit the drop.
 * Used by the short-viewport regression (e2e/making-ui-1screen.spec.ts) to confirm pointer/drop
 * coordinates stay correct once PizzaStage's own height-aware `min()` term (App.css) actually
 * shrinks the dough below its `vw`/px caps, not just at the two shipped 390x844/360x800
 * viewports where that term never binds.
 */
export async function physicalDragToDough(
  page: Page,
  chipNameRegex: RegExp,
  xPercent: number,
  yPercent: number,
) {
  const mouse = diagMouse(page, "drag");
  const chip = page.getByRole("button", { name: chipNameRegex });
  const chipBox = await chip.boundingBox();
  if (!chipBox) throw new Error("Draggable chip missing");
  const startX = chipBox.x + chipBox.width / 2;
  const startY = chipBox.y + chipBox.height / 2;
  const { box } = await doughBox(page);
  const targetX = box.x + (xPercent / 100) * box.width;
  const targetY = box.y + (yPercent / 100) * box.height;
  await waitUntilDoughReady(page, { x: targetX, y: targetY });
  await mouse.move(startX, startY);
  await mouse.down();
  await mouse.move(startX + 2, startY - 10, { steps: 3 });
  const steps = 10;
  for (let i = 1; i <= steps; i += 1) {
    const t = i / steps;
    await mouse.move(startX + (targetX - startX) * t, startY - 10 + (targetY - (startY - 10)) * t);
  }
  await mouse.up();
}

export async function cutThreeLines(page: Page) {
  const { cx, cy, r } = await doughBox(page);
  const mouse = diagMouse(page, "cut");
  // #394 Phase 2 (diagnostics only): pointer recording and a mark count before / after. Neither waits or fails; the mouse sequence below is unchanged.
  await installPointerTrace(page);
  const marksBefore = await cutMarkCount(page);
  for (const angleDeg of [0, 60, 120]) {
    const angle = (angleDeg * Math.PI) / 180;
    const dx = Math.cos(angle) * r;
    const dy = Math.sin(angle) * r;
    await waitUntilDoughReady(page, { x: cx - dx, y: cy - dy });
    await mouse.move(cx - dx, cy - dy);
    await mouse.down();
    await mouse.move(cx + dx, cy + dy, { steps: 5 });
    await mouse.up();
  }
  await reportCutCommit(page, "cutThreeLines", marksBefore, 3);
}

/** One rim-to-rim cut through the dough's centre at `angleDeg` (the same drag `cutThreeLines` makes, at any angle). */
export async function cutThroughCentre(page: Page, angleDeg: number) {
  const { cx, cy, r } = await doughBox(page);
  const mouse = diagMouse(page, `cut ${angleDeg}°`);
  await installPointerTrace(page);
  const marksBefore = await cutMarkCount(page);
  const angle = (angleDeg * Math.PI) / 180;
  const dx = Math.cos(angle) * r;
  const dy = Math.sin(angle) * r;
  await waitUntilDoughReady(page, { x: cx - dx, y: cy - dy });
  await mouse.move(cx - dx, cy - dy);
  await mouse.down();
  await mouse.move(cx + dx, cy + dy, { steps: 5 });
  await mouse.up();
  await reportCutCommit(page, `cutThroughCentre(${angleDeg}°)`, marksBefore, 1);
}

/** HOME -> Pizza Select -> margherita -> PREPARE (a guided round).
 *
 * Progression 2.0 W1 I5b-5a / Discovery 2.0: a guided round starts only from a DISCOVERED recipe
 * (`canStartGuidedRound`, src/state/recipeDiscoveryState.ts), so margherita is seeded as
 * discovered. `addInitScript` re-runs on every navigation this page makes, including the
 * `reload()` below, so the seed survives it. Dedicated onboarding coverage (first discovery,
 * Lunch Rush lock) lives in `e2e/progression2-p3-3-onboarding.spec.ts`, which never calls this
 * helper. */
export async function startFreshMargherita(page: Page, query = "") {
  await page.addInitScript(() => {
    localStorage.setItem(
      "teto-pizza-save-v1",
      JSON.stringify({
        schemaVersion: 2,
        dex: [{ recipeId: "margherita", discovered: true, bestScore: 60, bestStars: 1, timesMade: 1 }],
        pitzBalance: 0,
        ownedIngredientIds: ["tomato-sauce", "mozzarella", "basil"],
        missionBest: {},
        shopProgress: { reputation: 0, grantedMenuRecipeIds: [] },
        orderBoard: { v: 1, orders: [{ id: "board-1", recipeId: "margherita", condition: null }], nextSeq: 2 },
      }),
    );
  });
  await page.goto(`/${query}`);
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.waitForSelector(".app-frame");
  await page.getByRole("button", { name: /注文を受ける/ }).click();
  await startBoardOrder(page, "margherita");
  await page.waitForSelector(".pizza-stage");
}

/** Drives a full margherita round (DOUGH -> SAUCE -> CHEESE -> TOPPING -> BAKE -> CUT) from
 *  PREPARE/DOUGH through to RESULT.
 *
 * Gameplay UX / Scoring 3.0 PR-A: this used to end BAKE with a fixed `waitForTimeout(1300)` real-
 * time wait instead of `bakeToTarget`'s own virtual-clock approach -- exactly the same fragility
 * `bakeToTarget`'s own doc comment already documents in detail (a fixed wait drifts under a
 * loaded/throttled CI runner and can land the needle outside the recipe's own bake window,
 * producing a genuine UNDERBAKED/OVERBAKED failure instead of the intended clean PASS). Confirmed
 * flaky under real WebKit CI load specifically when called from a live Lunch Rush Mission run
 * (`e2e/lunch-rush-result-ranking-phase4.spec.ts`) -- switched to `bakeToTarget`, already proven
 * safe inside a live Mission's own real-time clock (`e2e/pizza-cutting-phase4b.spec.ts`'s own
 * Scenario D uses it the same way; `page.clock.resume()` inside it restores real time flow before
 * returning, so the Mission's own wall-clock expiry timer is unaffected afterward). */
export async function playFullMargheritaRound(page: Page) {
  await completeDoughStep(page);
  await page.getByRole("button", { name: /次へ/ }).click();

  await page.getByRole("button", { name: /トマトソース/ }).click();
  await paintSauceRing(page, 25, 16);
  await page.getByRole("button", { name: /次へ/ }).click();

  await page.getByRole("button", { name: /モッツァレラ/ }).click();
  await tapDoughPercent(page, 40, 50);
  await tapDoughPercent(page, 60, 50);
  await tapDoughPercent(page, 50, 30);
  await page.getByRole("button", { name: /次へ/ }).click();

  if (await page.getByRole("button", { name: /バジル/ }).count()) {
    await page.getByRole("button", { name: /バジル/ }).click();
    await tapDoughPercent(page, 45, 55);
    await tapDoughPercent(page, 55, 45);
  }

  await bakeToTarget(page, { start: 60, end: 80 }); // margherita's own bakeTarget (src/data/recipes.ts)

  if (await page.getByRole("button", { name: /切り終わる/ }).count()) {
    await cutThreeLines(page);
    await page.getByRole("button", { name: /切り終わる/ }).click();
  }
}

/**
 * Gameplay UX Phase 1 (材料選択スクロール解消, docs/reports/TETO_GAMEPLAY-UX_4ITEMS_Fresh-Audit.md
 * sec.1.2's own "ケースB" fixture): a real, mid-game Save v2 state that owns enough
 * same-category ingredients to make quattro-formaggi available and to reproduce the "おすすめ +
 * その他" stacking overflow the Fresh Audit measured (SAUCE: おすすめ1 + その他2; TOPPING: その他6,
 * exactly MAX_INGREDIENT_PALETTE_SLOTS). Chosen to arise from the game's own real chain-unlock
 * rule (`isRecipeAvailable`, src/state/progression.ts) rather than an arbitrary owned-id list:
 * margherita -> funghi -> marinara -> bismarck -> genovese -> quattro-formaggi, each discovered
 * recipe's own Starter Grant ingredient included in `ownedIngredientIds`/`inventory` (mirrors
 * what a real player who reached quattro-formaggi organically would own). Written directly to
 * localStorage (Save v2 schema, see src/state/persistence.ts) rather than played through, since
 * driving 5 full rounds just to reach this state is unrelated to what this fixture exists to
 * test (PREPARE layout, not progression).
 */
export async function startQuattroFormaggiHeavyInventory(page: Page) {
  const save = {
    schemaVersion: 2,
    // W1 I5b-5a: quattro-formaggi itself is discovered -- guided rounds start only from a
    // discovered recipe (Discovery 2.0).
    dex: ["margherita", "funghi", "marinara", "bismarck", "genovese", "quattro-formaggi"].map((recipeId) => ({
      recipeId,
      discovered: true,
      bestScore: 70,
      bestStars: 3,
      timesMade: 1,
    })),
    pitzBalance: 500,
    ownedIngredientIds: [
      "olive-oil",
      "gorgonzola",
      "parmigiano",
      "fontina",
      "garlic",
      "oregano",
      "pesto",
      "cherry-tomato",
      "egg",
      "mushroom",
    ],
    missionBest: {},
    inventory: {
      "olive-oil": 99,
      gorgonzola: 99,
      parmigiano: 99,
      fontina: 99,
      garlic: 99,
      oregano: 99,
      pesto: 99,
      "cherry-tomato": 99,
      egg: 99,
      mushroom: 99,
    },
    starterGrantClaimedRecipeIds: ["margherita", "funghi", "marinara", "bismarck", "genovese"],
    shopProgress: { reputation: 40, grantedMenuRecipeIds: [] },
    orderBoard: { v: 1, orders: [{ id: "board-1", recipeId: "quattro-formaggi", condition: null }], nextSeq: 2 },
  };

  // Issue #167 PR-C (Verification Hardening): seed localStorage via an init script rather than
  // goto -> evaluate(setItem) -> reload. This repo's own new WebKit CI job (added by this PR)
  // reproducibly showed the old pattern racing against WebKit's own reload/storage-flush timing
  // -- `loadSave()` (src/state/persistence.ts, plain synchronous localStorage.getItem/JSON.parse,
  // no browser-conditional code at all) read back a fresh/empty save instead of this fixture's
  // own data, so quattro-formaggi rendered LOCKED (its own real `unlockCondition` unmet by an
  // empty dex) and its detail CTA stayed disabled for this test's full 30s timeout. Confirmed
  // WebKit-only test-harness timing, not a production bug (same deterministic pure-JS card-state
  // derivation runs identically on every engine once it actually receives this fixture's data) --
  // out of Issue #167 PR-C §12's own scope guard for recipe-unlock production code either way.
  // `page.addInitScript` has no such race: Playwright guarantees it runs before any of the page's
  // own scripts on every navigation this page makes, in every engine, so no `reload()` round trip
  // (or its own timing) is involved at all. A fresh Playwright browser context already starts
  // with empty storage, so no explicit `localStorage.clear()` is needed either.
  await page.addInitScript((rawSave) => {
    localStorage.setItem("teto-pizza-save-v1", JSON.stringify(rawSave));
  }, save);
  await page.goto("/");
  await page.waitForSelector(".app-frame");
  await page.getByRole("button", { name: /注文を受ける/ }).click();
  await startBoardOrder(page, "quattro-formaggi");
  await page.waitForSelector(".pizza-stage");
}

/**
 * Issue #167 PR-C (Verification Hardening): a synthetic save that satisfies サルシッチャ's own
 * chain unlock (`unlockCondition: { requiresRecipeId: "fugazza", minTotalStars: 15 }`,
 * src/data/recipes.ts) directly via localStorage, the same "write the save, don't play 5+ full
 * rounds to reach it" approach `startQuattroFormaggiHeavyInventory` above already uses. Three
 * discovered dex entries at bestStars 5 sum to exactly the required 15 totalStars
 * (src/logic/mastery.ts); `fugazza` itself must be one of them (`isDiscovered` gate). Ownership
 * is set directly to サルシッチャ's own three `requiredIngredients` (tomato-sauce/mozzarella are
 * Starter, always owned regardless; sausage is not, so it must be both in `ownedIngredientIds`
 * and given inventory headroom) -- `isRecipeAvailable` only checks ownership of the *target*
 * recipe's ingredients, not any ingredient belonging to the unlock-chain recipes.
 *
 * Salsiccia matters specifically for Reference Truth (PR-B) regression coverage: it is the
 * recipe the user originally reported the 見本/PizzaStage divergence on (Issue #167 background),
 * so PR-C's own WebKit Reference-modal verification must cover it, not just Margherita.
 *
 * Seeds localStorage via `page.addInitScript`, not goto -> evaluate(setItem) -> reload -- see
 * `startQuattroFormaggiHeavyInventory` above's own comment for why the latter is not WebKit-safe.
 */
/**
 * Pizza Cutting 1.0 Phase 4B (Full Recipe Expansion): a synthetic save satisfying capricciosa's
 * own deep chain unlock (`unlockCondition: { requiresRecipeId: "breakfast-pizza",
 * minTotalStars: 33 }`, src/data/recipes.ts) directly via localStorage -- the full
 * margherita -> funghi -> marinara -> bismarck -> genovese -> quattro-formaggi -> fugazza ->
 * salsiccia -> pepperoni -> napoletana -> tonno-e-cipolla -> pizza-bianca -> breakfast-pizza
 * chain (13 recipes), each discovered at bestStars 3 (39 total, clears the 33 floor). Chosen as
 * the E2E "topping-heavy" scenario fixture (5 non-sauce ingredient types / 8 total pieces,
 * PIECE_RING_POSITIONS' own shared ceiling, matching quattro-formaggi/meat-lovers) per the
 * Phase 4B task brief's own suggestion. `ownedIngredientIds`/`inventory` cover exactly
 * capricciosa's own `requiredIngredients` beyond the two Starter ones (tomato-sauce/mozzarella,
 * always owned): mushroom/oregano/ham/black-olive.
 */
export async function startCapricciosaUnlocked(page: Page, query = "") {
  const chain = [
    "margherita",
    "funghi",
    "marinara",
    "bismarck",
    "genovese",
    "quattro-formaggi",
    "fugazza",
    "salsiccia",
    "pepperoni",
    "napoletana",
    "tonno-e-cipolla",
    "pizza-bianca",
    "breakfast-pizza",
    // W1 I5b-5a: the guided target itself is discovered (Discovery 2.0).
    "capricciosa",
  ];
  const save = {
    schemaVersion: 2,
    dex: chain.map((recipeId) => ({
      recipeId,
      discovered: true,
      bestScore: 70,
      bestStars: 3,
      timesMade: 1,
    })),
    pitzBalance: 500,
    ownedIngredientIds: ["mushroom", "oregano", "ham", "black-olive"],
    missionBest: {},
    inventory: { mushroom: 99, oregano: 99, ham: 99, "black-olive": 99 },
    starterGrantClaimedRecipeIds: chain,
    shopProgress: { reputation: 40, grantedMenuRecipeIds: [] },
    orderBoard: { v: 1, orders: [{ id: "board-1", recipeId: "capricciosa", condition: null }], nextSeq: 2 },
  };

  await page.addInitScript((rawSave) => {
    localStorage.setItem("teto-pizza-save-v1", JSON.stringify(rawSave));
  }, save);
  await page.goto(`/${query}`);
  await page.waitForSelector(".app-frame");
  await page.getByRole("button", { name: /注文を受ける/ }).click();
  await startBoardOrder(page, "capricciosa");
  await page.waitForSelector(".pizza-stage");
}

/** Drives a full capricciosa round (topping-heavy: mozzarella + mushroom/oregano/ham/
 *  black-olive, 8 total non-sauce pieces) from PREPARE/DOUGH through to RESULT, real UI
 *  gestures throughout, mirroring `playFullMargheritaRound`'s own shape.
 *
 *  Gameplay UX PR-D (RESULT 1-Screen 2.0): this used to end BAKE with a fixed
 *  `waitForTimeout(1300)` instead of `bakeToTarget`'s own virtual-clock approach -- the exact
 *  fragility `bakeToTarget`'s own doc comment documents in detail (a fixed wait drifts under a
 *  loaded/throttled CI runner and can land the needle outside the recipe's own bake window,
 *  producing a genuine UNDERBAKED/OVERBAKED failure instead of the intended clean PASS).
 *  Confirmed flaky under real WebKit CI load specifically (webkit-360x800, `result-1screen-2.0.
 *  spec.ts`'s own Scenario B -- a FAILED round never renders `.result-panel__stars`, since
 *  `ResultPanel.tsx`'s FAILED branch never computes stars/score at all) -- switched to
 *  `bakeToTarget`, already proven safe for `playFullMargheritaRound` above. */
export async function playFullCapricciosaRound(page: Page) {
  await completeDoughStep(page);
  await page.getByRole("button", { name: /次へ/ }).click();

  await page.getByRole("button", { name: /トマトソース/ }).click();
  await paintSauceRing(page, 25, 16);
  await page.getByRole("button", { name: /次へ/ }).click();

  await page.getByRole("button", { name: /モッツァレラ/ }).click();
  await tapDoughPercent(page, 35, 45);
  await tapDoughPercent(page, 65, 45);
  await page.getByRole("button", { name: /次へ/ }).click();

  await page.getByRole("button", { name: /マッシュルーム/ }).click();
  await tapDoughPercent(page, 30, 60);
  await tapDoughPercent(page, 70, 60);
  await page.getByRole("button", { name: /オレガノ/ }).click();
  await tapDoughPercent(page, 50, 35);
  await page.getByRole("button", { name: /^.*ハム/ }).click();
  await tapDoughPercent(page, 50, 65);
  await page.getByRole("button", { name: /ブラックオリーブ/ }).click();
  await tapDoughPercent(page, 40, 50);
  await tapDoughPercent(page, 60, 50);

  await bakeToTarget(page, { start: 58, end: 78 }); // capricciosa's own bakeTarget (src/data/recipes.ts)

  if (await page.getByRole("button", { name: /切り終わる/ }).count()) {
    await cutThreeLines(page);
    await page.getByRole("button", { name: /切り終わる/ }).click();
  }
}

/**
 * Gameplay UX PR-C (Timing Transparency): drives a full quattro-formaggi round from wherever
 * `startQuattroFormaggiHeavyInventory` leaves off (PREPARE/DOUGH) through to RESULT. Quattro-
 * formaggi is this repo's one shipped no-TOPPING recipe (`deriveCoreSteps`,
 * ../src/data/cookingProfiles.ts -- all four non-sauce `requiredIngredients` are cheese-category,
 * so its own derived profile omits TOPPING entirely) and is CUT-eligible, making it this PR's own
 * fixture for "the Timing Detail table must never show a step the round's profile doesn't have."
 * Places quattro-formaggi's own 4 cheese requirements (2x each of mozzarella/gorgonzola/
 * parmigiano/fontina, `src/data/recipes.ts`) at the exact same 8-position ring
 * `playFullCapricciosaRound` above already uses for its own 8 pieces -- a proven, non-overlapping
 * layout, just reassigned to 4 cheeses instead of Capricciosa's mixed topping set.
 */
export async function playFullQuattroFormaggiRound(page: Page) {
  await completeDoughStep(page);
  await page.getByRole("button", { name: /次へ/ }).click();

  // SAUCE: quattro-formaggi's own sauce-category ingredient is olive-oil (`placement: "spread"`,
  // ../src/data/ingredients.ts), painted the same way every other spread-type sauce is.
  await page.getByRole("button", { name: /オリーブオイル/ }).click();
  await paintSauceRing(page, 25, 16);
  await page.getByRole("button", { name: /次へ/ }).click();

  await page.getByRole("button", { name: /モッツァレラ/ }).click();
  await tapDoughPercent(page, 35, 45);
  await tapDoughPercent(page, 65, 45);
  await page.getByRole("button", { name: /ゴルゴンゾーラ/ }).click();
  await tapDoughPercent(page, 30, 60);
  await tapDoughPercent(page, 70, 60);
  await page.getByRole("button", { name: /パルミジャーノ/ }).click();
  await tapDoughPercent(page, 50, 35);
  await tapDoughPercent(page, 50, 65);
  await page.getByRole("button", { name: /フォンティーナ/ }).click();
  await tapDoughPercent(page, 40, 50);
  await tapDoughPercent(page, 60, 50);

  // No 次へ tap here -- CHEESE is quattro-formaggi's own last PREPARE step (no TOPPING), so
  // confirming it should already show 焼く！ directly (PR-A's own `isLastPrepareStep` contract).
  await bakeToTarget(page, { start: 65, end: 85 }); // quattro-formaggi's own bakeTarget

  if (await page.getByRole("button", { name: /切り終わる/ }).count()) {
    await cutThreeLines(page);
    await page.getByRole("button", { name: /切り終わる/ }).click();
  }
}

/**
 * Lunch Rush Phase 4 (Result Summary & Ranking achievedAt): starts a *real*, wall-clock Mission
 * run (unlike the `?missionDuration=1` fixtures used elsewhere in this repo's e2e suite, which
 * exist specifically to reach RESULT almost instantly with `servedCount=0`). Drives HOME ->
 * ランチラッシュ screen -> スタート, landing directly on PREPARE/DOUGH for the first cookable
 * order (Issue #1070) -- from there, `playFullMargheritaRound`/`failMissionOrderMissingSauce`
 * below drive individual orders.
 */
export async function startLunchRushMission(page: Page, durationSeconds: number) {
  // Progression 2.0 Phase 3-3 (Issue #198): Lunch Rush stays locked until the player's first
  // discovery. Issue #200 also requires every Mission order to be discovered, so seed Margherita
  // itself: these helpers intentionally play a deterministic Margherita Mission round and are
  // testing Lunch Rush mechanics, not onboarding.
  await page.addInitScript(() => {
    localStorage.setItem(
      "teto-pizza-save-v1",
      JSON.stringify({
        schemaVersion: 2,
        dex: [{ recipeId: "margherita", discovered: true, bestScore: 60, bestStars: 1, timesMade: 1 }],
        pitzBalance: 0,
        ownedIngredientIds: ["tomato-sauce", "mozzarella", "basil"],
        missionBest: {},
        shopProgress: { reputation: 0, grantedMenuRecipeIds: [] },
      }),
    );
  });
  await page.goto(`/?missionDuration=${durationSeconds}`);
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.waitForSelector(".app-frame");
  await page.getByRole("button", { name: /ランチラッシュ/ }).click();
  await page.getByRole("button", { name: "スタート" }).click();
  await page.waitForSelector(".pizza-stage");
}

/**
 * Lunch Rush Phase 4: produces a genuine `MISSING_REQUIRED_INGREDIENT` Completion Gate failure
 * (src/logic/completionGate.ts) via the real UI, for a live Mission run's current order --
 * Mission state (`serves`/PASS-FAILED history) is pure in-memory React state, not part of the
 * persisted save, so a FAILED serve cannot be pre-seeded via localStorage the way
 * `startQuattroFormaggiHeavyInventory`/`startSalsicciaUnlocked` above seed ownership/dex state.
 *
 * Deliberately skips the SAUCE step's own ingredient entirely (no chip tap, no paint gesture)
 * -- SAUCE has no completion gate of its own (`nextStepReady`, src/screens/GameScreen.tsx, only
 * ever gates DOUGH), so "次へ" stays enabled and the round can proceed all the way to BAKE with
 * zero of the recipe's required sauce ingredient placed. Every shipped recipe requires at least
 * one sauce ingredient at `minCount >= 1` (src/data/recipes.ts), so this reliably reproduces
 * `MISSING_REQUIRED_INGREDIENT` regardless of which recipe Lunch Rush happens to serve up this
 * order. Skips the real bake-timing wait `playFullMargheritaRound` uses for a PASS round --
 * completionGate.ts's own `PRIORITY_ORDER` always ranks a missing-ingredient failure above
 * UNDERBAKED/OVERBAKED, so the exact needle position at "取り出す！" never changes this outcome.
 *
 * Pizza Cutting 1.0 Phase 4B (Full Recipe Expansion, PR #173): `CONFIRM_BAKE` (src/state/
 * gameReducer.ts) decides POST_BAKE vs. RESULT purely from `postBakeSteps(cookingProfile).length
 * > 0` -- it never consults `completion.status` -- so now that CUT is eligible for all 15
 * shipped recipes (previously margherita-only), a composition-FAILED pizza still lands on
 * POST_BAKE/CUT and still requires a real `cutRequiredCount`-line cut + "切り終わる" confirm
 * before `state.phase` reaches "RESULT". Issue #256: a pizza whose Completion Gate `failures`
 * also carry UNDERBAKED / OVERBAKED skips CUT -- and this helper takes the pizza out at once, so
 * the bake is normally raw and there is no CUT. The branch below therefore stays conditional.
 *
 * Gameplay UX / Scoring 3.0 PR-A (Dynamic Cooking Steps): this used to click "次へ" exactly 3
 * times, assuming every recipe's own PREPARE sequence is the fixed DOUGH/SAUCE/CHEESE/TOPPING
 * 4-step walk. A recipe whose own derived `CookingProfile` (../src/data/cookingProfiles.ts) skips
 * CHEESE or TOPPING has fewer PREPARE steps than that, so a fixed count either double-advances
 * past the round's own last step or fails to find a "次へ" button at all once that step's CTA has
 * already become 焼く！ -- keep tapping "次へ" until the round reaches its own last PREPARE step
 * instead of assuming a fixed count, so this helper stays correct for whichever recipe Lunch
 * Rush's own random order draws.
 */
/**
 * Issue #1432: clicks 「次へ」 to advance a PREPARE step, and when the missing/unapplied sauce
 * confirmation dialog appears (for tests that deliberately advance past SAUCE without painting
 * sauce), confirms 「ソースなしで進む」 so the step advances.
 */
export async function advanceMakingStepAllowingSauceless(page: Page) {
  await page.getByRole("button", { name: /^次へ/ }).click();
  const confirm = page.getByRole("button", { name: "ソースなしで進む" });
  if (await confirm.count()) {
    await confirm.click();
  }
  const confirmNoCheese = page.getByRole("button", { name: "チーズなしで進む" });
  if (await confirmNoCheese.count()) {
    await confirmNoCheese.click();
  }
}

export async function failMissionOrderMissingSauce(page: Page) {
  await completeDoughStep(page);
  await page.getByRole("button", { name: /次へ/ }).click(); // DOUGH -> SAUCE

  // SAUCE's own ingredient is deliberately skipped (see this function's own doc comment above) --
  // walk every remaining PREPARE step generically until 焼く！ appears, rather than assuming
  // exactly two more "次へ" taps (CHEESE/TOPPING may not both exist for this order's own recipe).
  while (await page.getByRole("button", { name: /次へ/ }).count()) {
    await advanceMakingStepAllowingSauceless(page);
  }

  await page.getByRole("button", { name: /焼く/ }).click();
  const confirmBakeWithoutSauce = page.getByRole("button", { name: "ソースなしで進む" });
  if (await confirmBakeWithoutSauce.count()) {
    await confirmBakeWithoutSauce.click();
  }
  const confirmBakeWithoutCheese = page.getByRole("button", { name: "チーズなしで焼く" });
  if (await confirmBakeWithoutCheese.count()) {
    await confirmBakeWithoutCheese.click();
  }
  await page.getByRole("button", { name: "取り出す！" }).click();

  if (await page.getByRole("button", { name: /切り終わる/ }).count()) {
    await cutThreeLines(page);
    await page.getByRole("button", { name: /切り終わる/ }).click();
  }
}

export async function startSalsicciaUnlocked(page: Page) {
  const save = {
    schemaVersion: 2,
    // W1 I5b-5a: salsiccia itself is discovered (Discovery 2.0: guided rounds need a discovery).
    dex: ["margherita", "funghi", "fugazza", "salsiccia"].map((recipeId) => ({
      recipeId,
      discovered: true,
      bestScore: 90,
      bestStars: 5,
      timesMade: 1,
    })),
    pitzBalance: 500,
    ownedIngredientIds: ["tomato-sauce", "mozzarella", "sausage"],
    missionBest: {},
    inventory: { sausage: 99 },
    starterGrantClaimedRecipeIds: ["margherita", "funghi", "fugazza"],
    shopProgress: { reputation: 0, grantedMenuRecipeIds: [] },
    orderBoard: { v: 1, orders: [{ id: "board-1", recipeId: "salsiccia", condition: null }], nextSeq: 2 },
  };

  await page.addInitScript((rawSave) => {
    localStorage.setItem("teto-pizza-save-v1", JSON.stringify(rawSave));
  }, save);
  await page.goto("/");
  await page.waitForSelector(".app-frame");
  await page.getByRole("button", { name: /注文を受ける/ }).click();
  await startBoardOrder(page, "salsiccia");
  await page.waitForSelector(".pizza-stage");
}

/**
 * Gameplay UX / Scoring 3.0 PR-A (Dynamic Cooking Steps): a synthetic save satisfying マリナーラ's
 * own unlock (`unlockCondition: { requiresRecipeId: "funghi" }`, src/data/recipes.ts -- no
 * `minTotalStars` floor, the shallowest chain of any non-margherita recipe) directly via
 * localStorage, the same pattern `startSalsicciaUnlocked`/`startCapricciosaUnlocked` above use.
 * `ownedIngredientIds`/`inventory` cover marinara's own `requiredIngredients` beyond the one
 * Starter ingredient it uses (tomato-sauce, always owned): garlic/oregano, both finite
 * `starterGrantOnly` ingredients (../src/data/ingredients.ts).
 *
 * Marinara is this task's own primary "no required CHEESE" fixture (Fresh Audit F,
 * docs/reports/TETO_GAMEPLAY-UX_SCORING-3.0_Fresh-Audit.md) -- `getCookingProfile("marinara")`
 * derives `["DOUGH", "SAUCE", "TOPPING"]`, no CHEESE step at all.
 */
export async function startMarinaraUnlocked(page: Page) {
  const save = {
    schemaVersion: 2,
    // W1 I5b-5a: marinara itself is discovered (Discovery 2.0: guided rounds need a discovery).
    dex: ["margherita", "funghi", "marinara"].map((recipeId) => ({
      recipeId,
      discovered: true,
      bestScore: 70,
      bestStars: 3,
      timesMade: 1,
    })),
    pitzBalance: 500,
    ownedIngredientIds: ["garlic", "oregano"],
    missionBest: {},
    inventory: { garlic: 99, oregano: 99 },
    starterGrantClaimedRecipeIds: ["margherita", "funghi"],
    shopProgress: { reputation: 0, grantedMenuRecipeIds: [] },
    orderBoard: { v: 1, orders: [{ id: "board-1", recipeId: "marinara", condition: null }], nextSeq: 2 },
  };

  await page.addInitScript((rawSave) => {
    localStorage.setItem("teto-pizza-save-v1", JSON.stringify(rawSave));
  }, save);
  await page.goto("/");
  await page.waitForSelector(".app-frame");
  await page.getByRole("button", { name: /注文を受ける/ }).click();
  await startBoardOrder(page, "marinara");
  await page.waitForSelector(".pizza-stage");
}

/** Drives a full marinara round (DOUGH -> SAUCE -> TOPPING -- no CHEESE step, PR-A's own primary
 *  no-cheese fixture) from PREPARE/DOUGH through to RESULT, real UI gestures throughout, mirroring
 *  `playFullMargheritaRound`'s own shape. Never taps a CHEESE ingredient -- there is no CHEESE tab
 *  to advance through for this recipe's own derived `CookingProfile`. */
export async function playFullMarinaraRound(page: Page) {
  await completeDoughStep(page);
  await page.getByRole("button", { name: /次へ/ }).click();

  await page.getByRole("button", { name: /トマトソース/ }).click();
  await paintSauceRing(page, 25, 16);
  await page.getByRole("button", { name: /次へ/ }).click();

  // SAUCE's own 次へ lands directly on TOPPING (具材) -- no CHEESE tab/step exists for this
  // recipe's own derived profile, so there is no モッツァレラ (or any cheese) tap here at all.
  await page.getByRole("button", { name: /にんにく/ }).click();
  await tapDoughPercent(page, 35, 45);
  await tapDoughPercent(page, 65, 45);
  await tapDoughPercent(page, 50, 65);
  await page.getByRole("button", { name: /オレガノ/ }).click();
  await tapDoughPercent(page, 45, 30);
  await tapDoughPercent(page, 55, 30);

  // Gameplay UX PR-C (Timing Transparency): was a fixed `waitForTimeout(1300)` real-time wait --
  // exactly the anti-pattern this repo's own WebKit-safety rule warns against (see
  // `bakeToTarget`'s own header comment above). Marinara's bakeTarget (`{ start: 45, end: 65 }`,
  // ../src/data/recipes.ts) sits close enough to 1300ms's own real-time needle position that
  // under any real CPU contention (multiple parallel bake rounds, a loaded CI runner) the needle
  // could already be past `end` (burnt) before the fixed wait even finishes -- reproduced
  // directly via `--repeat-each` under this repo's own 2-worker parallel default. `bakeToTarget`
  // is virtual-clock and self-correcting regardless of real-time drift, matching every other
  // round-driving helper in this file (`playFullMargheritaRound`/`playFullCapricciosaRound`/
  // `playFullQuattroFormaggiRound`).
  await bakeToTarget(page, { start: 45, end: 65 });

  if (await page.getByRole("button", { name: /切り終わる/ }).count()) {
    await cutThreeLines(page);
    await page.getByRole("button", { name: /切り終わる/ }).click();
  }
}
