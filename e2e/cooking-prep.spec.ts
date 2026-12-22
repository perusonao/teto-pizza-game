import { expect, test, type Page } from "@playwright/test";
import { completeDoughStep, tapDoughPercent } from "./gestures";
import { base, HAND_ON_OWNED, SAVE_KEY } from "./support/familyTray";
import { pickResearchTargetIfPrompted, startTargetlessFreeCook } from "./support/startFreeCook";
import { reloadPage } from "./support/diag";
import { clearanceToCircle } from "../src/logic/sear/searPillPlacement";
import { PREP_BAND_CLEARANCE, clearanceToBox, prepPillNeedsCorner } from "../src/logic/prep/prepPillPlacement";

/**
 * Cooking Prep Phase 1 PR-B + Phase 1B #696 (下ごしらえ「炒める」, now a timing game): the optional beef prep in the TOPPING step, on both authority viewports (390x844, 360x800).
 * Production is OFF; the Preview / DEV opt-in `?cookPrep=on` stands in for it, so this runs against the gate as shipped. Pill geometry is the Owner's S0b
 * decision: 44px high, centred, pill bottom = stage bottom - 18px, >= 16px above the family-chip row, never touching the dough. When that band would touch
 * the dough (a short stage: 360x800 in the shop model, where the menu-development card sits above the stage), the pill takes the stage's bottom-right
 * corner instead (decided 2026-12-11, src/logic/prep/prepPillPlacement.ts), clear of the dough's own shape (the square pan takes its own 44x44 corner, 4px right / 6px up).
 * HV_SHOT_DIR (optional) writes the screenshots.
 */
const SHOT_DIR = process.env.HV_SHOT_DIR;
async function shot(page: Page, name: string) {
  if (SHOT_DIR) await page.screenshot({ path: `${SHOT_DIR}/${test.info().project.name}-${name}.png` });
}

async function toTopping(page: Page, query: string, variant: "round" | "oval" | "square" = "round") {
  await page.goto("icons/icon-16.png");
  await page.evaluate(([k, v]) => {
    localStorage.clear();
    localStorage.setItem(k, v);
  }, [SAVE_KEY, JSON.stringify(base(HAND_ON_OWNED))] as const);
  await page.goto(`/${query}`);
  await page.waitForSelector(".app-frame");
  await startTargetlessFreeCook(page);
  await pickResearchTargetIfPrompted(page);
  await page.waitForSelector(".pizza-stage");
  if (variant === "oval") await page.getByRole("radio", { name: "ほかの生地" }).click();
  if (variant === "square") {
    await page.getByRole("radio", { name: "四角い生地" }).click();
    await finishSquareDough(page);
  } else await completeDoughStep(page);
  for (let i = 0; i < 3; i += 1) await page.getByRole("button", { name: /次へ/ }).click();
  await expect(page.getByTestId("prepare-dock")).toBeVisible();
}

/** The square tray's dough: Dough Shaping 2.0's press / spread (the shop model's only dough step). */
async function finishSquareDough(page: Page) {
  await completeDoughStep(page);
}

async function select(page: Page, label: string) {
  const chip = page.locator(".ingredient-chip").filter({ hasText: label }).first();
  for (let i = 0; i < 20 && !(await chip.isVisible()); i += 1) {
    const nextPage = page.getByRole("button", { name: "次のページ" });
    if (!(await nextPage.isEnabled().catch(() => false))) break;
    await nextPage.click();
  }
  await chip.click();
}

const rect = (page: Page, selector: string) =>
  page.evaluate((s) => {
    const el = document.querySelector(s);
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { t: r.top, b: r.bottom, l: r.left, r: r.right, w: r.width, h: r.height };
  }, selector);
const pill = (page: Page) => page.getByTestId("cooking-prep-pill");
const pan = (page: Page) => page.getByTestId("cooking-prep-pan");
const beefFill = (page: Page) =>
  page.evaluate(() => {
    // Issue #824 Cycle 50: a placed beef is three chunks (`BeefChunks`); a chunk's cut face is its [data-beef-part="meat"] path. The "back" chunk is the one read.
    // Prepped (CookingPrep.css): the face takes --beef-lean (cooked rgb(138, 71, 41)); un-prepped it keeps the raw palette (BEEF_PALETTE.raw.meat.deep).
    const face = document.querySelector('.pizza-dough .pizza-topping--beef [data-beef-chunk="back"] [data-beef-part="meat"]');
    return face ? getComputedStyle(face).fill : null;
  });
// BEEF_PALETTE.raw.meat.deep (#902921), the "back" chunk of an un-prepped, un-baked placed beef.
const RAW_BEEF_FILL = "rgb(144, 41, 33)";
const beefPieces = (page: Page) => page.locator(".pizza-dough .pizza-topping--beef").count();
const readSave = (page: Page) => page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? "null"), SAVE_KEY);

/**
 * Where the pill must be, from the live rects (the same rule as the game: src/logic/prep/prepPillPlacement.ts), and that it is exactly there.
 * Band: 44px, >= 120 wide, centred, 18px above the stage bottom, >= 16px above the family chips, below the dough's box.
 * Corner: >= 44 x 56, 8px in from the stage's right and bottom edges, clear of the dough's own shape (a circle; the box for the square pan).
 */
