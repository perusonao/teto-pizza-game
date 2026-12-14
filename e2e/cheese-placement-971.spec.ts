import { expect, test } from "@playwright/test";
import { completeDoughStep, startFreshMargherita, tapDoughPercent } from "./gestures";

test("#971: mozzarella follows nine taps even with sauce only at the centre", async ({ page }) => {
  await startFreshMargherita(page);
  await completeDoughStep(page);
  const next = page.getByRole("button", { name: /次へ/ });
  await next.click();
  await page.getByRole("button", { name: /トマトソース/ }).click();
  await tapDoughPercent(page, 50, 50);
  await next.click();
  await page.getByRole("button", { name: /モッツァレラ/ }).click();

  const axis = [28, 50, 72];
  const points = axis.flatMap(y => axis.map(x => ({ x, y })));
  for (const { x, y } of points) await tapDoughPercent(page, x, y);
  const pieces = page.locator(".pizza-dough .pizza-topping--mozzarella");
  await expect(pieces).toHaveCount(points.length);
  // Measure the rendered centres after landing, including any CSS offsets.
  await expect(async () => {
    const dough = (await page.locator(".pizza-dough").boundingBox())!;
    const positions = await pieces.evaluateAll(nodes => nodes.map(node => {
      const box = node.getBoundingClientRect();
      return { x: box.left + box.width / 2, y: box.top + box.height / 2 };
    }));
    for (const { x, y } of points) {
      const targetX = dough.x + dough.width * x / 100;
      const targetY = dough.y + dough.height * y / 100;
      expect(positions.some(p => Math.hypot(p.x - targetX, p.y - targetY) < 10), `tap at ${x},${y}`).toBe(true);
    }
  }).toPass({ timeout: 3000 });
});
