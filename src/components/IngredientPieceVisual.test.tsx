import "@testing-library/jest-dom/vitest";
import { SPRINKLE_BOX_PX } from "./placedVisuals/sprinkleLayout";
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render } from "@testing-library/react";
import { getIngredient, STARTER_INGREDIENT_IDS } from "../data/ingredients";
import { getRecipe } from "../data/recipes";
import { createEmptyPizza } from "../state/pizzaState";
import { IngredientPieceVisual } from "./IngredientPieceVisual";
import { IngredientGlyph } from "./IngredientGlyph";
import { PizzaStage } from "./PizzaStage";
import { createCutState } from "../logic/cut/state";

/**
 * Issue #32 Phase 1: pins IngredientPieceVisual's own rendering contract -- a cheese
 * ingredient (mozzarella, etc.) renders the shared physical `.pizza-cheese` shape, everything
 * else renders its emoji -- and that the player's own pizza (PizzaStage) renders a placed
 * mozzarella topping through this exact same component, not a parallel implementation.
 */
afterEach(() => {
  cleanup();
});

describe("IngredientPieceVisual", () => {
  it("renders the shared physical .pizza-cheese shape for a cheese ingredient (mozzarella)", () => {
    const mozzarella = getIngredient("mozzarella");
    if (!mozzarella) throw new Error("Missing mozzarella fixture");

    const { container } = render(<IngredientPieceVisual ingredient={mozzarella} />);

    const piece = container.querySelector(".pizza-cheese.pizza-cheese--mozzarella");
    expect(piece).toBeInTheDocument();
    expect(piece?.textContent).toBe("");
    expect(container.textContent).not.toContain("\u{1F9C0}");
  });

  it("appends an extra className (e.g. PizzaStage's bake meltClass) onto the cheese piece", () => {
    const mozzarella = getIngredient("mozzarella");
    if (!mozzarella) throw new Error("Missing mozzarella fixture");

    const { container } = render(
      <IngredientPieceVisual ingredient={mozzarella} className="pizza-cheese--melted" />,
    );

    const piece = container.querySelector(".pizza-cheese.pizza-cheese--mozzarella.pizza-cheese--melted");
    expect(piece).toBeInTheDocument();
  });

  it("a cheese with a pieceVisual (feta) keeps the .pizza-cheese wrapper and draws its SVG inside it", () => {
    const feta = getIngredient("feta");
    if (!feta) throw new Error("Missing feta fixture");

    const { container } = render(<IngredientPieceVisual ingredient={feta} className="pizza-cheese--melted" />);

    const piece = container.querySelector(".pizza-cheese.pizza-cheese--feta.pizza-cheese--glyph.pizza-cheese--melted");
    expect(piece).toBeInTheDocument();
    expect(piece?.querySelector('svg[data-ingredient-visual="feta-cubes"]')).not.toBeNull();
    expect(container.textContent).not.toContain("\u{1F9C0}");
  });

  it("renders two broad basil leaves in the placed topping", () => {
    const basil = getIngredient("basil");
    if (!basil) throw new Error("Missing basil fixture");

    const { container } = render(<IngredientPieceVisual ingredient={basil} />);
    const glyph = container.querySelector('.ingredient-piece-visual__emoji svg[data-ingredient-visual="basil-leaf-pair"]');
    expect(glyph).toBeInTheDocument();
    expect(glyph?.querySelectorAll("[data-basil-leaf]")).toHaveLength(2);
    expect(container).not.toHaveTextContent(basil.emoji);
  });
});

describe("Player pizza mozzarella uses the shared IngredientPieceVisual primitive", () => {
  it("a placed mozzarella topping on PizzaStage renders the same .pizza-cheese shape", () => {
    const recipe = getRecipe("margherita");
    if (!recipe) throw new Error("Missing margherita recipe fixture");
    const activeIngredient = getIngredient(STARTER_INGREDIENT_IDS[0]) ?? null;

    const pizza = {
      ...createEmptyPizza(),
      toppings: [{ id: "t1", ingredientId: "mozzarella", x: 50, y: 50 }],
    };

    const { container } = render(
      <PizzaStage
        pizza={pizza}
        recipe={recipe}
        interactive={false}
        activeIngredient={activeIngredient}
        bakeProgress={null}
        placement={null}
        resultRevealed={false}
        referenceModeEnabled={false}
        resetToken={0}
        makingStepToken={0}
        makingStep="TOPPING"
        showDoughShape={false}
        onTap={() => {}}
        onDispenseProgress={() => {}}
        onDispenseCommit={() => {}}
        onDoughStretchProgress={() => {}}
        onDoughStretchCommit={() => {}}
        cutState={createCutState()}
        onAddCutLine={() => {}}
      />,
    );

    const piece = container.querySelector(".pizza-cheese.pizza-cheese--mozzarella");
    expect(piece).toBeInTheDocument();
    expect(container.textContent).not.toContain("\u{1F9C0}");
  });
});

