# Topping Visuals 2.0 Cycle 30: ヴォンゴレピザ (`vongole`) — Before / After

Issue #824. Target ingredients: `clam` (×3) and `parsley` (×2). Verification only: `garlic` (×2, Cycle 23 placed slices). `olive-oil` is a sauce.

## How these were taken

WebKit (Playwright projects `webkit-390x844` / `webkit-360x800`) on GitHub Actions, following `e2e/topping-visuals-vongole.spec.ts`: open the reference dialog, paint the olive oil, place every piece at the `VONGOLE_REFERENCE` slots, bake into the 52–92 window and open RESULT.

- **before**: main at `01970f0` (clam drawn with the selection ClamValve icon, parsley as the ☘️ emoji), run from a temporary capture branch with the same spec in soft-assert mode.
- **after**: this cycle's branch (commit `7155429`). The spec passed on both WebKit sizes.

| Screen | 390×844 | 360×800 |
| --- | --- | --- |
| reference (見本ダイアログ) | `before-390x844-reference.png` / `after-390x844-reference.png` | `before-360x800-reference.png` / `after-360x800-reference.png` |
| select (トレイ) | `before-390x844-select.png` / `after-390x844-select.png` | `before-360x800-select.png` / `after-360x800-select.png` |
| placed (具材を置いた直後、生) | `before-390x844-placed.png` / `after-390x844-placed.png` | `before-360x800-placed.png` / `after-360x800-placed.png` |
| result (焼き上がり) | `before-390x844-result.png` / `after-390x844-result.png` | `before-360x800-result.png` / `after-360x800-result.png` |

`comparison-board-before-after.png`: 390×844 placed and result, before and after side by side.

## What changed on screen

- Before: each clam was a small closed shell icon (about 11% of the dough), and parsley was a single ☘️ emoji per piece.
- After: each clam piece is two opened half shells in a 28% glyph (one shell ≈ 13% of the dough diameter, close to a 4 cm Manila clam on a 30 cm pizza), with a hinge, mottled rim, pale nacre with a purple stain and the clam meat inside. The meat shrinks slightly and turns opaque after the bake (`data-clam-state` raw → cooked).
- Each parsley piece is a 34% scatter of 26 chopped leaf bits, chunks, flecks and stems in four greens. It stays green when cooked; only charred adds a toasted edge.
- The tray chips (あさり / パセリ / にんにく) and the garlic slices look the same before and after.
- No horizontal overflow at either size. Score on the same play is identical before and after (86).

Real references: text-only this cycle, see `docs/reports/topping-visuals-2/real-refs/SOURCES.md` (Cycle 30).
