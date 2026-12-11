import "@testing-library/jest-dom/vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { DexOverlay } from "./DexOverlay";
import { AnonymousLockFrame, GenericPizzaSilhouette } from "./AnonymousLockFrame";
import { ANONYMOUS_LOCK_HINTS } from "./anonymousLockHints";
import { getRecipe, type RecipeId } from "../data/recipes";
import { MENU_CATALOG } from "../data/menuCatalog";
import { shopAt } from "../logic/testSupport/shopReach";
import { INGREDIENTS, STARTER_INGREDIENT_IDS } from "../data/ingredients";
import { TECHNIQUES } from "../data/techniques";
import { discoveredDex } from "../state/testSupport/guidedRound";

/**
 * #422 PR-A (OD-DISPLAY-1): every undiscovered Dex slot carries the one generic, CSS-only pizza
 * silhouette. Pinned here: it is present on exactly the locked slots, byte-identical on all of
 * them, and neither it nor the slot adds any attribute that could name the recipe behind it.
 */

afterEach(cleanup);

/** Shop Dex: the adopted menu in order, shown one stage tab (12 recipes) at a time. */
const KEY_ORDER = MENU_CATALOG.map((e) => e.recipeId as string);
const STAGE_COUNT = new Set(MENU_CATALOG.map((e) => e.chapter)).size;
const materialsOf = (ids: readonly string[]) => [...new Set(ids.flatMap((id) => getRecipe(id as RecipeId)!.requiredIngredients.map((q) => q.ingredientId)))];

function renderStage(n: number, bought = true) {
  const unlocked = materialsOf(KEY_ORDER.slice(0, n + 1));
  const owned = bought ? unlocked : materialsOf(KEY_ORDER.slice(0, n));
  return render(
    <DexOverlay
      dex={discoveredDex(KEY_ORDER.slice(0, n))}
      shop={shopAt(340)}
      newlyDiscoveredId={null}
      newBestRecipeId={null}
      onClose={vi.fn()}
      ownedIngredientIds={[...STARTER_INGREDIENT_IDS, ...owned]}
      unlockedForShopIngredientIds={unlocked}
      inventory={Object.fromEntries(owned.map((m) => [m, 30]))}
      onGoFreeCook={vi.fn()}
      onOpenShop={vi.fn()}
      onShowHint={vi.fn()}
    />,
  );
}

/** Locked recipe slots and the aggregated card -- never the 調理法 riddle cards. */
const lockedSlots = () => Array.from(document.querySelectorAll<HTMLElement>(".anonymous-lock"));
const silhouettes = () => Array.from(document.querySelectorAll<HTMLElement>(".generic-pizza-silhouette"));
/** Visits each stage tab in turn (the Dex shows one at a time) and collects `pick()` from each. */
async function acrossStages<T>(pick: () => T[]): Promise<T[]> {
  const user = userEvent.setup();
  const out = new Set<T>(); // the aggregated card sits outside the tabs: the same node is seen on every tab
  for (let i = 0; i < STAGE_COUNT; i++) {
    await user.click(screen.getAllByRole("tab")[i]);
    for (const x of pick()) out.add(x);
  }
  return [...out];
}

const stages = [0, 1, Math.floor(KEY_ORDER.length / 2), KEY_ORDER.length - 1, KEY_ORDER.length];

