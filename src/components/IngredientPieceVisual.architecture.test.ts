import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { placedVisualIds } from "./placedVisuals/registry";
import { getIngredient } from "../data/ingredients";

/** The shared reference renderer opts into on-pizza art. Identification surfaces explicitly opt into selection art. */
const COMPONENTS = path.resolve(__dirname);

/** file (relative to src/components) -> the `surface` each of its invocations must carry (null = default placed surface). */
const EXPECTED: Readonly<Record<string, readonly ("selection" | "placed" | null)[]>> = {
  "IngredientTray.tsx": ["selection", "selection"], // tray chip + drag preview
  "InventoryOverlay.tsx": ["selection"],
  "PizzaThumbnail.tsx": ["selection"], // recipe card / Dex thumbnail
  "PracticePizzaThumbnail.tsx": ["selection"], // practice grid and detail
  "PizzaVisualPieces.tsx": ["placed"], // the shared cooking reference boundary
  "PizzaStage.tsx": [null], // the player's own pizza
  "PostBakePiece.tsx": [null], // POST_BAKE pieces
};

function sourceFiles(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return sourceFiles(full);
    return /\.(ts|tsx)$/.test(entry.name) && !/\.test\.(ts|tsx)$/.test(entry.name) ? [full] : [];
  });
}

function invocations(file: string): string[] {
  const text = fs.readFileSync(file, "utf8");
  return text.match(/<IngredientPieceVisual\b[^>]*?\/>/gs) ?? [];
}

describe("IngredientPieceVisual call sites", () => {
  const found = new Map<string, string[]>();
  for (const file of sourceFiles(path.resolve(COMPONENTS, ".."))) {
    const calls = invocations(file);
    if (calls.length > 0) found.set(path.relative(COMPONENTS, file), calls);
  }

  it("is invoked from exactly the known files (8 direct call sites)", () => {
    expect([...found.keys()].sort()).toEqual(Object.keys(EXPECTED).sort());
    expect([...found.values()].reduce((sum, calls) => sum + calls.length, 0)).toBe(8);
  });

  it.each(Object.entries(EXPECTED))("%s passes the expected surface on every invocation", (file, surfaces) => {
    const calls = found.get(file) ?? [];
    expect(calls).toHaveLength(surfaces.length);
    calls.forEach((call, index) => {
      const surface = surfaces[index];
      if (surface) expect(call).toContain(`surface="${surface}"`);
      else expect(call).not.toContain("surface=");
    });
  });
});

