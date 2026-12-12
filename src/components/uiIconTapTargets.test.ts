import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * PR #1141 (Issue #1134 rollout), CSS contract: the CTAs that now carry a UiIcon and were 36px are 44px tap targets whose
 * visible pill keeps its old height (transparent `--tap-pad` border + equal negative margin, so no 1-screen layout moves),
 * and every control that gained an icon shows a keyboard focus ring.
 */
const appCss = readFileSync(resolve(process.cwd(), "src/App.css"), "utf8");
const resultCss = readFileSync(resolve(process.cwd(), "src/components/ResultDiscovery.css"), "utf8");

/** Every body of a rule whose selector is exactly `selector` (at any indentation, e.g. inside @media). */
function bodies(css: string, selector: string): string[] {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const out: string[] = [];
  for (const match of css.matchAll(new RegExp(`(^|\\n)[ \\t]*${escaped} \\{([^}]*)\\}`, "g"))) out.push(match[2]);
  return out;
}

function px(body: string, prop: string): number | null {
  const match = body.match(new RegExp(`(?:^|[\\s;])${prop}:\\s*(\\d+(?:\\.\\d+)?)px`));
  return match ? Number(match[1]) : null;
}

const TAP_TARGETS = [
  ".result-near-miss__cta",
  ".material-unlock-notice__cta",
  ".reference-preview__button",
  ".dex-card__tag-cta",
  ".result-breakdown-open",
] as const;

describe("#1141 44px tap targets", () => {
  it.each(TAP_TARGETS)("%s is a 44px box with a 36px visible pill that takes no extra layout room", (selector) => {
    const [body] = bodies(appCss, selector);
    expect(body, selector).toBeDefined();
    expect(px(body, "min-height")).toBe(44);
    expect(px(body, "--tap-pad")).toBe(4);
    expect(body).toMatch(/border-block:\s*var\(--tap-pad\) solid transparent/);
    expect(body).toMatch(/background-clip:\s*padding-box/);
    expect(body).toMatch(/margin-(?:block|bottom):\s*calc\(-1 \* var\(--tap-pad\)\)/);
  });

  it("every RESULT tier of the near-miss CTA keeps a 44px box and a pill of at least 32px", () => {
    const tiers = [".result-panel.result-panel--s2", ".result-panel.result-panel--known", ".result-panel.result-panel--failed-free"]
      .flatMap((scope) => bodies(resultCss, `${scope} .result-near-miss__cta`));
    expect(tiers.length).toBe(5);
    for (const body of tiers) {
      expect(px(body, "min-height")).toBe(44);
      const pad = px(body, "--tap-pad");
      expect(pad).not.toBeNull();
      expect(44 - 2 * (pad as number)).toBeGreaterThanOrEqual(32);
    }
  });

  it("a locked Dex slot's CTA stays a plain 44x44 pill (no extra band)", () => {
    const [body] = bodies(appCss, ".dex-card--locked .dex-card__tag-cta");
    expect(px(body, "--tap-pad")).toBe(0);
    expect(px(body, "min-height")).toBe(44);
    expect(px(body, "min-width")).toBe(44);
  });
});

describe("#1141 keyboard focus ring", () => {
  const FOCUS_CONTROLS = [
    ".cta-button",
    ".secondary-button",
    ".app-header__home-button",
    ".dex-card__tag-cta",
    ".dex-card__shop-hint-summary",
    ".dex-overlay__close",
    ".dex-overlay__practice-link",
    ".dinner-chip",
    ".dinner-mission-card",
    ".hint-sheet__notebook-entry",
    ".reference-preview__button",
    ".result-near-miss__cta",
    ".material-unlock-notice__cta",
    ".dex-registration-row__cta",
    ".cut-evaluation-summary__summary",
    ".cooking-timing-summary__summary",
    ".result-breakdown-open",
    ".score-breakdown-panel__details-btn",
    ".shop-overlay__inventory-button",
    ".order-board__refill-wait-market",
  ];

  const start = appCss.indexOf(`\n${FOCUS_CONTROLS[0]}:focus-visible,`);
  const block = appCss.slice(start, appCss.indexOf("}", start) + 1);

  it("one rule gives every control that gained an icon a visible 2px ring", () => {
    expect(start).toBeGreaterThanOrEqual(0);
    for (const selector of FOCUS_CONTROLS) expect(block, selector).toContain(`${selector}:focus-visible`);
    expect(block).toMatch(/outline:\s*2px solid #6b4426/);
    expect(block).toMatch(/outline-offset:\s*calc\(2px - var\(--tap-pad, 0px\)\)/);
  });

  it("no rule hides the focus outline of those controls", () => {
    for (const css of [appCss, resultCss]) {
      for (const selector of FOCUS_CONTROLS) {
        for (const body of [...bodies(css, `${selector}:focus`), ...bodies(css, `${selector}:focus-visible`)]) {
          expect(body).not.toMatch(/outline:\s*(none|0)/);
        }
      }
    }
  });
});
