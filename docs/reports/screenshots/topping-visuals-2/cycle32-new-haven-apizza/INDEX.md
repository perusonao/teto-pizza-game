# Topping Visuals 2.0 Cycle 32: ニューヘイブンアピッツァ (`new-haven-apizza`) — Before / After

Issue #824. Target ingredients: `clam` (×3) and `garlic` (×2), as recipe-specific preparations for this recipe only. Verification only: `parmigiano` (×2, #825 sprinkle). `olive-oil` is a sauce.

## How these were taken

WebKit (Playwright projects `webkit-390x844` / `webkit-360x800`) on GitHub Actions, following `e2e/topping-visuals-new-haven-apizza.spec.ts`: open the reference dialog, paint the olive oil, place the parmigiano, clams and garlic at the reference slots, bake into the 52–92 window and open RESULT.

- **before**: main at `8fe461e` (clams drawn as Cycle 30 half shells, garlic as Cycle 23 slices), run 48965570245 from a temporary capture branch with the same spec in soft-assert mode.
- **after**: this cycle's drawings (commit `394ecea`), run 48966845992 from a temporary capture branch. The spec passed on both WebKit sizes.

| Screen | 390×844 | 360×800 |
| --- | --- | --- |
| reference (見本ダイアログ) | `before-390x844-reference.png` / `after-390x844-reference.png` | `before-360x800-reference.png` / `after-360x800-reference.png` |
| select (トレイ) | `before-390x844-select.png` / `after-390x844-select.png` | `before-360x800-select.png` / `after-360x800-select.png` |
| placed (具材を置いた直後、生) | `before-390x844-placed.png` / `after-390x844-placed.png` | `before-360x800-placed.png` / `after-360x800-placed.png` |
| result (焼き上がり) | `before-390x844-result.png` / `after-390x844-result.png` | `before-360x800-result.png` / `after-360x800-result.png` |

`comparison-board-before-after.png`: 390×844 placed and result, before and after side by side.

## What changed on screen

- Before: every clam piece was the Cycle 30 pair of half shells and every garlic piece was the Cycle 23 slices, the same as on ヴォンゴレ and the other recipes.
- After (new-haven-apizza only): each clam piece is a small cluster of shucked clam meats in the same 28% glyph (three whole meats about 8–10% of the dough diameter, close to a 2.5–3 cm littleneck meat on a 30 cm pie, plus two small chopped bits), with the mantle, a wavy lip, the pink-orange foot and two adductor marks. Raw meats look moist and slightly translucent; baked meats shrink a little, turn opaque and the foot turns orange (`data-clam-state` raw → cooked, charred adds singe).
- Each garlic piece is a 23% pinch of 22 minced bits (about 3–6 mm on a 30 cm pie) in three cream tones. It goes from raw ivory to toasted gold after the bake (`data-garlic-bake-state`).
- Other recipes (ヴォンゴレ, グランマ, ...) keep the half-shell clams and garlic slices. The tray chips (あさり / にんにく), parmigiano and olive oil look the same before and after.
- No horizontal overflow at either size. Score on the same play is identical before and after (89).

Real references (text-only): MasterClass "New Haven-style white clam pizza" and the Frank Pepe white clam pie recipe on VICE — freshly shucked littleneck clams with the shells removed (chopped when large), minced or chopped garlic, grated cheese, olive oil, no tomato sauce. `SOURCES.md` is not edited in this cycle because the Cycle 29 PR (#1162) is changing it; the references are recorded here and in the PR.
