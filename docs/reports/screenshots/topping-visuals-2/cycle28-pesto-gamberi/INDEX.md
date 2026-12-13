# Topping Visuals 2.0 Cycle 28: ペストガンベリピザ (`pesto-gamberi`) — Before / After

Issue #824. Target ingredient: `shrimp` (×3). Verification only: `fresh-tomato` (Cycle 24, 29%) and `garlic` (23%). `pesto` is a sauce.

## How these were taken

WebKit (Playwright projects `webkit-390x844` / `webkit-360x800`) on GitHub Actions, following `e2e/topping-visuals-pesto-gamberi.spec.ts`: open the reference dialog, paint pesto, place every piece at the `PESTO_GAMBERI_REFERENCE` slots, bake into the 40–80 window and open RESULT.

- **before**: main at `95bdf21` (shrimp drawn with the selection ShrimpCurl icon), run from a temporary capture branch with the same spec in soft-assert mode.
- **after**: this cycle's branch (commit `2ecc3a2`). The spec passed on both WebKit sizes.

| Screen | 390×844 | 360×800 |
| --- | --- | --- |
| reference (見本ダイアログ) | `before-390x844-reference.png` / `after-390x844-reference.png` | `before-360x800-reference.png` / `after-360x800-reference.png` |
| select (トレイ、エビ選択前) | `before-390x844-select.png` / `after-390x844-select.png` | `before-360x800-select.png` / `after-360x800-select.png` |
| placed (具材を置いた直後、生) | `before-390x844-placed.png` / `after-390x844-placed.png` | `before-360x800-placed.png` / `after-360x800-placed.png` |
| result (焼き上がり) | `before-390x844-result.png` / `after-390x844-result.png` | `before-360x800-result.png` / `after-360x800-result.png` |

`comparison-board-before-after.png`: 390×844 placed and result, before and after side by side.

## What changed on screen

- Before: each shrimp was a small pink comma, about the size of a garlic slice and far smaller than the tomato slices.
- After: each shrimp piece is two peeled, tail-on, lengthwise-halved curls in a 30% glyph (one curl ≈ 17% of the dough diameter), close to the 29% fresh-tomato slices. Placed shrimp start raw grey-pink with a darker tail and turn orange-pink and opaque after the bake (`data-shrimp-state` raw → cooked).
- The tray chip, the tomato slices and the garlic slices look the same before and after.
- No horizontal overflow at either size. Score on the same play is identical before and after (89).

Real references: text-only this cycle, see `docs/reports/topping-visuals-2/real-refs/SOURCES.md` (Cycle 28).