async function expectPrepPillPlacement(page: Page, shape: "round" | "oval" | "square") {
  const p = (await rect(page, '[data-testid="cooking-prep-pill"]'))!;
  const stage = (await rect(page, ".pizza-stage"))!;
  const dough = (await rect(page, ".pizza-dough"))!;
  const famTop = await page.evaluate(() => Math.min(...[...document.querySelectorAll(".prepare-dock .tray-family-chip")].map((e) => e.getBoundingClientRect().top)));
  const vp = page.viewportSize()!;
  const placement = await pill(page).getAttribute("data-placement");
  const sBox = { left: stage.l, top: stage.t, right: stage.r, bottom: stage.b };
  const dBox = { left: dough.l, top: dough.t, right: dough.r, bottom: dough.b };
  const pBox = { left: p.l, top: p.t, right: p.r, bottom: p.b };
  // #1096: the entire dough frame must clear the pill, including the round dough's transparent corners.
  if (vp.width === 360 && vp.height === 800 && shape !== "oval") {
    expect(p.t, "pill top must clear the dough frame").toBeGreaterThanOrEqual(dough.b);
  }
  const corner = prepPillNeedsCorner(sBox, dBox);
  const cornerName = shape === "square" ? "corner-square" : "corner";
  expect(placement ?? "band", `placement (band gap ${(stage.b - 18 - 44 - dough.b).toFixed(1)}px)`).toBe(corner ? cornerName : "band");
  if (corner && shape === "square") {
    // the square pan's own corner: 44x44, 4px from the right, 6px up, clear of the pan's box and above the chips
    expect(p.h, "square corner pill height").toBeGreaterThanOrEqual(44);
    expect(p.w, "square corner pill width").toBeGreaterThanOrEqual(44);
    expect(Math.abs(stage.r - 4 - p.r), "4px in from the stage's right edge").toBeLessThanOrEqual(0.5);
    expect(Math.abs(stage.b - 6 - p.b), "6px up from the stage's bottom edge").toBeLessThanOrEqual(0.5);
    expect(clearanceToBox(pBox, dBox), "clear of the square pan").toBeGreaterThan(0);
    expect(famTop, "above the family chips").toBeGreaterThan(p.b);
  } else if (corner) {
    const gap = clearanceToCircle(pBox, { cx: (dough.l + dough.r) / 2, cy: (dough.t + dough.b) / 2, r: Math.min(dough.w, dough.h) / 2 });
    expect(p.h, "corner pill height").toBeGreaterThanOrEqual(44);
    expect(p.w, "corner pill width").toBeGreaterThanOrEqual(56);
    expect(Math.abs(stage.r - 8 - p.r), "8px in from the stage's right edge").toBeLessThanOrEqual(0.5);
    expect(Math.abs(stage.b - 8 - p.b), "8px in from the stage's bottom edge").toBeLessThanOrEqual(0.5);
    expect(gap, "clear of the dough").toBeGreaterThan(0);
    expect(famTop, "above the family chips").toBeGreaterThan(p.b);
  } else {
    expect(p.h, "pill height").toBeGreaterThanOrEqual(44);
    expect(p.h, "pill height").toBeLessThanOrEqual(44.5);
    expect(p.w, "pill width").toBeGreaterThanOrEqual(120);
    expect(Math.abs((p.l + p.r) / 2 - (stage.l + stage.r) / 2), "centred").toBeLessThanOrEqual(1);
    expect(Math.abs(stage.b - p.b - 18), "pill bottom = stage bottom - 18").toBeLessThanOrEqual(0.5);
    expect(famTop - p.b, "gap to the family chips").toBeGreaterThanOrEqual(15.9);
    expect(p.t - dough.b, "never overlaps the dough box").toBeGreaterThanOrEqual(PREP_BAND_CLEARANCE);
  }
  expect(p.l).toBeGreaterThanOrEqual(Math.max(0, stage.l));
  expect(p.r).toBeLessThanOrEqual(Math.min(vp.width, stage.r));
}

async function noOverflow(page: Page) {
  const m = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: innerWidth, sh: document.documentElement.scrollHeight, ih: innerHeight }));
  expect(m.sw).toBeLessThanOrEqual(m.iw);
  expect(m.sh).toBeLessThanOrEqual(m.ih);
}

test.describe("Cooking Prep: HV entry (?cookPrepHv=1)", () => {
  const REAL = "REAL-SAVE-SENTINEL";
  async function openEntry(page: Page, query: string) {
    await page.goto("icons/icon-16.png");
    await page.evaluate(([k, v]) => {
      localStorage.clear();
      localStorage.setItem(k, v);
    }, [SAVE_KEY, REAL] as const);
    await page.goto(`/${query}`);
  }

  test("one URL lands on the TOPPING step with the beef selected and unprepared, and the real save is never touched", async ({ page, context }) => {
    await openEntry(page, "?cookPrepHv=1&cookPrep=on");
    await expect(pill(page)).toBeVisible({ timeout: 10_000 });
    await expect(page.getByTestId("prepare-dock")).toBeVisible();
    await expect(page.locator("html")).toHaveAttribute("data-cook-prep-hv", "cook-prep-hv-v1");
    expect(await beefPieces(page)).toBe(0);
    await expect(page.getByTestId("cooking-prep-done")).toHaveCount(0);
    // a placed piece starts raw, and the pan opens straight from here
    await tapDoughPercent(page, 38, 48);
    expect(await beefPieces(page)).toBe(1);
    expect(await beefFill(page)).toBe(RAW_BEEF_FILL);
    await pill(page).click();
    await expect(pan(page)).toBeVisible();
    // another page of the same origin still sees the device's own save, byte for byte
    const other = await context.newPage();
    await other.goto("icons/icon-16.png");
    expect(await other.evaluate((k) => localStorage.getItem(k), SAVE_KEY)).toBe(REAL);
    await other.close();
  });

  test("a reload starts the entry over (nothing is kept)", async ({ page }) => {
    await openEntry(page, "?cookPrepHv=1&cookPrep=on");
    await expect(pill(page)).toBeVisible({ timeout: 10_000 });
    await tapDoughPercent(page, 38, 48);
    expect(await beefPieces(page)).toBe(1);
    await reloadPage(page, "cooking-prep");
    await expect(pill(page)).toBeVisible({ timeout: 10_000 });
    expect(await beefPieces(page)).toBe(0);
  });

  test("without the param the game opens as usual: no marker, no jump into cooking", async ({ page }) => {
    await openEntry(page, "?cookPrep=on");
    await page.waitForSelector(".app-frame");
    await expect(page.locator("html")).not.toHaveAttribute("data-cook-prep-hv", /.*/);
    await expect(pill(page)).toHaveCount(0);
    // Shop model: a normal load syncs the shop entitlement, which is a first write; the unreadable value is quarantined byte for byte, never lost.
    const quarantined = await page.evaluate((k) => localStorage.getItem(`${k}.quarantine-v1.first`), SAVE_KEY);
    expect(JSON.parse(quarantined!).raw).toBe(REAL);
  });
});

