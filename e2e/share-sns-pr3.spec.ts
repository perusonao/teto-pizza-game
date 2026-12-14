import { mkdirSync } from "node:fs";
import { test, expect, type Page, type TestInfo } from "@playwright/test";
import { playFullMargheritaRound, startFreshMargherita } from "./gestures";

/**
 * Share images PR-3 (docs/design/TETO_SHARE-IMAGES_1.0.md §3.2): 「SNSでシェア」 in the preview sheet.
 * The release flag is OFF until release, so this opts in with the Preview/DEV switch `?snsSharePreview=on`.
 * The page's share sheet is stubbed (it records what it was given), so nothing leaves the test.
 *
 * - 「SNSでシェア」 and 「画像を保存」 sit side by side, both on screen at 390x844 and 360x800, each at least 44px tall
 * - 「SNSでシェア」 hands the 1080x1440 PNG and the post text (hashtag included; no recipe name when spoiler-free)
 *
 * Env flags (Human Verification): `HV_SCREENSHOT_DIR=<dir>` saves PNGs, `HV_VIDEO=1` records 390x844 video with pauses.
 */

if (process.env.HV_VIDEO) {
  test.use({ video: { mode: "on", size: { width: 390, height: 844 } } });
}

const hold = (page: Page, ms = 1400) => page.waitForTimeout(process.env.HV_VIDEO ? ms : 0);

async function capture(page: Page, testInfo: TestInfo, name: string) {
  const vp = page.viewportSize()!;
  const file = `${name}-${vp.width}x${vp.height}`;
  await testInfo.attach(`${file}.png`, { body: await page.screenshot(), contentType: "image/png" });
  const dir = process.env.HV_SCREENSHOT_DIR;
  if (!dir) return;
  mkdirSync(dir, { recursive: true });
  await page.screenshot({ path: `${dir}/${file}.png` });
}

type Shared = { text: string | null; url: string | null; files: { name: string; type: string; width: number; height: number }[] };

async function stubShareSheet(page: Page) {
  await page.addInitScript(() => {
    const calls: unknown[] = [];
    (window as unknown as { __sharedPosts: unknown[] }).__sharedPosts = calls;
    const canShare = (data?: ShareData) => Boolean(data && (data.files?.length || data.text));
    const share = async (data: ShareData) => {
      const files = await Promise.all(
        (data.files ?? []).map(async (f) => {
          const bitmap = await createImageBitmap(f);
          return { name: f.name, type: f.type, width: bitmap.width, height: bitmap.height };
        }),
      );
      calls.push({ text: data.text ?? null, url: data.url ?? null, files });
    };
    Object.defineProperty(Navigator.prototype, "canShare", { configurable: true, value: canShare });
    Object.defineProperty(Navigator.prototype, "share", { configurable: true, value: share });
  });
}

const sharedPosts = (page: Page) => page.evaluate(() => (window as unknown as { __sharedPosts: Shared[] }).__sharedPosts);

async function expectButtonsFit(page: Page) {
  const fit = await page.evaluate(() => {
    const box = (id: string) => {
      const r = document.querySelector(`[data-testid="${id}"]`)!.getBoundingClientRect();
      return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, height: r.height };
    };
    return {
      sns: box("share-sns"),
      save: box("share-save"),
      vw: window.innerWidth,
      vh: window.innerHeight,
      horiz: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    };
  });
  const detail = JSON.stringify(fit);
  expect(fit.sns.bottom, `「SNSでシェア」 on screen ${detail}`).toBeLessThanOrEqual(fit.vh);
  expect(fit.save.bottom, `「画像を保存」 on screen ${detail}`).toBeLessThanOrEqual(fit.vh);
  expect(fit.sns.height, "44px tap target").toBeGreaterThanOrEqual(44);
  expect(fit.save.height, "44px tap target").toBeGreaterThanOrEqual(44);
  expect(Math.abs(fit.sns.top - fit.save.top), `side by side ${detail}`).toBeLessThanOrEqual(1);
  expect(fit.sns.right, `no overlap ${detail}`).toBeLessThanOrEqual(fit.save.left);
  expect(fit.sns.left).toBeGreaterThanOrEqual(0);
  expect(fit.save.right).toBeLessThanOrEqual(fit.vw);
  expect(fit.horiz, "horizontal overflow").toBeLessThanOrEqual(0);
  // the label is not cut
  for (const id of ["share-sns", "share-save"]) {
    const clipped = await page.getByTestId(id).evaluate((el) => el.scrollWidth > el.clientWidth + 1);
    expect(clipped, `${id} label fits`).toBe(false);
  }
}

