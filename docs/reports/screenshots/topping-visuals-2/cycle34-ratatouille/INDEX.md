# Topping Visuals 2.0 Cycle 34: ラタトゥイユピザ (`ratatouille-pizza`) — Before / After

Issue #824. Next recipe in `MENU_CATALOG` order after Cycle 33 (`pesto-vegetariana`, PR #1169), skipping Cycle 29 (`puttanesca-pizza`, PR #1162, held by another session). Recipe: tomato sauce ×1, eggplant ×2, zucchini ×2, bell-pepper ×2, oregano ×1.

| Ingredient | Verdict | Why |
| --- | --- | --- |
| `eggplant` ×2 | real problem → fixed | PR-P0 `EggplantGlyph`: every piece is the identical stamp (no rotation), the skin ring is about 22% of the slice radius with a heavy dark outline (reads as a 7 mm rind on a 6 cm slice), the bake only darkens it with the generic filter, and the reference dialog draws it at the default glyph size (about 6% of the dough, against 30% on the pizza). Cycle 33 judged it a pass next to pesto; on this all-vegetable pie it is the one piece that still looks like an icon. |
| `zucchini` ×2, `bell-pepper` ×2 | PASS, unchanged | Cycle 33 drawings. |
| `oregano` ×1 | PASS, unchanged | Cycle 31 drawing. |
| `tomato-sauce` | PASS, unchanged | Sauce coat is fine. |

## How these were taken

WebKit (Playwright projects `webkit-390x844` / `webkit-360x800`) on GitHub Actions, following `e2e/topping-visuals-ratatouille.spec.ts`: open the reference dialog, paint the sauce, place the eggplant, zucchini, bell pepper and oregano at the reference slots, bake into the 60–76 window and open RESULT. Local browsers can't be downloaded in this environment, so the spec ran via `workflow_dispatch` of `e2e-webkit.yml` on two temporary branches that print the PNGs into the job log:

- **before**: `claude/cycle34-before-capture`, main at `b78f49f` (Cycle 33 merged) with the spec's checks made soft.
- **after**: `claude/cycle34-after-capture`, this cycle's branch; the spec passed at both sizes.

| Screen | 390×844 | 360×800 |
| --- | --- | --- |
| reference (見本ダイアログ) | `before-390x844-reference.png` / `after-390x844-reference.png` | `before-360x800-reference.png` / `after-360x800-reference.png` |
| select (トレイ) | `before-390x844-select.png` / `after-390x844-select.png` | `before-360x800-select.png` / `after-360x800-select.png` |
| placed (具材を置いた直後、生) | `before-390x844-placed.png` / `after-390x844-placed.png` | `before-360x800-placed.png` / `after-360x800-placed.png` |
| result (焼き上がり) | `before-390x844-result.png` / `after-390x844-result.png` | `before-360x800-result.png` / `after-360x800-result.png` |

`comparison-board-before-after.png`: 390×844 placed and result, before and after side by side.

## What changed on screen

- Eggplant: each piece is two overlapping rounds (the front one 20% of the dough, about 6 cm on a 30 cm pizza; the back one a little smaller): a thin glossy purple-black skin about 3% of the radius, cream flesh with a faint darker seed zone, 26 small oval seeds and a few curved veins. The pile is 30% of the dough, in the reference dialog as well as on the pizza. Rotation is dispersed over ±180°, so the two pieces no longer look stamped.
- Bake (`data-eggplant-bake-state` raw → warming → roasted → charred, same thresholds as other placed drawings): the flesh goes glassy and gains an oil sheen, then the rim browns with caramel spots and the skin wrinkles, then the edges char; the rounds shrink slightly.
- Unchanged: the tray chip (🍆 emoji for ナス), Shop, Dex, zucchini, bell pepper, oregano, sauce. `EggplantGlyph` and its palette are left as they were; the new drawing lives in `src/components/placedVisuals/`. Same play scores 89 before and after with an identical breakdown; no horizontal overflow at either width.
- Every other recipe that uses eggplant picks up the same drawing (the drawings are per ingredient, as in earlier cycles).

References: no photograph was downloaded this cycle (`SOURCES.md` is not edited because the Cycle 29 PR #1162 is changing it). The proportions follow an ordinary eggplant cut into rounds about 6 cm across and 8 mm thick, with a skin well under 2 mm; these sizes are drawing assumptions, not measured from a source image.