describe("Dex generic pizza silhouette (#422 PR-A)", () => {
  it.each(stages)("Dex stage %i: one silhouette on each locked slot, none elsewhere", async (n) => {
    renderStage(n);
    const slots = await acrossStages(lockedSlots);
    const sil = await acrossStages(silhouettes);
    expect(sil).toHaveLength(slots.length);
    for (const slot of slots) expect(slot.querySelectorAll(".generic-pizza-silhouette")).toHaveLength(1);
    // the locked recipe slots are exactly the undiscovered menu recipes (the aggregated card is extra)
    const recipeSlots = slots.filter((s) => !s.hasAttribute("data-dex-aggregated"));
    expect(recipeSlots).toHaveLength(KEY_ORDER.length - n);
  });

  it.each(stages)("Dex stage %i: every silhouette is byte-identical and attribute-minimal", async (n) => {
    renderStage(n);
    const all = await acrossStages(silhouettes);
    const html = new Set(all.map((s) => s.outerHTML));
    expect(html.size).toBeLessThanOrEqual(1);
    for (const s of all) {
      expect(s.getAttributeNames().sort()).toEqual(["aria-hidden", "class"]);
      expect(s.getAttribute("aria-hidden")).toBe("true");
      for (const el of [s, ...Array.from(s.querySelectorAll("*"))]) {
        expect(el.hasAttribute("style")).toBe(false);
        expect(el.hasAttribute("id")).toBe(false);
        expect(el.hasAttribute("title")).toBe(false);
      }
    }
  });

  it("the silhouette is the same markup whatever the Dex looks like", async () => {
    renderStage(0);
    const early = silhouettes()[0].outerHTML;
    cleanup();
    renderStage(KEY_ORDER.length - 1);
    const late = (await acrossStages(silhouettes))[0].outerHTML;
    expect(late).toBe(early);
  });

  it.each([false, true])("locked slots expose only allowed attributes, none recipe-derived (bought: %s)", async (bought) => {
    const allowedNames = new Set(["class", "data-dex-state", "data-dex-aggregated", "aria-hidden", "type", "data-testid"]);  // shop Dex: the fixed test id of the hint fold
    for (const n of stages) {
      renderStage(n, bought);
      const known = new Set(KEY_ORDER.slice(0, n));
      const secrets = [
        ...KEY_ORDER.filter((id) => !known.has(id)).flatMap((id) => [id, getRecipe(id as RecipeId)!.nameJa]),
        ...INGREDIENTS.filter((i) => i.unlockCondition).flatMap((i) => [i.id, i.nameJa]),
      ];
      for (const slot of await acrossStages(lockedSlots)) {
        for (const el of [slot, ...Array.from(slot.querySelectorAll("*"))]) {
          // Owner decision on PR #1141 (2026-12-11): a locked slot may show the generic UiIcon (aria-hidden `.ui-icon` span whose
          // only extra attribute is its fixed icon name). The SVG geometry inside it is static, the same on every slot.
          if (el.parentElement?.closest(".ui-icon")) continue;
          const isUiIcon = el.matches(".ui-icon[aria-hidden='true']");
          for (const name of el.getAttributeNames()) {
            const allowed = allowedNames.has(name) || (isUiIcon && name === "data-ui-icon");
            expect(allowed, `${name} on a locked slot (Dex ${n})`).toBe(true);
            if (name === "class") continue;
            const value = el.getAttribute(name) ?? "";
            expect(secrets.filter((s) => value.includes(s)), `${name}="${value}"`).toEqual([]);
          }
        }
      }
      cleanup();
    }
  }, 60_000);

  it("keeps the permitted per-slot differences: No., the state marker, the hint line", () => {
    renderStage(1);
    const states = new Set(lockedSlots().map((s) => s.getAttribute("data-dex-state")));
    expect([...states].every((v) => ["UNKNOWN", "DISCOVERABLE", "KNOWN_BUT_MISSING_MATERIAL"].includes(v ?? ""))).toBe(true);
    for (const slot of lockedSlots().filter((s) => !s.hasAttribute("data-dex-aggregated"))) {
      expect(slot.querySelector(".dex-card__no")?.textContent).toMatch(/^No\.\d\d$/);
      expect(slot.querySelector(".dex-card__lock-label")?.textContent).toMatch(/？？？$/);
      expect(Object.values(ANONYMOUS_LOCK_HINTS).map((h) => h.replace(/^\p{Extended_Pictographic}\uFE0F?\s*/u, ""))).toContain(slot.querySelector(".dex-card__lock-hint")?.textContent?.trim());
    }
  });

  it("does not put the silhouette on 調理法 riddle cards", () => {
    const { container } = render(
      <DexOverlay
        dex={[]}
        newlyDiscoveredId={null}
        newBestRecipeId={null}
        onClose={vi.fn()}
        techniqueViews={[{ id: TECHNIQUES[0].id, state: "RIDDLE", riddleJa: "なぞなぞ" }]}
      />,
    );
    const riddle = container.querySelector('[data-technique-state="RIDDLE"]')!;
    expect(riddle).not.toBeNull();
    expect(riddle.querySelector(".generic-pizza-silhouette")).toBeNull();
    expect(riddle.classList.contains("anonymous-lock")).toBe(false);
  });

  it("the frame takes no recipe-derived free text (compile-time)", () => {
    // @ts-expect-error `lead` must be a "No.xx" marker, not a name
    const a = <AnonymousLockFrame lead="マルゲリータ" hint={ANONYMOUS_LOCK_HINTS.UNKNOWN} />;
    // @ts-expect-error `hint` must be one of the fixed lines
    const b = <AnonymousLockFrame hint="マルゲリータ" />;
    // @ts-expect-error the silhouette takes no props at all
    const c = <GenericPizzaSilhouette recipeId="margherita" />;
    expect([a, b, c]).toHaveLength(3);
  });
});

describe("Dex 44x44 targets and no whole-card opacity (#422 PR-A, CSS contract)", () => {
  const css = readFileSync(resolve(process.cwd(), "src/App.css"), "utf8");
  const rule = (selector: string) => {
    const start = css.indexOf(`\n${selector} {`);
    expect(start, `rule ${selector}`).toBeGreaterThanOrEqual(0);
    return css.slice(start, css.indexOf("}", start));
  };

  it("the Dex close button and a locked slot's CTA are at least 44x44", () => {
    for (const selector of [".dex-overlay__close--tap44", ".dex-card--locked .dex-card__tag-cta"]) {
      expect(rule(selector)).toMatch(/min-height:\s*44px/);
      expect(rule(selector)).toMatch(/min-width:\s*44px/);
    }
  });

  it("only the Dex close button opts in (the shared base rule and other overlays are unchanged)", () => {
    expect(rule(".dex-overlay__close")).toMatch(/min-height:\s*40px/);
    const { container } = render(<DexOverlay dex={[]} newlyDiscoveredId={null} newBestRecipeId={null} onClose={vi.fn()} />);
    expect(container.querySelector(".dex-overlay__close")?.classList.contains("dex-overlay__close--tap44")).toBe(true);
  });

  it(".dex-card--locked no longer dims the whole card", () => {
    expect(rule(".dex-card--locked")).not.toMatch(/opacity/);
  });
});