test.describe("share images PR-3: 「SNSでシェア」 (flag on via ?snsSharePreview=on)", () => {
  test.setTimeout(150_000);

  test("order result: the picture and the post text go to the share sheet; spoiler-free drops the recipe name", async ({ page }, testInfo) => {
    await stubShareSheet(page);
    await startFreshMargherita(page, "?snsSharePreview=on");
    await playFullMargheritaRound(page);
    await page.waitForSelector('[data-testid="result-service"]');
    await page.getByTestId("share-entry").click();
    const dialog = page.getByRole("dialog", { name: "結果のシェア画像" });
    await expect(dialog).toBeVisible();
    const sns = dialog.getByRole("button", { name: "SNSでシェア" });
    await expect(sns).toBeEnabled({ timeout: 20_000 });
    await expectButtonsFit(page);
    await hold(page, 2000);
    await capture(page, testInfo, "share-sns-sheet");

    await sns.click();
    await expect(page.getByTestId("share-save-status")).toHaveText("共有シートに渡しました");
    await expect.poll(async () => (await sharedPosts(page)).length).toBe(1);
    const [shown] = await sharedPosts(page);
    expect(shown.files).toHaveLength(1);
    expect(shown.files[0]).toMatchObject({ type: "image/png", width: 1080, height: 1440 });
    expect(shown.files[0].name).toMatch(/^teto-pizza-result-\d{8}-\d{4}\.png$/);
    expect(shown.text).toMatch(/^てっちゃんのピザ屋さんで「マルゲリータ」を作ったよ [★☆]{5}( \d+点)?\n#てっちゃんのピザ屋さん$/);
    expect(shown.url, "no store URL until release").toBeNull();
    await hold(page);

    const img = page.getByRole("img", { name: "シェア画像のプレビュー" });
    const before = await img.getAttribute("src");
    await dialog.getByRole("switch", { name: "ネタバレなし" }).click();
    await expect.poll(async () => img.getAttribute("src"), { timeout: 20_000 }).not.toBe(before);
    await expect(sns).toBeEnabled({ timeout: 20_000 });
    await sns.click();
    await expect.poll(async () => (await sharedPosts(page)).length).toBe(2);
    const hidden = (await sharedPosts(page))[1];
    expect(hidden.text).toMatch(/^てっちゃんのピザ屋さんでピザを作ったよ [★☆]{5}( \d+点)?\n#てっちゃんのピザ屋さん$/);
    expect(hidden.text).not.toContain("マルゲリータ");
    await capture(page, testInfo, "share-sns-spoiler-free");

    // 「画像を保存」 still downloads
    const [download] = await Promise.all([page.waitForEvent("download"), dialog.getByRole("button", { name: "画像を保存" }).click()]);
    expect(download.suggestedFilename()).toMatch(/^teto-pizza-result-\d{8}-\d{4}\.png$/);
  });

  test("without the switch (the release flag is OFF) the sheet has no 「SNSでシェア」", async ({ page }) => {
    await stubShareSheet(page);
    await startFreshMargherita(page);
    await playFullMargheritaRound(page);
    await page.waitForSelector('[data-testid="result-service"]');
    await page.getByTestId("share-entry").click();
    await expect(page.getByRole("button", { name: "画像を保存" })).toBeEnabled({ timeout: 20_000 });
    await expect(page.getByTestId("share-sns")).toHaveCount(0);
  });
});
