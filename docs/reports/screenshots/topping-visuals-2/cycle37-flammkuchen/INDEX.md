# Topping Visuals 2.0 Cycle 37: タルトフランベ (`flammkuchen`) — Before / After

Issue #824. Target ingredient: `bacon` (×3), as a recipe-specific preparation for this recipe only (smoked bacon lardons). Verification only: `onion` (×3, Cycle 9 slices). `fromage-blanc-sauce` is a painted sauce.

## How these were taken

WebKit (Playwright projects `webkit-390x844` / `webkit-360x800`) on GitHub Actions, following `e2e/topping-visuals-flammkuchen.spec.ts`: open the reference dialog, paint the fromage-blanc sauce, place the onion and bacon at the reference slots, bake into the 48–88 window and open RESULT.

- **before**: main at `c5e2b67` (bacon drawn as the Cycle 4 / 17 wavy strips), run 49062412005 from a temporary capture branch (`claude/cycle37-before-capture`) with the same flow and no assertions.
- **after**: this cycle's drawing (commit `c124fff`), run 49063373336 from a temporary capture branch (`claude/cycle37-after-capture`). The spec passed on both WebKit sizes.

| Screen | 390×844 | 360×800 |
| --- | --- | --- |
| reference (見本ダイアログ) | `before-390x844-reference.png` / `after-390x844-reference.png` | `before-360x800-reference.png` / `after-360x800-reference.png` |
| select (トレイ) | `before-390x844-select.png` / `after-390x844-select.png` | `before-360x800-select.png` / `after-360x800-select.png` |
| placed (具材を置いた直後、生) | `before-390x844-placed.png` / `after-390x844-placed.png` | `before-360x800-placed.png` / `after-360x800-placed.png` |
| result (焼き上がり) | `before-390x844-result.png` / `after-390x844-result.png` | `before-360x800-result.png` / `after-360x800-result.png` |

`comparison-board-before-after.png`: 390×844 placed and result, before (top) and after (bottom).

## What changed on screen

- Before: every bacon piece was the two long wavy tanzaku strips (each about 5 cm on a 30 cm pizza), the same as on ブレックファストピザ and ミートラバーズ.
- After (flammkuchen only): each bacon piece is a loose scatter of seven smoked bacon lardons in the same 27% glyph (each about 1.8–2.5 cm long and 6–7.5 mm thick on a 30 cm pizza), every baton showing a rosy lean band and a creamy fat band along its length over a darker cut side, a thin fat streak and faint grain. 180° rotation dispersion as before (`--bacon-rotation`).
- Bake (`data-bacon-bake-state`, same thresholds as the strips): raw pink and white → glossy (warming) → mahogany lean, translucent golden fat, browned crisp edges and a little rendered fat on the sauce (roasted, the JUST bake) → dark (charred). The batons shrink a little as the fat renders.
- Other recipes keep the bacon strips. The tray chip (ベーコン), the onion slices and the sauce look the same before and after.
- No horizontal overflow at either size. Score on the same play is identical before and after (88).
- The result card's 4th label (レイアウト) is truncated at 390×844 in both shots; that is the known issue #1172 (PR #1173), not this cycle.

Real references (text-only): The Kitchn "Flammekueche (Tarte Flambée)" (bacon cut into lardons about 1/4 inch thick, onion in paper-thin slivers, both raw on the cream, fat renders in the oven); Saveur "Alsatian Bacon and Onion Tart" (smoked bacon finely chopped, onion thinly sliced). `SOURCES.md` is not edited in this cycle because the Cycle 29 PR (#1162) is changing it; the references are recorded here and in the PR.
