# Teto Pizza Game — Phase 4 UI Review P6 Sauce Gauge Result

**Issue:** #885「ピザ表示エリア右端に細い赤い縦線が見える」  
**Design authority:** `docs/design/TETO_PHASE4_UI-REVIEW_INVENTORY-AND-SCOPE_2026-11-28.md` §5.4 P6 / Q14  
**Type:** UI presentation and placement only  
**Base SHA:** `35eac357b19c4a2eb2df4b0cab391177ded94797` (`main`)  
**Branch:** `codex/p6-sauce-gauge`  
**Draft PR:** this PR (number and CI links are recorded in the PR body)

## 1. Result

The existing remaining-sauce meter is no longer presented as a 14×96px red bar attached to
the screen edge. Once a sauce is selected, it is now a 22×104px labelled meter beside the
pizza, with a light neutral track, quarter marks, a firm outline, and an intentional viewport
margin. Before a sauce is selected, no meter is rendered.

The existing non-numeric policy is preserved: the remaining percentage is exposed through the
meter's accessibility attributes, but no percentage text is shown on screen.

## 2. Scope and dependency check

- Checked Issue #882 (4d-1, operation-copy consistency), open PRs, active claims, and remote
  branch names before implementation. No 4d-1 implementation or file overlap was present.
- This change is limited to the gauge component, its `PizzaStage` placement/class, CSS, and
  the tests that pin that presentation.
- #883 is intentionally excluded. No target amount, minimum coverage, or “enough sauce”
  guidance was added.
- Gameplay caps, deposit accounting, sauce colours, multi-sauce switching, scoring, recipe
  data, progression, and persistence are unchanged.

## 3. Implementation

- `SauceRemainingGauge` now renders a visible vertical `ソース` label around the existing
  accessible meter.
- The meter track is 22×104px, light and outlined, with visible quarter marks. Sauce fill still
  uses the selected sauce colour; the old red fallback was replaced with a neutral fallback.
- `PizzaStage` renders the meter only when the SAUCE step is interactive **and a sauce is
  selected**. The selected state receives a scoped stage modifier that keeps the pizza and
  meter visually separate; other steps and result presentation are untouched.
- The meter remains outside the dough hit target and keeps `pointer-events: none`.

## 4. Automated verification

### Focused unit / component

- `SauceRemainingGauge.test.tsx`
- `PizzaStage.sauceGauge.test.tsx`
- `PizzaStage.sauceRender.golden.test.tsx`

Result: **33/33 PASS**. The single-source sauce golden was deliberately refreshed only for the
two interactive SAUCE scenarios whose surrounding gauge markup changed; heatmap/canvas counts
and props remain pinned.

### Browser E2E

`e2e/sauce-gauge-489.spec.ts` now pins, without skip or relaxation:

- 22×104px geometry, at least 8px dough gap and viewport-edge margin;
- visible `ソース` label and light track;
- no meter in the reachable unselected Menu Development state;
- selected sauce colour and existing drain/cap/multi-sauce behaviour;
- absence after leaving SAUCE;
- the same presentation in ordinary Order, Menu Development, Special Order, and Lunch Rush.

Chromium 390×844 and 360×800: **PASS**.  
Local WebKit launch: unavailable because this execution host lacks the required GTK/WebKit
shared libraries; the browser binary itself installed successfully. The PR's required WebKit
CI jobs are the authority for that engine.

### Repository checks

- `npm run lint`: PASS (pre-existing warnings only)
- `npm run build`: PASS
- `npm test`: recorded after the final full-suite run in the PR checks/result update

## 5. Before / after screenshots (390×844)

| State | Before | After |
|---|---|---|
| SAUCE / unselected | [`before/390x844-unselected.png`](screenshots/phase4-ui-p6-sauce-gauge/before/390x844-unselected.png) | [`after/390x844-unselected.png`](screenshots/phase4-ui-p6-sauce-gauge/after/390x844-unselected.png) |
| SAUCE / selected | [`before/390x844-selected.png`](screenshots/phase4-ui-p6-sauce-gauge/before/390x844-selected.png) | [`after/390x844-selected.png`](screenshots/phase4-ui-p6-sauce-gauge/after/390x844-selected.png) |

The before images were captured from the exact base SHA in a detached worktree. The after
images were captured from this branch. All images show the full 390×844 viewport.

## 6. Human Verification video

- **Filename:** `TETO_PHASE4_UI_P6_SAUCE-GAUGE_HV_390x844.mp4`
- **Submission:** session direct submission (not committed to the repository)
- **Viewport:** 390×844
- **Duration:** 16.24 seconds
- **File size:** 187,469 bytes
- **Codec:** H.264, yuv420p, 25fps
- **Sequence:** Menu Development DOUGH → SAUCE unselected (meter absent) → tomato selected
  (labelled red meter) → sauce dispensed (meter visibly drains) → pesto selected (green meter)
  → CHEESE (meter absent).

`ffprobe` confirmed the codec, 390×844 dimensions, duration, and non-zero size. Four evenly
spaced extracted frames were visually inspected and the Playwright recording scenario asserted
each state transition before closing the video.

**Video Verification: PASS**

## 7. Preview / Owner verification

No shared Preview deployment was changed from this branch. Per the session and HV policies,
MUSE performs the final Preview verification and the Owner gives the formal Human Feel verdict.
This PR remains Draft and must not be merged until that approval.

