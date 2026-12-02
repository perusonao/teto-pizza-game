/**
 * Phase 4 UI P7 (Owner 2026-11-30): description-only alias table for ingredients whose names appear in alternate
 * spellings or phrasings inside recipe descriptions (e.g. 「卵」 for 「たまご」).
 *
 * Lives beside, not inside, `src/data/ingredients.ts` (the same side-table pattern as `./ingredientSearchAliases.ts`
 * and `./ingredientTaxonomy.ts`), so `INGREDIENTS` keeps its canonical golden prefix digest (`lateCatalog.offGolden.test.ts`)
 * and landed train contracts (`src/trainKit/trainContract.test.ts`) untouched.
 */
export const INGREDIENT_DESCRIPTION_ALIASES: Readonly<Record<string, readonly string[]>> = Object.freeze({
  egg: Object.freeze(["卵"]),
  onion: Object.freeze(["玉ねぎ"]),
  "fresh-tomato": Object.freeze(["フレッシュトマト"]),
  "black-olive": Object.freeze(["オリーブ"]),
  shrimp: Object.freeze(["えび"]),
  "spicy-salami": Object.freeze(["サラミ"]),
  "paprika-powder": Object.freeze(["パプリカ"]),
});

/** Alternate description spellings of one ingredient id (empty when it has none). */
export function descriptionAliasesFor(ingredientId: string): readonly string[] {
  return INGREDIENT_DESCRIPTION_ALIASES[ingredientId] ?? [];
}
