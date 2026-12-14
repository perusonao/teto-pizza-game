import { test, expect } from "@playwright/test";
import { playFullMargheritaRound, startFreshMargherita } from "./gestures";

/**
 * Share images PR-1 (docs/design/TETO_SHARE-IMAGES_1.0.md): the 1080x1440 pictures are made in the real browser from a real baked
 * (and cut) Margherita on its RESULT screen. Nothing on the screen offers sharing yet (PR-2), so the spec calls the module itself,
 * served by the dev server, the way cheese-pool-s2b-perf.spec.ts does.
 *
 * WebKit is the point: the baked pizza is DOM rasterised through an SVG <foreignObject>, and a browser that refuses to read such a
 * picture back (canvas tainting) or draws it before its inner images have decoded would show up here as `unreadable` / a bare card.
 * Each picture is attached to the test (Playwright HTML report) for the Human Verification look.
 */

type Variant = { name: string; kind: "discovery" | "result"; spoilerFree: boolean };

const VARIANTS: Variant[] = [
  { name: "discovery", kind: "discovery", spoilerFree: false },
  { name: "discovery-spoiler-free", kind: "discovery", spoilerFree: true },
  { name: "result", kind: "result", spoilerFree: false },
  { name: "result-spoiler-free", kind: "result", spoilerFree: true },
];

test("share pictures: 1080x1440, the baked pizza shown, and hidden when spoiler-free", async ({ page }, testInfo) => {
  test.setTimeout(90_000);
  await startFreshMargherita(page);
  await playFullMargheritaRound(page);
  await page.waitForSelector(".result-panel__score");
  await page.waitForTimeout(400); // the bake / result reveal settles

  const stars = await page.locator(".result-panel__stars").getAttribute("aria-label");
  const filled = Number(/星(\d)個/.exec(stars ?? "")?.[1] ?? "-1");
  const total = Number(/(\d+)点/.exec((await page.locator(".result-panel__score").textContent()) ?? "")?.[1] ?? "-1");
  expect(filled, "★ read from the result screen").toBeGreaterThanOrEqual(0);
  expect(total, "points read from the result screen").toBeGreaterThanOrEqual(0);

  const pizzaBefore = await page.locator(".pizza-stage .pizza-dough").first().boundingBox();

  const results = await page.evaluate(
    async ({ variants, filled, total }) => {
      const mod = await import("/teto-pizza-game/src/share/shareImages.ts");
      const layout = await import("/teto-pizza-game/src/share/shareCardLayout.ts");
      const stage = document.querySelector(".pizza-stage");
      const out = [];
      for (const v of variants) {
        const input =
          v.kind === "discovery"
            ? { kind: "discovery" as const, recipeNameJa: "マルゲリータ", spoilerFree: v.spoilerFree }
            : { kind: "result" as const, recipeNameJa: "マルゲリータ", stars: filled, total, spoilerFree: v.spoilerFree };
        const picture = await mod.createSharePicture(input, stage);
        if (!picture) {
          out.push({ name: v.name, made: false } as const);
          continue;
        }
        const { canvas } = picture;
        const box = layout.layoutShareCard(v.kind).pizza;
        const data = canvas.getContext("2d")!.getImageData(box.x, box.y, box.width, box.height).data;
        // how varied the pizza place is (quantised colours), and how much of it is the plain cover colour (#ead6b0)
        const colours = new Set<number>();
        let cover = 0;
        let pixels = 0;
        for (let i = 0; i < data.length; i += 16) {
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];
          colours.add(((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4));
          if (Math.abs(r - 0xea) < 6 && Math.abs(g - 0xd6) < 6 && Math.abs(b - 0xb0) < 6) cover += 1;
          pixels += 1;
        }
        out.push({
          name: v.name,
          made: true,
          width: canvas.width,
          height: canvas.height,
          capture: picture.pizzaCapture === null ? "not-asked" : picture.pizzaCapture.ok ? "ok" : picture.pizzaCapture.reason,
          pizzaPx: picture.pizzaCapture?.ok ? [picture.pizzaCapture.canvas.width, picture.pizzaCapture.canvas.height] : null,
          colours: colours.size,
          coverShare: cover / pixels,
          png: canvas.toDataURL("image/png"),
        });
      }
      return out;
    },
    { variants: VARIANTS, filled, total },
  );

  for (const r of results) {
    expect(r.made, `${r.name}: picture made`).toBe(true);
    if (!r.made) continue;
    await testInfo.attach(`share-${r.name}.png`, { body: Buffer.from(r.png.split(",")[1], "base64"), contentType: "image/png" });
    expect([r.width, r.height], `${r.name}: portrait 3:4 at 1080x1440`).toEqual([1080, 1440]);
    const spoilerFree = r.name.endsWith("spoiler-free");
    if (spoilerFree) {
      expect(r.capture, `${r.name}: the pizza is never captured`).toBe("not-asked");
      expect(r.coverShare, `${r.name}: the pizza place is the plain cover`).toBeGreaterThan(0.35);
      expect(r.colours, `${r.name}: nothing of the pizza shows`).toBeLessThan(48);
    } else {
      expect(r.capture, `${r.name}: the baked pizza was captured`).toBe("ok");
      expect(r.pizzaPx?.[0], `${r.name}: captured sharp (about 860 px)`).toBeGreaterThanOrEqual(800);
      expect(r.coverShare, `${r.name}: the pizza, not the cover`).toBeLessThan(0.1);
      expect(r.colours, `${r.name}: the pizza's own colours`).toBeGreaterThan(80);
    }
  }

  // making the pictures leaves the screen as it was
  await expect(page.locator(".result-panel")).toBeVisible();
  const pizzaAfter = await page.locator(".pizza-stage .pizza-dough").first().boundingBox();
  expect(pizzaAfter).toEqual(pizzaBefore);
});
