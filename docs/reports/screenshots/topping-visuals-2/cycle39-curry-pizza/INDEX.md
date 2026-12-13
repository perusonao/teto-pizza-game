# Topping Visuals 2.0 Cycle 39: カレーピザ (`curry-pizza-japan`) — Before / After

Issue #824. Target ingredient: `chicken` (×3). Verification only: `onion` (×3, Cycle 9 slices), `mozzarella` (cheese pool), `curry-ketchup` (painted sauce).

## How these were taken

WebKit (Playwright projects `webkit-390x844` / `webkit-360x800`) on GitHub Actions, following `e2e/topping-visuals-curry-pizza.spec.ts`: open the reference dialog, paint the curry-ketchup, place the mozzarella, chicken and onion at the reference slots, bake into the 58–78 window and open RESULT.

- **before**: this branch at `00cae3ff` (no drawing change; a no-assertion copy of the same flow), run 49076879183.
- **after**: this cycle's drawing, run 49077333119 (commit `23062ba7`). The spec passed on both WebKit sizes.
- The temporary capture workflow / spec were removed again before the PR; the diff against `main` has no workflow change.

| Screen | 390×844 | 360×800 |
| --- | --- | --- |
| reference (見本ダイアログ) | `before-390x844-reference.png` / `after-390x844-reference.png` | `before-360x800-reference.png` / `after-360x800-reference.png` |
| select (トレイ) | `before-390x844-select.png` / `after-390x844-select.png` | `before-360x800-select.png` / `after-360x800-select.png` |
| placed (具材を置いた直後、生) | `before-390x844-placed.png` / `after-390x844-placed.png` | `before-360x800-placed.png` / `after-360x800-placed.png` |
| result (焼き上がり) | `before-390x844-result.png` / `after-390x844-result.png` | `before-360x800-result.png` / `after-360x800-result.png` |

`comparison-board-before-after.png`: 390×844 placed and result, before (top) and after (bottom).

## What changed on screen

- Before: each chicken piece was the bone-in drumstick emoji (🍗) at a small fixed size, the same after baking.
- After: each chicken piece is a loose handful of three boneless cut pieces (about 2.4–3.4 cm across on a 30 cm pizza), paler cut top with faint grain lines, a darker side, a small wet highlight. 30% of the dough, 180° rotation dispersion (`--chicken-rotation`).
- Bake (`data-chicken-bake-state`): pink-beige → cream-white → golden-brown with browned edges and roast patches (the JUST bake) → dark charred crust; the pieces shrink a little.
- The tray chip (チキン 🍗), the onion slices and the sauce look the same before and after. The reference dialog uses the same drawing at the same ratio.
- No horizontal overflow at either size. Score on the same play is identical before and after (89; dough 15/15, sauce 14.8/25, count 20/20, layout 19.1/20, bake 20/20).
- Note: the same chicken drawing now appears on every recipe that uses chicken (e.g. ペストポッロ, Cycle 27's unfinished item).

Dimensions are drawing-side assumptions (one viewBox unit ≈ 1.4 mm), not measured from a photo.
