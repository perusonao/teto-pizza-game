export const EGG_GLYPH_DIAMETER_RATIO = 0.34;

export function usesBoiledEggSlices(recipeId?: string): boolean {
  return recipeId === "pizza-portuguesa";
}