describe("Topping Visuals 2.0 (#824 PR-1): surface boundary and the parmigiano placed drawing", () => {
  const parmigiano = () => {
    const ingredient = getIngredient("parmigiano");
    if (!ingredient) throw new Error("Missing parmigiano fixture");
    return ingredient;
  };

  it("placed (the default): parmigiano keeps the .pizza-cheese wrapper and draws the shavings SVG inside it", () => {
    const { container } = render(<IngredientPieceVisual ingredient={parmigiano()} className="pizza-cheese--melted" style={{ filter: "brightness(1.05)" }} />);

    const piece = container.querySelector(".pizza-cheese.pizza-cheese--parmigiano.pizza-cheese--glyph.pizza-cheese--melted");
    expect(piece).toBeInTheDocument();
    expect((piece as HTMLElement).style.filter).toBe("brightness(1.05)");
    expect((piece as HTMLElement).style.getPropertyValue("--cheese-color")).toBe(parmigiano().color);
    expect(piece?.querySelector('svg[data-ingredient-visual="parmigiano-shavings"]')).not.toBeNull();
    expect(container.textContent).not.toContain("\u{1F9C0}");
  });

  it('selection: parmigiano renders exactly the existing CSS plate (no glyph class, no SVG, no children)', () => {
    const { container } = render(<IngredientPieceVisual ingredient={parmigiano()} surface="selection" />);

    const piece = container.firstElementChild as HTMLElement;
    expect(piece.className).toBe("pizza-cheese pizza-cheese--parmigiano");
    expect(piece.innerHTML).toBe("");
    expect(container.querySelector("svg")).toBeNull();
    expect(piece.style.getPropertyValue("--cheese-color")).toBe(parmigiano().color);
  });

  it("selection output for parmigiano is identical to the output before the surface prop existed (explicit selection == the legacy markup)", () => {
    const legacy = render(<span className="pizza-cheese pizza-cheese--parmigiano" style={{ "--cheese-color": parmigiano().color } as React.CSSProperties} />);
    const legacyHtml = legacy.container.innerHTML;
    cleanup();
    const { container } = render(<IngredientPieceVisual ingredient={parmigiano()} surface="selection" />);
    expect(container.innerHTML).toBe(legacyHtml);
  });

  it.each(["mozzarella", "feta", "sweet-potato"])(
    "%s (no registered placed drawing) renders identically on both surfaces",
    (id) => {
      const ingredient = getIngredient(id);
      if (!ingredient) throw new Error(`Missing ${id} fixture`);
      const placed = render(<IngredientPieceVisual ingredient={ingredient} />).container.innerHTML;
      cleanup();
      const selection = render(<IngredientPieceVisual ingredient={ingredient} surface="selection" />).container.innerHTML;
      expect(placed).toBe(selection);
    },
  );

  it("draws eggplant slices on the pizza and keeps the whole eggplant in selection", () => {
    const eggplant = getIngredient("eggplant");
    if (!eggplant) throw new Error("Missing eggplant fixture");
    const { container, rerender } = render(<IngredientPieceVisual ingredient={eggplant} surface="placed" />);

    const slices = container.querySelector('svg[data-ingredient-visual="eggplant-slices"]');
    expect(slices).toBeInTheDocument();
    // Cycle 34: the placed eggplant is EggplantRounds (two round slices) and keeps the eggplant-slices key.
    expect(slices?.getAttribute("data-eggplant-placed")).toBe("true");
    expect(slices?.querySelectorAll('[data-eggplant-part="flesh"]')).toHaveLength(2);
    expect(container).not.toHaveTextContent("🍆");

    rerender(<IngredientPieceVisual ingredient={eggplant} surface="selection" />);
    expect(container.querySelector("svg")).toBeNull();
    expect(container).toHaveTextContent("🍆");
  });

  it("the placed drawing never replaces a catalogue pieceVisual, and eggplant stays without one (Fry stays dormant)", () => {
    expect(getIngredient("eggplant")?.pieceVisual).toBeUndefined();
    expect(getIngredient("cucumber")?.pieceVisual).toBeUndefined();
    expect(getIngredient("parmigiano")?.pieceVisual).toBeUndefined();
    const feta = getIngredient("feta");
    if (!feta) throw new Error("Missing feta fixture");
    const { container } = render(<IngredientPieceVisual ingredient={feta} />);
    expect(container.querySelector('svg[data-ingredient-visual="feta-cubes"]')).not.toBeNull();
    expect(container.querySelector('svg[data-ingredient-visual="parmigiano-shavings"]')).toBeNull();
  });

  it("the placed sprinkle gets a wider box (SPRINKLE_BOX_PX) than the default 28px glyph; the selection surface and other cheeses keep the default", () => {
    const placed = render(<IngredientPieceVisual ingredient={parmigiano()} />);
    expect((placed.container.firstElementChild as HTMLElement).style.getPropertyValue("--cheese-glyph-size")).toBe(`${SPRINKLE_BOX_PX}px`);
    placed.unmount();
    const selection = render(<IngredientPieceVisual ingredient={parmigiano()} surface="selection" />);
    expect((selection.container.firstElementChild as HTMLElement).style.getPropertyValue("--cheese-glyph-size")).toBe("");
    selection.unmount();
    for (const id of ["mozzarella", "feta"]) {
      const ingredient = getIngredient(id);
      if (!ingredient) throw new Error(`Missing ${id} fixture`);
      const other = render(<IngredientPieceVisual ingredient={ingredient} />);
      expect((other.container.firstElementChild as HTMLElement).style.getPropertyValue("--cheese-glyph-size")).toBe("");
      other.unmount();
    }
  });

  it("a parmigiano placed on PizzaStage uses the shavings drawing inside the bake-styled .pizza-cheese wrapper", () => {
    const recipe = getRecipe("margherita");
    if (!recipe) throw new Error("Missing margherita recipe fixture");
    const pizza = {
      ...createEmptyPizza(),
      toppings: [{ id: "t1", ingredientId: "parmigiano", x: 50, y: 50 }],
    };
    const { container } = render(
      <PizzaStage
        pizza={pizza}
        recipe={recipe}
        interactive={false}
        activeIngredient={getIngredient(STARTER_INGREDIENT_IDS[0]) ?? null}
        bakeProgress={null}
        placement={null}
        resultRevealed={false}
        referenceModeEnabled={false}
        resetToken={0}
        makingStepToken={0}
        makingStep="TOPPING"
        showDoughShape={false}
        onTap={() => {}}
        onDispenseProgress={() => {}}
        onDispenseCommit={() => {}}
        onDoughStretchProgress={() => {}}
        onDoughStretchCommit={() => {}}
        cutState={createCutState()}
        onAddCutLine={() => {}}
      />,
    );

    const wrapper = container.querySelector(".pizza-topping--parmigiano .pizza-cheese.pizza-cheese--parmigiano.pizza-cheese--glyph");
    expect(wrapper).toBeInTheDocument();
    expect(wrapper?.querySelector('svg[data-ingredient-visual="parmigiano-shavings"]')).not.toBeNull();
  });
});