test.describe("Cooking Prep: production default (no opt-in)", () => {
  test("beef selected: no pill, no prep DOM, dock not inert", async ({ page }) => {
    await toTopping(page, "");
    await select(page, "牛肉");
    await expect(page.locator('[class*="cooking-prep"]')).toHaveCount(0);
    await expect(page.getByTestId("prepare-dock")).not.toHaveAttribute("inert", /.*/);
    await tapDoughPercent(page, 50, 50);
    expect(await beefPieces(page)).toBe(1);
  });
});

test.describe("Cooking Prep: opt-in", () => {
  test("the pill shows only for beef; 44px, centred, 18px above the stage bottom, >= 16px above the family chips, clear of the dough; nothing moves", async ({ page }) => {
    await toTopping(page, "?cookPrep=on");
    await select(page, "たまねぎ");
    await expect(pill(page)).toHaveCount(0);
    const before = { stage: await rect(page, ".pizza-stage"), dock: await rect(page, ".prepare-dock"), bar: await rect(page, ".prepare-bake-bar"), dough: await rect(page, ".pizza-dough") };
    await select(page, "牛肉");
    await expect(pill(page)).toBeVisible();
    await expect(pill(page)).toHaveText("炒める");
    await expectPrepPillPlacement(page, "round");
    // the whole layout is exactly what it was without the pill
    expect(await rect(page, ".pizza-stage")).toEqual(before.stage);
    expect(await rect(page, ".prepare-dock")).toEqual(before.dock);
    expect(await rect(page, ".prepare-bake-bar")).toEqual(before.bar);
    expect(await rect(page, ".pizza-dough")).toEqual(before.dough);
    expect(await page.locator(".making-step-tabs > *").count()).toBe(6);
    await noOverflow(page);
    await shot(page, "1-pill");
  });

  test("#1096: the visible pill stays clear when the stage shrinks and expands", async ({ page }) => {
    await toTopping(page, "?cookPrep=on");
    await select(page, "牛肉");
    await expect(pill(page)).toBeVisible();
    for (const viewport of [{ width: 390, height: 844 }, { width: 360, height: 800 }, { width: 390, height: 844 }]) {
      await page.setViewportSize(viewport);
      await expect(async () => {
        await expectPrepPillPlacement(page, "round");
        await noOverflow(page);
      }).toPass({ timeout: 5000 });
    }
  });

  test("the same placement rule on the oval (Pinsa) dough", async ({ page }) => {
    await toTopping(page, "?cookPrep=on&doughSwitch=open", "oval");
    await select(page, "牛肉");
    await expect(pill(page)).toBeVisible();
    await expect(page.locator(".pizza-dough")).toHaveClass(/pizza-dough--oval/);
    await expectPrepPillPlacement(page, "oval");
    await shot(page, "2-pill-oval");
  });

  test("the same placement rule on the square tray", async ({ page }) => {
    test.setTimeout(120_000);
    await toTopping(page, "?cookPrep=on&panSwitch=open", "square");
    await select(page, "牛肉");
    await expect(pill(page)).toBeVisible();
    await expect(page.locator(".pizza-dough")).toHaveClass(/pizza-dough--square-pan/);
    await expectPrepPillPlacement(page, "square");
    await shot(page, "2b-pill-square");
  });

  test("the pan screen covers the stage only, the dock is inert, nothing leaks to the dough, × cancels and leaves nothing", async ({ page }) => {
    await toTopping(page, "?cookPrep=on");
    await select(page, "牛肉");
    await tapDoughPercent(page, 35, 50);
    expect(await beefPieces(page)).toBe(1);
    const stageBefore = (await rect(page, ".pizza-stage"))!;
    const dockBefore = await rect(page, ".prepare-dock");
    const barBefore = await rect(page, ".prepare-bake-bar");
    await pill(page).click();
    await expect(pan(page)).toBeVisible();
    const o = (await rect(page, '[data-testid="cooking-prep-pan"]'))!;
    expect(o.t).toBeCloseTo(stageBefore.t, 0);
    expect(o.b).toBeCloseTo(stageBefore.b, 0);
    expect(o.w).toBeCloseTo(stageBefore.w, 0);
    expect(await rect(page, ".prepare-dock")).toEqual(dockBefore);
    expect(await rect(page, ".prepare-bake-bar")).toEqual(barBefore);
    await expect(page.getByTestId("prepare-dock")).toHaveAttribute("inert", "");
    const x = (await rect(page, '[data-testid="cooking-prep-cancel"]'))!;
    expect(x.w).toBeGreaterThanOrEqual(44);
    expect(x.h).toBeGreaterThanOrEqual(44);
    expect(x.r).toBeLessThanOrEqual(stageBefore.r);
    expect(x.t).toBeGreaterThanOrEqual(stageBefore.t);
    await shot(page, "3-pan-open");
    // a tap on the dough while the pan is up must not place a piece
    const d = (await rect(page, ".pizza-dough"))!;
    await page.mouse.click((d.l + d.r) / 2, (d.t + d.b) / 2);
    expect(await beefPieces(page)).toBe(1);
    await page.getByTestId("cooking-prep-cancel").click();
    await expect(pan(page)).toHaveCount(0);
    await expect(pill(page)).toBeVisible();
    await expect(page.getByTestId("prepare-dock")).not.toHaveAttribute("inert", /.*/);
    expect(await page.locator(".ingredient-piece--prepared").count()).toBe(0);
    await expect(page.getByTestId("cooking-prep-done")).toHaveCount(0);
  });

  test("the dough behind the pan screen takes no keyboard input (focus + Enter / Space place nothing); it works again after ×", async ({ page }) => {
    await toTopping(page, "?cookPrep=on");
    await select(page, "牛肉");
    await tapDoughPercent(page, 35, 50);
    expect(await beefPieces(page)).toBe(1);
    await pill(page).click();
    await expect(pan(page)).toBeVisible();
    const dough = page.locator(".pizza-dough");
    await expect(dough).toHaveAttribute("tabindex", "-1");
    await dough.evaluate((el) => (el as HTMLElement).focus());
    await page.keyboard.press("Enter");
    await page.keyboard.press("Space");
    expect(await beefPieces(page)).toBe(1);
    await expect(pan(page)).toBeVisible();
    await page.getByTestId("cooking-prep-cancel").click();
    await expect(pan(page)).toHaveCount(0);
    await expect(dough).toHaveAttribute("tabindex", "0");
    await dough.evaluate((el) => (el as HTMLElement).focus());
    await page.keyboard.press("Enter");
    expect(await beefPieces(page)).toBe(2);
  });

  test("keyboard: with the pan screen up, Shift+Tab / Enter / Space cannot reach the dough behind it; after × everything works again (Codex P2)", async ({ page }) => {
    await toTopping(page, "?cookPrep=on");
    await select(page, "牛肉");
    await pill(page).focus();
    await page.keyboard.press("Enter");
    await expect(pan(page)).toBeVisible();
    await expect(page.locator(".pizza-dough")).toHaveAttribute("tabindex", "-1");
    // One step back from the pan surface lands on the header's ホーム button (before the fix it landed on the dough). A second step would leave the page,
    // and leaving the window discards the pan screen by design (AC-10); the Vitest harness repeats Shift+Tab without that limit.
    for (let i = 0; i < 1; i += 1) {
      await page.keyboard.press("Shift+Tab");
      expect(await page.evaluate(() => document.activeElement?.classList.contains("pizza-dough") ?? false), `Shift+Tab #${i + 1}`).toBe(false);
    }
    await expect(pan(page)).toBeVisible();
    await page.locator(".pizza-dough").evaluate((el) => (el as HTMLElement).focus()); // even a forced focus
    await page.keyboard.press("Enter");
    await page.keyboard.press("Space");
    expect(await beefPieces(page)).toBe(0);
    await expect(pan(page)).toBeVisible(); // switching the input off did not discard the pan screen
    await page.getByTestId("cooking-prep-cancel").click();
    await expect(pan(page)).toHaveCount(0);
    await expect(page.locator(".pizza-dough")).toHaveAttribute("tabindex", "0");
    await page.locator(".pizza-dough").focus();
    await page.keyboard.press("Enter");
    expect(await beefPieces(page)).toBe(1);
  });

  test("skipping is fine: pieces are placed raw and nothing is asked", async ({ page }) => {
    await toTopping(page, "?cookPrep=on");
    await select(page, "牛肉");
    await tapDoughPercent(page, 40, 50);
    await tapDoughPercent(page, 60, 50);
    expect(await beefPieces(page)).toBe(2);
    expect(await beefFill(page)).toBe(RAW_BEEF_FILL);
    await expect(pill(page)).toBeVisible();
  });
});


