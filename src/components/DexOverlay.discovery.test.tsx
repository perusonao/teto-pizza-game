import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { DexOverlay } from "./DexOverlay";
import { STARTER_INGREDIENT_IDS } from "../data/ingredients";
import { MENU_CATALOG } from "../data/menuCatalog";
import { getRecipe, type RecipeId } from "../data/recipes";
import { shopAt } from "../logic/testSupport/shopReach";
import { stageMenuHeading } from "../logic/progression/shopStageView";
import type { DexState } from "../state/dex";
import type { InventoryState } from "../state/inventory";
import { discoveredDex } from "../state/testSupport/guidedRound";

/**
 * Progression 2.0 W1 Discovery 2.0 -- W1-f (shop model): the Dex is grouped by the five menu stages (one tab at a time, 12 recipes each) with a fixed No. per slot; an undiscovered slot shows ？？？ plus, for the "next" ones,
 * a state tag -- never a name, finished preview, ingredients or name length.
 */

afterEach(cleanup);

function renderDex(p: {
  dex?: DexState;
  owned?: readonly string[];
  unlocked?: readonly string[];
  inventory?: InventoryState;
}) {
  const onGoFreeCook = vi.fn();
  const onOpenShop = vi.fn();
  render(
    <DexOverlay
      dex={p.dex ?? []}
      shop={shopAt(340)}
      newlyDiscoveredId={null}
      newBestRecipeId={null}
      onClose={vi.fn()}
      ownedIngredientIds={[...STARTER_INGREDIENT_IDS, ...(p.owned ?? [])]}
      unlockedForShopIngredientIds={p.unlocked ?? []}
      inventory={p.inventory ?? {}}
      onGoFreeCook={onGoFreeCook}
      onOpenShop={onOpenShop}
    />,
  );
  return { onGoFreeCook, onOpenShop };
}

const chapterTitles = () =>
  Array.from(document.querySelectorAll(".dex-overlay__chapter-title")).map((e) => e.textContent);

/** The adopted recipes, in menu order, grouped by stage (the shop Dex's tabs). */
const STAGE_IDS = [1, 2, 3, 4, 5].map((c) => MENU_CATALOG.filter((e) => e.chapter === c).map((e) => e.recipeId as string));
const ADOPTED_IDS = MENU_CATALOG.map((e) => e.recipeId as string);
const tabs = () => screen.getAllByRole("tab");

/** Every stage tab in turn: calls `visit` with the stage index (0-based) while its tab is open. */
async function eachStage(visit: (stage: number) => void) {
  const user = userEvent.setup();
  for (let i = 0; i < STAGE_IDS.length; i++) {
    await user.click(tabs()[i]);
    visit(i);
  }
}

const SLICE = 10;
const walkSlices = [false, true].flatMap((bought) =>
  Array.from({ length: Math.ceil((ADOPTED_IDS.length + 1) / SLICE) }, (_, i) => [bought, i * SLICE, Math.min((i + 1) * SLICE, ADOPTED_IDS.length + 1)] as const),
);
const materialsOf = (ids: readonly string[]) => [...new Set(ids.flatMap((id) => getRecipe(id as RecipeId)!.requiredIngredients.map((q) => q.ingredientId)))];

