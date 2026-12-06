import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render } from "@testing-library/react";
import { DexOverlay } from "./DexOverlay";
import { getIngredient } from "../data/ingredients";
import { RECIPES } from "../data/recipes";
import { shopCohortState, shopResearchCohorts, type ShopResearchCohort } from "../state/testSupport/shopResearch";

/** Research 2.0 Phase 1: the Dex's research cards carry the stable cohort label and nothing hidden (INV-B7).
 *  Phase 5 (Q11 wave 2, Issue #901): seeded under the shop model. The cohorts come from the catalog (`shopResearchCohorts`: the
 *  largest one is the legacy step-12 たまねぎ trio, a two-member one the step-28 ズッキーニ pair); each scene opens the cohort's
 *  stages with every other open-stage recipe developed, as the legacy "step N" save did. */

afterEach(cleanup);

const COHORTS = shopResearchCohorts();
const LARGEST = [...COHORTS].sort((a, b) => b.members.length - a.members.length)[0];
// The legacy step-28 pair (ratatouille-pizza / pesto-vegetariana, ズッキーニ).
const PAIR = COHORTS.find((c) => c.members.includes("ratatouille-pizza"))!;

function renderDex(cohort: ShopResearchCohort, extra: readonly string[] = []) {
  const s = shopCohortState(cohort, extra);
  const { container } = render(
    <DexOverlay
      dex={s.dex}
      shop={s.shop}
      newlyDiscoveredId={null}
      newBestRecipeId={null}
      onClose={() => {}}
      ownedIngredientIds={s.ownedIngredientIds}
      inventory={s.inventory}
      onResearch={() => {}}
    />,
  );
  const section = container.querySelector<HTMLElement>(".dex-overlay__research")!;
  const cards = Array.from(section.querySelectorAll(".dex-research-card"));
  return {
    section,
    titles: cards.map((c) => c.querySelector("h3")?.textContent),
    buttons: cards.map((c) => c.querySelector("button")?.getAttribute("aria-label")),
  };
}

const title = (cohort: ShopResearchCohort, letter: string) => `？？？ピザ ${letter}（${getIngredient(cohort.unlockId)!.nameJa}）`;
const LETTERS = ["A", "B", "C", "D", "E"];

describe("Dex research cards: stable cohort labels", () => {
  it("the largest cohort (legacy step 12: たまねぎ): A / B / C ..., in letter order", () => {
    expect(LARGEST.members.length).toBeGreaterThanOrEqual(3);
    const { titles, buttons } = renderDex(LARGEST);
    const expected = LARGEST.members.map((_, i) => title(LARGEST, LETTERS[i]));
    expect(titles).toEqual(expected);
    expect(buttons).toEqual(expected.map((t) => `${t}を研究する`));
  });

  it("the largest cohort with B developed: the cards are A and C, never A and B", () => {
    expect(renderDex(LARGEST, [LARGEST.members[1]]).titles).toEqual([title(LARGEST, "A"), title(LARGEST, "C")]);
  });

  it("a two-member cohort (legacy step 28: ズッキーニ) with A developed: the remaining card is B", () => {
    expect(PAIR.members).toHaveLength(2);
    expect(renderDex(PAIR, [PAIR.members[0]]).titles).toEqual([title(PAIR, "B")]);
    expect(renderDex(PAIR).titles).toEqual([title(PAIR, "A"), title(PAIR, "B")]);
  });

  it("DOM / aria scan: no recipe id or name, No.xx, cohort size, hash or circled number in the research section", () => {
    for (const [cohort, extra] of [[LARGEST, []], [LARGEST, [LARGEST.members[1]]], [PAIR, []]] as const) {
      cleanup();
      const { section } = renderDex(cohort, extra);
      const html = section.outerHTML;
      for (const r of RECIPES) {
        expect(html).not.toContain(r.id);
        expect(html).not.toContain(r.nameJa);
      }
      expect(html).not.toMatch(/No\.\d|[①-⑳㉑-㊿]|data-(?:cohort|hash|slot|recipe)|cohort|hash/i);
      const labels = [...section.querySelectorAll("[aria-label]")].map((e) => e.getAttribute("aria-label")!);
      expect(labels.length).toBeGreaterThan(0);
      for (const label of labels) expect(label).toMatch(/^？？？ピザ( [A-Z]+)?（[^（）]+）を研究する$/);
    }
  });
});