/* ------------------------------------------------------------------------------------------------------------------------------------------------
   Phase 1B (#696): the timing game. The page clock is faked and frozen BEFORE the pan opens, and the presses are keyboard presses (their moment is read
   from the same faked clock), so every grade lands on an exact millisecond and nothing depends on how loaded the machine is. The real pointer path
   (the press's own timeStamp) is exercised separately, in real time, waiting on the pan's own stage instead of sleeping.
   ------------------------------------------------------------------------------------------------------------------------------------------------ */
const take = (page: Page) => page.getByTestId("cooking-prep-take");
const grade = (page: Page) => pan(page).getAttribute("data-grade");

/**
 * Freezes the faked clock here: from now on time moves only by `page.clock.runFor`.
 * `page.clock.install()` leaves the clock RUNNING, so the instant read here is already behind by the time `pauseAt` arrives; on a loaded WebKit runner more
 * than a fixed 50 ms passed ("Cannot fast-forward to the past", run 40853860011). Each attempt therefore reads a fresh instant and aims further ahead
 * (the same retry as `enterBakePaused` in ./gestures.ts). Only that error is retried; the pause itself is exact once it lands, and every later step is a
 * forward `runFor`, so the clock moves monotonically for the rest of the test (retry, cancel and discard never rewind it).
 */
async function freezeClock(page: Page) {
  for (const buffer of [50, 250, 1000, 3000]) {
    const now = await page.evaluate(() => Date.now());
    try {
      await page.clock.pauseAt(now + buffer);
      return;
    } catch (error) {
      if (!String(error).includes("to the past")) throw error;
    }
  }
  throw new Error("freezeClock: clock.pauseAt kept landing in the past");
}
async function openPanByKeyboard(page: Page) {
  await pill(page).focus();
  await page.keyboard.press("Enter");
  await expect(pan(page)).toBeVisible();
  await expect(take(page)).toBeFocused();
}
/** Leaving the window discards a pan screen (AC-10): the cheap way back to the pill between cases. */
async function discardPan(page: Page) {
  await page.evaluate(() => window.dispatchEvent(new Event("blur")));
  await expect(pan(page)).toHaveCount(0);
  await expect(pill(page)).toBeVisible();
}
async function toFrozenTopping(page: Page, opts: { place?: [number, number][] } = {}) {
  await page.clock.install();
  await toTopping(page, "?cookPrep=on");
  await select(page, "牛肉");
  for (const [x, y] of opts.place ?? []) await tapDoughPercent(page, x, y);
  await freezeClock(page);
}
/** Opens the pan, lets `ms` of game time pass, presses 「取り出す！」 from the keyboard, and returns the grade (null = the press was ignored). */
async function gradeAfter(page: Page, ms: number): Promise<string | null> {
  await openPanByKeyboard(page);
  await page.clock.runFor(ms);
  await page.keyboard.press("Enter");
  const g = await grade(page);
  return g;
}