describe("W1-f Dex (shop stages)", () => {
  it("stage tabs: the open stage shows its menu with a per-stage count and fixed No. slots", () => {
    renderDex({ dex: discoveredDex(["margherita", "marinara"]) });
    expect(tabs()).toHaveLength(STAGE_IDS.length);
    expect(chapterTitles()).toEqual([`${stageMenuHeading(1)}2/${STAGE_IDS[0].length}`]);
    const cards = document.querySelectorAll(".dex-overlay__chapter .dex-card");
    expect(cards).toHaveLength(STAGE_IDS[0].length);
    expect(within(document.querySelector(".dex-overlay__chapter") as HTMLElement).getByText(/マリナーラ/).textContent).toContain("No.02");
  });

  it("a complete stage is checked", () => {
    renderDex({ dex: discoveredDex(STAGE_IDS[0]) });
    expect(chapterTitles()[0]).toBe(`${stageMenuHeading(1)}${STAGE_IDS[0].length}/${STAGE_IDS[0].length}`);
    expect(document.querySelector('.dex-overlay__chapter-count [data-chapter-cleared] [data-ui-icon="check"]')).not.toBeNull();
  });

  it("tags: palette icon for DISCOVERABLE (-> menu development), cart icon for Shop-gated (-> market), plain ？？？ otherwise", async () => {
    // Margherita discovered, egg arrived but not bought: bismarck is Shop-gated.
    const shop = renderDex({ dex: discoveredDex(["margherita"]), unlocked: ["egg"] });
    const shopSlot = document.querySelector<HTMLElement>('[data-dex-state="KNOWN_BUT_MISSING_MATERIAL"]')!;
    expect(shopSlot).toHaveTextContent("市場で買うと作れるかも");
    expect(shopSlot.querySelector(".ui-icon")).not.toBeNull();
    await userEvent.click(within(shopSlot).getByRole("button", { name: "市場で買う" }));
    expect(shop.onOpenShop).toHaveBeenCalledTimes(1);
    expect(document.querySelectorAll('[data-dex-state="KNOWN_BUT_MISSING_MATERIAL"]')).toHaveLength(1);
    cleanup();

    // Egg bought with stock: bismarck is DISCOVERABLE.
    const free = renderDex({ dex: discoveredDex(["margherita"]), owned: ["egg"], unlocked: ["egg"], inventory: { egg: 10 } });
    const freeSlot = document.querySelector<HTMLElement>('[data-dex-state="DISCOVERABLE"]')!;
    expect(freeSlot.querySelector(".ui-icon")).not.toBeNull();
    await userEvent.click(within(freeSlot).getByRole("button", { name: "メニュー開発へ" }));
    expect(free.onGoFreeCook).toHaveBeenCalledTimes(1);
    const slots = STAGE_IDS[0].length;
    expect(document.querySelectorAll('[data-dex-state="UNKNOWN"]').length).toBe(slots - 2);
    expect(screen.getAllByText("まだ見ぬピザ")).toHaveLength(slots - 2);
  });

  // Walk the adopted menu in order (each prefix discovered), arrived-but-not-bought and bought; bound each test's work as the catalog grows.
  it.each(walkSlices)(
    "nothing about an undiscovered recipe reaches the DOM (bought: %s, menu Dex %i-%i)",
    async (bought, start, end) => {
      for (let n = start; n < end; n++) {
        const unlocked = materialsOf(ADOPTED_IDS.slice(0, n + 1));
        const owned = bought ? unlocked : materialsOf(ADOPTED_IDS.slice(0, n));
        renderDex({
          dex: discoveredDex(ADOPTED_IDS.slice(0, n)),
          owned,
          unlocked,
          inventory: Object.fromEntries(owned.map((m) => [m, 30])),
        });
        const known = new Set(ADOPTED_IDS.slice(0, n));
        let locked = 0;
        await eachStage(() => {
          locked += document.querySelectorAll(".dex-card--locked").length;
          const attrs = Array.from(document.querySelectorAll("*"))
            .map((e) => ["aria-label", "title", "alt", "style"].map((a) => e.getAttribute(a) ?? "").join("|"))
            .join("|");
          // The 「🔎 研究中のピザ」 section legitimately names the player's own owned ingredient (its own privacy contract is pinned in DexOverlay.research.test.tsx).
          const research = document.querySelector(".dex-overlay__research")?.textContent ?? "";
          const everything = `${(document.body.textContent ?? "").split(research).join("")}||${attrs}`;
          // Lexical overlaps (not leaks): a discovered card's own ingredient, marinara's own description, and the shop Dex's masked description of curry-pizza-japan (Owner-designed P7: only the recipe's own ingredient names are masked, and its description says 「日本風のカレーピザ」; reported to Owner). Scrubbed by exact phrase.
          const overlap: Record<string, string> = { ジェノベーゼ: "ジェノベーゼソース", ナポリ: "ナポリ生まれ", カレーピザ: "日本風のカレーピザ" };
          const leaked = ADOPTED_IDS.filter((id) => !known.has(id)).filter((id) => {
            const r = getRecipe(id as RecipeId)!;
            const scrubbed = overlap[r.nameJa] ? everything.split(overlap[r.nameJa]).join("") : everything;
            return scrubbed.includes(r.nameJa) || everything.includes(r.description);
          });
          expect(leaked, `${bought ? "B" : "A"} Dex ${n}`).toEqual([]);
          // Owner decision on PR #1141 (2026-12-11): a locked card may show the generic, decorative UI icons (UiIcon: lock /
          // bulb / cart ..., aria-hidden, the same on every locked card). It still shows no ingredient and no other SVG.
          expect(document.querySelectorAll(".dex-card--locked .dex-card__ingredient")).toHaveLength(0);
          const lockedSvgs = Array.from(document.querySelectorAll(".dex-card--locked svg"));
          expect(lockedSvgs.filter((svg) => !svg.parentElement?.matches(".ui-icon[aria-hidden='true']"))).toHaveLength(0);
        });
        // every undiscovered slot of the menu is a locked card (one tab at a time, so the five tabs sum to the whole menu)
        expect(locked, `${bought ? "B" : "A"} Dex ${n}`).toBe(ADOPTED_IDS.length - n);
        cleanup();
      }
    },
    60_000,
  );
});
