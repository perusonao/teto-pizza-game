# PR-P0-Egg screenshots (Issue #824) — bismarck, Chromium, DPR 2

Before = main `2751aa5d` (PR #874 merged). After = this branch. Same steps: tomato sauce → mozzarella ×3 (27/32, 73/32, 50/82 %) → egg ×1 at the centre → bake to the target window → 3 cut lines → RESULT.

| File | What |
|---|---|
| `{before,after}_bismarck_{390x844,360x800}_1-tray.png` | TOPPING step before placing the egg (tray chip 🥚 — selection, unchanged) |
| `{before,after}_bismarck_{390x844,360x800}_2-placed.png` | right after placing the egg |
| `{before,after}_bismarck_{390x844,360x800}_3-result-baked.png` | RESULT (bake: just) |
| `{before,after}_bismarck_{390x844,360x800}_4-reference-popover.png` | Reference popover (selection surface — unchanged; PR-R1 scope) |
| `board_{390x844,360x800}_before-vs-after.png` | placed + RESULT, before vs after side by side |
| `closeup_390x844_before-vs-after.png` | the egg magnified (placed 3×, RESULT 4.2×) |

Invariance (pixel diff before vs after): Reference popover 0 px at both viewports; the tray dock area (bottom of the screen) 0 px at both viewports. The only differences in `1-tray` are inside the mozzarella pieces on the pizza (landing-animation timing between runs), not the egg or the tray.
