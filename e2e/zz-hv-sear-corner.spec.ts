import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { completeDoughStep, tapDoughPercent } from "./gestures";
import { base, HAND_ON_OWNED, SAVE_KEY } from "./support/familyTray";
import { pickResearchTargetIfPrompted, startTargetlessFreeCook } from "./support/startFreeCook";

/** HV capture only (diagnostic branch, never merged): video + screenshots of the 炒める pill, printed into the job log as base64. */
test.skip(({ browserName }) => browserName !== "webkit");
test.use({ video: { mode: "on", size: { width: 390, height: 844 } } });

function dump(name: string, buf: Buffer) {
  const b64 = buf.toString("base64");
  const n = Math.ceil(b64.length / 8000);
  for (let i = 0; i < n; i += 1) console.log(`HVB64 ${test.info().project.name} ${name} ${i}/${n} ${b64.slice(i * 8000, (i + 1) * 8000)}`);
}
async function shot(page: Page, name: string) {
  dump(`${name}.jpg`, await page.screenshot({ type: "jpeg", quality: 80 }));
}
async function geo(page: Page, label: string) {
  const g = await page.evaluate(() => {
    const r = (s: string) => {
      const e = document.querySelector(s);
      if (!e) return null;
      const b = e.getBoundingClientRect();
      return [b.left, b.top, b.right, b.bottom].map((v) => Math.round(v * 10) / 10);
    };
    const fam = Math.min(...[...document.querySelectorAll(".prepare-dock .tray-family-chip")].map((e) => e.getBoundingClientRect().top));
    const p = document.querySelector('[data-testid="cooking-sear-pill"],[data-testid="cooking-sear-done"]');
    return { stage: r(".pizza-stage"), dough: r(".pizza-dough"), pill: r('[data-testid="cooking-sear-pill"]'), done: r('[data-testid="cooking-sear-done"]'), famTop: fam, placement: p?.getAttribute("data-placement") ?? null };
  });
  console.log(`HVGEO ${test.info().project.name} ${label} ${JSON.stringify(g)}`);
}
async function select(page: Page, label: string) {
  const chip = page.locator(".ingredient-chip").filter({ hasText: label }).first();
  for (let i = 0; i < 20 && !(await chip.isVisible()); i += 1) {
    const prevPage = page.getByRole("button", { name: "前のページ" });
    if (!(await prevPage.isEnabled().catch(() => false))) break;
    await prevPage.click();
  }
  for (let i = 0; i < 20 && !(await chip.isVisible()); i += 1) {
    const nextPage = page.getByRole("button", { name: "次のページ" });
    if (!(await nextPage.isEnabled().catch(() => false))) break;
    await nextPage.click();
  }
  await chip.click();
}
async function toTopping(page: Page, square: boolean) {
  await page.goto("icons/icon-16.png");
  await page.evaluate(([k, v]) => {
    localStorage.clear();
    localStorage.setItem(k, v);
  }, [SAVE_KEY, JSON.stringify(base(HAND_ON_OWNED))] as const);
  await page.goto(square ? "/?cookSear=on&panSwitch=open" : "/?cookSear=on");
  await page.waitForSelector(".app-frame");
  await startTargetlessFreeCook(page);
  await pickResearchTargetIfPrompted(page);
  await page.waitForSelector(".pizza-stage");
  if (square) await page.getByRole("radio", { name: "四角い生地" }).click();
  await completeDoughStep(page);
  for (let i = 0; i < 3; i += 1) await page.getByRole("button", { name: /次へ/ }).click();
  await expect(page.getByTestId("prepare-dock")).toBeVisible();
}

for (const square of [true]) {
  test(`HV ${square ? "square" : "round"}: pill, pan, done mark`, async ({ page }) => {
    test.setTimeout(180_000);
    const tag = square ? "square" : "round";
    await toTopping(page, square);
    await select(page, "たまねぎ");
    await page.waitForTimeout(1500);
    await select(page, "ソーセージ");
    await expect(page.getByTestId("cooking-sear-pill")).toBeVisible();
    await page.waitForTimeout(2500);
    await geo(page, `${tag}-pill`);
    await shot(page, `${tag}-1-pill`);
    await tapDoughPercent(page, 38, 45);
    await page.waitForTimeout(1500);
    await page.getByTestId("cooking-sear-pill").click();
    await expect(page.getByTestId("cooking-sear")).toBeVisible();
    await page.waitForTimeout(1200);
    const hb = (await page.getByTestId("cooking-sear-hold").boundingBox())!;
    await page.mouse.move(hb.x + hb.width / 2, hb.y + hb.height / 2);
    await page.mouse.down();
    await page.waitForTimeout(1800);
    await page.mouse.up();
    await expect(page.getByTestId("cooking-sear-done")).toBeVisible({ timeout: 8000 });
    await page.waitForTimeout(1500);
    await geo(page, `${tag}-done`);
    await shot(page, `${tag}-2-done`);
    await tapDoughPercent(page, 62, 55);
    await page.waitForTimeout(2500);
    const video = page.video()!;
    await page.close();
    dump(`${tag}.webm`, readFileSync(await video.path()));
  });
}
