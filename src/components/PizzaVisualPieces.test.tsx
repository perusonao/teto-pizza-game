import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render } from "@testing-library/react";
import { renderPizzaVisualPieces } from "./PizzaVisualPieces";
import { PizzaThumbnail } from "./PizzaThumbnail";
import { getRecipe } from "../data/recipes";

afterEach(() => {
  cleanup();
});

describe("renderPizzaVisualPieces (the shared Reference boundary)", () => {
  it.each([
    ["egg", "egg-sunny-side-up"],
    ["eggplant", "eggplant-slices"],
    ["mushroom", "mushroom-slices"],
    ["bacon", "bacon-strips"],
    ["basil", "basil-leaf-pair"],
    ["parmigiano", "parmigiano-shavings"],
    ["pepperoni", "pepperoni-slices"],
    ["garlic", "garlic-slices"],
    ["oregano", "oregano-scatter"],
    ["ham", "ham-slices"],
    ["corn", "corn-kernels"],
    ["anchovy", "anchovy-fillets"],
    ["cherry-tomato", "cherry-tomato-halves"],
    ["tuna", "tuna-flakes"],
  ])("uses placed art in the reference for %s", (ingredientId, glyph) => {
    const { container } = render(
      <div>
        {renderPizzaVisualPieces({
          pieceGroups: [{ ingredientId, positions: [{ x: 40, y: 45 }, { x: 60, y: 55 }] }],
          wrapperClassName: (id) => `reference-piece reference-piece--${id}`,
        })}
      </div>,
    );

    expect(container.querySelectorAll(`svg[data-ingredient-visual="${glyph}"]`)).toHaveLength(2);
  });

  it.each([
    ["flammkuchen", 'svg[data-bacon-lardons="true"]'],
    ["breakfast-pizza", 'svg[data-ingredient-visual="bacon-strips"]:not([data-bacon-lardons])'],
  ])("Cycle 37: %s draws its bacon preparation in the reference at 27%%", (recipeId, selector) => {
    const { container } = render(
      <div>
        {renderPizzaVisualPieces({
          recipeId,
          pieceGroups: [{ ingredientId: "bacon", positions: [{ x: 40, y: 45 }, { x: 60, y: 55 }] }],
          wrapperClassName: () => "reference-piece",
        })}
      </div>,
    );
    const wrapper = container.querySelector<HTMLElement>(".reference-piece");
    expect(parseFloat(wrapper?.style.width ?? "")).toBeCloseTo(27, 6);
    expect(wrapper?.style.getPropertyValue("--bacon-glyph-width")).toBe("100%");
    expect(container.querySelectorAll(selector)).toHaveLength(2);
  });

  it.each([
    ["pizza-portuguesa", "boiled-egg-slices", "--boiled-egg-glyph-width"],
    ["bismarck", "egg-sunny-side-up", "--egg-glyph-width"],
    ["aussie", "egg-sunny-side-up", "--egg-glyph-width"],
  ])("uses the egg preparation and 34%% dough ratio of %s", (recipeId, glyph, widthVar) => {
    const { container } = render(
      <div>
        {renderPizzaVisualPieces({
          recipeId,
          pieceGroups: [{ ingredientId: "egg", positions: [{ x: 50, y: 50 }] }],
          wrapperClassName: () => "reference-piece",
        })}
      </div>,
    );
    const wrapper = container.querySelector<HTMLElement>(".reference-piece");
    expect(wrapper?.style.width).toBe("34%");
    expect(wrapper?.style.getPropertyValue(widthVar)).toBe("100%");
    expect(container.querySelector(`svg[data-ingredient-visual="${glyph}"]`)).toBeInTheDocument();
  });

  it.each([
    ["new-haven-apizza", "clam", 'svg[data-clam-shucked="true"]', 28, "--clam-glyph-width"],
    ["vongole", "clam", 'svg[data-clam-placed="true"]', 28, "--clam-glyph-width"],
    ["new-haven-apizza", "garlic", 'svg[data-ingredient-visual="garlic-minced"]', 23, "--garlic-glyph-width"],
    ["grandma-pizza", "garlic", 'svg[data-ingredient-visual="garlic-slices"]', 23, "--garlic-glyph-width"],
  ])("Cycle 32: %s draws its %s preparation in the reference", (recipeId, ingredientId, selector, width, widthVar) => {
    const { container } = render(
      <div>
        {renderPizzaVisualPieces({
          recipeId,
          pieceGroups: [{ ingredientId, positions: [{ x: 40, y: 45 }, { x: 60, y: 55 }] }],
          wrapperClassName: () => "reference-piece",
        })}
      </div>,
    );
    const wrapper = container.querySelector<HTMLElement>(".reference-piece");
    expect(parseFloat(wrapper?.style.width ?? "")).toBeCloseTo(width, 6);
    expect(wrapper?.style.getPropertyValue(widthVar)).toBe("100%");
    expect(container.querySelectorAll(selector)).toHaveLength(2);
  });

  it("renders fresh-tomato with placed FreshTomatoSlices (64x64, 29% dough ratio, distinct rotations)", () => {
    const { container } = render(
      <div>
        {renderPizzaVisualPieces({
          recipeId: "pesto-caprese",
          pieceGroups: [
            {
              ingredientId: "fresh-tomato",
              positions: [
                { x: 76, y: 63 },
                { x: 58, y: 79 },
                { x: 38, y: 79 },
              ],
            },
          ],
          wrapperClassName: (id) => `reference-piece reference-piece--${id}`,
        })}
      </div>,
    );
    const wrappers = [...container.querySelectorAll<HTMLElement>(".reference-piece--fresh-tomato")];
    expect(wrappers).toHaveLength(3);
    for (const wrapper of wrappers) {
      expect(wrapper.style.width).toBe("29%");
      expect(wrapper.style.getPropertyValue("--fresh-tomato-glyph-width")).toBe("100%");
    }
    const svgs = container.querySelectorAll('svg.ingredient-glyph--fresh-tomato-slices[data-ingredient-visual="tomato-slice"][data-fresh-tomato-placed="true"]');
    expect(svgs).toHaveLength(3);
    expect(new Set(wrappers.map((w) => w.style.transform)).size).toBe(3);
  });

  it("renders the spinach-artichoke-pizza reference with placed cream-cheese (24%) / spinach (27%) / artichoke (25%) and distinct rotations", () => {
    const { container } = render(
      <div>
        {renderPizzaVisualPieces({
          recipeId: "spinach-artichoke-pizza",
          pieceGroups: [
            { ingredientId: "cream-cheese", positions: [{ x: 73, y: 36 }] },
            { ingredientId: "spinach", positions: [{ x: 58, y: 79 }, { x: 25, y: 36 }] },
            { ingredientId: "artichoke", positions: [{ x: 38, y: 79 }, { x: 50, y: 52 }] },
          ],
          wrapperClassName: (id) => `reference-piece reference-piece--${id}`,
        })}
      </div>,
    );
    const widthOf = (id: string) => [...container.querySelectorAll<HTMLElement>(`.reference-piece--${id}`)].map((w) => w.style.width);
    expect(widthOf("cream-cheese")).toEqual(["24%"]);
    expect(widthOf("spinach")).toEqual(["27%", "27%"]);
    expect(widthOf("artichoke")).toEqual(["25%", "25%"]);
    expect(container.querySelectorAll('svg[data-cream-cheese-placed="true"]')).toHaveLength(1);
    expect(container.querySelectorAll('svg[data-spinach-placed="true"]')).toHaveLength(2);
    expect(container.querySelectorAll('svg[data-artichoke-placed="true"]')).toHaveLength(2);
    for (const id of ["spinach", "artichoke"]) {
      const transforms = [...container.querySelectorAll<HTMLElement>(`.reference-piece--${id}`)].map((w) => w.style.transform);
      expect(new Set(transforms).size).toBe(2);
    }
  });

  it("renders the california-style-pizza reference with placed goat cheese (24%) and distinct rotations", () => {
    const { container } = render(
      <div>
        {renderPizzaVisualPieces({
          recipeId: "california-style-pizza",
          pieceGroups: [{ ingredientId: "goat-cheese", positions: [{ x: 50, y: 24 }, { x: 38, y: 79 }] }],
          wrapperClassName: (id) => `reference-piece reference-piece--${id}`,
        })}
      </div>,
    );
    const goat = [...container.querySelectorAll<HTMLElement>(".reference-piece--goat-cheese")];
    expect(goat.map((w) => w.style.width)).toEqual(["24%", "24%"]);
    for (const w of goat) expect(w.style.getPropertyValue("--goat-cheese-glyph-width")).toBe("100%");
    expect(new Set(goat.map((w) => w.style.transform)).size).toBe(2);
    expect(container.querySelectorAll('svg.ingredient-glyph--goat-cheese-crumbles[data-goat-cheese-placed="true"]')).toHaveLength(2);
    // the generic single-colour cheese disc is not drawn on the pizza
    expect(container.querySelectorAll(".pizza-cheese--goat-cheese:not(.pizza-cheese--glyph)")).toHaveLength(0);
  });

  it("renders the cuban-pizza reference with placed swiss cheese (26%) and distinct rotations", () => {
    const { container } = render(
      <div>
        {renderPizzaVisualPieces({
          recipeId: "cuban-pizza",
          pieceGroups: [{ ingredientId: "swiss-cheese", positions: [{ x: 50, y: 24 }, { x: 38, y: 79 }] }],
          wrapperClassName: (id) => `reference-piece reference-piece--${id}`,
        })}
      </div>,
    );
    const swiss = [...container.querySelectorAll<HTMLElement>(".reference-piece--swiss-cheese")];
    expect(swiss.map((w) => w.style.width)).toEqual(["26%", "26%"]);
    for (const w of swiss) expect(w.style.getPropertyValue("--swiss-cheese-glyph-width")).toBe("100%");
    expect(new Set(swiss.map((w) => w.style.transform)).size).toBe(2);
    expect(container.querySelectorAll('svg.ingredient-glyph--swiss-cheese-slices[data-swiss-cheese-placed="true"]')).toHaveLength(2);
    // the generic single-colour cheese disc is not drawn on the pizza
    expect(container.querySelectorAll(".pizza-cheese--swiss-cheese:not(.pizza-cheese--glyph)")).toHaveLength(0);
  });

  it("renders the pesto-burrata-pizza reference with placed burrata (28%) and fresh-tomato (29%) and distinct rotations", () => {
    const { container } = render(
      <div>
        {renderPizzaVisualPieces({
          recipeId: "pesto-burrata-pizza",
          pieceGroups: [
            { ingredientId: "burrata", positions: [{ x: 50, y: 24 }, { x: 58, y: 79 }] },
            { ingredientId: "fresh-tomato", positions: [{ x: 73, y: 36 }, { x: 76, y: 63 }] },
          ],
          wrapperClassName: (id) => `reference-piece reference-piece--${id}`,
        })}
      </div>,
    );
    const burrata = [...container.querySelectorAll<HTMLElement>(".reference-piece--burrata")];
    expect(burrata.map((w) => w.style.width)).toEqual(["28%", "28%"]);
    for (const w of burrata) expect(w.style.getPropertyValue("--burrata-glyph-width")).toBe("100%");
    expect(new Set(burrata.map((w) => w.style.transform)).size).toBe(2);
    const svgs = container.querySelectorAll('svg.ingredient-glyph--burrata-torn[data-ingredient-visual="burrata-torn-ball"][data-burrata-placed="true"]');
    expect(svgs).toHaveLength(2);
    // the upright ball of the selection icon (dark outline + floor-shadow oval) is not drawn on the pizza
    expect(container.querySelectorAll("svg.ingredient-glyph--burrata-torn-ball")).toHaveLength(0);
  });

  it("renders the ikura-salmon-pizza reference with a placed shiso leaf (26%) and a rotation", () => {
    const { container } = render(
      <div>
        {renderPizzaVisualPieces({
          recipeId: "ikura-salmon-pizza",
          pieceGroups: [{ ingredientId: "shiso", positions: [{ x: 50, y: 50 }] }],
          wrapperClassName: (id) => `reference-piece reference-piece--${id}`,
        })}
      </div>,
    );
    const shiso = [...container.querySelectorAll<HTMLElement>(".reference-piece--shiso")];
    expect(shiso.map((w) => w.style.width)).toEqual(["26%"]);
    expect(shiso[0].style.getPropertyValue("--shiso-glyph-width")).toBe("100%");
    expect(container.querySelectorAll('svg.ingredient-glyph--shiso-placed[data-ingredient-visual="shiso-leaf"][data-shiso-placed="true"]')).toHaveLength(1);
    // the upright selection leaf (dark outline + floor-shadow oval) is not drawn on the pizza
    expect(container.querySelectorAll("svg.ingredient-glyph--shiso-leaf")).toHaveLength(0);
  });

  it("renders the apple-cinnamon-dessert reference with placed apple (30%) and distinct rotations", () => {
    const { container } = render(
      <div>
        {renderPizzaVisualPieces({
          recipeId: "apple-cinnamon-dessert",
          pieceGroups: [{ ingredientId: "apple", positions: [{ x: 50, y: 22 }, { x: 50, y: 78 }] }],
          wrapperClassName: (id) => `reference-piece reference-piece--${id}`,
        })}
      </div>,
    );
    const apples = [...container.querySelectorAll<HTMLElement>(".reference-piece--apple")];
    expect(apples.map((w) => w.style.width)).toEqual(["30%", "30%"]);
    for (const w of apples) expect(w.style.getPropertyValue("--apple-glyph-width")).toBe("100%");
    expect(new Set(apples.map((w) => w.style.transform)).size).toBe(2);
    expect(container.querySelectorAll('svg.ingredient-glyph--apple-slices[data-ingredient-visual="apple-dessert"][data-apple-placed="true"]')).toHaveLength(2);
  });

  it("renders the pesto-vegetariana reference with placed zucchini (30%) / bell-pepper (30%) and distinct rotations", () => {
    const { container } = render(
      <div>
        {renderPizzaVisualPieces({
          recipeId: "pesto-vegetariana",
          pieceGroups: [
            { ingredientId: "zucchini", positions: [{ x: 76, y: 63 }, { x: 25, y: 36 }] },
            { ingredientId: "bell-pepper", positions: [{ x: 58, y: 79 }, { x: 50, y: 52 }] },
          ],
          wrapperClassName: (id) => `reference-piece reference-piece--${id}`,
        })}
      </div>,
    );
    const widthOf = (id: string) => [...container.querySelectorAll<HTMLElement>(`.reference-piece--${id}`)].map((w) => w.style.width);
    expect(widthOf("zucchini")).toEqual(["30%", "30%"]);
    expect(widthOf("bell-pepper")).toEqual(["30%", "30%"]);
    expect(container.querySelectorAll('svg[data-zucchini-placed="true"]')).toHaveLength(2);
    expect(container.querySelectorAll('svg[data-bell-pepper-placed="true"]')).toHaveLength(2);
    for (const id of ["zucchini", "bell-pepper"]) {
      const transforms = [...container.querySelectorAll<HTMLElement>(`.reference-piece--${id}`)].map((w) => w.style.transform);
      expect(new Set(transforms).size).toBe(2);
    }
  });

  it("renders the ratatouille reference with placed eggplant rounds at 30% of the dough and distinct rotations", () => {
    const { container } = render(
      <div>
        {renderPizzaVisualPieces({
          recipeId: "ratatouille-pizza",
          pieceGroups: [{ ingredientId: "eggplant", positions: [{ x: 50, y: 24 }, { x: 38, y: 79 }] }],
          wrapperClassName: (id) => `reference-piece reference-piece--${id}`,
        })}
      </div>,
    );
    const wrappers = [...container.querySelectorAll<HTMLElement>(".reference-piece--eggplant")];
    expect(wrappers.map((w) => w.style.width)).toEqual(["30%", "30%"]);
    expect(wrappers.map((w) => w.style.getPropertyValue("--eggplant-glyph-width"))).toEqual(["100%", "100%"]);
    expect(container.querySelectorAll('svg[data-eggplant-placed="true"]')).toHaveLength(2);
    expect(new Set(wrappers.map((w) => w.style.transform)).size).toBe(2);
  });

  it("renders the prosciutto-funghi reference with placed prosciutto folds at 32% of the dough and distinct rotations", () => {
    const { container } = render(
      <div>
        {renderPizzaVisualPieces({
          recipeId: "prosciutto-funghi",
          pieceGroups: [{ ingredientId: "prosciutto-crudo", positions: [{ x: 76, y: 63 }, { x: 25, y: 36 }, { x: 58, y: 79 }] }],
          wrapperClassName: (id) => `reference-piece reference-piece--${id}`,
        })}
      </div>,
    );
    const wrappers = [...container.querySelectorAll<HTMLElement>(".reference-piece--prosciutto-crudo")];
    expect(wrappers.map((w) => w.style.width)).toEqual(["32%", "32%", "32%"]);
    expect(wrappers.map((w) => w.style.getPropertyValue("--prosciutto-glyph-width"))).toEqual(["100%", "100%", "100%"]);
    expect(container.querySelectorAll('svg[data-prosciutto-placed="true"]')).toHaveLength(3);
    expect(new Set(wrappers.map((w) => w.style.transform)).size).toBe(3);
    expect(container.textContent).not.toContain("\u{1F365}");
  });

  it("renders the veggie-supreme-pizza reference with placed green pepper rings at 30% of the dough and distinct rotations", () => {
    const { container } = render(
      <div>
        {renderPizzaVisualPieces({
          recipeId: "veggie-supreme-pizza",
          pieceGroups: [{ ingredientId: "green-pepper", positions: [{ x: 22, y: 63 }, { x: 25, y: 36 }] }],
          wrapperClassName: (id) => `reference-piece reference-piece--${id}`,
        })}
      </div>,
    );
    const wrappers = [...container.querySelectorAll<HTMLElement>(".reference-piece--green-pepper")];
    expect(wrappers.map((w) => w.style.width)).toEqual(["30%", "30%"]);
    expect(wrappers.map((w) => w.style.getPropertyValue("--green-pepper-glyph-width"))).toEqual(["100%", "100%"]);
    expect(container.querySelectorAll('svg[data-green-pepper-placed="true"]')).toHaveLength(2);
    expect(container.querySelectorAll(".ingredient-glyph--green-pepper-strips")).toHaveLength(0);
    expect(new Set(wrappers.map((w) => w.style.transform)).size).toBe(2);
  });

  it("renders the puttanesca-pizza reference with placed caper buds at 24% of the dough and distinct rotations", () => {
    const { container } = render(
      <div>
        {renderPizzaVisualPieces({
          recipeId: "puttanesca-pizza",
          pieceGroups: [{ ingredientId: "capers", positions: [{ x: 78, y: 50 }, { x: 22, y: 50 }] }],
          wrapperClassName: (id) => `reference-piece reference-piece--${id}`,
        })}
      </div>,
    );
    const wrappers = [...container.querySelectorAll<HTMLElement>(".reference-piece--capers")];
    expect(wrappers.map((w) => w.style.width)).toEqual(["24%", "24%"]);
    expect(wrappers.map((w) => w.style.getPropertyValue("--capers-glyph-width"))).toEqual(["100%", "100%"]);
    expect(container.querySelectorAll('svg.ingredient-glyph--caper-buds[data-ingredient-visual="caper-cluster"][data-capers-placed="true"]')).toHaveLength(2);
    expect(container.querySelectorAll(".ingredient-glyph--caper-cluster")).toHaveLength(0);
    expect(new Set(wrappers.map((w) => w.style.transform)).size).toBe(2);
  });

  it("renders the sichuan-eggplant-pizza reference with placed green onion slices at 32% of the dough and distinct rotations", () => {
    const { container } = render(
      <div>
        {renderPizzaVisualPieces({
          recipeId: "sichuan-eggplant-pizza",
          pieceGroups: [{ ingredientId: "green-onion", positions: [{ x: 58, y: 79 }, { x: 25, y: 36 }] }],
          wrapperClassName: (id) => `reference-piece reference-piece--${id}`,
        })}
      </div>,
    );
    const wrappers = [...container.querySelectorAll<HTMLElement>(".reference-piece--green-onion")];
    expect(wrappers.map((w) => w.style.width)).toEqual(["32%", "32%"]);
    expect(wrappers.map((w) => w.style.getPropertyValue("--green-onion-glyph-width"))).toEqual(["100%", "100%"]);
    expect(container.querySelectorAll('svg.ingredient-glyph--green-onion-rings[data-ingredient-visual="green-onion-slices"][data-green-onion-placed="true"]')).toHaveLength(2);
    expect(container.querySelectorAll(".ingredient-glyph--green-onion-slices")).toHaveLength(0);
    expect(new Set(wrappers.map((w) => w.style.transform)).size).toBe(2);
  });

  it("renders the cuban-pizza reference with placed pork slices at 30% of the dough and distinct rotations", () => {
    const { container } = render(
      <div>
        {renderPizzaVisualPieces({
          recipeId: "cuban-pizza",
          pieceGroups: [{ ingredientId: "pork", positions: [{ x: 73, y: 36 }, { x: 22, y: 63 }, { x: 50, y: 52 }] }],
          wrapperClassName: (id) => `reference-piece reference-piece--${id}`,
        })}
      </div>,
    );
    const wrappers = [...container.querySelectorAll<HTMLElement>(".reference-piece--pork")];
    expect(wrappers.map((w) => w.style.width)).toEqual(["30%", "30%", "30%"]);
    expect(wrappers.map((w) => w.style.getPropertyValue("--pork-glyph-width"))).toEqual(["100%", "100%", "100%"]);
    expect(container.querySelectorAll('svg.ingredient-glyph--pork-slices[data-ingredient-visual="pork-slices"][data-pork-placed="true"]')).toHaveLength(3);
    expect(new Set(wrappers.map((w) => w.style.transform)).size).toBe(3);
  });

  it("renders the shirasu-pizza reference with placed lemon slices at 30% of the dough and distinct rotations", () => {
    const { container } = render(
      <div>
        {renderPizzaVisualPieces({
          recipeId: "shirasu-pizza",
          pieceGroups: [{ ingredientId: "lemon", positions: [{ x: 73, y: 36 }, { x: 22, y: 63 }] }],
          wrapperClassName: (id) => `reference-piece reference-piece--${id}`,
        })}
      </div>,
    );
    const wrappers = [...container.querySelectorAll<HTMLElement>(".reference-piece--lemon")];
    expect(wrappers.map((w) => w.style.width)).toEqual(["30%", "30%"]);
    expect(wrappers.map((w) => w.style.getPropertyValue("--lemon-glyph-width"))).toEqual(["100%", "100%"]);
    expect(container.querySelectorAll('svg.ingredient-glyph--lemon-slices[data-ingredient-visual="lemon-slices"][data-lemon-placed="true"]')).toHaveLength(2);
    expect(new Set(wrappers.map((w) => w.style.transform)).size).toBe(2);
  });

  it("renders the frutti-di-mare reference with placed squid rings at 28% of the dough and distinct rotations", () => {
    const { container } = render(
      <div>
        {renderPizzaVisualPieces({
          recipeId: "frutti-di-mare",
          pieceGroups: [{ ingredientId: "squid", positions: [{ x: 58, y: 79 }, { x: 50, y: 52 }] }],
          wrapperClassName: (id) => `reference-piece reference-piece--${id}`,
        })}
      </div>,
    );
    const wrappers = [...container.querySelectorAll<HTMLElement>(".reference-piece--squid")];
    expect(wrappers.map((w) => w.style.width)).toEqual(["28%", "28%"]);
    expect(wrappers.map((w) => w.style.getPropertyValue("--squid-glyph-width"))).toEqual(["100%", "100%"]);
    expect(container.querySelectorAll('svg.ingredient-glyph--squid-rings[data-ingredient-visual="squid-rings"][data-squid-placed="true"]')).toHaveLength(2);
    expect(new Set(wrappers.map((w) => w.style.transform)).size).toBe(2);
    expect(container.textContent).not.toContain("\u{1F419}");
  });

  it("renders the peking-duck-pizza reference with placed cucumber (28%) and peking-duck (30%) slices with distinct rotations", () => {
    const { container } = render(
      <div>
        {renderPizzaVisualPieces({
          recipeId: "peking-duck-pizza",
          pieceGroups: [
            { ingredientId: "cucumber", positions: [{ x: 69.8, y: 30.2 }, { x: 30.2, y: 69.8 }] },
            { ingredientId: "peking-duck", positions: [{ x: 69.8, y: 69.8 }, { x: 30.2, y: 30.2 }] },
          ],
          wrapperClassName: (id) => `reference-piece reference-piece--${id}`,
        })}
      </div>,
    );
    const cucumberWrappers = [...container.querySelectorAll<HTMLElement>(".reference-piece--cucumber")];
    expect(cucumberWrappers.map((w) => w.style.width)).toEqual(["28%", "28%"]);
    expect(cucumberWrappers.map((w) => w.style.getPropertyValue("--cucumber-glyph-width"))).toEqual(["100%", "100%"]);
    expect(container.querySelectorAll('svg.ingredient-glyph--cucumber-slices[data-ingredient-visual="cucumber-slices"][data-cucumber-placed="true"]')).toHaveLength(2);
    expect(new Set(cucumberWrappers.map((w) => w.style.transform)).size).toBe(2);

    const duckWrappers = [...container.querySelectorAll<HTMLElement>(".reference-piece--peking-duck")];
    expect(duckWrappers.map((w) => w.style.width)).toEqual(["30%", "30%"]);
    expect(duckWrappers.map((w) => w.style.getPropertyValue("--peking-duck-glyph-width"))).toEqual(["100%", "100%"]);
    expect(container.querySelectorAll('svg.ingredient-glyph--peking-duck-slices[data-ingredient-visual="peking-duck-slices"][data-peking-duck-placed="true"]')).toHaveLength(2);
    expect(new Set(duckWrappers.map((w) => w.style.transform)).size).toBe(2);
  });

  it("renders the thai-chicken-pizza reference with placed cilantro (30%) sprigs with distinct rotations", () => {
    const { container } = render(
      <div>
        {renderPizzaVisualPieces({
          recipeId: "thai-chicken-pizza",
          pieceGroups: [
            { ingredientId: "cilantro", positions: [{ x: 76, y: 63 }, { x: 25, y: 36 }] },
          ],
          wrapperClassName: (id) => `reference-piece reference-piece--${id}`,
        })}
      </div>,
    );
    const cilantroWrappers = [...container.querySelectorAll<HTMLElement>(".reference-piece--cilantro")];
    expect(cilantroWrappers.map((w) => w.style.width)).toEqual(["30%", "30%"]);
    expect(cilantroWrappers.map((w) => w.style.getPropertyValue("--cilantro-glyph-width"))).toEqual(["100%", "100%"]);
    expect(container.querySelectorAll('svg.ingredient-glyph--cilantro-sprigs[data-ingredient-visual="cilantro-leaf"][data-cilantro-placed="true"]')).toHaveLength(2);
    expect(new Set(cilantroWrappers.map((w) => w.style.transform)).size).toBe(2);
  });

  it("renders the diavola-pizza reference with placed spicy-salami (30%) slices with distinct rotations", () => {
    const { container } = render(
      <div>
        {renderPizzaVisualPieces({
          recipeId: "diavola-pizza",
          pieceGroups: [
            { ingredientId: "spicy-salami", positions: [{ x: 73, y: 36 }, { x: 58, y: 79 }] },
          ],
          wrapperClassName: (id) => `reference-piece reference-piece--${id}`,
        })}
      </div>,
    );
    const salamiWrappers = [...container.querySelectorAll<HTMLElement>(".reference-piece--spicy-salami")];
    expect(salamiWrappers.map((w) => w.style.width)).toEqual(["30%", "30%"]);
    expect(salamiWrappers.map((w) => w.style.getPropertyValue("--spicy-salami-glyph-width"))).toEqual(["100%", "100%"]);
    expect(container.querySelectorAll('svg.ingredient-glyph--spicy-salami-slices[data-ingredient-visual="spicy-salami-slices"][data-spicy-salami-placed="true"]')).toHaveLength(2);
    expect(new Set(salamiWrappers.map((w) => w.style.transform)).size).toBe(2);
  });

  it("renders the goulash-pizza reference with placed beef (30%) chunks and paprika-powder (34%) scatter with distinct rotations", () => {
    const { container } = render(
      <div>
        {renderPizzaVisualPieces({
          recipeId: "goulash-pizza",
          pieceGroups: [
            { ingredientId: "beef", positions: [{ x: 50, y: 24 }, { x: 38, y: 79 }, { x: 50, y: 52 }] },
            { ingredientId: "paprika-powder", positions: [{ x: 76, y: 63 }, { x: 25, y: 36 }] },
          ],
          wrapperClassName: (id) => `reference-piece reference-piece--${id}`,
        })}
      </div>,
    );
    const beefWrappers = [...container.querySelectorAll<HTMLElement>(".reference-piece--beef")];
    expect(beefWrappers.map((w) => w.style.width)).toEqual(["30%", "30%", "30%"]);
    expect(beefWrappers.map((w) => w.style.getPropertyValue("--beef-glyph-width"))).toEqual(["100%", "100%", "100%"]);
    expect(container.querySelectorAll('svg.ingredient-glyph--beef-chunks[data-ingredient-visual="beef-slices"][data-beef-placed="true"]')).toHaveLength(3);
    expect(new Set(beefWrappers.map((w) => w.style.transform)).size).toBe(3);

    const paprikaWrappers = [...container.querySelectorAll<HTMLElement>(".reference-piece--paprika-powder")];
    expect(paprikaWrappers.map((w) => w.style.width)).toEqual(["34%", "34%"]);
    expect(paprikaWrappers.map((w) => w.style.getPropertyValue("--paprika-powder-glyph-width"))).toEqual(["100%", "100%"]);
    expect(container.querySelectorAll('svg.ingredient-glyph--paprika-powder-scatter[data-ingredient-visual="paprika-powder-pile"][data-paprika-powder-placed="true"]')).toHaveLength(2);
    expect(new Set(paprikaWrappers.map((w) => w.style.transform)).size).toBe(2);
  });

  it("renders the pesto-noci-pizza reference with placed walnut (28%) pinches with distinct rotations", () => {
    const { container } = render(
      <div>
        {renderPizzaVisualPieces({
          recipeId: "pesto-noci-pizza",
          pieceGroups: [{ ingredientId: "walnut", positions: [{ x: 73, y: 36 }, { x: 58, y: 79 }, { x: 76, y: 63 }] }],
          wrapperClassName: (id) => `reference-piece reference-piece--${id}`,
        })}
      </div>,
    );
    const wrappers = [...container.querySelectorAll<HTMLElement>(".reference-piece--walnut")];
    for (const w of wrappers) expect(parseFloat(w.style.width)).toBeCloseTo(28, 6);
    expect(wrappers.map((w) => w.style.getPropertyValue("--walnut-glyph-width"))).toEqual(["100%", "100%", "100%"]);
    expect(container.querySelectorAll('svg.ingredient-glyph--walnut-pieces[data-ingredient-visual="walnut-kernel"][data-walnut-placed="true"]')).toHaveLength(3);
    expect(new Set(wrappers.map((w) => w.style.transform)).size).toBe(3);
  });

  it("renders the new-zealand-lamb-pizza reference with placed lamb and sweet potato (30%) with distinct rotations", () => {
    const { container } = render(
      <div>
        {renderPizzaVisualPieces({
          recipeId: "new-zealand-lamb-pizza",
          pieceGroups: [
            { ingredientId: "lamb", positions: [{ x: 30, y: 30 }, { x: 62, y: 40 }, { x: 44, y: 72 }] },
            { ingredientId: "sweet-potato", positions: [{ x: 70, y: 62 }, { x: 28, y: 64 }] },
          ],
          wrapperClassName: (id) => `reference-piece reference-piece--${id}`,
        })}
      </div>,
    );
    const lamb = [...container.querySelectorAll<HTMLElement>(".reference-piece--lamb")];
    for (const w of lamb) expect(parseFloat(w.style.width)).toBeCloseTo(30, 6);
    expect(lamb.map((w) => w.style.getPropertyValue("--lamb-glyph-width"))).toEqual(["100%", "100%", "100%"]);
    expect(container.querySelectorAll('svg.ingredient-glyph--lamb-slices[data-ingredient-visual="lamb-slices"][data-lamb-placed="true"]')).toHaveLength(3);
    expect(new Set(lamb.map((w) => w.style.transform)).size).toBe(3);
    const sweet = [...container.querySelectorAll<HTMLElement>(".reference-piece--sweet-potato")];
    for (const w of sweet) expect(parseFloat(w.style.width)).toBeCloseTo(30, 6);
    expect(sweet.map((w) => w.style.getPropertyValue("--sweet-potato-glyph-width"))).toEqual(["100%", "100%"]);
    expect(container.querySelectorAll('svg.ingredient-glyph--sweet-potato-chunks[data-ingredient-visual="sweet-potato-chunks"][data-sweet-potato-placed="true"]')).toHaveLength(2);
    expect(new Set(sweet.map((w) => w.style.transform)).size).toBe(2);
  });

  it("is unchanged for an ingredient with no placed drawing (mozzarella, potato)", () => {
    const { container } = render(
      <div>
        {renderPizzaVisualPieces({
          pieceGroups: [
            { ingredientId: "mozzarella", positions: [{ x: 50, y: 50 }] },
            { ingredientId: "potato", positions: [{ x: 30, y: 30 }] },
          ],
          wrapperClassName: (id) => `reference-piece reference-piece--${id}`,
        })}
      </div>,
    );

    expect(container.querySelector(".pizza-cheese.pizza-cheese--mozzarella")).toBeInTheDocument();
    expect(container.querySelector(".ingredient-piece-visual__emoji")?.textContent).not.toBe("");
  });
});

describe("PizzaThumbnail (recipe card / Dex thumbnail)", () => {
  it("draws a cheese piece such as parmigiano as the existing CSS plate", () => {
    const recipe = getRecipe("quattro-formaggi");
    if (!recipe) throw new Error("Missing quattro-formaggi fixture");
    expect(recipe.requiredIngredients.some((entry) => entry.ingredientId === "parmigiano")).toBe(true);
    const { container } = render(<PizzaThumbnail recipe={recipe} />);

    expect(container.querySelector('svg[data-ingredient-visual="parmigiano-shavings"]')).toBeNull();
    expect(container.querySelector(".pizza-cheese.pizza-cheese--parmigiano")?.className).toBe("pizza-cheese pizza-cheese--parmigiano");
  });
});