describe("Topping Visuals 2.0 (#824 PR-P0-Egg): the egg placed drawing", () => {
  const egg = () => {
    const ingredient = getIngredient("egg");
    if (!ingredient) throw new Error("Missing egg fixture");
    return ingredient;
  };

  it("placed (the default): egg draws the sunny-side-up SVG inside the existing topping wrapper (roast filter still applied there), not the shell-on emoji", () => {
    const { container } = render(<IngredientPieceVisual ingredient={egg()} style={{ filter: "brightness(0.97) saturate(1.04) sepia(0.08)" }} />);
    const piece = container.firstElementChild as HTMLElement;
    expect(piece.className).toBe("ingredient-piece-visual__emoji");
    expect(piece.style.filter).toBe("brightness(0.97) saturate(1.04) sepia(0.08)");
    expect(piece.querySelector('svg[data-ingredient-visual="egg-sunny-side-up"]')).not.toBeNull();
    expect(container.textContent).not.toContain("\u{1F95A}");
  });

  it("selection: egg is exactly the legacy markup (the IngredientGlyph placed variant, i.e. the emoji)", () => {
    const legacy = render(
      <span className="ingredient-piece-visual__emoji">
        <IngredientGlyph ingredient={egg()} variant="placed" />
      </span>,
    ).container.innerHTML;
    cleanup();
    const { container } = render(<IngredientPieceVisual ingredient={egg()} surface="selection" />);
    expect(container.innerHTML).toBe(legacy);
    expect(container.textContent).toContain("\u{1F95A}");
    expect(container.querySelector("svg")).toBeNull();
  });

  it("egg keeps no catalogue pieceVisual / iconVisual (the drawing lives only in placedVisuals/registry)", () => {
    expect(egg().pieceVisual).toBeUndefined();
    expect(egg().iconVisual).toBeUndefined();
    expect(egg().emoji).toBe("\u{1F95A}");
  });

  it("an egg placed on PizzaStage uses the sunny-side-up drawing", () => {
    const recipe = getRecipe("bismarck");
    if (!recipe) throw new Error("Missing bismarck recipe fixture");
    const pizza = { ...createEmptyPizza(), toppings: [{ id: "t1", ingredientId: "egg", x: 50, y: 50 }] };
    const { container } = render(
      <PizzaStage
        pizza={pizza}
        recipe={recipe}
        interactive={false}
        activeIngredient={getIngredient(STARTER_INGREDIENT_IDS[0]) ?? null}
        bakeProgress={null}
        placement={null}
        resultRevealed={false}
        referenceModeEnabled={false}
        resetToken={0}
        makingStepToken={0}
        makingStep="TOPPING"
        showDoughShape={false}
        onTap={() => {}}
        onDispenseProgress={() => {}}
        onDispenseCommit={() => {}}
        onDoughStretchProgress={() => {}}
        onDoughStretchCommit={() => {}}
        cutState={createCutState()}
        onAddCutLine={() => {}}
      />,
    );
    const piece = container.querySelector(".pizza-topping--egg .ingredient-piece-visual__emoji");
    expect(piece?.querySelector('svg[data-ingredient-visual="egg-sunny-side-up"]')).not.toBeNull();
    expect(piece?.textContent).not.toContain("\u{1F95A}");
  });
});

describe("Topping Visuals 2.0 (#824 funghi): the mushroom placed drawing", () => {
  const mushroom = () => {
    const ingredient = getIngredient("mushroom");
    if (!ingredient) throw new Error("Missing mushroom fixture");
    return ingredient;
  };

  it("placed (the default): mushroom draws the sliced champignons SVG inside the existing topping wrapper (roast filter still applied), not the toadstool emoji", () => {
    const { container } = render(
      <IngredientPieceVisual ingredient={mushroom()} style={{ filter: "brightness(0.97) saturate(1.04) sepia(0.08)" }} />,
    );
    const piece = container.firstElementChild as HTMLElement;
    expect(piece.className).toBe("ingredient-piece-visual__emoji");
    expect(piece.style.filter).toBe("brightness(0.97) saturate(1.04) sepia(0.08)");
    expect(piece.querySelector('svg[data-ingredient-visual="mushroom-slices"]')).not.toBeNull();
    expect(container.textContent).not.toContain("\u{1F344}");
  });

  it('selection: mushroom renders the legacy selection-surface fallback (no placed SVG)', () => {
    const { container } = render(<IngredientPieceVisual ingredient={mushroom()} surface="selection" />);
    expect(container.querySelector(".ingredient-piece-visual__emoji")?.textContent).toBe("\u{1F344}");
    expect(container.querySelector('svg[data-ingredient-visual="mushroom-slices"]')).toBeNull();
  });

  it("mushroom keeps its iconVisual and never gains a catalogue pieceVisual (placed drawing lives only in placedVisuals/registry)", () => {
    expect(mushroom().iconVisual).toBe("button-mushrooms");
    expect(mushroom().pieceVisual).toBeUndefined();
    expect(mushroom().emoji).toBe("\u{1F344}");
  });

  it("a mushroom placed on PizzaStage (funghi) renders the mushroom-slices SVG inside .pizza-topping--mushroom", () => {
    const recipe = getRecipe("funghi");
    if (!recipe) throw new Error("Missing funghi recipe fixture");
    const pizza = {
      ...createEmptyPizza(),
      toppings: [{ id: "m1", ingredientId: "mushroom", x: 50, y: 50 }],
    };
    const { container } = render(
      <PizzaStage
        pizza={pizza}
        recipe={recipe}
        interactive={false}
        activeIngredient={mushroom()}
        bakeProgress={null}
        placement={null}
        resultRevealed={false}
        referenceModeEnabled={false}
        resetToken={0}
        makingStepToken={0}
        makingStep="TOPPING"
        showDoughShape={false}
        onTap={() => {}}
        onDispenseProgress={() => {}}
        onDispenseCommit={() => {}}
        onDoughStretchProgress={() => {}}
        onDoughStretchCommit={() => {}}
        cutState={createCutState()}
        onAddCutLine={() => {}}
      />,
    );

    const wrapper = container.querySelector(".pizza-topping--mushroom .ingredient-piece-visual__emoji");
    expect(wrapper).toBeInTheDocument();
    expect(wrapper?.querySelector('svg[data-ingredient-visual="mushroom-slices"]')).not.toBeNull();
    expect(wrapper?.textContent).toBe("");
  });
});

