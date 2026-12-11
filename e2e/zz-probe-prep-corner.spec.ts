import { expect, test, type Page } from "@playwright/test";
import { completeDoughStep } from "./gestures";
import { base, HAND_ON_OWNED, SAVE_KEY } from "./support/familyTray";
import { pickResearchTargetIfPrompted, startTargetlessFreeCook } from "./support/startFreeCook";
import { ProfileDriver, profilesFor } from "./support/layoutProfiles";

/** Diagnostic only (never merged): the prep / sear pill placement on every Layout Contract profile, logged as JSON lines. */
function dump(name: string, buf: Buffer) {
  const b64 = buf.toString("base64");
  const n = Math.ceil(b64.length / 8000);
  for (let i = 0; i < n; i += 1) console.log(`HVB64 ${test.info().project.name} ${name} ${i}/${n} ${b64.slice(i * 8000, (i + 1) * 8000)}`);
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
  await page.goto(square ? "/?cookPrep=on&cookSear=on&panSwitch=open" : "/?cookPrep=on&cookSear=on");
  await page.waitForSelector(".app-frame");
  await startTargetlessFreeCook(page);
  await pickResearchTargetIfPrompted(page);
  await page.waitForSelector(".pizza-stage");
  if (square) await page.getByRole("radio", { name: "四角い生地" }).click();
  await completeDoughStep(page);
  for (let i = 0; i < 3; i += 1) await page.getByRole("button", { name: /次へ/ }).click();
  await expect(page.getByTestId("prepare-dock")).toBeVisible();
}
async function measure(page: Page, sel: string) {
  return page.evaluate((pillSel) => {
    const r = (e: Element | null) => {
      if (!e) return null;
      const b = e.getBoundingClientRect();
      return [b.left, b.top, b.right, b.bottom].map((v) => Math.round(v * 10) / 10);
    };
    const probe = document.createElement("div");
    probe.style.cssText = "position:fixed;padding-bottom:env(safe-area-inset-bottom);padding-top:env(safe-area-inset-top)";
    document.body.appendChild(probe);
    const sab = parseFloat(getComputedStyle(probe).paddingBottom) || 0;
    const sat = parseFloat(getComputedStyle(probe).paddingTop) || 0;
    probe.remove();
    const pill = document.querySelector(pillSel);
    const fam = [...document.querySelectorAll(".prepare-dock .tray-family-chip")].map((e) => e.getBoundingClientRect().top);
    return {
      vw: innerWidth,
      vh: innerHeight,
      sat,
      sab,
      stage: r(document.querySelector(".pizza-stage")),
      dough: r(document.querySelector(".pizza-dough")),
      pill: r(pill),
      placement: pill?.getAttribute("data-placement") ?? null,
      famTop: fam.length ? Math.min(...fam) : null,
      dock: r(document.querySelector(".prepare-dock")),
      bar: r(document.querySelector(".prepare-bake-bar")),
      hit: (() => {
        if (!pill) return null;
        const b = pill.getBoundingClientRect();
        const t = document.elementFromPoint((b.left + b.right) / 2, (b.top + b.bottom) / 2);
        return Boolean(t && (t === pill || pill.contains(t)));
      })(),
    };
  }, sel);
}

for (const square of [false, true]) {
  test(`PROBE ${square ? "square" : "round"}: pill placement on every profile`, async ({ page, browserName }) => {
    test.setTimeout(240_000);
    const tag = square ? "square" : "round";
    const driver = await ProfileDriver.create(page, browserName);
    await toTopping(page, square);
    for (const [label, ing, sel] of [
      ["prep", "牛肉", '[data-testid="cooking-prep-pill"]'],
      ["sear", "ソーセージ", '[data-testid="cooking-sear-pill"]'],
    ] as const) {
      // start every pill from the first (tallest) profile, so the chip row is roomy enough to find the ingredient
      await driver.setSafeArea(null);
      await driver.apply(profilesFor(test.info())[0]);
      await page.waitForTimeout(150);
      await select(page, ing);
      await page.locator(sel).waitFor({ state: "attached", timeout: 5000 }).catch(() => undefined);
      for (const profile of profilesFor(test.info())) {
        await driver.apply(profile);
        await page.waitForTimeout(150);
        const m = await measure(page, sel);
        console.log(`PROBE ${test.info().project.name} ${tag} ${label} ${profile.id} ${JSON.stringify(m)}`);
        if (square && ["N360", "S390", "S360", "P390i"].includes(profile.id)) {
          dump(`${tag}-${label}-${profile.id}.jpg`, await page.screenshot({ type: "jpeg", quality: 70 }));
        }
      }
      await driver.setSafeArea(null);
    }
  });
}
