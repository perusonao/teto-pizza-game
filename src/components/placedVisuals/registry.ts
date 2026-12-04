import { createElement, type ComponentType, type ReactElement } from "react";
import { EggplantGlyph } from "../eggplantGlyph/EggplantGlyph";
import { EggSunnySideUp } from "./EggSunnySideUp";
import { MushroomSlices } from "./MushroomSlices";
import { ParmigianoShavings } from "./ParmigianoShavings";

/**
 * Topping Visuals 2.0 (Issue #824): the PLACED-only drawings, looked up by ingredient id. This is a separate registry on purpose (Owner D1): it
 * leaves `Ingredient`, `ingredients.ts` and the selection glyphs (`IngredientGlyph`) untouched, so the tray chip, drag preview, inventory, Dex
 * thumbnail and Reference keep their current look. Only IngredientPieceVisual with `surface="placed"` reads it.
 *
 * A registry entry is independent of the catalogue visual keys used by cooking-method eligibility.
 * PR-P0-Egg (audit §3) adds egg: one sunny-side-up egg instead of the shell-on 🥚 emoji.
 * Funghi (PR #1000) adds mushroom: sliced champignons instead of the red polka-dot 🍄 emoji.
 */
const PLACED_VISUALS: ReadonlyMap<string, ComponentType> = new Map<string, ComponentType>([
  ["parmigiano", ParmigianoShavings],
  ["eggplant", EggplantGlyph],
  ["egg", EggSunnySideUp],
  ["mushroom", MushroomSlices],
]);

/** The placed drawing for an ingredient id as an element, or `null` when none is registered (the caller then draws its usual representation). */
export function renderPlacedVisual(ingredientId: string): ReactElement | null {
  const Visual = PLACED_VISUALS.get(ingredientId);
  return Visual ? createElement(Visual) : null;
}

export function placedVisualIds(): readonly string[] {
  return [...PLACED_VISUALS.keys()];
}