/**
 * Lets React install the finished-pan arming timer before expecting its virtual 300 ms to elapse.
 * Advancing the whole interval in one `runFor` can race the passive effect that creates the timer:
 * WebKit may render the result, return to the test, and only then run that effect. Small advances
 * return control to the page between polls, so the effect can register its timer; the assertion
 * still requires the choices to become armed, and the button to become genuinely enabled.
 */
async function armFinishedPanChoices(page: Page) {
  const choices = page.getByTestId("cooking-prep-choices");
  await expect(choices).toHaveAttribute("data-armed", "false");
  await expect
    .poll(
      async () => {
        await page.clock.runFor(25);
        return choices.getAttribute("data-armed");
      },
      { intervals: [0], message: "finished pan choices arm after their virtual delay" },
    )
    .toBe("true");
  await expect(page.getByTestId("cooking-prep-use")).toBeEnabled();
}

test.describe("Cooking Prep Phase 1B: timing game", () => {
  test("grades the press by its own moment, half-open: 4200 ms exactly is overdone; a press inside 300 ms is no grade", async ({ page }) => {
    await toFrozenTopping(page);
    const cases: [number, string | null][] = [
      [0, null],
      [299, null],
      [300, "early"],
      [2099, "early"],
      [2100, "best"],
      [4199, "best"],
      [4200, "overdone"],
      [5999, "overdone"],
    ];
    for (const [ms, expected] of cases) {
      expect(await gradeAfter(page, ms), `+${ms}ms`).toBe(expected);
      await discardPan(page);
    }
  });

  test("the time-out closes the pan itself at 6000 ms as overdone (\"出し遅れた\"), and nothing is kept", async ({ page }) => {
    await toFrozenTopping(page, { place: [[38, 48]] });
    const saveBefore = await readSave(page);
    await openPanByKeyboard(page);
    await page.clock.runFor(5999);
    await expect(pan(page)).toHaveAttribute("data-mode", "running");
    await page.clock.runFor(1);
    await expect(pan(page)).toHaveAttribute("data-grade", "overdone");
    await expect(page.getByTestId("cooking-prep-result")).toHaveText("出し遅れた…");
    await expect(page.getByTestId("cooking-prep-choices")).toBeVisible();
    await expect(page.getByTestId("cooking-prep-done")).toHaveCount(0);
    expect(await readSave(page)).toEqual(saveBefore);
  });

  test("the display stages switch on their exact edges and the pan shows no gauge, bar, ring, number or countdown", async ({ page }) => {
    await toFrozenTopping(page);
    await openPanByKeyboard(page);
    let at = 0;
    for (const [ms, stage] of [[0, "0"], [1799, "0"], [1800, "1"], [2099, "1"], [2100, "2"], [3599, "2"], [3600, "3"], [4199, "3"], [4200, "4"]] as const) {
      await page.clock.runFor(ms - at);
      at = ms;
      await expect(pan(page), `+${ms}ms`).toHaveAttribute("data-stage", stage);
      const text = (await pan(page).textContent()) ?? "";
      expect(text).not.toMatch(/[0-9０-９]|秒|%|％|残り/);
      expect(await pan(page).locator('progress, meter, [role="progressbar"], [role="meter"], [role="timer"]').count()).toBe(0);
    }
    await shot(page, "1b-stage4-smoke");
  });

  test("the beef looks different at early / best / burnt, and what you took out stays frozen", async ({ page }) => {
    await toFrozenTopping(page);
    const looks: string[] = [];
    for (const ms of [1000, 3150, 5500]) {
      await gradeAfter(page, ms);
      const fill = await page.getByTestId("cooking-prep-beef").evaluate((el) => getComputedStyle(el.querySelector("svg g > g > rect:nth-of-type(2)")!).fill);
      await page.clock.runFor(200);
      expect(await page.getByTestId("cooking-prep-beef").evaluate((el) => getComputedStyle(el.querySelector("svg g > g > rect:nth-of-type(2)")!).fill)).toBe(fill);
      looks.push(fill);
      await shot(page, `1b-result-${ms}`);
      await discardPan(page);
    }
    expect(new Set(looks).size).toBe(3);
    expect(looks[1]).toBe("rgb(138, 71, 41)"); // the middle of best is the cooked target
  });

  test("best: the result shows, then the pan closes itself, the pieces take the cooked look, the mark appears, saves are untouched, and the guard holds the dough", async ({ page }) => {
    await toFrozenTopping(page, { place: [[38, 48], [62, 52]] });
    expect(await beefPieces(page)).toBe(2);
    expect(await beefFill(page)).toBe(RAW_BEEF_FILL);
    const saveBefore = await readSave(page);
    await openPanByKeyboard(page);
    await page.clock.runFor(3150);
    await page.keyboard.press("Enter");
    await expect(page.getByTestId("cooking-prep-result")).toHaveText("ちょうどいい！");
    await expect(page.getByTestId("cooking-prep-choices")).toHaveCount(0); // best asks nothing: it closes by itself
    await page.clock.runFor(699);
    await expect(pan(page)).toBeVisible();
    await page.clock.runFor(1);
    await expect(page.getByTestId("cooking-prep-done")).toHaveText(/^\s*炒め済み$/);
    await expect(pan(page)).toHaveCount(0);
    expect(await beefFill(page)).toBe("rgb(138, 71, 41)");
    expect(await beefPieces(page)).toBe(2);
    expect(await readSave(page)).toEqual(saveBefore);
    // the stage swallows taps for 300 ms, then placing works as always and the new piece is prepped too
    await expect(page.getByTestId("cooking-prep-guard")).toHaveCount(1);
    const d = (await rect(page, ".pizza-dough"))!;
    await page.mouse.click((d.l + d.r) / 2, (d.t + d.b) / 2);
    expect(await beefPieces(page)).toBe(2);
    await page.clock.runFor(300);
    await expect(page.getByTestId("cooking-prep-guard")).toHaveCount(0);
    await tapDoughPercent(page, 50, 30);
    expect(await beefPieces(page)).toBe(3);
    expect(await page.locator(".pizza-dough .pizza-topping--beef .ingredient-piece--prepared").count()).toBe(3);
    await shot(page, "1b-best-kept");
  });

  test("early / overdone: nothing is kept until you choose; 「これで使う」 keeps that look, 「もう一度炒める」 starts fresh, × leaves nothing", async ({ page }) => {
    await toFrozenTopping(page, { place: [[40, 50]] });
    const saveBefore = await readSave(page);
    // early -> the choices wake up after 300 ms; retry gives a fresh run
    await openPanByKeyboard(page);
    await page.clock.runFor(1000);
    await page.keyboard.press("Enter");
    await expect(pan(page)).toHaveAttribute("data-grade", "early");
    await expect(page.getByTestId("cooking-prep-result")).toHaveText("まだ赤みが残ってる");
    await expect(page.getByTestId("cooking-prep-choices")).toHaveAttribute("data-armed", "false");
    await page.getByTestId("cooking-prep-use").click({ force: true });
    await expect(pan(page)).toBeVisible(); // too soon: nothing was kept
    await armFinishedPanChoices(page);
    await page.getByTestId("cooking-prep-retry").click();
    await expect(pan(page)).toHaveAttribute("data-mode", "running");
    await expect(pan(page)).toHaveAttribute("data-stage", "0");
    await expect(take(page)).toHaveAttribute("data-armed", "false");
    await expect(page.getByTestId("cooking-prep-done")).toHaveCount(0);
    // the fresh run has its own clock; run it to the time-out (burnt) and keep that
    await page.clock.runFor(6000);
    await expect(pan(page)).toHaveAttribute("data-grade", "overdone");
    await armFinishedPanChoices(page);
    await shot(page, "1b-overdone-choices");
    await page.getByTestId("cooking-prep-use").click();
    await expect(page.getByTestId("cooking-prep-done")).toHaveText(/^\s*炒め済み$/);
    expect(await beefFill(page)).toBe("rgb(58, 34, 24)"); // burnt (provisional colour)
    expect(await readSave(page)).toEqual(saveBefore);
    expect(await page.locator("[data-testid=cooking-prep-pan]").count()).toBe(0);
  });

  test("× closes it at any moment and leaves nothing: running, and during a result", async ({ page }) => {
    await toFrozenTopping(page, { place: [[40, 50]] });
    await openPanByKeyboard(page);
    await page.clock.runFor(1500);
    await page.getByTestId("cooking-prep-cancel").click();
    await expect(pan(page)).toHaveCount(0);
    await expect(pill(page)).toBeVisible();
    await openPanByKeyboard(page);
    await page.clock.runFor(1000);
    await page.keyboard.press("Enter");
    await expect(pan(page)).toHaveAttribute("data-grade", "early");
    await page.getByTestId("cooking-prep-cancel").click();
    await expect(pan(page)).toHaveCount(0);
    await page.clock.runFor(10_000);
    await expect(page.getByTestId("cooking-prep-done")).toHaveCount(0);
    expect(await page.locator(".ingredient-piece--prepared").count()).toBe(0);
    expect(await beefFill(page)).toBe(RAW_BEEF_FILL);
  });

  test("layout: 「取り出す！」 is >= 56px tall, inside the stage, >= 16px from ×, the result buttons are tall too, and nothing scrolls", async ({ page }) => {
    await toFrozenTopping(page);
    await openPanByKeyboard(page);
    const stage = (await rect(page, ".pizza-stage"))!;
    const t = (await rect(page, '[data-testid="cooking-prep-take"]'))!;
    const x = (await rect(page, '[data-testid="cooking-prep-cancel"]'))!;
    const panel = (await rect(page, ".cooking-prep-pan__pan"))!;
    expect(t.h).toBeGreaterThanOrEqual(56);
    expect(t.t).toBeGreaterThanOrEqual(stage.t);
    expect(t.b).toBeLessThanOrEqual(stage.b);
    expect(t.l).toBeGreaterThanOrEqual(stage.l);
    expect(t.r).toBeLessThanOrEqual(stage.r);
    expect(t.t).toBeGreaterThanOrEqual(panel.b); // below the pan, never over it
    // gap to the × (vertical, or separated sideways): at least 16px either way
    const gapY = t.t - x.b;
    const gapX = x.l - t.r;
    expect(Math.max(gapY, gapX)).toBeGreaterThanOrEqual(16);
    expect(x.w).toBeGreaterThanOrEqual(44);
    await noOverflow(page);
    await shot(page, "1b-pan-running");
    await page.clock.runFor(1000);
    await page.keyboard.press("Enter");
    await expect(page.getByTestId("cooking-prep-choices")).toBeVisible();
    for (const id of ["cooking-prep-retry", "cooking-prep-use"]) {
      const r = (await rect(page, `[data-testid="${id}"]`))!;
      expect(r.h).toBeGreaterThanOrEqual(48);
      expect(r.b).toBeLessThanOrEqual(stage.b);
      expect(r.l).toBeGreaterThanOrEqual(stage.l);
      expect(r.r).toBeLessThanOrEqual(stage.r);
    }
    await noOverflow(page);
  });

  test("keyboard: Enter opens, the take button has the focus, Space takes it", async ({ page }) => {
    await toFrozenTopping(page);
    await openPanByKeyboard(page);
    await page.clock.runFor(3000);
    await page.keyboard.press("Space");
    await expect(pan(page)).toHaveAttribute("data-grade", "best");
    await expect(page.getByRole("status").filter({ hasText: "ちょうどいい！" })).toHaveCount(1);
  });

  test("real pointer input: the press's own timestamp decides (waiting on the pan's stage, not on a sleep)", async ({ page }) => {
    await toTopping(page, "?cookPrep=on");
    await select(page, "牛肉");
    await tapDoughPercent(page, 38, 48);
    // early: right after 「取り出す！」 wakes up
    await pill(page).click();
    await expect(take(page)).toHaveAttribute("data-armed", "true");
    await take(page).dispatchEvent("pointerdown", { pointerType: "touch", isPrimary: true });
    await expect(pan(page)).toHaveAttribute("data-grade", "early");
    await page.getByTestId("cooking-prep-cancel").click();
    // best: as soon as the beef is in its best stage (stage 2 lasts 1.5 s)
    await pill(page).click();
    await expect(pan(page)).toHaveAttribute("data-stage", "2", { timeout: 6000 });
    await take(page).dispatchEvent("pointerdown", { pointerType: "touch", isPrimary: true });
    await expect(pan(page)).toHaveAttribute("data-grade", "best");
    await expect(page.getByTestId("cooking-prep-done")).toBeVisible({ timeout: 4000 });
  });

  test("reduced motion: nothing animates, and every stage is still readable as a still frame (steam, then smoke, then dark smoke)", async ({ page }, testInfo) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await toFrozenTopping(page);
    await openPanByKeyboard(page);
    const vapor = () =>
      page.evaluate(() => {
        const v = document.querySelector('[data-testid="cooking-prep-vapor"]') as HTMLElement;
        const i = v.querySelector("i") as HTMLElement;
        const stage = document.querySelector('[data-testid="cooking-prep-pan"]')?.getAttribute("data-stage") ?? null;
        return { opacity: Number(getComputedStyle(v).opacity), animation: getComputedStyle(i).animationName, bg: getComputedStyle(i).backgroundImage, stage, perfNow: performance.now(), dateNow: Date.now() };
      });
    const frames: Awaited<ReturnType<typeof vapor>>[] = [];
    // What the page showed at each step, attached to the report on failure (#394): a stage that is late tells a repaint that lags the faked clock
    // (it arrives within the wait) apart from a stage timer that never fired (the wait times out with the stage still shown).
    const trail: { ms: number; expectedStage: string; stage: string | null; perfNow: number; dateNow: number }[] = [];
    try {
      let at = 0;
      for (const [ms, stage] of [[1000, "0"], [2500, "2"], [3800, "3"], [4500, "4"]] as const) {
        await page.clock.runFor(ms - at);
        at = ms;
        // The stage is set by a timer and painted by React afterwards: wait for the stage this moment must show, then read the style.
        await expect(pan(page), `+${ms}ms`).toHaveAttribute("data-stage", stage);
        const f = await vapor();
        trail.push({ ms, expectedStage: stage, stage: f.stage, perfNow: f.perfNow, dateNow: f.dateNow });
        frames.push(f);
      }
      for (const f of frames) expect(f.animation).toBe("none");
      expect(frames[0].opacity).toBe(0); // stage 0: nothing yet
      expect(frames[1].opacity).toBeGreaterThan(0.5); // best: steam
      expect(frames[2].bg).not.toBe(frames[1].bg); // about to burn: the steam turned to smoke
      expect(frames[3].bg).not.toBe(frames[2].bg); // burnt: darker smoke
      const names = await page.evaluate(() => [...document.querySelectorAll(".cooking-prep-pan__bubbles i")].map((e) => getComputedStyle(e).animationName));
      for (const n of names) expect(n).toBe("none");
    } catch (error) {
      const now = await page.evaluate(() => ({ stage: document.querySelector('[data-testid="cooking-prep-pan"]')?.getAttribute("data-stage") ?? null, perfNow: performance.now(), dateNow: Date.now() })).catch(() => null);
      await testInfo.attach("cooking-prep-reduced-motion-trail.json", { body: JSON.stringify({ trail, frames, atFailure: now }, null, 2), contentType: "application/json" });
      throw error;
    }
  });
});