describe("Topping Visuals 2.0 (#824 breakfast-pizza): the bacon placed drawing", () => {
  const bacon = () => {
    const ingredient = getIngredient("bacon");
    if (!ingredient) throw new Error("Missing bacon fixture");
    return ingredient;
  };

  it("placed (the default): bacon draws the cut strips SVG inside the existing topping wrapper (roast filter still applied), not the emoji", () => {
    const { container } = render(
      <IngredientPieceVisual ingredient={bacon()} style={{ filter: "brightness(0.97) saturate(1.04) sepia(0.08)" }} />,
    );
    const piece = container.firstElementChild as HTMLElement;
    expect(piece.className).toBe("ingredient-piece-visual__emoji");
    expect(piece.style.filter).toBe("brightness(0.97) saturate(1.04) sepia(0.08)");
    expect(piece.querySelector('svg[data-ingredient-visual="bacon-strips"]')).not.toBeNull();
    expect(container.textContent).not.toContain("\u{1F953}");
  });

  it("selection: bacon renders the legacy selection-surface fallback (no placed SVG)", () => {
    const { container } = render(<IngredientPieceVisual ingredient={bacon()} surface="selection" />);
    expect(container.querySelector(".ingredient-piece-visual__emoji")?.textContent).toBe("\u{1F953}");
    expect(container.querySelector('svg[data-ingredient-visual="bacon-strips"]')).toBeNull();
  });

  it("bacon keeps its iconVisual and never gains a catalogue pieceVisual (placed drawing lives only in placedVisuals/registry)", () => {
    expect(bacon().iconVisual).toBe("bacon-rashers");
    expect(bacon().pieceVisual).toBeUndefined();
    expect(bacon().emoji).toBe("\u{1F953}");
  });

  it("bacon and egg placed on PizzaStage (breakfast-pizza) render bacon-strips and egg-sunny-side-up SVGs", () => {
    const recipe = getRecipe("breakfast-pizza");
    if (!recipe) throw new Error("Missing breakfast-pizza recipe fixture");
    const pizza = {
      ...createEmptyPizza(),
      toppings: [
        { id: "e1", ingredientId: "egg", x: 50, y: 58 },
        { id: "b1", ingredientId: "bacon", x: 50, y: 26 },
      ],
    };
    const { container } = render(
      <PizzaStage
        pizza={pizza}
        recipe={recipe}
        interactive={false}
        activeIngredient={bacon()}
        bakeProgress={null}
        placement={null}
        resultRevealed={false}
        referenceModeEnabled={false}
        resetToken={0}
        makingStepToken={0}
        makingStep="TOPPING"
        showDoughShape={false}
        onTap={() => {}}
        onDispenseProgress={() => {}}
        onDispenseCommit={() => {}}
        onDoughStretchProgress={() => {}}
        onDoughStretchCommit={() => {}}
        cutState={createCutState()}
        onAddCutLine={() => {}}
      />,
    );

    const baconWrapper = container.querySelector(".pizza-topping--bacon .ingredient-piece-visual__emoji");
    expect(baconWrapper).toBeInTheDocument();
    expect(baconWrapper?.querySelector('svg[data-ingredient-visual="bacon-strips"]')).not.toBeNull();
    expect(baconWrapper?.textContent).toBe("");

    const eggWrapper = container.querySelector(".pizza-topping--egg .ingredient-piece-visual__emoji");
    expect(eggWrapper).toBeInTheDocument();
    expect(eggWrapper?.querySelector('svg[data-ingredient-visual="egg-sunny-side-up"]')).not.toBeNull();
    expect(eggWrapper?.textContent).toBe("");
  });
});

describe("Topping Visuals 2.0 (#824 pepperoni): the pepperoni placed drawing", () => {
  const pepperoni = () => {
    const ingredient = getIngredient("pepperoni");
    if (!ingredient) throw new Error("Missing pepperoni fixture");
    return ingredient;
  };

  it("placed (the default): pepperoni draws the cupped slices SVG inside the existing topping wrapper (roast filter preserved), not 🔴", () => {
    const { container } = render(
      <IngredientPieceVisual
        ingredient={pepperoni()}
        bakeHeat={1}
        style={{ filter: "brightness(0.97) saturate(1.04) sepia(0.08)" }}
      />,
    );
    const piece = container.firstElementChild as HTMLElement;
    expect(piece.className).toBe("ingredient-piece-visual__emoji");
    expect(piece.style.filter).toBe("brightness(0.97) saturate(1.04) sepia(0.08)");
    const svg = piece.querySelector('svg[data-ingredient-visual="pepperoni-slices"]');
    expect(svg).not.toBeNull();
    expect(svg).toHaveAttribute("data-pepperoni-bake-state", "cupped");
    expect(container.textContent).not.toContain("\u{1F534}");
  });

  it("selection: pepperoni keeps the legacy emoji representation with no placed SVG", () => {
    const { container } = render(<IngredientPieceVisual ingredient={pepperoni()} surface="selection" />);
    expect(container.querySelector(".ingredient-piece-visual__emoji")?.textContent).toBe("\u{1F534}");
    expect(container.querySelector('svg[data-ingredient-visual="pepperoni-slices"]')).toBeNull();
  });

  it("pepperoni keeps no catalogue pieceVisual / iconVisual (drawing lives only in placedVisuals/registry)", () => {
    expect(pepperoni().pieceVisual).toBeUndefined();
    expect(pepperoni().iconVisual).toBeUndefined();
    expect(pepperoni().emoji).toBe("\u{1F534}");
  });

  it("pepperoni placed on PizzaStage transitions from raw to cupped when baked", () => {
    const recipe = getRecipe("pepperoni");
    if (!recipe) throw new Error("Missing pepperoni recipe fixture");
    const pizza = {
      ...createEmptyPizza(),
      toppings: [{ id: "p1", ingredientId: "pepperoni", x: 30, y: 32 }],
    };
    const commonProps = {
      pizza,
      recipe,
      interactive: false,
      activeIngredient: pepperoni(),
      placement: null,
      resultRevealed: false,
      referenceModeEnabled: false,
      resetToken: 0,
      makingStepToken: 0,
      makingStep: "TOPPING" as const,
      showDoughShape: false,
      onTap: () => {},
      onDispenseProgress: () => {},
      onDispenseCommit: () => {},
      onDoughStretchProgress: () => {},
      onDoughStretchCommit: () => {},
      cutState: createCutState(),
      onAddCutLine: () => {},
    };
    const { container, rerender } = render(<PizzaStage {...commonProps} bakeProgress={null} />);
    const rawSvg = container.querySelector('.pizza-topping--pepperoni svg[data-ingredient-visual="pepperoni-slices"]');
    expect(rawSvg).toHaveAttribute("data-pepperoni-bake-state", "raw");

    rerender(<PizzaStage {...commonProps} bakeProgress={70} />);
    const bakedSvg = container.querySelector('.pizza-topping--pepperoni svg[data-ingredient-visual="pepperoni-slices"]');
    expect(bakedSvg).toHaveAttribute("data-pepperoni-bake-state", "cupped");
  });
});

