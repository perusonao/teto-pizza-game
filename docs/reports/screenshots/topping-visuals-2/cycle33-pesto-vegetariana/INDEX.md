# Topping Visuals 2.0 Cycle 33: ペストベジタリアーナピザ (`pesto-vegetariana`) — Before / After

Issue #824. Next recipe in `MENU_CATALOG` order after Cycle 32 (`new-haven-apizza`), skipping Cycle 29 (`puttanesca-pizza`, PR #1162, held by another session). Recipe: pesto ×1, mozzarella ×2, eggplant ×2, zucchini ×2, bell-pepper ×2.

| Ingredient | Verdict | Why |
| --- | --- | --- |
| `zucchini` ×2 | real problem → fixed | Drawn as the whole-cucumber emoji 🥒 at the default glyph size: about 3% of the dough, reads as a small pickle. |
| `bell-pepper` ×2 | real problem → fixed | Drawn as the selection icon (one small stemmed red quarter), about 3% of the dough, lost on the pesto. |
| `eggplant` ×2 | PASS, unchanged | PR-P0 round purple slices with pale flesh and seeds; clear against the pesto. |
| `mozzarella` ×2, `pesto` | PASS, unchanged | Melt pools and the basil-green sauce coat are fine. |

## How these were taken

Chromium (Playwright projects `iphone-390x844` / `iphone-360x800`, local) following `e2e/topping-visuals-pesto-vegetariana.spec.ts`: open the reference dialog, paint the pesto, place the mozzarella, eggplant, zucchini and bell pepper at the reference slots, bake into the 42–78 window and open RESULT.

- **before**: main at `dbf8c36` (Cycle 32 merged), same flow without the new drawings.
- **after**: this cycle's drawings.

| Screen | 390×844 | 360×800 |
| --- | --- | --- |
| reference (見本ダイアログ) | `before-390x844-reference.png` / `after-390x844-reference.png` | `before-360x800-reference.png` / `after-360x800-reference.png` |
| select (トレイ) | `before-390x844-select.png` / `after-390x844-select.png` | `before-360x800-select.png` / `after-360x800-select.png` |
| placed (具材を置いた直後、生) | `before-390x844-placed.png` / `after-390x844-placed.png` | `before-360x800-placed.png` / `after-360x800-placed.png` |
| result (焼き上がり) | `before-390x844-result.png` / `after-390x844-result.png` | `before-360x800-result.png` / `after-360x800-result.png` |

`comparison-board-before-after.png`: 390×844 placed and result, before and after side by side.

## What changed on screen

- Zucchini: each piece is a shingle of three thin coins (two nearly round, one cut on the slant into an oval), each about 3.7–4 cm across on a 30 cm pizza: a dark-green skin ring, pale cream-green flesh, a faint seed ring (three placental lines, eight seeds) and a soft gloss. The pile is 30% of the dough (`data-zucchini-bake-state` raw → warming → roasted → charred: glassy yellower flesh, browned rim, golden-brown spots, blackened edges). Rotation is dispersed over ±180°.
- Bell pepper: each piece is a pile of four curved red strips, each about 4.5 × 1.4 cm: glossy red skin outside, a pale orange cut-flesh edge inside, no stem. 30% of the dough; the bake deepens the red, fades the gloss, adds blisters and chars the tips (`data-bell-pepper-bake-state`). Rotation dispersed over ±180°. Keeps `data-ingredient-visual="bell-pepper-quarter"` so stage lookups by catalogue key still find it.
- Unchanged: tray chips (🥒 emoji for ズッキーニ, the `bell-pepper-quarter` icon for パプリカ), Shop, Dex, eggplant, mozzarella, pesto. Same play scores 88 before and after; no horizontal overflow at either width.
- Other recipes that use zucchini (ラタトゥイユピザ) or bell pepper pick up the same drawings (the drawings are per ingredient, as in earlier cycles).

References: no photograph was downloaded this cycle (`SOURCES.md` is not edited because the Cycle 29 PR #1162 is changing it). The proportions follow ordinary sliced zucchini (a 4–5 cm coin, about 5 mm thick, seed ring in the middle) and red bell pepper cut into strips about 1 cm wide and 4–6 cm long on a 30 cm pie; these sizes are drawing assumptions, not measured from a source image.