/* ------------------------------------------------------------------------------------------------------------------------------------------------
   HV fix (iPhone Safari, PR #721 preview): the pan screen's text sat too close to the ×, the result buttons ran past the panel's bottom edge on a real
   iPhone's short stage, and the tray / 焼く！ behind the screen stayed prominent -- and tappable. A real iPhone Safari stage is far shorter than the
   Desktop-Chrome 390x844 one (~260-290px), so the layout is checked at those heights too, for every outcome.
   ------------------------------------------------------------------------------------------------------------------------------------------------ */
const textRect = (page: Page, testId: string) =>
  page.evaluate((id) => {
    const el = document.querySelector(`[data-testid="${id}"]`);
    if (!el) return null;
    const range = document.createRange();
    range.selectNodeContents(el);
    const b = range.getBoundingClientRect();
    return { t: b.top, b: b.bottom, l: b.left, r: b.right };
  }, testId);

type Outcome = "early" | "overdone" | "timeout" | "best";
const OUTCOMES: { kind: Outcome; runMs: number; press: boolean; label: string }[] = [
  { kind: "early", runMs: 1000, press: true, label: "まだ赤みが残ってる" },
  { kind: "overdone", runMs: 4500, press: true, label: "焦げちゃった…（煙が出る前に！）" },
  { kind: "timeout", runMs: 6000, press: false, label: "出し遅れた…" },
  { kind: "best", runMs: 2500, press: true, label: "ちょうどいい！" },
];