describe("Topping Visuals 2.0 (#824 marinara): garlic and oregano placed drawings", () => {
  const garlic = () => {
    const ingredient = getIngredient("garlic");
    if (!ingredient) throw new Error("Missing garlic fixture");
    return ingredient;
  };
  const oregano = () => {
    const ingredient = getIngredient("oregano");
    if (!ingredient) throw new Error("Missing oregano fixture");
    return ingredient;
  };

  it("placed (default): garlic draws toasted slices SVG and never 🧄; selection keeps 🧄 with no SVG", () => {
    const { container, rerender } = render(
      <IngredientPieceVisual
        ingredient={garlic()}
        bakeHeat={1}
        style={{ filter: "brightness(0.97) saturate(1.04) sepia(0.08)" }}
      />,
    );
    const piece = container.firstElementChild as HTMLElement;
    expect(piece.className).toBe("ingredient-piece-visual__emoji");
    expect(piece.style.filter).toBe("brightness(0.97) saturate(1.04) sepia(0.08)");
    const svg = piece.querySelector('svg[data-ingredient-visual="garlic-slices"]');
    expect(svg).not.toBeNull();
    expect(svg).toHaveAttribute("data-garlic-bake-state", "toasted");
    expect(container.textContent).not.toContain("\u{1F9C4}");

    rerender(<IngredientPieceVisual ingredient={garlic()} surface="selection" />);
    expect(container.querySelector(".ingredient-piece-visual__emoji")?.textContent).toBe("\u{1F9C4}");
    expect(container.querySelector("svg")).toBeNull();
  });

  it("placed (default): oregano draws scattered flakes SVG; selection keeps the oregano-flakes mound SVG", () => {
    const { container, rerender } = render(<IngredientPieceVisual ingredient={oregano()} />);
    expect(container.querySelector('svg[data-ingredient-visual="oregano-scatter"]')).not.toBeNull();
    expect(container.querySelector('svg[data-ingredient-visual="oregano-flakes"]')).toBeNull();

    rerender(<IngredientPieceVisual ingredient={oregano()} surface="selection" />);
    expect(container.querySelector('svg[data-ingredient-visual="oregano-flakes"]')).not.toBeNull();
    expect(container.querySelector('svg[data-ingredient-visual="oregano-scatter"]')).toBeNull();
  });

  it("marinara toppings on PizzaStage transition garlic raw -> toasted and keep oregano scattered", () => {
    const recipe = getRecipe("marinara");
    if (!recipe) throw new Error("Missing marinara recipe fixture");
    const pizza = {
      ...createEmptyPizza(),
      toppings: [
        { id: "g1", ingredientId: "garlic", x: 33, y: 41 },
        { id: "o1", ingredientId: "oregano", x: 38, y: 63 },
      ],
    };
    const commonProps = {
      pizza,
      recipe,
      interactive: false,
      activeIngredient: garlic(),
      placement: null,
      resultRevealed: false,
      referenceModeEnabled: false,
      resetToken: 0,
      makingStepToken: 0,
      makingStep: "TOPPING" as const,
      showDoughShape: false,
      onTap: () => {},
      onDispenseProgress: () => {},
      onDispenseCommit: () => {},
      onDoughStretchProgress: () => {},
      onDoughStretchCommit: () => {},
      cutState: createCutState(),
      onAddCutLine: () => {},
    };
    const { container, rerender } = render(<PizzaStage {...commonProps} bakeProgress={null} />);
    expect(container.querySelector('.pizza-topping--garlic svg[data-ingredient-visual="garlic-slices"]')).toHaveAttribute(
      "data-garlic-bake-state",
      "raw",
    );
    expect(container.querySelector('.pizza-topping--oregano svg[data-ingredient-visual="oregano-scatter"]')).not.toBeNull();

    rerender(<PizzaStage {...commonProps} bakeProgress={55} />);
    expect(container.querySelector('.pizza-topping--garlic svg[data-ingredient-visual="garlic-slices"]')).toHaveAttribute(
      "data-garlic-bake-state",
      "toasted",
    );
    expect(container.querySelector('.pizza-topping--oregano svg[data-ingredient-visual="oregano-scatter"]')).not.toBeNull();
  });
});

describe("Topping Visuals 2.0 (#824 hawaiian): ham placed drawing", () => {
  const ham = () => {
    const ingredient = getIngredient("ham");
    if (!ingredient) throw new Error("Missing ham fixture");
    return ingredient;
  };

  it("placed (default): ham draws ham-slices SVG and never 🍖; selection keeps 🍖 with no SVG", () => {
    const { container, rerender } = render(
      <IngredientPieceVisual
        ingredient={ham()}
        bakeHeat={1}
        style={{ filter: "brightness(0.97) saturate(1.04) sepia(0.08)" }}
      />,
    );
    const piece = container.firstElementChild as HTMLElement;
    expect(piece.className).toBe("ingredient-piece-visual__emoji");
    expect(piece.style.filter).toBe("brightness(0.97) saturate(1.04) sepia(0.08)");
    const svg = piece.querySelector('svg[data-ingredient-visual="ham-slices"]');
    expect(svg).not.toBeNull();
    expect(svg).toHaveAttribute("data-ham-bake-state", "roasted");
    expect(container.textContent).not.toContain("\u{1F356}");

    rerender(<IngredientPieceVisual ingredient={ham()} surface="selection" />);
    expect(container.querySelector(".ingredient-piece-visual__emoji")?.textContent).toBe("\u{1F356}");
    expect(container.querySelector("svg")).toBeNull();
  });

  it("ham keeps no catalogue pieceVisual / iconVisual (drawing lives only in placedVisuals/registry)", () => {
    expect(ham().pieceVisual).toBeUndefined();
    expect(ham().iconVisual).toBeUndefined();
    expect(ham().emoji).toBe("\u{1F356}");
  });

  it("ham placed on PizzaStage transitions from raw to roasted when baked on hawaiian", () => {
    const recipe = getRecipe("hawaiian");
    if (!recipe) throw new Error("Missing hawaiian recipe fixture");
    const pizza = {
      ...createEmptyPizza(),
      toppings: [{ id: "h1", ingredientId: "ham", x: 76, y: 63 }],
    };
    const commonProps = {
      pizza,
      recipe,
      interactive: false,
      activeIngredient: ham(),
      placement: null,
      resultRevealed: false,
      referenceModeEnabled: false,
      resetToken: 0,
      makingStepToken: 0,
      makingStep: "TOPPING" as const,
      showDoughShape: false,
      onTap: () => {},
      onDispenseProgress: () => {},
      onDispenseCommit: () => {},
      onDoughStretchProgress: () => {},
      onDoughStretchCommit: () => {},
      cutState: createCutState(),
      onAddCutLine: () => {},
    };
    const { container, rerender } = render(<PizzaStage {...commonProps} bakeProgress={null} />);
    const rawSvg = container.querySelector('.pizza-topping--ham svg[data-ingredient-visual="ham-slices"]');
    expect(rawSvg).toHaveAttribute("data-ham-bake-state", "raw");

    rerender(<PizzaStage {...commonProps} bakeProgress={70} />);
    const bakedSvg = container.querySelector('.pizza-topping--ham svg[data-ingredient-visual="ham-slices"]');
    expect(bakedSvg).toHaveAttribute("data-ham-bake-state", "roasted");
  });
});

