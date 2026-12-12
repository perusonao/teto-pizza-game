# RESULT: show the Scoring 3.0 CUT deduction in the 内訳

Display-only fix. Scoring logic (`withCutDeductionV3`, `computeCutDeductionV3`, weights, caps, ★ thresholds) is unchanged.

## Reproduction (measured on `main` dbf8c36)

- Condition: any order / practice round scored by Scoring 3.0 whose CUT is confirmed with a deduction > 0 (uneven / off-centre / wrong-count cut). A clean cut (0 pt) does not show the problem.
- Real game, 390×844, Margherita, three off-centre cuts: 内訳 rows 生地 15 + ソース量 9.5 + 個数 20 + レイアウト 12.1 + 焼き 20 = **76.6**, headline **72点**, and the CUT section said 「※総合スコアとは別の評価です」.
- Unit-level: base 92, CUT deduction 6 -> rows sum to 92, headline 86, no deduction row.
- Cause: `ResultScoringV3.axisPoints` are the pre-CUT axes (they sum to `baseScore`), while `score.total` is the CUT-deducted total. `scoringV3Bars` never listed `ScoringV3Result.cut`, and the CUT note / the `ResultPanel` CUT summary were hard-coded to the Scoring 2.0 wording.

## Change

- `resultBreakdownSections.ts`: `ResultScoringV3` also reads `cut`; when `cut.applied`, `scoringV3Bars` appends a 「カット減点」 row (`deduction: true`, `−N`, 0 for a clean cut); the CUT section note becomes 「※カットの出来で総合から N 点引かれています」 (or the clean-cut wording). Not applied (Scoring 2.0 rounds, not cut) keeps the old rows and note.
- `ScoreBreakdownPanel` renders the deduction row (red fill, `−N`); `ResultPanel`'s CUT summary uses the same note.

## Layout budget (found by CI, fixed)

The first version added the sixth row at the default 5px row gap and measured **182px** against the `<= 172px` always-visible-panel contract (`e2e/issue-956-pr4-order-result.spec.ts`, WebKit shards 3/4 and 4/4 failed on it; the same CI run also failed `result-1screen-2.0` Scenario C on the old 「別の評価」 note). These were deterministic, not the #394 intermittent signature, so no re-run was made. Fix: when a deduction row is present the panel tightens its row gap (2px) and the deduction row's min-height (14px); measured 162-167px (<= 172, kept). The two e2e specs were updated only where they encode the intentionally changed display (sixth row / note wording); the 172px and one-screen limits are unchanged.

## Tests

- `resultBreakdownSections.v3.test.ts`: real `withCutDeductionV3` output -> rows (axes minus deduction) equal the headline total; clean cut; not-cut / v2 unchanged; display cap pinned to `CUT_DEDUCTION_CAP`.
- `ResultPanel.test.tsx`: on-screen row and modal notes.
- Full suite 14456 passed.

## Screenshots (390×844, `docs/reports/screenshots/result-cut-deduction-breakdown/`)

`before-result.png` / `before-details.png` (main), `after-result.png` / `after-details.png` (this PR).

## Human Verification Videos

| Video | Viewport | Duration | Size | Verification |
|---|---|---|---|---|
| result-cut-deduction-after.mp4 (delivered directly in the session, not committed) | 390×844 | ~24 s | 457 KB, H.264 | RESULT after a CUT with a deduction -> 内訳 shows 「カット減点 −5」 -> 「くわしく」 modal's CUT note |

Video Verification: PASS (recorded with Chromium; iPhone Safari HV is left to the Owner).