test.describe("Cooking Prep Phase 1B: panel layout and the screen behind it (HV fix)", () => {
  // 844 / 800 are the projects' own viewports; 664 / 640 are what an iPhone Safari with its bars actually leaves (stage ~280 / ~260px).
  for (const [w, h] of [[390, 844], [360, 800], [390, 664], [360, 640]] as const) {
    test(`every outcome fits the panel and keeps clear of the × (${w}x${h})`, async ({ page }) => {
      test.skip(page.viewportSize()?.width !== w, "the project's own width only");
      await page.emulateMedia({ reducedMotion: "reduce" }); // the result's pop animation would scale the boxes being measured
      await page.setViewportSize({ width: w, height: h });
      await toFrozenTopping(page, { place: [[40, 50]] });
      for (const o of OUTCOMES) {
        await openPanByKeyboard(page);
        await page.clock.runFor(o.runMs);
        if (o.press) await page.keyboard.press("Enter");
        await expect(pan(page), o.kind).toHaveAttribute("data-grade", o.kind === "early" ? "early" : o.kind === "best" ? "best" : "overdone");
        await expect(page.getByTestId("cooking-prep-result")).toHaveText(o.label);
        await page.clock.runFor(300); // the result buttons arm
        const panel = (await rect(page, '[data-testid="cooking-prep-pan"]'))!;
        const x = (await rect(page, '[data-testid="cooking-prep-cancel"]'))!;
        const text = (await textRect(page, "cooking-prep-result"))!;
        const bowl = (await rect(page, ".cooking-prep-pan__pan"))!;
        const msg = `${o.kind} ${w}x${h}`;
        // the message: inside the panel, and >= 16px from the × (sideways, or entirely below it)
        expect(text.t, msg).toBeGreaterThanOrEqual(panel.t + 4);
        expect(text.l, msg).toBeGreaterThanOrEqual(panel.l + 8);
        expect(text.r, msg).toBeLessThanOrEqual(panel.r - 8);
        expect(Math.max(x.l - text.r, text.t - x.b), msg).toBeGreaterThanOrEqual(16);
        // the bowl is below the message and inside the panel
        expect(bowl.t, msg).toBeGreaterThanOrEqual(text.b);
        expect(bowl.b, msg).toBeLessThanOrEqual(panel.b);
        if (o.kind !== "best") {
          // the buttons: fully inside the panel with room under them, >= 48px tall, side by side without overlap, below the bowl
          const retry = (await rect(page, '[data-testid="cooking-prep-retry"]'))!;
          const use = (await rect(page, '[data-testid="cooking-prep-use"]'))!;
          for (const b of [retry, use]) {
            expect(b.h, msg).toBeGreaterThanOrEqual(48);
            expect(b.w, msg).toBeGreaterThanOrEqual(120);
            expect(b.b, msg).toBeLessThanOrEqual(panel.b - 8);
            expect(b.l, msg).toBeGreaterThanOrEqual(panel.l + 8);
            expect(b.r, msg).toBeLessThanOrEqual(panel.r - 8);
            expect(b.t, msg).toBeGreaterThanOrEqual(bowl.b);
          }
          expect(use.l, msg).toBeGreaterThanOrEqual(retry.r);
          await shot(page, `hv-fix-${o.kind}-${w}x${h}`);
          await page.getByTestId("cooking-prep-cancel").click(); // × leaves nothing; ready for the next outcome
          await expect(pan(page)).toHaveCount(0);
        } else {
          await shot(page, `hv-fix-best-${w}x${h}`);
        }
        await noOverflow(page);
      }
    });
  }

  test("while the pan screen is up, the 焼く！ bar, the tray and the step tabs behind it take no touch; they step back (lighter, not dark) and come back after ×", async ({ page }) => {
    await toFrozenTopping(page, { place: [[40, 50]] });
    const root = page.locator(".game-screen");
    const bar = page.locator(".prepare-bake-bar");
    const opacity = (sel: string) => page.evaluate((s) => Number(getComputedStyle(document.querySelector(s)!).opacity), sel);
    // before: nothing is dimmed
    await expect(root).not.toHaveClass(/game-screen--prep-busy/);
    expect(await opacity(".prepare-bake-bar")).toBe(1);
    await expect(bar).not.toHaveAttribute("inert", /.*/);

    await openPanByKeyboard(page);
    await expect(root).toHaveClass(/game-screen--prep-busy/);
    await expect(bar).toHaveAttribute("inert", "");
    await expect(page.getByTestId("prepare-dock")).toHaveAttribute("inert", "");
    // lighter, but not washed out: behind the screen the bar / tray stay between 0.5 and 0.75 opaque; the stage itself is untouched
    for (const sel of [".prepare-bake-bar", ".prepare-dock"]) {
      await expect.poll(() => opacity(sel), { message: `${sel} settles after the short fade` }).toBeLessThanOrEqual(0.75);
      expect(await opacity(sel), sel).toBeGreaterThanOrEqual(0.5);
    }
    expect(await opacity(".pizza-stage")).toBe(1);
    expect(await opacity('[data-testid="cooking-prep-pan"]')).toBe(1);
    expect(await opacity(".app-header")).toBe(1); // the header's ホーム is neither dimmed nor blocked by this change

    // real taps on the screen behind -- during the run and during a result -- change nothing
    const piecesBefore = await beefPieces(page);
    const saveBefore = await readSave(page);
    const tapCentre = async (selector: string) => {
      const r = (await rect(page, selector))!;
      await page.mouse.click((r.l + r.r) / 2, (r.t + r.b) / 2);
    };
    const attempt = async (phase: string) => {
      await tapCentre(".cta-button--bake"); // 焼く！ (the last PREPARE step)
      await tapCentre(".prepare-bake-bar .secondary-button"); // やり直す
      await tapCentre(".prepare-dock .ingredient-chip"); // a tray chip
      await tapCentre(".making-step-tab");
      await expect(pan(page), phase).toBeVisible();
      expect(await beefPieces(page), phase).toBe(piecesBefore);
      await expect(page.locator(".cta-button--bake"), `${phase}: still in PREPARE`).toBeVisible();
    };
    await attempt("running");
    await page.clock.runFor(1000);
    await take(page).focus(); // the clicks above moved the focus
    await page.keyboard.press("Enter");
    await expect(pan(page)).toHaveAttribute("data-grade", "early");
    await page.clock.runFor(300);
    await attempt("result");
    // keyboard: a forced focus on 焼く！ plus Enter does nothing
    await page.locator(".cta-button--bake").evaluate((el) => (el as HTMLElement).focus());
    await page.keyboard.press("Enter");
    await expect(pan(page)).toBeVisible();
    await expect(page.locator(".cta-button--bake")).toBeVisible();
    expect(await readSave(page)).toEqual(saveBefore);

    // × brings everything back
    await page.getByTestId("cooking-prep-cancel").click();
    await expect(pan(page)).toHaveCount(0);
    await expect(root).not.toHaveClass(/game-screen--prep-busy/);
    await expect(bar).not.toHaveAttribute("inert", /.*/);
    await expect.poll(() => opacity(".prepare-bake-bar")).toBe(1);
    await expect.poll(() => opacity(".prepare-dock")).toBe(1);
  });
});