describe("placedVisuals boundary", () => {
  it("registers the placed visuals separately from catalogue visual keys", () => {
    expect(placedVisualIds()).toEqual(["parmigiano", "eggplant", "egg", "mushroom", "bacon", "basil", "pepperoni", "garlic", "oregano", "onion", "sausage", "ham", "corn", "anchovy", "cherry-tomato", "tuna", "black-olive", "rosemary", "gorgonzola", "fontina", "fresh-tomato", "cream-cheese", "spinach", "artichoke", "baked-beans", "shrimp", "clam", "mussel", "parsley", "zucchini", "bell-pepper", "avocado", "arugula", "prosciutto-crudo", "green-pepper", "capers", "green-onion", "pork", "lemon", "chicken", "squid", "porcini", "cucumber", "peking-duck", "cilantro", "spicy-salami", "beef", "paprika-powder", "walnut", "burrata", "shiso", "apple", "goat-cheese", "swiss-cheese", "lamb", "sweet-potato"]);
    expect(getIngredient("eggplant")?.pieceVisual).toBeUndefined();
    // Cycle 35: prosciutto-crudo gets a placed drawing only; its selection art stays the emoji (no pieceVisual).
    expect(getIngredient("prosciutto-crudo")?.pieceVisual).toBeUndefined();
    // Cycle 40: pork gets a placed drawing only; its selection art stays the emoji (no pieceVisual).
    expect(getIngredient("pork")?.pieceVisual).toBeUndefined();
    // Cycle 46: squid gets a placed drawing only; its selection art stays the emoji (no pieceVisual).
    expect(getIngredient("squid")?.pieceVisual).toBeUndefined();
    // Cycle 47: cucumber and peking-duck get placed drawings only; their selection art stays untouched (no pieceVisual).
    expect(getIngredient("cucumber")?.pieceVisual).toBeUndefined();
    expect(getIngredient("peking-duck")?.pieceVisual).toBeUndefined();
    // Cycle 48: cilantro keeps its cilantro-leaf selection icon (tray / Shop / Dex unchanged).
    expect(getIngredient("cilantro")?.pieceVisual).toBe("cilantro-leaf");
    expect(getIngredient("cilantro")?.iconVisual).toBeUndefined();
    // Cycle 49: spicy-salami gets a placed drawing only; its selection art stays untouched (no pieceVisual).
    expect(getIngredient("spicy-salami")?.pieceVisual).toBeUndefined();
    expect(getIngredient("spicy-salami")?.iconVisual).toBeUndefined();
    // Cycle 50: beef and paprika-powder keep their existing selection icons (tray / Shop / Dex unchanged).
    expect(getIngredient("beef")?.pieceVisual).toBe("beef-slices");
    expect(getIngredient("beef")?.iconVisual).toBeUndefined();
    expect(getIngredient("paprika-powder")?.pieceVisual).toBe("paprika-powder-pile");
    expect(getIngredient("paprika-powder")?.iconVisual).toBeUndefined();
    // Cycle 52: walnut keeps its existing selection icon (tray / Shop / Dex unchanged).
    expect(getIngredient("walnut")?.pieceVisual).toBe("walnut-kernel");
    expect(getIngredient("walnut")?.iconVisual).toBeUndefined();
    // Cycle 58: lamb and sweet-potato get a placed drawing only; their selection art stays the emoji (no pieceVisual).
    expect(getIngredient("lamb")?.pieceVisual).toBeUndefined();
    expect(getIngredient("lamb")?.iconVisual).toBeUndefined();
    expect(getIngredient("sweet-potato")?.pieceVisual).toBeUndefined();
    expect(getIngredient("sweet-potato")?.iconVisual).toBeUndefined();
    expect(getIngredient("mushroom")?.pieceVisual).toBeUndefined();
    expect(getIngredient("bacon")?.pieceVisual).toBeUndefined();
    expect(getIngredient("bacon")?.iconVisual).toBe("bacon-rashers");
    expect(getIngredient("basil")?.pieceVisual).toBeUndefined();
    expect(getIngredient("basil")?.iconVisual).toBe("basil-leaves");
    expect(getIngredient("pepperoni")?.pieceVisual).toBeUndefined();
    expect(getIngredient("pepperoni")?.iconVisual).toBeUndefined();
    expect(getIngredient("garlic")?.pieceVisual).toBeUndefined();
    expect(getIngredient("garlic")?.iconVisual).toBeUndefined();
    expect(getIngredient("oregano")?.pieceVisual).toBe("oregano-flakes");
    expect(getIngredient("oregano")?.iconVisual).toBeUndefined();
    expect(getIngredient("rosemary")?.pieceVisual).toBe("rosemary-sprigs");
    expect(getIngredient("rosemary")?.iconVisual).toBeUndefined();
    expect(getIngredient("onion")?.pieceVisual).toBeUndefined();
    expect(getIngredient("onion")?.iconVisual).toBeUndefined();
    expect(getIngredient("ham")?.pieceVisual).toBeUndefined();
    expect(getIngredient("ham")?.iconVisual).toBeUndefined();
    expect(getIngredient("corn")?.pieceVisual).toBeUndefined();
    expect(getIngredient("corn")?.iconVisual).toBeUndefined();
    expect(getIngredient("anchovy")?.pieceVisual).toBeUndefined();
    expect(getIngredient("anchovy")?.iconVisual).toBeUndefined();
    expect(getIngredient("cherry-tomato")?.pieceVisual).toBeUndefined();
    expect(getIngredient("cherry-tomato")?.iconVisual).toBeUndefined();
    expect(getIngredient("tuna")?.pieceVisual).toBeUndefined();
    expect(getIngredient("tuna")?.iconVisual).toBeUndefined();
    expect(getIngredient("gorgonzola")?.pieceVisual).toBeUndefined();
    expect(getIngredient("gorgonzola")?.iconVisual).toBeUndefined();
    expect(getIngredient("fontina")?.pieceVisual).toBeUndefined();
    expect(getIngredient("fontina")?.iconVisual).toBeUndefined();
    // Cycle 55: goat-cheese gets a placed drawing only; the tray / Shop / Dex keep the generic cheese chip.
    expect(getIngredient("goat-cheese")?.pieceVisual).toBeUndefined();
    expect(getIngredient("goat-cheese")?.iconVisual).toBeUndefined();
    // Cycle 56: swiss-cheese gets a placed drawing only; the tray / Shop / Dex keep the generic cheese chip.
    expect(getIngredient("swiss-cheese")?.pieceVisual).toBeUndefined();
    expect(getIngredient("swiss-cheese")?.iconVisual).toBeUndefined();
    expect(getIngredient("fresh-tomato")?.pieceVisual).toBe("tomato-slice");
    expect(getIngredient("fresh-tomato")?.iconVisual).toBeUndefined();
    // Cycle 25: the selection icons stay as they are (the tray / Shop / Dex keep the block, the stemmed bunch and the bud).
    expect(getIngredient("cream-cheese")?.pieceVisual).toBe("cream-cheese-block");
    expect(getIngredient("spinach")?.pieceVisual).toBe("spinach-leaves");
    expect(getIngredient("artichoke")?.pieceVisual).toBe("artichoke-quarter");
    expect(getIngredient("baked-beans")?.pieceVisual).toBeUndefined();
    expect(getIngredient("baked-beans")?.iconVisual).toBeUndefined();
    // Cycle 28: the selection icon stays the peeled shrimp-curl (tray / Shop / Dex unchanged).
    expect(getIngredient("shrimp")?.pieceVisual).toBe("shrimp-curl");
    // Cycle 30: the clam keeps its closed clam-valve selection icon; parsley keeps its emoji (no pieceVisual).
    expect(getIngredient("clam")?.pieceVisual).toBe("clam-valve");
    expect(getIngredient("parsley")?.pieceVisual).toBeUndefined();
    // Cycle 33: the bell pepper keeps its bell-pepper-quarter selection icon; zucchini keeps its emoji (no pieceVisual).
    expect(getIngredient("bell-pepper")?.pieceVisual).toBe("bell-pepper-quarter");
    expect(getIngredient("zucchini")?.pieceVisual).toBeUndefined();
    // Cycle 29: capers keeps its caper-cluster selection icon (tray / Shop / Dex unchanged).
    expect(getIngredient("capers")?.pieceVisual).toBe("caper-cluster");
    expect(getIngredient("capers")?.iconVisual).toBeUndefined();
  });

  it("the placed drawings are self-contained and name no other cooking method", () => {
    const dir = path.resolve(COMPONENTS, "placedVisuals");
    for (const file of sourceFiles(dir)) {
      const text = fs.readFileSync(file, "utf8");
      const name = path.relative(COMPONENTS, file);
      expect(/\bfry\b|\bfried\b|steam|sear|\/logic\/|\/state\//i.test(text), `${name} must not mention or import another cooking method / state`).toBe(false);
      // Only the files that draw an <svg> carry its attributes (ParmigianoSprinkle only chooses the layout and hands it to ParmigianoShavings).
      if (/\.tsx$/.test(file) && text.includes("<svg")) {
        expect(/<svg[^>]*\sid=|url\(#|<defs|linearGradient|radialGradient/.test(text), `${name}: no id / gradient / defs / url references`).toBe(false);
        expect(text).toContain('aria-hidden="true"');
        expect(text).toContain('viewBox="0 0 64 64"');
      }
    }
  });
});