describe("Topping Visuals 2.0 (#824 Cycle 11 bambino): corn kernels placed drawing", () => {
  const corn = () => {
    const ingredient = getIngredient("corn");
    if (!ingredient) throw new Error("Missing corn fixture");
    return ingredient;
  };

  it("placed (default): corn draws corn-kernels SVG (bake-aware); selection keeps the 🌽 emoji", () => {
    const { container, rerender } = render(
      <IngredientPieceVisual
        ingredient={corn()}
        bakeHeat={1}
        style={{ filter: "brightness(0.97) saturate(1.04) sepia(0.08)" }}
      />,
    );
    const piece = container.firstElementChild as HTMLElement;
    expect(piece.className).toBe("ingredient-piece-visual__emoji");
    const svg = piece.querySelector('svg[data-ingredient-visual="corn-kernels"]');
    expect(svg).not.toBeNull();
    expect(svg).toHaveAttribute("data-corn-bake-state", "roasted");
    expect(container.textContent).not.toContain("\u{1F33D}");

    rerender(<IngredientPieceVisual ingredient={corn()} surface="selection" />);
    expect(container.querySelector(".ingredient-piece-visual__emoji")?.textContent).toBe("\u{1F33D}");
    expect(container.querySelector("svg")).toBeNull();
  });

  it("bambino toppings on PizzaStage transition ham and corn raw -> roasted during bake", () => {
    const recipe = getRecipe("bambino");
    if (!recipe) throw new Error("Missing bambino recipe fixture");
    const pizza = {
      ...createEmptyPizza(),
      toppings: [
        { id: "h1", ingredientId: "ham", x: 76, y: 63 },
        { id: "c1", ingredientId: "corn", x: 38, y: 79 },
      ],
    };
    const commonProps = {
      pizza,
      recipe,
      interactive: false,
      activeIngredient: corn(),
      placement: null,
      resultRevealed: false,
      referenceModeEnabled: false,
      resetToken: 0,
      makingStepToken: 0,
      makingStep: "TOPPING" as const,
      showDoughShape: false,
      onTap: () => {},
      onDispenseProgress: () => {},
      onDispenseCommit: () => {},
      onDoughStretchProgress: () => {},
      onDoughStretchCommit: () => {},
      cutState: createCutState(),
      onAddCutLine: () => {},
    };
    const { container, rerender } = render(<PizzaStage {...commonProps} bakeProgress={null} />);
    expect(container.querySelector('.pizza-topping--ham svg[data-ingredient-visual="ham-slices"]')).toHaveAttribute(
      "data-ham-bake-state",
      "raw",
    );
    expect(container.querySelector('.pizza-topping--corn svg[data-ingredient-visual="corn-kernels"]')).toHaveAttribute(
      "data-corn-bake-state",
      "raw",
    );

    rerender(<PizzaStage {...commonProps} bakeProgress={66} />);
    expect(container.querySelector('.pizza-topping--ham svg[data-ingredient-visual="ham-slices"]')).toHaveAttribute(
      "data-ham-bake-state",
      "roasted",
    );
    expect(container.querySelector('.pizza-topping--corn svg[data-ingredient-visual="corn-kernels"]')).toHaveAttribute(
      "data-corn-bake-state",
      "roasted",
    );
  });
});

