import { test, expect } from "@playwright/test";

/**
 * Issue #1301: the app shell must not rubber-band and must not offer the OS long-press menu / text selection / image drag.
 * Computed-style + event checks (runs on the Chromium and WebKit projects; WebKit is the iPhone-relevant engine).
 */
test("app shell is pinned and the native long-press UI is suppressed; inputs stay selectable", async ({ page }) => {
  await page.goto("icons/icon-16.png");
  await page.evaluate(() => localStorage.clear());
  await page.goto("/");
  await page.waitForSelector(".app-frame");

  const shell = await page.evaluate(() => {
    const b = getComputedStyle(document.body);
    const h = getComputedStyle(document.documentElement);
    return { pos: b.position, bo: b.overscrollBehaviorY, ho: h.overscrollBehaviorY, sel: b.userSelect || b.webkitUserSelect };
  });
  expect(shell.pos).toBe("fixed");
  expect(shell.bo).toBe("none");
  expect(shell.ho).toBe("none");
  expect(shell.sel).toBe("none");

  // The page itself can never scroll.
  await page.evaluate(() => window.scrollTo(0, 500));
  expect(await page.evaluate(() => window.scrollY)).toBe(0);

  // contextmenu is cancelled on plain UI, and not on an editable field.
  const result = await page.evaluate(() => {
    const fire = (el: Element) => {
      const ev = new MouseEvent("contextmenu", { bubbles: true, cancelable: true });
      el.dispatchEvent(ev);
      return ev.defaultPrevented;
    };
    const input = document.createElement("input");
    document.body.appendChild(input);
    const out = {
      frame: fire(document.querySelector(".app-frame")!),
      input: fire(input),
      inputSel: getComputedStyle(input).userSelect || getComputedStyle(input).webkitUserSelect,
    };
    input.remove();
    return out;
  });
  expect(result.frame).toBe(true);
  expect(result.input).toBe(false);
  expect(result.inputSel).toBe("text");
});