describe("Topping Visuals 2.0 (#824 Cycle 13 napoletana): anchovy fillets placed drawing", () => {
  const anchovy = () => {
    const ingredient = getIngredient("anchovy");
    if (!ingredient) throw new Error("Missing anchovy fixture");
    return ingredient;
  };

  it("placed (default): anchovy draws anchovy-fillets SVG (bake-aware); selection keeps the 🐟 emoji", () => {
    const { container, rerender } = render(
      <IngredientPieceVisual
        ingredient={anchovy()}
        bakeHeat={1}
        style={{ filter: "brightness(0.97) saturate(1.04) sepia(0.08)" }}
      />,
    );
    const piece = container.firstElementChild as HTMLElement;
    expect(piece.className).toBe("ingredient-piece-visual__emoji");
    const svg = piece.querySelector('svg[data-ingredient-visual="anchovy-fillets"]');
    expect(svg).not.toBeNull();
    expect(svg).toHaveAttribute("data-anchovy-bake-state", "roasted");
    expect(container.textContent).not.toContain("\u{1F41F}");

    rerender(<IngredientPieceVisual ingredient={anchovy()} surface="selection" />);
    expect(container.querySelector(".ingredient-piece-visual__emoji")?.textContent).toBe("\u{1F41F}");
    expect(container.querySelector("svg")).toBeNull();
  });

  it("napoletana toppings on PizzaStage render anchovy-fillets (raw -> roasted) alongside oregano-scatter", () => {
    const recipe = getRecipe("napoletana");
    if (!recipe) throw new Error("Missing napoletana recipe fixture");
    const pizza = {
      ...createEmptyPizza(),
      toppings: [
        { id: "a1", ingredientId: "anchovy", x: 50, y: 30 },
        { id: "o1", ingredientId: "oregano", x: 50, y: 50 },
      ],
    };
    const commonProps = {
      pizza,
      recipe,
      interactive: false,
      activeIngredient: anchovy(),
      placement: null,
      resultRevealed: false,
      referenceModeEnabled: false,
      resetToken: 0,
      makingStepToken: 0,
      makingStep: "TOPPING" as const,
      showDoughShape: false,
      onTap: () => {},
      onDispenseProgress: () => {},
      onDispenseCommit: () => {},
      onDoughStretchProgress: () => {},
      onDoughStretchCommit: () => {},
      cutState: createCutState(),
      onAddCutLine: () => {},
    };
    const { container, rerender } = render(<PizzaStage {...commonProps} bakeProgress={null} />);
    expect(container.querySelector('.pizza-topping--anchovy svg[data-ingredient-visual="anchovy-fillets"]')).toHaveAttribute(
      "data-anchovy-bake-state",
      "raw",
    );
    expect(container.querySelector('.pizza-topping--oregano svg[data-ingredient-visual="oregano-scatter"]')).not.toBeNull();

    rerender(<PizzaStage {...commonProps} bakeProgress={58} />);
    expect(container.querySelector('.pizza-topping--anchovy svg[data-ingredient-visual="anchovy-fillets"]')).toHaveAttribute(
      "data-anchovy-bake-state",
      "roasted",
    );
  });
});

describe("Topping Visuals 2.0 (#824 Cycle 14 tonno-e-cipolla): tuna flakes placed drawing", () => {
  const tuna = () => {
    const ingredient = getIngredient("tuna");
    if (!ingredient) throw new Error("Missing tuna fixture");
    return ingredient;
  };

  it("placed (default): tuna draws tuna-flakes SVG (bake-aware); selection keeps the 🐠 emoji", () => {
    const { container, rerender } = render(
      <IngredientPieceVisual
        ingredient={tuna()}
        bakeHeat={1}
        style={{ filter: "brightness(0.97) saturate(1.04) sepia(0.08)" }}
      />,
    );
    const piece = container.firstElementChild as HTMLElement;
    expect(piece.className).toBe("ingredient-piece-visual__emoji");
    const svg = piece.querySelector('svg[data-ingredient-visual="tuna-flakes"]');
    expect(svg).not.toBeNull();
    expect(svg).toHaveAttribute("data-tuna-bake-state", "roasted");
    expect(container.textContent).not.toContain("\u{1F420}");

    rerender(<IngredientPieceVisual ingredient={tuna()} surface="selection" />);
    expect(container.querySelector(".ingredient-piece-visual__emoji")?.textContent).toBe("\u{1F420}");
    expect(container.querySelector("svg")).toBeNull();
  });

  it("tonno-e-cipolla toppings on PizzaStage render tuna-flakes (raw -> roasted) alongside onion-slices", () => {
    const recipe = getRecipe("tonno-e-cipolla");
    if (!recipe) throw new Error("Missing tonno-e-cipolla recipe fixture");
    const pizza = {
      ...createEmptyPizza(),
      toppings: [
        { id: "o1", ingredientId: "onion", x: 38, y: 66 },
        { id: "t1", ingredientId: "tuna", x: 50, y: 26 },
      ],
    };
    const commonProps = {
      pizza,
      recipe,
      interactive: false,
      activeIngredient: tuna(),
      placement: null,
      resultRevealed: false,
      referenceModeEnabled: false,
      resetToken: 0,
      makingStepToken: 0,
      makingStep: "TOPPING" as const,
      showDoughShape: false,
      onTap: () => {},
      onDispenseProgress: () => {},
      onDispenseCommit: () => {},
      onDoughStretchProgress: () => {},
      onDoughStretchCommit: () => {},
      cutState: createCutState(),
      onAddCutLine: () => {},
    };
    const { container, rerender } = render(<PizzaStage {...commonProps} bakeProgress={null} />);
    expect(container.querySelector('.pizza-topping--tuna svg[data-ingredient-visual="tuna-flakes"]')).toHaveAttribute(
      "data-tuna-bake-state",
      "raw",
    );
    expect(container.querySelector('.pizza-topping--onion svg[data-ingredient-visual="onion-slices"]')).toHaveAttribute(
      "data-onion-bake-state",
      "fresh",
    );

    rerender(<PizzaStage {...commonProps} bakeProgress={65} />);
    expect(container.querySelector('.pizza-topping--tuna svg[data-ingredient-visual="tuna-flakes"]')).toHaveAttribute(
      "data-tuna-bake-state",
      "roasted",
    );
    expect(container.querySelector('.pizza-topping--onion svg[data-ingredient-visual="onion-slices"]')).toHaveAttribute(
      "data-onion-bake-state",
      "toasted",
    );
  });
});

describe("Topping Visuals 2.0 (#824 Cycle 15 genovese): cherry tomato halves placed drawing", () => {
  const cherryTomato = () => {
    const ingredient = getIngredient("cherry-tomato");
    if (!ingredient) throw new Error("Missing cherry-tomato fixture");
    return ingredient;
  };

  it("placed (default): cherry-tomato draws cherry-tomato-halves SVG (bake-aware); selection keeps the 🍅 emoji", () => {
    const { container, rerender } = render(
      <IngredientPieceVisual
        ingredient={cherryTomato()}
        bakeHeat={1}
        style={{ filter: "brightness(0.97) saturate(1.04) sepia(0.08)" }}
      />,
    );
    const piece = container.firstElementChild as HTMLElement;
    expect(piece.className).toBe("ingredient-piece-visual__emoji");
    const svg = piece.querySelector('svg[data-ingredient-visual="cherry-tomato-halves"]');
    expect(svg).not.toBeNull();
    expect(svg).toHaveAttribute("data-cherry-tomato-bake-state", "roasted");
    expect(container.textContent).not.toContain("\u{1F345}");

    rerender(<IngredientPieceVisual ingredient={cherryTomato()} surface="selection" />);
    expect(container.querySelector(".ingredient-piece-visual__emoji")?.textContent).toBe("\u{1F345}");
    expect(container.querySelector("svg")).toBeNull();
  });

  it("genovese toppings on PizzaStage render cherry-tomato-halves (raw -> roasted) while mozzarella keeps .pizza-cheese", () => {
    const recipe = getRecipe("genovese");
    if (!recipe) throw new Error("Missing genovese recipe fixture");
    const pizza = {
      ...createEmptyPizza(),
      toppings: [
        { id: "m1", ingredientId: "mozzarella", x: 33, y: 42 },
        { id: "c1", ingredientId: "cherry-tomato", x: 48, y: 32 },
      ],
    };
    const commonProps = {
      pizza,
      recipe,
      interactive: false,
      activeIngredient: cherryTomato(),
      placement: null,
      resultRevealed: false,
      referenceModeEnabled: false,
      resetToken: 0,
      makingStepToken: 0,
      makingStep: "TOPPING" as const,
      showDoughShape: false,
      onTap: () => {},
      onDispenseProgress: () => {},
      onDispenseCommit: () => {},
      onDoughStretchProgress: () => {},
      onDoughStretchCommit: () => {},
      cutState: createCutState(),
      onAddCutLine: () => {},
    };
    const { container, rerender } = render(<PizzaStage {...commonProps} bakeProgress={null} />);
    expect(
      container.querySelector('.pizza-topping--cherry-tomato svg[data-ingredient-visual="cherry-tomato-halves"]'),
    ).toHaveAttribute("data-cherry-tomato-bake-state", "raw");
    expect(container.querySelector(".pizza-cheese.pizza-cheese--mozzarella")).not.toBeNull();

    rerender(<PizzaStage {...commonProps} bakeProgress={60} />);
    expect(
      container.querySelector('.pizza-topping--cherry-tomato svg[data-ingredient-visual="cherry-tomato-halves"]'),
    ).toHaveAttribute("data-cherry-tomato-bake-state", "roasted");
  });
});

describe("Topping Visuals 2.0 (#824 Cycle 17 meat-lovers): bake-aware bacon alongside ham, pepperoni, and sausage", () => {
  const bacon = () => {
    const ingredient = getIngredient("bacon");
    if (!ingredient) throw new Error("Missing bacon fixture");
    return ingredient;
  };

  it("placed (default): bacon draws bake-aware bacon-strips SVG (raw -> roasted); selection keeps iconVisual untouched", () => {
    const { container, rerender } = render(
      <IngredientPieceVisual
        ingredient={bacon()}
        bakeHeat={1}
        style={{ filter: "brightness(0.97) saturate(1.04) sepia(0.08)" }}
      />,
    );
    const svg = container.querySelector('svg[data-ingredient-visual="bacon-strips"]');
    expect(svg).not.toBeNull();
    expect(svg).toHaveAttribute("data-bacon-bake-state", "roasted");
    expect(container.querySelectorAll('[data-bacon-part="roast-edge"]')).toHaveLength(2);

    rerender(<IngredientGlyph ingredient={bacon()} variant="selection" />);
    expect(container.querySelector('svg[data-ingredient-visual="bacon-rashers"]')).not.toBeNull();
    expect(container.querySelector('svg[data-ingredient-visual="bacon-strips"]')).toBeNull();
  });

  it("meat-lovers toppings on PizzaStage render bacon-strips (raw -> roasted) alongside ham, pepperoni, and sausage", () => {
    const recipe = getRecipe("meat-lovers");
    if (!recipe) throw new Error("Missing meat-lovers recipe fixture");
    const pizza = {
      ...createEmptyPizza(),
      toppings: [
        { id: "m1", ingredientId: "mozzarella", x: 50, y: 24 },
        { id: "b1", ingredientId: "bacon", x: 76, y: 63 },
        { id: "h1", ingredientId: "ham", x: 38, y: 79 },
        { id: "p1", ingredientId: "pepperoni", x: 22, y: 63 },
        { id: "s1", ingredientId: "sausage", x: 25, y: 36 },
      ],
    };
    const commonProps = {
      pizza,
      recipe,
      interactive: false,
      activeIngredient: bacon(),
      placement: null,
      resultRevealed: false,
      referenceModeEnabled: false,
      resetToken: 0,
      makingStepToken: 0,
      makingStep: "TOPPING" as const,
      showDoughShape: false,
      onTap: () => {},
      onDispenseProgress: () => {},
      onDispenseCommit: () => {},
      onDoughStretchProgress: () => {},
      onDoughStretchCommit: () => {},
      cutState: createCutState(),
      onAddCutLine: () => {},
    };
    const { container, rerender } = render(<PizzaStage {...commonProps} bakeProgress={null} />);
    expect(
      container.querySelector('.pizza-topping--bacon svg[data-ingredient-visual="bacon-strips"]'),
    ).toHaveAttribute("data-bacon-bake-state", "raw");
    expect(
      container.querySelector('.pizza-topping--ham svg[data-ingredient-visual="ham-slices"]'),
    ).toHaveAttribute("data-ham-bake-state", "raw");
    expect(
      container.querySelector('.pizza-topping--pepperoni svg[data-ingredient-visual="pepperoni-slices"]'),
    ).toHaveAttribute("data-pepperoni-bake-state", "raw");
    expect(
      container.querySelector('.pizza-topping--sausage svg[data-ingredient-visual="sausage-slices"]'),
    ).toHaveAttribute("data-sausage-bake-state", "raw");

    rerender(<PizzaStage {...commonProps} bakeProgress={70} />);
    expect(
      container.querySelector('.pizza-topping--bacon svg[data-ingredient-visual="bacon-strips"]'),
    ).toHaveAttribute("data-bacon-bake-state", "roasted");
    expect(
      container.querySelector('.pizza-topping--ham svg[data-ingredient-visual="ham-slices"]'),
    ).toHaveAttribute("data-ham-bake-state", "roasted");
    expect(
      container.querySelector('.pizza-topping--pepperoni svg[data-ingredient-visual="pepperoni-slices"]'),
    ).toHaveAttribute("data-pepperoni-bake-state", "cupped");
    expect(
      container.querySelector('.pizza-topping--sausage svg[data-ingredient-visual="sausage-slices"]'),
    ).toHaveAttribute("data-sausage-bake-state", "roasted");
  });
});




