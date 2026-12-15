# Teto Pizza Game — Project Handoff / Roadmap SSOT

Updated: 2026-09-18 (**Sauce Free Boundary MERGED via PR #66**, merge commit
`cf6d414` on `main` — see `docs/reports/TETO_SAUCE-FREE-BOUNDARY_Fresh-Audit.md` and
`docs/reports/TETO_SAUCE-FREE-BOUNDARY_Result.md`: sauce painting can now visibly exceed the
ideal target area (`SAUCE_TARGET_RADIUS`, unchanged) onto the dough/crust, following the
player's actual current dough silhouette (Issue #33 D3A's 8-point `doughShape`) instead of a
fixed `DOUGH_RADIUS` circle. The Fresh Audit found the old "can't paint outside the ideal area"
limit was render-only — `sauceDeposits`/`computeSauceMetrics` already carried unclamped overflow
as continuous, conserved data (`overflowAmount`/`edgeAmount` were already first-class quantities)
— and that the same fixed circle had never once read D3A's actual dough shape at all, so sauce
rendering never followed a player's own hand-stretched or hand-shrunk dough either. New pure
functions (`isInsideDoughShape`/`doughShapeRadiusAtAngle` in `doughShape.ts`,
`isCellInsideDoughShape`/`insideDoughShapeFraction` in `sauceField.ts`) are wired only into
`PizzaStage`'s heatmap render effect via a new optional `isCellVisible` parameter on
`sauceFieldToRgbaPixels` (defaults to the old fixed-circle test, byte-identical for every other
caller) — `computeSauceMetrics`/`scoreSauceComponentV2`/`evaluateSauceForPlayer` are untouched,
so Scoring 2.0 authority, weights, and every reference fixture are unaffected (confirmed by the
full existing regression suite, including the targeted Scoring 2.0/Pitz/economy/reducer suite,
389 tests, passing unmodified). Tomato/pesto/olive oil share the one dispense/heatmap code path
unchanged, so parity is structural. 1146/1146 tests pass (14 new), typecheck/lint/build clean,
dedicated Preview deploy + 390×844 Review Playthrough done (Margherita/tomato dough+sauce
overshoot → carry-through → reset → Genovese/pesto parity). **Issue #33 D3A Reversible Dough
Shaping is MERGED via PR #65**, merge commit `ceaa78a340362d06a18700251afae9c969df96c9` on
`main` — see `docs/reports/TETO_ISSUE-33_D3A_REVERSIBLE-DOUGH_Result.md`: the DOUGH gesture is now
bidirectional (stretch **and** shrink), using the same touch-position-as-desired-radius model,
by removing the D1/D2-era monotonic-only floor from `applyStretchPoint`. A new
`DOUGH_SHAPE_TECHNICAL_MAX_RADIUS` (58) is decoupled from the ideal/reference `DOUGH_RADIUS`
(48, unchanged), so a player can now stretch visibly past the guide ring instead of being
hard-clamped at it; `DOUGH_SHAPE_MIN_RADIUS` (10) prevents shrinking to a degenerate point. No
Dough scoring, Scoring 2.0/Pitz/Recipe reference changes — out of scope per the task, deferred to
D3B. **Issue #38 Pitz Reward V1 (E-P1/E-P2) MERGED via PR #64** — see
`docs/reports/TETO_ISSUE-38_PITZ-REWARD_Result.md`: a pure
`recipeBaseReward x qualityMultiplier` reward core (`src/logic/pitzReward.ts`), `Recipe.
baseRewardPitz` (100 for all 7 recipes), FREE-only exactly-once crediting via an extended
`REGISTER_TO_DEX`, a new DISCOVERED-phase Pitz summary, no Save schema change, Lunch Rush fully
unchanged/isolated. **Scoring 2.0 A3 (A3a + A3b) is now fully COMPLETE and MERGED** — PR #62 (A3a)
and PR #63 (A3b) are both merged into `main` (re-confirmed via fresh GitHub state, not just this
doc's own prior "implementation done" language): legacy `scorePizza`/`scorePlacement` and their
private-only helpers no longer exist anywhere in the codebase (definition and production call
sites = 0), `src/logic/placement.ts`/`placement.test.ts` removed entirely, the ~13-case
`scorePizza`-dependent test surface migrated, `computeScoringV2Shadow`->`computeScoringV2`/
`ScoringV2ShadowPanel`->`ScoringV2DebugPanel`/`GameState.scoringV2Shadow`->`scoringV2Result`
renamed -- no behavior change either slice, 1072/1072 tests passed at A3b's own final commit (was
1089 pre-A3b). See `docs/reports/TETO_SCORING2-A3A_SAFE-RENAME_Result.md` and
`docs/reports/TETO_SCORING2-A3B_LEGACY-RETIREMENT_Result.md`. **Scoring 2.0 A1 Authority Cutover
MERGED** — PR #60, merge commit `12666faf55ed1e479d51572f6a8e3fcfc744cf31` on `main`, Human Review
(A2) **PASS**; `state.score` is Scoring 2.0-derived for all 7 recipes/FREE/Lunch Rush, see
`docs/reports/TETO_SCORING2-A1_AUTHORITY_Result.md`. Scoring 2.0 B1 Bake component MERGED via PR
#58; B2 Reference coverage COMPLETE 7/7 via PR #57; Issue #33 Dough D1/D2 COMPLETE / Human Feel
PASS via PR #54; **Save v2 / Inventory E0 migration MERGED via PR #56** (schemaVersion 2,
`inventory` field reserved, no gameplay change yet -- E1 InventoryState is the next Save v2 step,
independent of Issue #38).)

**2026-12-14 addendum (上級注文 1.0 — 本番で ON、Owner 決定; Draft PR pending Owner review / merge)** — `ADVANCED_ORDERS_ENABLED`（`src/state/advancedOrdersFlag.ts`）を `true` にした（常連・店の規模は 12-13 に ON 済みで、これで 3 つとも ON）。一人前（評判 40）以降、新しく引く注文の 25%・同時 1 枚で記憶注文／焼き上級が出る（数値は `advancedOrdersTuning.ts`、変更なし）。既存セーブは `advancedOrders` 未保存でも起動時に空の状態へ移行する（`flagsOnMigration.test.ts`）。期待値を直したのは「既定 OFF」を前提にしていたテスト 3 件だけ（`advancedOrdersTuning.gate.test.ts`・`advancedOrdersPreview.test.ts`・`flagsOnMigration.test.ts`）。ロールバックは定数を `false` に戻す。

**2026-12-13 addendum (常連 1.0 と店の規模 — 本番で ON、Owner 決定; Draft PR pending Owner review / merge)** — `REGULARS_ENABLED`（`src/state/regularsFlag.ts`）と `SHOP_SCALE_ENABLED`（`src/state/shopScaleFlag.ts`）を `true` にした。**上級注文（`ADVANCED_ORDERS_ENABLED`）は変更なし（OFF）。** 既存セーブ（`regulars` / `shopGrowth` / `shopSetup` 未保存）は起動時に移行する: 常連は全員 0 の空の状態、店の規模は有限スターターの初回配布（お知らせ 1 回）。確認は `src/state/flagsOnMigration.test.ts`。旧（OFF）経路を前提にしていたテストは `src/test/legacy*Off.ts` で明示的にフラグ OFF 固定にし、既定（ON）を前提にしていた文言・コメント・テスト・e2e は実態に合わせた。ロールバックは定数を `false` に戻す。注文ボードは ON×ON で在庫チップが 2 行になり本文が 11px はみ出したが、余白（gap / padding）の調整で 390×844・360×800 とも 3 枚スクロールなしに解消した（`docs/reports/screenshots/order-board-fit-regulars-on/`）。

**2026-12-09 addendum (Scoring 3.0 S2 — wiring, Issue #176; Draft PR pending Owner HV / merge, stacked on the finding-1 (a) reference-layout PR)** — orders (the order board, special orders / Dinner, practice) are now scored by Scoring 3.0 (`src/logic/scoringV3/`, ruleset `scoring-3.0`): five axes dough 15 / sauce 25 / count 20 / layout 20 / bake 20 (no-sauce pizzas 15/0/32.5/32.5/20), ★ thresholds 90/75/60/40 unchanged, CUT is a deduction inside `total` capped at −10 (applied when CUT is confirmed, `withCutDeductionV3`). `state.score` is the v3 total through `toScoreBreakdownV3`, so the Dex, the reward (`serviceQualityOf`) and RESULT read it unchanged. Lunch Rush stays on Scoring 2.0 (O-15), as does the square pan (O-6). Menu development has no score: the Pitz quality multiplier is fixed at 1.0 and the efficiency bonus uses the 75–89 band (`menuDevelopmentServiceQuality`), and a recipe made only in menu development is an **unrated** Dex entry (`DexEntry.unrated`, saved; no ★/BEST, excluded from mastery stars); existing BESTs are kept. An ingredient the recipe does not use fails an order at the Completion Gate (`UNEXPECTED_INGREDIENT`, O-13). RESULT still shows the v3 total with the old four rows until S3 (#956 PR-5). SSOT: `docs/design/TETO_SCORING-3.0_DESIGN-DRAFT_2026-12-06.md` §11.

**2026-12-09 addendum (Phase 5 — legacy removal COMPLETE; the shop progression is the only model; PR-5 documentation PR pending Owner merge)** — see `docs/reports/TETO_PHASE5_LEGACY-REMOVAL_Result.md` (state, PR list, Owner decisions K1–K14, follow-ups) and the removal list `docs/design/TETO_SHOP-GROWTH_PHASE5_LEGACY-REMOVAL-LIST_2026-12-03.md` (the SSOT of the scope). The runtime progression switch was removed in PR-2a (#1029); `LEGACY_PROGRESSION`, the model id and the `?progression=` read in PR-2b (#1065); legacy-only state / logic in PR-3 (#1097); the pre-shop HOME, the pre-Dough-2.0 square-dough UI and the radial stretch in PR-4 (#1105, `b388a7ca`). **`?progression=legacy` no longer does anything** — production, Preview and DEV all start the shop model, and the Preview / DEV selection keys (`teto-pizza-preview-progression-model`, `teto.dev.progressionModel`) are neither read nor deleted (K2 = a). `activeProgressionModel()` stays and returns `SHOP_PROGRESSION` (K3 = a); a pending-round journal that was baked under the legacy model is held (`held: "unresolvable"`) and offered the existing discard flow instead of being settled (K4 = b). Unchanged: the save key `teto-pizza-save-v1` (Preview `teto-pizza-preview-save-v1`), the save schema and every shared record (Dex discoveries, purchased hints, stock, Pitz, Dinner records); the legacy Pitz hint ledgers are still read (K7) and the data `ladderCredit` / `starGates` / `LATE_ENTITLEMENT_FLOORS` / `DISCOVERY_LADDER` stays (K9 = a). **Rollback changed:** the Phase 4 procedure (revert the default constant to legacy) no longer exists; recovery is a forward fix (the last `main` with a live runtime switch is `bb2f77ba`; Owner acceptance is open as K11 in Issue #901). **Open Owner decisions:** K11 (rollback) and K12 (shop-facing wording that still reads legacy, removal list §5-3). **Follow-ups (not in Phase 5):** removing the unused legacy HOME CSS (a separate PR by Owner decision), the leftover legacy-hint pure modules (K7), and stale code comments. No gameplay or visual change was made by the documentation PR.

**2026-11-19 addendum (Batch 26 / T26 — nashville-hot-chicken-pizza + nduja-pizza + nduja, Issue #866: preparation complete, production `apply` HOLD on claims; T27 keema-pizza / chicken-tikka-pizza Owner packet prepared, docs only)** — see `docs/reports/TETO_SESSION-HANDOFF_B26-T27_2026-11-19.md` (state, exact next steps, open Owner decisions) and `docs/reports/TETO_T27_OWNER-PACKET_keema-chicken-tikka_2026-11-19.md`. Facts as of main `6954a874` (116 recipes / 137 ingredients / 7 of 27 process rows IMPLEMENTED; T26 will make it 118 / 138): the T26 spec is Owner-approved (#866); #873 (nduja-dollops SVG, unwired) is merged; **T26 has NOT been applied to the repo and no T26 claim exists** — `claims` still reports conflicts with the live claims of T-FX (13 paths of the 68-path T26 candidate list, until 2026-11-21) and R-1 (7 paths of the same list, until 2026-11-26) plus four open PRs (#874, #834, #540, #34; T26 adds 0 conflicts to each, measured with real merge-bases). The #815 and #834 claims have expired (not released). Everything Owner-facing that was measured in an isolated scratch clone (full follow-up list of 67 failing tests, golden diffs, draft tests, a WIP follow-up patch) is saved under `docs/reports/data/TETO_T26-T27_HANDOFF/`. Do not apply T26, take the T26 claim, change the `expansionBatch18` expectations (HOLD until a concrete diff is shown) or touch the approved 43 of `expansionBatch24` before the handoff document's start conditions are met.

**2026-11-08 addendum (Expansion Batch 20-A — honey + walnut + pesto-noci-pizza, Issue #790, pending Owner HV / merge)** — see `docs/reports/TETO_EXPANSION-BATCH-20A_Result.md` (Owner decision table: `docs/reports/TETO_B20A_OWNER-DECISION-TABLE_2026-11-08.md`). New sauce `honey` (はちみつ, the pre-bake second sauce layer) and topping `walnut` (くるみ, family `spice` by the Owner final decision of 2026-11-08 — `other` was measured to fail the DH4-PROD OD-DH4-2-9 gate and withdrawn; an exception to almond / pine-nuts being `other`, see the Result Report §2.1; the unwired #777 SVG wired unchanged) at ordinary step 71 (T4), and the credited recipe `pesto-noci-pizza` (pesto + honey sauces, gorgonzola 2, walnut 3; mozzarella NOT added; the existing two-sauce process). Duplicate Gate 0, canonical Research order changes no existing label, and the 10 non-canonical-order changes match the Owner-approved table exactly (a mismatch fails the test = STOP). Counts: recipes 93 (Pinsa open) / 92, credited 81, ingredients 100, toppings 69, ladder steps 78; late derived numbers +1, floors unchanged; save schema v2 unchanged. ORIGINAL (pizzadb.jp) NOT CONFIRMED: ids, names, counts, window and colours are GAMEPLAY ASSUMPTIONS. The PR stays Draft / Gate HOLD until CI, Codex and the iPhone Safari HV; the honey chip face (a bee, as 🍯 is miso-sauce's) is an Owner decision. Not merged; Production and the shared Preview are not updated.

**2026-11-07 addendum (Expansion Batch 19 — burrata + pesto-burrata-pizza / pizza-alla-crudaiola, Issue #774, pending Owner HV / merge)** — see `docs/reports/TETO_EXPANSION-BATCH-19_Result.md` (Prep Rev 5: `docs/reports/TETO_EXPANSION-BATCH-19_Prep.md`). New cheese `burrata` (ブッラータ, dedicated torn-ball art, ordinary step 70, T4) and two two-sauce recipes: `pesto-burrata-pizza` (credited, the step's key) and `pizza-alla-crudaiola` (`ladderCredit:false`; conditional Jaccard 0.429 exception OD-B19-2). Duplicate Gate 0, AC-8b passes on the paid SAUCE or CHEESE rung (10 Pitz), canonical Research order changes no existing label; the 20 non-canonical-order label differences were individually approved by the Owner on 2026-11-07 (PR #783 comment 6704906797; scope = those 20 recipes' alternate-order letter changes only), and the search alias 「ブラータ」 for burrata was approved; the PR stays Draft / Gate HOLD until the latest HEAD is green and the iPhone Safari HV is approved. Counts: recipes 92 (Pinsa open) / 91, credited 80, ingredients 98, ladder steps 77; late derived numbers +1, floors unchanged; save schema v2 unchanged. ORIGINAL (pizzadb.jp) NOT CONFIRMED: ids, names, counts, window and colours are GAMEPLAY ASSUMPTIONS. Not merged; Production and the shared Preview are not updated.

**2026-10-31 addendum (Expansion Batch 13 — potato-mayo-pizza + mayo, Issue #708, PR #716, pending Owner HV / merge)** — see `docs/reports/TETO_EXPANSION-BATCH-13_Result.md`. Recipe `potato-mayo-pizza` (じゃがマヨピザ; mozzarella 2 / potato 2 / bacon 1 / corn 1 / mayo 2; **NO_SAUCE for this one row by the Owner exception of 2026-10-30**, `ladderCredit` true, `lunchRush:false`, key-free Hint, no CUT, bake 58-78) with the new material `mayo` (topping / scatter / family `spice` / size `s`; emoji 🧴 is only the text fallback) at ordinary ladder step 65 (T4, no star gate; steps 1-64 frozen; the late derived numbers move +1, `LATE_ENTITLEMENT_FLOORS` unchanged). **Owner decision 2026-10-31 (案A, after the iPhone HV found the first zigzag art read as the letter M):** the tray chip and the single-tap piece are a cream teardrop (`mayo-drop`); in the TOPPING step one stroke across the dough with mayo selected places ONE piece (`PlacedTopping.trail`, never persisted; stroke length capped at 60% of the dough's diameter; the piece is anchored at the stroke's midpoint, so scoring is unchanged and a stroke counts as one piece); helpers in `src/logic/squeeze.ts`, the reducer is the boundary. Built on #709 (`c914b59`); `B12_BATCH` / `B12B_BATCH` are kept and `B13_BATCH` is added. Counts: recipes 84 (Pinsa gate open) / 83, credited 75, ingredients 94, toppings 67, ladder steps 72. Research: a single-member cohort (no letter), **no existing label shifts**. Hint 5.0 ladder golden insert-only (`alphaFamilyOnly` moves two existing values: the spice family grows 4 -> 5); save schema v2 unchanged. ORIGINAL (pizzadb.jp) NOT CONFIRMED: counts / window / colour / glyph / stroke width are GAMEPLAY ASSUMPTIONS. The master catalog (`data/recipes/ingredient_master_catalog.json`) still lists `mayo` as a spread sauce (design snapshot, not edited; the divergence is pinned in `catalogShelf.test.ts`). The duplicate implementation PR #717 is closed by its own session; its persistence / data tests were folded into #716. #715 stays on hold until #708 is merged.

**2026-11-01 addendum (Expansion Batch 14 — moussaka-style-pizza + cinnamon, Owner-directed (no Issue), PR #723, pending Owner HV / merge)** — see `docs/reports/TETO_EXPANSION-BATCH-14_Result.md`. Recipe `moussaka-style-pizza` (ムサカ風ピザ; fromage-blanc-sauce 1 (PAINT) / feta 2 / eggplant 2 / lamb 2 / cinnamon 2; `ladderCredit` true, `lunchRush:false`, key-free Hint, no CUT, bake 58-78). **The sauce is NOT a NO_SAUCE exception:** the matrix sauce field 'ホワイトソース' is ambiguous (row stays `BLOCKED_PRODUCT_DECISION` / UNRESOLVED_INGREDIENT), and by Owner decision for this one recipe the existing `fromage-blanc-sauce` stands in for it. New material `cinnamon` (topping / scatter / family `spice` / size `s` / colour `#b9733a` PROVISIONAL; powder SVG `cinnamon-powder-pile`; 🍪 is only the text fallback) at ordinary ladder step 66 (T4, k=2, no star gate; steps 1-65 frozen; the late derived numbers move +1 to 67-73, `LATE_ENTITLEMENT_FLOORS` unchanged). **Step 66 opens two recipes at once** (moussaka-style-pizza and bbq-chicken-pizza, because the fixed late floor of `bbq-sauce` is 66). `requiredIngredients` is ordered sauce, cheese, toppings so that the Rule W reserved ingredient equals the one the legacy Hint 2.0 H4 withholds (the initial WIP had cheese last and failed `selectableHint` / `hintFactMigration`). Counts: recipes 85 (Pinsa gate open) / 84, credited 76, ingredients 95, toppings 68, ladder steps 73. Research: a single-member cohort (no letter), **no existing label shifts**. Hint 5.0 ladder golden insert-only (`alphaFamilyOnly` moves two existing values: the spice family grows 5 -> 6); DH4 audit only renumbers category / group; the legacy DH4-2A leak count is re-measured (225 -> 211) while every hardened-guard privacy assertion is unchanged; save schema v2 unchanged. ORIGINAL (pizzadb.jp) NOT CONFIRMED: counts / window / colour / glyph / when the cinnamon is added (before or after the bake) are GAMEPLAY ASSUMPTIONS. `main` moved to `7f3aa63` (#722) after the PR was opened; it is not merged in (no file overlap, `merge-tree` clean). Shared Preview and Production are not updated.

**2026-10-28 addendum (Cooking Prep Phase 1 — 下ごしらえ「炒める」, docs-only import; implementation NOT approved)** — the Phase 1 spec and its evidence are imported to `main` unchanged in substance: `docs/design/TETO_COOKING-PREP_PHASE1_SPEC_2026-10-28.md` (the SSOT; §18 = current state, Owner judgments O-1..O-8, start conditions), `docs/reports/TETO_COOKING-PREP_Technical-Investigation_Result.md`, the two `TETO_COOKING-PROCESS-EXPANSION_*` parents, the kept spike (`docs/reports/data/TETO_COOKING-PREP_T1-spike.*`), the T3 probe and `docs/reports/screenshots/cooking-prep-investigation/`. An optional 3-tap beef stir-fry in TOPPING; transient `GameState.preparedIngredientIds?` (no save / schema / scoring / identification change); production flag `PREP_EXPERIENCE_PRODUCTION = false` (separate explicit Owner approval to enable). It is dormant until #691 (open) adds the `beef-slices` SVG; the raw (`doneness = 0`) beef look is #691's HV-passed colours. **Implementation start (O-2) is not approved and no claim is posted**; start only after #691 is merged, the claims are re-checked and the Owner approves again (spec §18.2).
**2026-10-20 addendum (Expansion Batch 8b — shirasu-pizza + shiso / whitebait, PR pending Owner HV / merge)** — see `docs/reports/TETO_EXPANSION-BATCH-8B_Result.md` and the Owner Decisions `docs/decisions/TETO_EXPANSION-BATCH-8_OWNER-DECISIONS.md` (OD-B8-0..3; tracking Issue #527). Recipe No.61 `shirasu-pizza` (NO_SAUCE, `ladderCredit` true, key-free Hint, no CUT, `lunchRush:false`, bake 58-78 — kept equal to the generic Free Cooking window so its median-derived value does not move) with ladder step 54 `shiso` (herb, 🍁) + `whitebait` (seafood, 🦑), T4, no star gate, cohort key whitebait (single-member Research cohort: no existing letter moves). Dedicated art (not emoji; Owner Decision on PR #580): `shiso-leaf` (green leaf) / `whitebait-school` (small white fish) on the existing `pieceVisual` method, G18 unchanged. Totals: 61 recipes / 66 ingredients / 54 ladder steps / credited 57 / chapters 6 / 11 / 18 / 26 / Lunch Rush pool 25. The existing 60 recipes and steps 1-53 are unchanged (Hint 5.0 ladder golden append-only). Batch 8c (`ikura-salmon-pizza` + `salmon-roe`, step 55, dedicated art) starts only after 8b is merged. The Batch 7a / 8a addenda below still read "PR pending"; both are merged (#492, #557).
**2026-10-23 addendum (PR #584 / Batch 8c superseded by #627 — closed, not merged)** — Owner decision: the old ladder step 55 `ikura-salmon-pizza` + `salmon-roe` is not adopted; ikura ships as the post-bake late-catalog entry of #627 (`db6e360`, Production OFF, Issue #621). #584 (head `e2ac301`, branch kept) is closed unmerged; its evidence, un-ported items (free-leak whole-id match, star-gate baseline, ladder-derivation convention — all latent until the late catalog is ON) and the reason are in `docs/reports/TETO_PR584_BATCH8C_Archival.md`. The Batch 8b addendum's line "Batch 8c ... step 55" is obsolete; step 55 stays free for the next ordinary batch. #578 (step 55 / golden) is untouched.

**2026-10-19 addendum (Save Protection PR-2, Issue #560, PR pending Owner approval)** — see `docs/reports/TETO_SAVE-PROTECTION_560_PR2_Result.md`. Built on PR-1 (#567, merged `c99bd8d`): HOME save notice (future version / corrupt / backup failed / storage unavailable kept apart; info notice for a kept backup), Reset dialog copy that states the data is moved to a backup, and backup deletion only through its own explicit dialog (acknowledgement required). No save key / schema change.

**2026-10-17 addendum (Issue #520, FREE Cooking 5-level bake + JUST band, Draft PR pending Owner HV)** — see `docs/reports/TETO_BAKE-FREE-5LEVEL_520_Result.md`. Owner Decision (#520) **supersedes #481 item 2 / #469 D2**: Free Cooking (ORIGINAL / MATCHED / Research) now draws the JUST band and shows the 5-level 焼き加減 badge, judged on the generic window `FREE_COOK_BAKE_TARGET` (58–78, JUST 65–71) via the existing `classifyBake5`. Display only: scoring, stars, Pitz, Completion Gate, dialogue sets and saves are untouched; near-miss suppresses 「完璧」 lines by the existing rule.

**2026-10-19 addendum (Issue #561, frango-catupiry credited, PR open)** — see `docs/reports/TETO_ECONOMY-PROGRESSION_561_CREDITED_Result.md`. Owner decision: only `frango-catupiry` flips `ladderCredit` false → true (credited 55 → 56; no ladder step, material, price, star gate or save change). Star-gate propagation to steps 52-53 is closed (★1/★2: no blocked step; ★3: all 56 credited reachable); the two directly gated recipes (#420) remain. Existing saves that already discovered frango-catupiry gain +1 credited retroactively (derived from the Dex). `ACCEPTED_COLLATERAL` / `ACCEPTED_BLOCKED_STEPS` shrink to empty; a slack WORSENING Gate (`ACCEPTED_MIN_SLACK` = 1) guards new star gates. The Batch 8a line below that says "three non-credit" / "credited 55" is superseded for frango-catupiry.

**2026-10-18 addendum (Expansion Batch 8a — chilean-napolitana / spanish-chorizo-pizza / frango-catupiry, PR pending Owner HV)** — see `docs/reports/TETO_EXPANSION-BATCH-8A_Result.md` and the audit `docs/reports/TETO_RECIPE-EXPANSION_NEXT-BATCH_Fresh-Audit.md`. Recipes No.58-60 (base `d611839`, after #548): three **non-credit, zero-new-material, NO_SAUCE** recipes (`ladderCredit:false`, `lunchRush:false`, key-free Hint, no CUT); chorizo = existing `sausage`. No ingredient, ladder step, taxonomy row or mechanic added (57 -> 60 recipes, 64 ingredients, 53 steps, credited 55, Lunch Rush pool 25; chapters 6 / 11 / 18 / 25). Research: `pesto-caprese` and `brazilian-catupiry-corn-pizza` gain the cohort letter A (new recipe = B); `spanish-chorizo-pizza` is a bare `（パプリカ）` entry; existing saves past steps 20 / 44 see one more entry. Counts / bake windows (56-76) are provisional calibration. PR-8b (shirasu + shiso / whitebait) is not started. #540 / #546 / #553 untouched.

**2026-10-13 addendum (Expansion Batch 7a — eggplant-ricotta-pizza / new-zealand-lamb-pizza, PR pending Owner HV)** — see `docs/reports/TETO_EXPANSION-BATCH-7A_Result.md` and the Owner Decision `docs/decisions/TETO_EXPANSION-BATCH-7_OWNER-DECISIONS.md` (OD-B7-1). Production recipes No.56-57 (base `616ef54`, after CS-1b #490): `eggplant-ricotta-pizza` (key `mint`, ladder step 52; olive-oil PAINT_TEMPORARY) and `new-zealand-lamb-pizza` (`lamb` + `sweet-potato`, step 53, cohort key sweet-potato; NO_SAUCE). New materials `mint` (herb 🍀, provisional glyph), `lamb` (meat 🐑), `sweet-potato` (vegetable 🍠), all T4 (120 / 60 Pitz); family rows are L1 only and are a Batch 7a-scoped Owner approval (they do not approve PR #255 / #293 / #296 as a whole and are not the Human Classification Gate). Both recipes: key-free Hint, `lunchRush:false`, no CUT, `ladderCredit` true, a single-member Research cohort; counts and bake windows (54-74 / 56-76) are provisional calibration for Owner Preview HV. Totals: 57 recipes / 64 ingredients / 53 ladder steps / credited 55. Hint 5.0 ladder golden: 0 existing entries changed (the two recipes appended). The CS-1b `finalizeRound` matrix covers the new recipes automatically (it needs their Reference pizza). Save schema v2 unchanged. Batch 7b (ikura-salmon / shirasu) is not started.

**2026-10-12 addendum (Issue #482, bake failure policy, Draft PR pending Owner HV)** — see `docs/reports/TETO_BAKE-FAILURE_482_Result.md`. OD-CUT256-1 is revised: the Completion Gate's bake window is the bake window itself (margin 0), so 生焼け / 焦げ is always a cooking failure that skips CUT and lands on the 失敗 card (no ★, Pitz or Dex credit); 惜しい / ジャスト (inside the window) keep CUT. Free Cooking (OD-B6 F1) judges the Gate, the CUT skip and the 3-level result badge by the generic window its gauge shows (58–78); the matched recipe's own window is Scoring 2.0's only. Research Contract 2.1 disclosure is byte-identical between a window-inside ORIGINAL and a window-outside FAILED (pinned by test). Lunch Rush stays `lunch-rush-v1` (OD-B2 = A; ranking compatibility is #224); no Functions deploy, no save change, past BEST / Dex / ranking untouched. Issue #481 / PR #483 (BAKE meter UI) is separate and untouched.

**2026-10-10 addendum (Cooking Steps 2.0 PR-B / CS-1a, PR pending Owner review)** — see `docs/reports/TETO_COOKING-STEPS-2.0_PR-B_CS-1a_Result.md`. Re-baselined port of PR #295's CS-1a code onto `187724573` (PR-A #452): `MAX_VISIBLE_COOKING_TABS` (6) + a gate test derived from `RECIPES` (no 25/18/7 pins) and `renderedPostBakeStep()` replacing the six `POST_BAKE && CUT` sites in `GameScreen`. No behavior, DOM, reducer, save or CSS change; HV not required. PR #295 stays open for the Owner to close. Next: PR-C (CS-1b `finalizeRound` + golden).

**2026-10-10 addendum (Shop buttons 44px + sticky category tabs, Issue #455, PR pending Owner HV)** — see `docs/reports/TETO_SHOP-BUTTONS-STICKY-TABS_455_Result.md` (Fresh Audit P2-1 / P2-2 on main `e0397ae`). The Shop's 仕入れる / 補充する buttons are 44px tall, and the Shop's category tabs (`ShelfTabs`, unchanged) stay pinned while the list scrolls via a Shop-only `.shop-overlay__shelf > .shelf-tabs` rule, released before the LOCKED section; the Inventory is unchanged. No logic, save, LOCKED display or Anti-Oracle change; search / sort / Dex chapter jump remain out of scope.

**2026-10-10 addendum (Cooking Tray family row — current spec + Issue #447 stable row, branch `claude/pizza-game-ux-mobile-audit-cj3d55`, PR pending Owner HV)** — see `docs/reports/TETO_COOKING-TRAY-FAMILY-ROW-STABLE_Result.md` (Issue #447; Research UX Fresh Audit on main `44879be`). **This addendum states the CURRENT implementation; the 2026-10-05 addenda below (Issues #396 / #399) are kept as the historical record and are read through it.** (1) *Placement:* the family filter is ALWAYS its own row above the ingredient cards (Owner decision on the #399 responsive hybrid, commit `9c69a55`; `GameScreen` reads `dockReserve.familyRow`, no height rule). The `familyRowFits` "expanded where the stage can spare it / one-row on short heights" description and the switch heights measured for it, in the #399 addendum and Result §7, describe the superseded hybrid; the function still exists in `prepareDock.ts` but is no longer called by `GameScreen` (removing it is out of scope here). The 390×664 / 360×640 profiles therefore also use the row above (pizza 274 / 250). (2) *食材庫:* retired by the All-Owned Cooking Tray (2026-10-06, #408); the utility row under the tray holds the pager alone, and `[食材庫][chips][pager]` / "the pager below the tray with the 食材庫 entry" in the older text no longer exist. (3) *Stable row (#447):* while the family row is shown the tray is always two rows tall (`.ingredient-panel:has(> .tray-family-row) .ingredient-tray { min-height: 2 × --chip-h + --tray-gap; align-content: start }`, CSS only), because the dock hugs its bottom and a family of <= 3 ingredients used to shrink the tray by 70px and pull the tab row down with it (390×844: 548 → 618; 360×800: 504 → 574). The tab row, tray top, pager, dock (216px), bake bar and pizza (290 / 273.6) now stay put for every family; the labels, taxonomy, `chipRowAlign` scroll / fade behaviour, pagination and the tabs-absent layouts (<= 6 owned) are unchanged. New E2E `cooking-tray-family-row-stable.spec.ts` measures the stack at EVERY step of the family walk (the older "nothing moves" assertion compared only the end state after returning to 「すべて」). No save, data, DOM or Production DOM golden change.

**2026-10-07 addendum (53-recipe Scale Audit, docs only)** — see `docs/reports/TETO_SCALE-AUDIT-53_Result.md` (audited main `1d601b8`; Contract 2.1 §13.1 / Research 2.0 §7). Verdict: **53 Scale Gate = CONDITIONAL GO** (Batch 5 candidates need a dedicated new key material / a new single-member Research cohort, no existing-cohort join, existing T4 pricing, one sauce layer); 172 population is **not cleared** pending Owner Decisions on K / friction / scope (numbers in the report). No runtime, save, price or Research design change.

**2026-10-10 addendum (Hint 5.0 key-free BASE rung — Owner Decisions, docs only, PR-A)** — see `docs/decisions/TETO_HINT-5_BASE-RUNG_OWNER-DECISIONS.md`. The Hint 5.0 audit found that the key-free ladder (30 of 55 recipes) omits the SAUCE / CHEESE rung when the recipe has none, so the pre-purchase label revealed "no sauce" (12 recipes) / "no cheese" (6). Approved: the key-free ladder becomes `BASE → STRUCTURE → SUB_CLASS…` (BASE = all sauces + cheeses, 10 Pitz, never states an absence); legacy partial purchases complete for 0 Pitz at request time (new outcome `ANSWERED_CREDITED`, H5-INV-6 amended by one clause); no refund; no save key or schema change; rollback-safe. Also approved: the α sub-row candidate gate (key-free ≥ 2; a violation is CI RED and waits for the Owner, never an automatic exception), a non-catalog sub order for **new** key-free recipes only, and the #436 tag decisions (9 tags, 木の実 abolished; spinach 葉もの / artichoke 漬け・缶詰 / avocado 実野菜). **No code changed.** Plan: PR-A docs → PR-B pins (tests) → PR-C #436 → PR-F sub order → PR-D BASE behind an OFF flag → PR-E activation (HV).

**2026-10-09 addendum (Batch 6 PR-2 — four materials, two recipes, ladder steps 50-51, branch only, no PR yet; Owner Preview HV pending)** — see `docs/reports/TETO_BATCH-6_PR-2_Result.md`. Built on PR #435 (starGate foundation, `dd221a0`) per Issue #420 OD-420-1: `avocado` (step 50) and `artichoke` (step 51) unlock on the Ladder; `goat-cheese` needs step 50 AND 120 cumulative stars, `spinach` step 51 AND 130 (`starGates` on the step; OD-REC04-1 is amended for these two ingredients only; the old 140-star Phase-3/4 sketch is superseded). Recipes No.54-55 `california-style-pizza` and `spinach-artichoke-pizza`: NO_SAUCE, 8 pieces, `lunchRush:false`, no CUT, ladder-credited, key-free Hint. Authority counts: 55 recipes, 61 ingredients, 51 ladder steps, credited 53, chapters 6 / 11 / 16 / **22**. PR-3 (unlock notice, 「⭐あと○個」, duplicate-notice prevention) is implemented on branch `claude/batch6-pr3-star-notice` — see `docs/reports/TETO_BATCH-6_PR-3_Result.md` (no PR yet; Owner iPhone HV pending).

**2026-10-07 addendum (Expansion Batch 5 — two recipes, branch only, no PR yet; Owner Preview HV pending)** — see `docs/reports/TETO_EXPANSION-BATCH-5_Result.md`. Production recipes No.52-53 (Owner Decisions, screening and the final PREP are authority; nothing was re-audited): `pizza-bianca-ricotta` (ricotta, step 48; olive-oil PAINT_TEMPORARY; the distinct third "Bianca", never merged with `pizza-bianca` / `ricotta-bianca`) and `pizza-overload` (hot-dog, step 49; tomato-sauce PAINT; hot-dog = independent topping, family meat, glyph 🍢). Both: T4 economy (existing tier), no CUT, `lunchRush:false`, key-free Hint, no new mechanic / sauce type, each its own single-member Research cohort (no existing letter moves). Authority counts: 51 -> 53 recipes, 55 -> 57 ingredients (toppings 44, cheeses 10), ladder 47 -> 49 steps, credited 51, chapters 6 / 11 / 16 / **20**, Lunch Rush pool 25, NO_SAUCE 10. `flammkuchen` and `tsukimi-pizza` stay deferred.

**2026-10-07 addendum (Expansion Batch 4 — four recipes, branch only, no PR yet; Owner Preview HV PASSED)** — see `docs/reports/TETO_EXPANSION-BATCH-4_Result.md`. Production recipes No.48-51: `brazilian-catupiry-corn-pizza` (catupiry, step 44), `jalapeno-popper-pizza` (jalapeno, 45), `pizza-feta-eliniki` (feta, 46), `pizza-moscow` (sardine, 47). Three are NO_SAUCE; `pizza-feta-eliniki` keeps olive-oil (PAINT_TEMPORARY, not NO_SAUCE). T4 economy (existing tier), no CUT, `lunchRush:false`, key-free Hint, no new mechanic, no cheese subdivision. Authority counts: 47 -> 51 recipes, 51 -> 55 ingredients, ladder 43 -> 47 steps, credited 49, chapters 6 / 11 / 16 / **18**. Glyphs 🟩 (jalapeno) / 🎏 (sardine) are confirmed by the Owner (HV PASS). The 53-recipe Scale Audit (Anti-Oracle Contract 2.1 §13.1) runs after Batch 4 Production, before any further recipe addition.

**2026-10-07 addendum (Expansion Batch 3 — six NO_SAUCE recipes, branch only, no PR yet)** — see `docs/reports/TETO_EXPANSION-BATCH-3_Result.md`. Production recipes No.42-47, in the append-only ladder's own derived order: `bacalhau` (salt-cod, step 38), `full-english-pizza` (baked-beans, 39), `palmito-pizza` (palm-heart, 40), `polish-kielbasa` (sauerkraut, 41), `porchetta-pizza` (pork, 42), `salsiccia-e-friarielli` (friarielli, 43); all NO_SAUCE (the existing TQ-1D mechanic: `RECIPE_SAUCE_PROFILES[id] === null`, no SAUCE step, key-free Hint), mozzarella, no CUT, `lunchRush:false`, one dedicated new key material per recipe (T4, 120 / 60 Pitz), each its own single-member Research cohort. **The NO_SAUCE recipe set is now derived from the sauce-profile authority** (`noSauceRecipeIds()` / `NoSauceRecipeId`); the legacy `["aussie"]` pins (Hint 5.0 G7, DH4-PROD, sauce profiles, reference pizza, player reference, cooking profiles) assert the derived set instead (no assertion removed or weakened; OD-DH4-2-9 "other unreachable" unchanged). Authority counts: 41 -> 47 recipes, 45 -> 51 ingredients, ladder 37 -> 43 steps, credited 39 -> 45, chapters 6 / 11 / 16 / 8 -> 6 / 11 / 16 / **14**. `tsukimi-pizza` (+ `green-onion`) is deferred: it breaks the OD-DH4-2-9 other-unreachable contract (Owner Decision A, 2026-10-07). The 53-recipe Scale Audit (Anti-Oracle Contract 2.1 §13.1) is the next step before a Batch 4 can pass 53 recipes.

**2026-10-07 addendum (Recipe Expansion speed-up Phase 1, test/support only, no runtime change)** — catalog-count pins are removed from ~70 test files: totals (recipes / credited / ingredients / toppings / ladder steps / chapter sizes / Dex and ingredient denominators) now derive from `RECIPES` / `INGREDIENTS` / `DISCOVERY_LADDER` / `buildRecipeChapters` via `src/logic/catalog/testSupport/catalogDerived.ts` (also the shared `materialsUpTo` / `ladderSave`). **`src/data/catalogLedger.test.ts` is the one hand-maintained expected-total ledger** — a recipe batch edits it (and nothing else for counts). A minimal Recipe Batch Validator (`recipeBatchValidator.ts` + manifest `recipeBatchManifest.ts`, test `recipeBatch.validator.test.ts`) adds the cross-table checks (id uniqueness, ingredient existence, finite material on the ladder, CUT / step / capability consistency, and for a batch manifest: appended tail, append-only ladder, chapter / No. and Research cohort identity, explicit Lunch Rush / CUT / credit / Hint declarations). The next batch (baba-ganoush-pizza / pine-nuts, prosciutto-funghi / prosciutto-crudo, veggie-supreme-pizza / green-pepper) is declared `planned`; the batch PR flips it to `landed`. No recipe is added by this change.

**2026-10-06 addendum (All-Owned Cooking Tray / 食材庫廃止, branch `claude/pantry-removal-owned-tray-z1bpql`, PR pending Owner HV)** — see `docs/reports/TETO_ALL-OWNED-COOKING-TRAY_Result.md`. The Cooking Tray is now every OWNED ingredient of the step (paged, Family Filter kept); the 食材庫 (the session-only HAND pin sheet, never saved) is removed with its entry, Hint route and CSS. `HAND_ENFORCEMENT_PRODUCTION = false`; the hand machinery stays dormant for a later cleanup. **No save change / no migration** (`schemaVersion` 2; legacy pantry-ish keys are ignored). Guided / Lunch Rush / Dinner trays, inventory consumption, Research privacy and progression are unchanged; 0-stock owned stays listed and disabled.

**2026-10-06 addendum (Expansion Slice 3 — pesto-trapanese + almond, branch only, no PR yet)** — production recipe No.33 `pesto-trapanese` (ペストトラパネーゼピザ; Chapter 3 No.16; key-free Hint; `ladderCredit` true; `lunchRush` false; no CUT) = pesto 1 / fresh-tomato 2 / garlic 2 / almond 3, no cheese, bake 50–70 (GAMEPLAY CALIBRATION, the pesto-gamberi precedent), and the 35th ingredient `almond` (🥜, family `other` — the taxonomy doc already states nuts share `other`; appended ladder step 29 / T3: first purchase 100 Pitz, refill 50, pack 30). Steps 1–28 stay frozen; the REC-04 rule is now checked as "steps 1–28 fixed, only step 29 derived" (a full re-derivation would put almond before parsley). Authority counts: 32 → 33 recipes, 34 → 35 ingredients, topping 27 → 28, ladder 28 → 29 steps, credited 30 → 31, chapters 6 / 11 / 15 → 6 / 11 / **16**. `other` now holds two catalog members (egg, almond), so egg is no longer a singleton family. Step 29 makes ratatouille-pizza and pesto-trapanese discoverable together once almond is bought (the existing pool-2 mechanism; Research Entry labels 「？？？ピザ A（ズッキーニ）」 and 「？？？ピザ（アーモンド）」, existing letters untouched). Save schema unchanged (v2); HAND capacity 12; no Research code touched.

**2026-10-05 addendum 5 (Research 2.0 Phase 0 + Phase 1: Stable Research Identity, Issue #400, PR pending Final Gate)** — Owner decisions and contract amendments are in `docs/decisions/TETO_RESEARCH-2.0_OWNER-DECISIONS.md` (the Design Gate R-2 → R-1 → R-3 over the Post-#398 Research / Discovery UX Fresh Audit; no P0, P1 = R-1 / R-2 / R-3). **Phase 1 (this PR)**: the Research Entry label is now the D+ Cohort Letter — `？？？ピザ B（たまねぎ）` for same-unlock siblings, `？？？ピザ（チキン）` for a single cohort; the ①②③ marks are retired. A cohort is the set of recipes whose last-acquired finite ingredient is the same (discovered siblings keep their slot, so a sibling's discovery never moves a letter and a slot is never reused); letters are `A…Z, AA, AB…` in the anonymous hash order. One label authority (`researchEntryLabel`) serves the Dex, PREPARE, RESULT, Hint sheet and Notebook; it carries only the unlock ingredient and the letter (INV-B7). **Nothing is saved** (OD-R2-2) and there is no save / schema change; the letter is a catalog-local public display identifier, not a permanent ID — a catalog revision that adds a recipe to an existing cohort may change letters, and Research identifier compatibility must be re-audited at a Fresh Gate before 53 / 172 population (no save mapping may be added to solve it). Production example: step 12 A = Aussie / B = Brazilian Calabresa / C = Pizza Portuguesa, step 28 A = Ratatouille / B = Pesto Vegetariana. **Approved but NOT implemented (Phases 2–4, serial)**: the additive ×-ledger and Research Board (Notebook sheet top 「わかったこと」), and disclosing ○× + a Notebook record on a bake-FAILED Research trial (inventory still consumed; no Technique / Dex / Pitz on FAILED). Technique privacy, INV-D7 / OD-TQ1D-4, Hint 5.0, progression and Pitz are unchanged.

**2026-10-05 addendum 4 (TQ-1D / NO_SAUCE Production Activation, PR pending Final Gate)** — see `docs/reports/TETO_TQ-1D_NO-SAUCE-ACTIVATION_Result.md`. Production recipe No.32 `aussie` (オージーピザ, Chapter 2 No.11, key step = onion 12) is the first NO_SAUCE recipe: mozzarella 2 / bacon 2 / egg 1 / onion 2, **no sauce**, bake 50–70 (GAMEPLAY CALIBRATION), `ladderCredit:false`, `lunchRush:false`, no CUT, permanently key-free (no SAUCE rung, no KEY_TOPPING, no RESERVED). `ReferencePizza.sauce` is nullable (only Aussie is `null`; NO_SAUCE scoring selected from TQ-1B). The Technique `no-sauce` (「ソースなし」) is discovered from the finished pizza's composition (usage path, Free Cooking, affordance = ladder step 12 counting only credited discoveries — OD-TQ1D-2) or by discovering Aussie (recipe path); the RESULT reveals it before the recipe, the Dex shows 「調理法」 (「？？？」 + riddle until discovered). **Contract 2.1 Expansion Gate A is CLOSED (OD-TQ1D-1, not waived)**; INV-D7 kept; no 「ソース：なし」 row anywhere. Authority counts: 31 → 32 recipes, 34 ingredients (unchanged; topping 27), 28 ladder steps (unchanged), credited 30 (unchanged; `ladderCredit:false` 1 → 2), `lunchRush:false` 6 → 7, chapters 6 / 10 / 15 → 6 / **11** / 15. Step 12 now makes pizza-portuguesa, brazilian-calabresa **and** aussie makeable together (Research Entry pool 3). Save schema unchanged (v2); near-miss production wiring is not revived.

**2026-10-05 addendum (Cooking Tray Family Filter, Issue #396, PR pending Final Gate)** — see `docs/reports/TETO_COOKING-TRAY-FAMILY-FILTER_Result.md`. The normal 具材 tray gets family chips (すべて + the `familyDisplay` labels) without opening the 食材庫: they sit inside the existing utility row (`[食材庫][chips][◀ 1 / 2 ▶]`, dock height Δ0), appear only when the tray list pages (> 6) and spans ≥ 2 families, and filter after HAND / pin and before pagination (page → 1, pins / inventory / discovery untouched). sauce / cheese never get the row. No new taxonomy; #392 Pantry / Inventory / Shop unchanged. The Production DOM golden was intentionally re-baselined (`rebaselineNote4`).

**2026-10-05 addendum (Cooking Tray family row Mobile UX, Issue #399, PR pending Final Gate)** — see `docs/reports/TETO_COOKING-TRAY-FAMILY-MOBILE-UX_Result.md`. Follow-up to #397 on real-device findings (chips cut off, selected chip lost, 360px window too small). The family row (compact `ShelfChipRow`) keeps the active chip whole and clear of per-side edge fades (pure `src/logic/chipRowAlign.ts`; never undoes a manual scroll), chips are 44px tap targets with a 28px pill (row height / dock Δ0 / pizza 290·274 unchanged), and an idle pager (one-page filtered list) in the family row gives its room back to the chips (OD-FAMILY-UX-1; a paging list keeps the pager unchanged). Pantry, labels, taxonomy and pagination semantics untouched; the Production DOM golden was re-baselined again (`rebaselineNote5`, family chip group attributes only). **Owner HV follow-up:** the family filter now sits above the ingredients on its own row (expanded) wherever the pizza stage can spare it (`familyRowFits`, measured; no fixed breakpoint), the pager below the tray with the 食材庫 entry; on short visible heights the #401 one-row layout is kept so LC-S3 and the pizza minimum are untouched; hit areas of the chips, pager and entry never overlap the cards; the golden was re-baselined once more (`rebaselineNote6`, family placement only, verified item by item). See section 7 of the Result Report.

**2026-10-04 addendum 3 (Ingredient Pantry / Category Tabs, PR pending Final Gate)** — see `docs/reports/TETO_INGREDIENT-PANTRY-CATEGORY-TABS_Result.md`. Inventory and Shop now share a two-tier `ShelfTabs` (すべて / ソース / チーズ / 具材; a family row only under 具材); the Pantry stays per active category (family row only on the 具材 step, no subtitle on sauce / cheese). Every 具材 card shows a `FamilyTag` (sauce / cheese none). `src/data/familyDisplay.ts` is the single player-facing family label + symbol authority (a leaf; `hintClassDisplay.ts` re-publishes it, so shelf and Hint 5.0 labels are the same strings); `CATEGORY_LABEL.topping` reads 「具材」. No new taxonomy; family ids, `Ingredient.category`, the catalog layer and pin / HAND logic unchanged. The Production DOM golden was intentionally re-baselined (`rebaselineNote3`). 360×640 Pantry keyboard margin is thin (see the report).

**2026-10-04 addendum 2 (Expansion Wave 2 — vongole / pesto-vegetariana / ratatouille-pizza, PR pending Final Gate)** — see `docs/reports/TETO_EXPANSION-WAVE-2_Result.md`. Wave 2 adds production recipes No.29–31 (`vongole` ヴォンゴレピザ, `pesto-vegetariana` ペストベジタリアーナピザ, `ratatouille-pizza` ラタトゥイユピザ; Chapter 3 No.13–15; key-free Hint; `ladderCredit` true; `lunchRush` false; no CUT) and the ingredients `parsley` ☘️ (ladder step 27), `bell-pepper` 🫑 and `zucchini` 🥒 (step 28), all T3 (first 100 / refill 50 Pitz, pack 20). Authority counts: 28 → 31 recipes, 31 → 34 ingredients, topping 24 → 27, ladder 26 → 28 steps (steps 1–26 frozen), credited recipes 27 → 30, chapters 6 / 10 / 12 → 6 / 10 / 15. Step 28 makes `pesto-vegetariana` (key recipe) and `ratatouille-pizza` makeable together — an intended Branching Discovery (Research Entry pool 2). `vongole`'s olive-oil is its own existing sauce-slot mapping (`PAINT_TEMPORARY`, like `pizza-bianca`), **not** a general "no-sauce family = olive-oil sauce" rule; TQ-1D / NO_SAUCE authority is unchanged. **Carry-over to the Wave 3 Preflight (explicit, per the Wave 2 brief): the next Wave's slack becomes +1 — `ratatouille-pizza` is credited but is nobody's key recipe, so the 30 credited recipes sit behind 28 steps + margherita (30 = 28 + 1 + 1 non-key).** Save schema unchanged (v2); HAND capacity unchanged (12).

**2026-10-04 addendum (Expansion Slice 1 — pesto-gamberi + shrimp, PR pending Final Gate)** — see `docs/reports/TETO_EXPANSION-SLICE-1_PESTO-GAMBERI_Result.md`. The first Expansion Vertical Slice adds production recipe No.28 `pesto-gamberi` (ペストガンベリピザ; Chapter 3 No.12; key-free Hint; `ladderCredit` true; `lunchRush` false; no CUT) and the 31st ingredient `shrimp` (🦐, family `seafood`, appended ladder step 26 / T3: first purchase 100 Pitz, refill 50, pack 30). Authority counts: 27 → 28 recipes, 30 → 31 ingredients, topping 23 → 24, ladder 25 → 26 steps (steps 1–25 frozen), chapters 6 / 10 / 11 → 6 / 10 / 12. The seafood Hint class symbol moved 🦐 → 🌊 (魚介系) so it no longer collides with the shrimp ingredient glyph (G18 / H5-INV-2; display authority only). Save schema unchanged (v2); HAND capacity unchanged (12).

**2026-10-03 addendum (Large Catalog UX — R6-c and OD-5)** — see `docs/reports/TETO_LARGE-CATALOG-UX_LC-R6c_Pin-UI_Result.md`. LC-R6-b MERGED (#319, `4250767`; production Hand stays OFF). LC-R6-c (Issue #371, PR #372): pin UI only for an active hand, a number-free capacity-full notice, keyboard kept on pin during search. **OD-5 (Owner, 2026-10-03): the hand's production capacity is 12**, decided after a real-device ABBA comparison with HAND 9 (Preview variants `33fe17b` = HAND 9, `da17f12` = HAND 12); not re-evaluated. R6-e (production activation) was a separate Issue / PR: **superseded — R6-e MERGED (#376, `b8617ac`), `HAND_ENFORCEMENT_PRODUCTION = true` in Production** (see the LC-R6-e addendum near the end of this file). The 2026-09-30 addendum below is historical.

**2026-09-30 addendum (LC-R6-b Preview Activation Infrastructure, PR pending Final Gate)** — see `docs/reports/TETO_LARGE-CATALOG-UX_LC-R6b_Preview-Activation-Infrastructure_Result.md`. A2 committed variant `LC_HAND_PREVIEW_CAPACITY` (main = `null`), read only behind `VITE_PREVIEW_MODE`; production Hand stays OFF (`HAND_ENFORCEMENT_PRODUCTION = false`, byte-identical production bundle / DOM golden), capacity 9 vs 12 still undecided (R6-d/R6-e).

**2026-09-18 addendum (Roadmap/SSOT Fresh Sync)** — see
`docs/reports/TETO_ROADMAP-SSOT_FRESH-SYNC_2026-09-18.md`, audited SHA `398d48443f3bd299259bb63e3c9bd717091506ea`
(current `main` HEAD, matches this document's own last update). Everything above this addendum was
already correct as of that SHA (re-verified fresh via `pull_request_read`, not just cited from
prior docs). Two things changed *after* that SHA that this document did not yet know about:

- **Cooking Time / Efficiency** (the other named candidate in Issue #37's 2026-09-18 expansion
  note) has no PR or issue evidence of any work started, audit or otherwise, as of this SHA. Safe
  phrasing: *"Cooking Time / Efficiency is the next design track under evaluation."* Do not assert
  an audit is "in progress" for this track unless a future fresh check finds one.

**2026-09-18 addendum 2 (M3A Bake Judgment implementation complete, PR #68 still OPEN)** — see
`docs/reports/TETO_M3A_BAKE-JUDGMENT_Fresh-Audit.md` and
`docs/reports/TETO_M3A_BAKE-JUDGMENT_Result.md`. Final PR head `de52b612bcd65e1990e38d0ca752b1663e4cea35`
(a merge commit bringing in 3 further docs-only `main` PRs — #69/#70/#71 — that landed while this
PR was open; zero file overlap, confirmed before merging). BAKE's Guide (target/raw/burnt gauge,
needle color, the CTA's target-zone glow, and the state-revealing Teto caption) now fades out
linearly over elapsed BAKE-phase time (`src/logic/bakeGuideFade.ts`, ~3.6s full visibility then a
~3.6s fade to fully hidden), never from needle proximity to the scoring boundary. Along the way,
the Fresh Audit found and fixed a real bug that would have silently defeated the whole feature:
the pizza's own dough/cheese/char visuals previously **snapped** discretely at the exact scoring
boundary (`classifyBake`'s raw/perfect/burnt split), because CSS cannot animate a `background`
swap — replaced with a continuous `bakeHeat` scalar (`src/logic/bakeVisual.ts`) with no seam at
the boundary. `CONFIRM_BAKE` scoring itself is completely unchanged (new regression test:
`src/state/gameReducer.bakeGuideRegression.test.ts` pins identical scores for identical taps
regardless of Guide visibility). 1188/1188 tests pass (22 new, 0 regressions), typecheck/lint/
build all clean, dedicated Preview deployed at the final head (PR #68, commit `de52b61`) and
390×844 MP4/H.264 Review Playthrough (Scenarios A underbake / B good-judgment / C overbake / D
reset-retry) recorded and delivered to the user. Scoring 2.0 weights, Pitz, Save schema, and
Recipe reference data are all confirmed unchanged (diff-verified). **Verdict: A. READY FOR HUMAN
REVIEW — PR #68 stays OPEN, not merged, pending the user's own review of the video/Preview.**

**2026-09-18 addendum 3 (RESULT 2.0 Slice 1: Completed Pizza Hero + Result Flow Foundation,
PR #75 OPEN)** — see `docs/reports/TETO_RESULT-2_Fresh-Audit.md` (Verdict **B — READY, MULTIPLE
SLICES**, audited `main` SHA `27818efb...`, confirmed still applicable at this session's own
fresh base SHA `aaf56edaea533f9efc63b3ba623bf1ae8425a6b5` — PR #68 above is now confirmed
MERGED) and `docs/reports/TETO_RESULT-2_SLICE1_Result.md`. Slice 1 merges FREE's two-phase
RESULT (score/stars, behind a "レシピ図鑑に登録する" tap) + DISCOVERED (banner/Pitz/retry CTAs)
split into one merged Hero result screen: the player's own completed pizza (`PizzaStage`,
already unconditionally rendered pre-existing) is now the visual anchor, not a reference image,
and never rebuilt between RESULT/DISCOVERED. `REGISTER_TO_DEX`'s Dex/BEST/Pitz reducer
transaction is completely unchanged (same exactly-once `state.phase !== "RESULT"` guard, zero
diff in `gameReducer.ts`) — it now fires automatically right after `CONFIRM_BAKE`
(`App.tsx`'s new `handleConfirmBake`, guarded on `!state.isMissionRound`), so a FREE round's
phase goes straight `BAKE` → `DISCOVERED` with no player-visible intermediate "score only, not
yet registered" screen, and Lunch Rush is fully unaffected (dedicated regression test added).
Scoring 2.0/Pitz formula/Dex/BEST rules: all unchanged (diff-verified, zero changes under
`src/logic/scoringV2/**`, `src/logic/pitzReward.ts`, `src/state/dex.ts`). 1198/1198 tests pass
(11 new), typecheck/lint/build clean, dedicated Preview deploy done (PR #75, head
`e5d5452a6af05e3f8329a65226a0592df2df5def`), 390×844 Review Playthrough recorded and delivered.
**Verdict: READY FOR HUMAN REVIEW — PR #75 stays OPEN, not merged, pending the user's own
review of the video/Preview.** Next open work on this track: Slice 2/3 (feedback-line
translation layer, reveal sequencing, Cooking Time scaffold) — explicitly not started this
session, per the task's own scope guard.

**2026-09-19 addendum (Gameplay UX Next: Fresh Audit, docs-only, PR open)** — see
`docs/reports/TETO_GAMEPLAY-UX-NEXT_Fresh-Audit.md`, audited `main` SHA `c3741810cf2fce96a6cc2f422e919d9aa471b1ec`
(current HEAD at the time of that audit). A READ-ONLY Fresh Audit/design pass over five requested
UX improvements — Lunch Rush continuous per-pizza progression (UX-1), Making-step tabs replacing/
augmenting the 「次へ」 CTA (UX-2), a local (GitHub-Pages-only, no backend) Lunch Rush run
ranking/history (UX-3), a single-screen Pizza Select pager replacing the scrolling card grid (UX-4),
and a confirmation-gated "achievement-only" (Dex-only) test reset (UX-5). **Verdict: A. READY FOR
IMPLEMENTATION** — all five have concrete, minimal-risk designs reusing existing architecture
(`recipeCardState`, `IngredientTray`'s already-built-but-inert `category-tabs` pattern, the
`persistProgress`-style read-patch-write schema pattern, existing `MISSION_NEXT_ORDER`/
`BEGIN_PREPARE` actions), and are confirmed file-conflict-free against **PR #83 (Economy &
Progression 1.0 EP3: Shop 2.0 restock + placement Stock Gate)**, which is itself an **active
OPEN PR** at this audit's SHA (not yet merged) — this document did not previously mention EP3 at
all; it is recorded here for the first time. The audit also found and flagged forward to EP4 (not
yet implemented) a still-open design question from `docs/reports/TETO_ECONOMY-PROGRESSION-1_Fresh-Design.md`:
EP4's exactly-once starter-stock grant guard must key off `ownedIngredientIds` (not `dex`/
discovery), or a future UX-5 Achievement Reset could re-arm an unlimited starter-stock grant loop —
see the audit report §6 for the full reasoning. Three old open PRs re-confirmed stale/superseded by
this audit (not closed, out of its read-only scope): **#72** (already represented by this document's
own RESULT 2.0 addendum's "PR #68 ... now confirmed MERGED" line), **#46** (Dough D0 audit,
superseded by merged D1/D2/D3A), **#34** (Issue #32 Phase 1, superseded by merged PR #45). No
production code changed this session; five implementation slices (one per UX item, each ~30min–2h)
are specified in the audit report §8, none blocking Economy 1.0's own EP3→EP4→Human-Feel sequence.

**2026-09-21 addendum (Issue #159 Cooking UI 1-Screen Polish: implementation complete, PR
OPEN)** — see `docs/reports/TETO_ISSUE-159_COOKING-UI-1SCREEN_Result.md`, audited SHA
`d0085a35c7a5f932deda11ebc5fa74b421ddc86a` (current `main` HEAD at implementation time). A
real-device Fresh Audit found: (1) the ingredient tray's old「このピザにおすすめ」/「その他」
split let a player pick a wrong-for-the-recipe sauce mid-SAUCE-step and was the single biggest
PREPARE overflow contributor; (2) the making-step nav strip only ever rendered during PREPARE,
so a cut-target recipe's own CUT step never appeared consistently; (3) the TOPPING tab's own
「トッピング」label was wide enough to push the trailing BAKE/CUT tabs toward the right edge at
361-390px; (4) `.order-card__hint` clipped several real recipe hints; (5) olive oil was still
hard to read despite Issue #32's own filter; (6) the mini 見本 thumbnail and its own popover
built two independent, disagreeing piece lists for the same recipe (margherita: 2 dots vs. the
popover's real 5). All fixed: `IngredientTray.tsx` now offers only this round's own
`recipe.requiredIngredients` (owned-gated, no heading) — a deliberate, explicitly-authorized
supersession of Issue #86's "Other"/FREE-creativity browsing, which also structurally closes the
sauce-switch gap (nothing else to switch to); `MakingStepTabs.tsx` gained `postSteps`/
`currentPhase` so the same strip now mounts through PREPARE→BAKE→POST_BAKE/CUT consistently,
recipe-aware via the existing `cookingProfiles.ts` SSOT (no new per-recipe branching); a new
`ReferenceThumbnail.tsx` renders the mini thumbnail from the exact same resolved
`pieceGroups`/sauce data the popover already reads. No scoring/economy/Firebase/Lunch
Rush/recipe-data/CI changes (diff-verified). 2088/2088 Vitest + 30/30 Playwright (both
390×844/360×800 projects, plus new explicit 361×800 checks) pass, typecheck/lint/build clean,
before/after screenshots + two Review Playthrough videos (390×844/361×800) delivered as
MP4/H.264 (re-encoded via a full `apt`-installed `ffmpeg`/`libx264` — see the Result Report §7).
**Not merged — PR open, pending the user's own review**, per this task's own explicit
"do not auto-merge" instruction.

**2026-09-21 addendum (Issue #167 Cooking UI 1-Screen 2.0 PR-B: Reference Truth, implementation
complete, PR OPEN)** — see
`docs/reports/TETO_COOKING-UI_1SCREEN-2.0_PRB_Reference-Truth_Result.md`, base `main` SHA
`0d10568175adc486deb729af5d6a8dd0a3257dc6` (PR #158, current HEAD at implementation start).
Fixes 「見本と、実際に作るPizzaStageが別物に見える」: `ReferenceThumbnail`/`ReferencePreview`/
`PlayerReferencePreview` used to each render sauce as a flat, opacity/scale-only proxy shape (no
coverage/shape signal at all) instead of PizzaStage's own real painted heatmap. A new shared
`SauceHeatmapCanvas` (`src/components/SauceHeatmapCanvas.tsx`) extracts PizzaStage's existing
`buildSauceField`→`sauceFieldToRgbaPixels` pipeline unchanged, fed by every Reference view via
the recipe's own deterministic `buildIdealSauceFixture()` deposits and an ideal circular
`doughShape` (`createIdealDoughShape`, `src/logic/doughShape.ts` — the same `DOUGH_RADIUS` the
DOUGH step's own guide ring uses); a new shared `renderPizzaVisualPieces`
(`src/components/PizzaVisualPieces.tsx`) replaces three near-duplicate piece-layout loops (one of
which, plus PizzaStage's own non-cheese topping branch, previously bypassed
`IngredientPieceVisual` entirely). Three independently-named piece-scale custom properties are
now one shared `--piece-scale`. No scoring/economy/Firebase/recipe-data changes (diff-verified);
`getReferencePizza`/`getPlayerReferencePizza`/`SAUCE_TARGET_RADIUS`/`DOUGH_RADIUS` are read-only
inputs, untouched. **Finding:** all 15 shipped recipes now have a `getReferencePizza` fixture, so
`PlayerReferencePreview`'s fallback path is currently unreachable in production (kept as a
defensive path, still fully tested). 2146/2146 Vitest (54 new) + 40/40 Playwright Chromium pass,
typecheck/lint/build clean; WebKit blocked by the same network egress policy PR-A's own Result
Report documented. Screenshots + three Human Verification videos (A: Margherita 390×844, B:
Salsiccia 390×844 — the recipe the user specifically flagged, C: Quattro Formaggi 360×800
topping-heavy regression) delivered as MP4/H.264. **Not merged — PR open, pending the user's own
review**, per this task's own explicit "do not auto-merge" instruction. PR-C (Verification
Hardening, actually running WebKit) remains the next open step on this Issue #167 track.

**2026-09-22 addendum (Pizza Cutting Phase 4B: Full Recipe Expansion, implementation complete, PR
OPEN)** — see `docs/reports/TETO_PIZZA-CUTTING_Phase4B_Full-Recipe-Expansion_Result.md` and its own
Fresh Audit `docs/reports/TETO_PIZZA-CUTTING_Phase3_Expansion_Fresh-Audit.md` (PR #163, docs-only,
re-verified against `main` SHA `4a3e6048de8a784477407a1b4f0ae26b2c36504d` — the same PR-C SHA
addendum above). CUT (`src/logic/cut/*`, Pizza Cutting 1.0) is now available on **all 15** shipped
recipes, not just margherita — `src/data/cookingProfiles.ts` gained an explicit, opt-in
`CUT_ELIGIBLE_RECIPE_IDS` allowlist (Option C from the Fresh Audit) with a pure derivation
function, instead of 14 hand-authored profile entries or baking CUT into
`DEFAULT_COOKING_PROFILE` (the latter rejected outright — it would let a future non-round recipe
silently inherit CUT). `DEFAULT_COOKING_PROFILE` itself is unchanged and never globally
CUT-enabled; a future non-round recipe (calzone, fugazzeta, mezza-e-mezza, siciliana, square pizza)
needs a deliberate allowlist addition after a human re-confirms shape compatibility.
`requestedSliceCount` stays 6 for every eligible recipe. No Scoring 2.0/Completion Gate/Pitz/
economy/Reference Truth/Cooking UI 1-Screen change (diff-verified). Every test that used a real
non-Margherita recipe (funghi/bismarck/marinara) as its "non-CUT" control was migrated to a
synthetic ineligible fixture rather than deleted. 2196/2196 Vitest + 54/54 Chromium Playwright
pass, typecheck/lint/build clean; WebKit CI result pending the PR's own Actions run (not runnable
in the implementing sandbox). Screenshots + four 390×844/360×800 Human Verification videos
(Margherita regression, Salsiccia newly-CUT-enabled, Capricciosa topping-heavy, Lunch Rush
order→CUT→serve) delivered as MP4/H.264. Dedicated Issue #172. **Not merged — PR open, pending the
user's own review**, per this task's own explicit "do not auto-merge" instruction.

**2026-09-22 addendum (Issue #188 Progression 2.0 Phase 1: 172-recipe Mechanic Matrix,
docs/data/tooling-only, PR OPEN)**. Base `main` is `5676ae9d` (the PR #183 Phase-0 merge). The
new artifacts are:

- `docs/design/TETO_RECIPE_172_MECHANIC-MATRIX.md` (the report);
- `docs/design/data/TETO_RECIPE_172_GAME-DESIGN-CANDIDATE_MATRIX.json` (the matrix);
- `docs/design/TETO_RECIPE_172_MECHANIC-MATRIX_ROWS.md` (a generated per-row table);
- `tools/progression2_mechanic_matrix.py` (a deterministic generator and validator; `--check`
  validates only).

Results:

- **Coverage:** 172/172 rows. Under the current `DOUGH → SAUCE → CHEESE/TOPPING → BAKE → CUT`
  flow, 101 are FULL, 55 PARTIAL and 16 NOT_REPRESENTABLE.
- **Capabilities:** the minimum reusable set is 11. The recommended coverage order starts with
  DOUGH_VARIANT, then MULTI_SPREAD_LAYER, then LATE_ADDITION; those three reach 151/172.
- **Collisions:** of the 5 Phase-0 exact-set collision groups, 4 are distinguished by evidenced
  dough/pan/order dimensions. Fugazza/fugazzetta remains a discovery-rule blocker.
- **Decisions:** 27 composition decisions are listed, 9 of them against SHIPPED recipes (nothing
  rewritten). 21 ambiguous-ingredient rows are preserved, not guess-filled.
- **Status:** 85 rows are blocked on a product decision. 56 rows are FULL and decision-ready, the
  content-only pool.

No `src/**` change was made. No ★ threshold or Pitz price was set. The production Progression SSOT
was not touched. **Not merged; the PR is open and pending review.** The next milestone is
Progression 2.0 progression/economy design against this population.

**2026-09-23 addendum (Issue #190 Progression 2.0 Phase 2: discovery / unlock / economy design,
docs/data/tooling-only, PR OPEN)**. Base `main` is `2f9f28e9` (the PR #189 Phase-1 merge). The new
artifacts are:

- `docs/design/TETO_PROGRESSION2_PHASE2_DESIGN.md` (the report and SSOT candidate);
- `docs/design/data/TETO_PROGRESSION2_PHASE2_UNLOCK-MATRIX.json` (the unlock/progression matrix);
- `docs/design/TETO_PROGRESSION2_PHASE2_UNLOCK-GRAPH.md` (generated tables);
- `docs/design/TETO_PROGRESSION2_PHASE2_DECISION-LEDGER.md` (generated A/B/C/D ledger);
- `tools/progression2_phase2_progression.py` (a deterministic generator, simulator and validator;
  `--check` validates only).

Results:

- **Population:** 87 evidence-ready rows plus 14 kept shipped recipes gives 101 targets, all
  reachable. The other 85 rows stay blocked, and none was guess-filled.
- **Zero-recipe start:** the first bake is a Margherita discovery only if the shipped Margherita
  composition is kept (decision A-01). Under strict evidence there is no deadlock, but the starter
  trio discovers nothing. The first bakes are Pitz-paying "original pizzas", and the first discovery
  (Melanzane) needs a purchase.
- **Recommended curve:** Hybrid ⭐ (+2 per discovery, +1 at ★3/4/5), gates at 0.6 × discoverable,
  tiered prices 60/100/140/180, stock 10 portions with +10 restock, a ★1 Pitz floor plus a +50
  discovery bonus, Teto hints, and mechanics taught one at a time every 6 discoveries from
  discovery 14. This configuration has **0 deadlocks across 12 player models**.
- **Negative controls:** the fixed ⭐ ladder and the current ★1 = ×0 reward both deadlock.
- **Phase 3:** start with P3-1, the headless free-cook discovery matcher and save v3.

No `src/**` change was made. The production Progression SSOT was not touched. **Not merged; the PR
is open and pending review.**

**2026-09-23 addendum (Issue #192 Progression 2.0 Phase 3-1: runtime signature → discovery
foundation, PR OPEN)**. Base `main` is `9c22ef2e` (the PR #191 Phase-2 merge). See
`docs/reports/TETO_PROGRESSION2_P3-1_DISCOVERY-FOUNDATION_Result.md`. Headless foundation, no
visible UI change:

- `signatureOfPizza` builds a typed runtime signature. Every Phase-2 dimension is tagged
  OBSERVED, FIXED_BY_FLOW or UNAVAILABLE; shape and zones are UNAVAILABLE.
- `matchDiscovery`/`evaluateDiscovery` is an exact-match rule with no ingredients-only fallback.
  It handles blocked rows and 0/1/many matches.
- `RECIPE_DISCOVERY_CATALOG` holds the 15 production recipes, pinned to the Phase-2 JSON.
- REGISTER_TO_DEX records the outcome in the transient `lastDiscovery`. The selected-recipe Dex
  write is unchanged, and an exact match to another undiscovered recipe is also written.

There is no save schema change. The unit suite is 2377/2377 (53 new) and Chromium E2E is 102/102.
Phase 3-2 blockers are listed in that report's §6, starting with the still-open A-01…A-05 owner
decisions and the absence of a free-cook entry point.

**2026-09-23 addendum (Issue #194 Progression 2.0 Phase 3-2: Free Cooking / owned-ingredient
selection, PR OPEN)**. Base `main` is `5cf59f94` (the PR #193 Phase-3-1 merge). See
`docs/reports/TETO_PROGRESSION2_P3-2_FREE-COOKING_Result.md`.

- HOME's new 「🎨 フリークッキング」 opens `START_FREE_COOK`, a FREE round with no recipe. It uses
  the inert `FREE_COOK_RECIPE` sentinel, has a transient `GameState.freeCook` flag, and gets the
  default 4-step profile.
- The tray lists every OWNED ingredient in the step's category, paged 6 at a time. Owned
  ingredients with 0 stock stay listed but disabled, following the existing EP3 contract. The
  recipe-guided tray is unchanged.
- `CONFIRM_BAKE` resolves the pizza. The recipe-free completion rule uses at least one item and a
  generic bake window of 58–78 (the median of the recipe windows). The pizza then goes through
  the Phase 3-1 matcher and the matched recipe's own gate:
  - a MATCHED pizza becomes that recipe's round, and the unchanged REGISTER_TO_DEX path handles
    NEW (exactly once) or KNOWN;
  - anything else is an unscored ORIGINAL result, which is not a failure and writes nothing to
    the Dex or Pitz.

There is no save schema change. The unit suite is 2406/2406 (29 new) and Chromium E2E is 106/106.
WebKit is covered by the CI job. Open follow-ups are listed in that report's §6: the ORIGINAL
Pitz reward belongs to P3-3, and onboarding and hint tiers are also pending.

**2026-09-23 addendum (Progression 2.0 Phase 3-4 Production: Pre-Implementation Audit,
docs-only, PR OPEN)**. Audited `main` is `1e73a7d3` (the PR #199 Phase-3-3 merge). See
`docs/reports/PROGRESSION-2.0_PHASE-3-4_PreImplementation-Audit.md`, its companion
`PROGRESSION-2.0_PHASE-3-4_Implementation-Matrix.json`, and the generated graph under
`docs/reports/data/`.

- The Phase 3-4 authority (105 materials, 3 initial OWNED, 102 purchasable, 101 targets) is
  re-verified with no deadlock. Production still runs EP1/EP4 on 15 recipes and 22 ingredients.
- There are three P0 design risks. The EP1 chain combined with authority gates deadlocks after
  Margherita. Authority gates on the 15-recipe runtime leave 5 shipped recipes unreachable at
  the guaranteed-minimum ⭐. Two of them (genovese and quattro-formaggi) are unreachable even at
  the maximum ★5. Retiring recipe unlock without the Starter Grant grants everything.
- New owner decision **OD-03**: the content projection policy. Authority values verbatim plus
  content tranches is recommended only if the owner accepts that genovese and quattro-formaggi
  are temporarily undiscoverable for new players.
- Slices 3-4A…3-4H. The first slice is **3-4A** (the headless rules foundation). Lunch Rush
  depends on Issue #200 DISCOVERED_ONLY_MISSION_POOL (PR #202).

> Fresh GitHub/main state always wins if this document becomes stale.

## Discovery Hint 5.0 — Sub-topping Classification Ladder (Issue #292, H5-0)

**Read first for any Hint 5.0 work:** `docs/design/TETO_DISCOVERY-HINT-5_H5-0_FINAL-DESIGN.md`.
The Fresh Audit behind it is `docs/reports/TETO_HINT-5_SUB-TOPPING-CLASSIFICATION-LADDER_Fresh-Audit.md`.

- **Goal:** every sub-topping, down to the last one, can get a classification hint (🥩 肉系 …).
  The goal is not to tell the player the last ingredient's name.
- **Approved Owner Decisions (2026-09-28):** P1, P2, P3, C1, C2, C3, C4, U1 and E3.
  - no k ≥ 2 for the classification;
  - deduction ≠ disclosure;
  - a single linear ladder with no FREE LEAK;
  - sub-topping names are never sold;
  - authored `hintKeyToppingId` / `hintSubToppingOrder`.
- **Round 2 (2026-09-28):**
  - **pricing = P-C** (sauce / cheese / key 10, structure 5, each classification 5, no cap);
  - the 7 existing families only (display-only labels, and the emoji must never equal an
    ingredient's emoji);
  - no E3b courtesy grant and no M1 free-key carry-over;
  - T-COV: runtime 25 / 29 proceed, with a fail-fast taxonomy gate and no silent fallback. PR #293
    is the reference audit.
- **Round 7 (2026-10-10):** key-free BASE rung, ANSWERED_CREDITED, α / β sub-order decisions and the #436 tag scope: `docs/decisions/TETO_HINT-5_BASE-RUNG_OWNER-DECISIONS.md` (docs only; PR-D / PR-E implement it).
- **Round 3:** C1a approved (basil / none / onion / eggplant / tuna) together with the C1 key-topping principle. 3 of the 20 remaining seeds break it (capricciosa, pizza-portuguesa, puttanesca), which is OD-H5-C1b and blocks H5-1.
- **H5-1** (the unwired pure layer, `de11ae2`) is done.
- **H5-2** (reducer wiring behind `HINT5_LADDER_ENABLED`, OFF in every build) is done. See
  `docs/reports/TETO_DISCOVERY-HINT-5_H5-2_Reducer-Flag_Result.md`.
- **OD-H5-M3 = D** (round 5): legacy facts never change the pre-purchase view. An ALL-known rung
  completes for 0 Pitz only at request time; PARTIAL / NONE known pay the normal price.
- **H5-3** (the ladder sheet + M3, flag still OFF; DEV-only opt-in `localStorage["teto.dev.hint5Ladder"]="1"`)
  is done. See `docs/reports/TETO_DISCOVERY-HINT-5_H5-3_Ladder-UI_Result.md`.
- **H5-4 Fresh Gate** (`5eadb96`): `docs/reports/TETO_DISCOVERY-HINT-5_H5-4_Fresh-Gate.md`.
- **Round 6 (Owner):** P4-CHEESE and P4b adopted (a paid 「なし」 answer after purchase, `h5:cheese` / `h5:key`);
  P4-SAUCE **reserved for TQ-1D** (「ソース：なし」 = Technique `no-sauce`, TQ P2 / P6) — *resolved by TQ-1D (2026-10-05): Aussie is key-free and has no SAUCE rung; RESERVED is not revived*; M2 = all 25; RETIRE
  (flag ON ends the 材料 / 構成 / 特徴 purchases).
- **H5-4** (round 6 behind the flag; all 25 recipes complete the ladder with the flag ON) is done. See
  `docs/reports/TETO_DISCOVERY-HINT-5_H5-4_Round6-Enablement_Result.md`. **The production flag stays OFF.**
- **H5-5 Preview + Owner iPhone HV (2026-09-29): A to G = PASS, 7 / 7** (Owner-reported; screenshots are not committed).
  Preview built from `4d090b5` (PR #298). Known Preview-only visual issue: the Preview badge partly overlaps the
  last sheet line (`pointer-events: none`); not a production blocker. See the Production Activation Gate report §12
  and the H5-5 Result §9. Final Gate verdict: READY FOR PRODUCTION ACTIVATION (the flag is still OFF).
- **H5-6 Production Activation (PR open, not merged until the Owner says so):** `HINT5_LADDER_PRODUCTION_DEFAULT = true`
  in `src/logic/discovery/hint5Flag.ts`; rollback = set it back to `false`. The old DEV opt-IN is gone; a DEV-only
  opt-OUT (`teto.dev.hint5Ladder = "0"`) keeps the pre-Hint-5.0 suites runnable. Preview helper / seeds / badge are
  still compiled out of production (isolation gate).
- **Open:** merging the H5-6 activation PR (the Owner decides). OD-H5-P4-SAUCE was resolved by TQ-1D (Aussie only).
  The re-audit tripwire (G7) and the RESERVED gate now allow exactly one sauceless / Technique recipe (`aussie`, key-free, no SAUCE rung); any other one fails the build on purpose.

## Ingredient Category Tabs 1.0 — Builder decision (Owner, 2026-09-29; docs-only)

**Status: BUILDER CATEGORY-TABS DECISION CLOSED.** Full record:
`docs/reports/TETO_LARGE-CATALOG-UX_x_CATEGORY-TABS_Fresh-Reconciliation-Audit.md` §9.

**Current state (main `b21c978`, 2026-09-29):** Phase 1 shelf foundation (#299), **Phase 3 Shop
(#301) COMPLETE**, **Phase 4 Ingredients (#302) COMPLETE**; **Builder tray Category Tabs CLOSED**
(the old Phase 2 is cancelled); PR #272 is **REBASE / REVISE LATER** (before LC-2); counts stay
deferred to Phase 5. Historical reports that still mention OD-CT-1 or a Phase 2 Builder are not
edited; this section supersedes them.

- **OD-CT-1 is WITHDRAWN.** "FREE Cooking with > 6 candidate toppings shows family tabs in the
  Builder tray" is retracted. Replacement: **the Builder tray shows no family tabs; family
  filtering is provided by the Large Catalog UX 食材庫 sheet** (reusing `ShelfChips`).
- OD-B1: no family chip in the tray, so the #197 vs OD-CT-5 conflict on the tray is resolved.
  Where a future 食材庫 sheet filter / page / working-set change would hide the selected
  ingredient, PR #197's existing rule applies: an invisible selection is cleared.
- OD-B2: Builder family filtering lives in the 食材庫 sheet, not in the tray.
- OD-B3: the pizza stage floor wins; no ~40–52px row is added to the tray for family filtering.
- OD-B4: any future FREE-Cooking-only gate must exclude Dinner explicitly, not rely on `freeCook`.
- OD-B5: the Hint 5 privacy contract is unchanged; no new k>=2 coarsening rule.
- Unchanged: Phase 3 Shop and Phase 4 Ingredients are done (see the current state above); no
  counts before Phase 5 (OD-CT-6, `familyCounts` stays unused); PR #272 is untouched and stays
  "rebase/revise before LC-2" (verdict B). No production code changed by this decision.

## Ingredient Taxonomy — Fresh Audit + S-0 sync (Owner, 2026-10-03; docs / audit tool only)

Full record: `docs/reports/TETO_INGREDIENT-TAXONOMY_x_CATALOG-SELECTION_Fresh-Audit.md` (§16); data:
`docs/reports/data/TETO_INGREDIENT-TAXONOMY_PRODUCTION30_Fresh-Audit.json`.

- **Current production taxonomy authority (main `fbd5305`): 30 ingredients (sauce 3 / cheese 4 / topping 23), 23 topping → family
  rows, 9 shelves, 30 / 30 classified, 0 unclassified, 0 conflicts.** `chicken` shipped in #342 with its `meat` row (OD-T7).
  The earlier "29 / 22" values elsewhere in this file and in older reports are **historical** (their own audited time) and are kept.
- The shared taxonomy and the category chips are **already implemented and live** (Shop #301, Ingredients #302, 食材庫 LC-R3..R5-b).
  Wording: **ROLE** = `Ingredient.category` (sauce / cheese / topping, = making step); **FAMILY** = 7 ids, toppings only (1 ingredient =
  1 family); **SHELF** = derived view (role for sauce / cheese, family for toppings), never stored. **Family ids are persisted**
  (`attr:family:<id>` in `discoveryHintFacts`) and must never be renamed / split / merged; labels may change.
- Owner Decisions: **OD-1** unify the player-facing topping ROLE word to 「具材」 (direction only; no UI change yet; the affected
  displays are recorded in the audit §16.2). **OD-1b (confirmed 2026-10-03):** no bulk replacement of 「トッピング」. Only places that
  show `topping` as a **category / role name** to the player change (audit §16.2 rows 1–5). Unchanged: natural cooking-action wording,
  placement / operation explanations, `キートッピング` (kept for compatibility; the deprecation policy for new designs stays),
  `サブトッピング` (handled separately on the #360 / Hint 5.0 side), internal ids / enums / variables, historical docs.
  **OD-2** family `other` stays 「その他」 (chip) / 「ちょっと変わった材料」 (Hint). **OD-3** #272 / #307 reconcile, do not close
  without the Owner. **OD-4** sauce / cheese sub-division deferred to the 105-ingredient Scale Audit. **OD-5** hand capacity 9 / 12
  was undecided with the R6 390×844 real-device comparison as the gate; **decided 12 on 2026-10-03** (see the 2026-10-03 addendum above). **OD-6** future-ingredient categories (mascarpone / honey /
  nutella-spread …) are confirmed on the 53 / 172 Scale Audit side; nothing is added to the production taxonomy by inference.
- `tools/ingredient_taxonomy_hcg_authority_audit.py --sha fbd5305… --check` is re-synced (OK). It stays a point-in-time check: the next
  runtime-introduction PR that adds a taxonomy row must update its pinned hashes and `SHIPPED_SINCE_AUDIT` in the same PR.

## Large Catalog UX — current SSOT (Owner, 2026-09-29; docs-only)

Authority: `docs/reports/TETO_LARGE-CATALOG-UX_Fresh-Rebase-Revision-Gate.md` (§17 for the decisions). Older #272
design docs and wireframes are historical where they disagree.

- **OD-1:** hand + pantry (食材庫) ships for **FREE Cooking only**; Dinner keeps the paged tray. FREE gate =
  `isFreeCookingRound(state)` (`roundKind === "FREE_COOK"`) **and** `dinner === null` — never `freeCook` alone,
  never `recipeFreeTray`. Dinner is a separate audit after the FREE version.
- **OD-2:** pantry picks (kept across filter / search / shelf, shown in a pinned 「選択中」 area, never hidden) and
  Builder `selectedIngredientId` (PR #197: cleared when it leaves the visible set) are **separate states**.
- **OD-4:** PR #272 (`f5b0ab5`) is frozen as the porting source and is **not rebased in place**. Work continues on
  a fresh branch from main, slice by slice (LC-R0 foundation port → R1 shelf reconciliation → R2 hand → R3 pantry
  shell → R4 ShelfChips → R5 search / picks / selection → R6 mobile / a11y / HV). Closing #272 as superseded is
  decided after the new branch is established.
- **LC-R0 DONE (branch `claude/lc-r0-fresh-main-foundation`, no PR):** `src/logic/catalog/**` foundation ported from #272 without
  the family / taxonomy / counts authority; unwired. Result: `docs/reports/TETO_LARGE-CATALOG-UX_LC-R0_Foundation-Migration_Result.md`. Next: LC-R1 (only on Owner go).
- **LC-R1 DONE (branch `claude/lc-r1-shelf-authority`, no PR):** catalog `shelf` copied from `ingredientShelf()`; `queryCatalog({ shelves })`; unclassified fail-closed; unwired. Result: `docs/reports/TETO_LARGE-CATALOG-UX_LC-R1_Shelf-Authority_Result.md`. Next: LC-R2 only on Owner go.
- **LC-R2 DONE (branch `claude/lc-r2-working-set-foundation`, no PR):** FREE-only eligibility gate (`roundKind === "FREE_COOK"` and `dinner === null`), hand operations, #197 selection rule, capacity policy (9 / 12, enforcement OFF), Human Feel measurement harness; unwired. Result: `docs/reports/TETO_LARGE-CATALOG-UX_LC-R2_Working-Set-Foundation_Result.md`. Next: LC-R3 only on Owner go.
- **LC-R3 MERGED / COMPLETE (PR #305, merge commit `3b0da33b0ca4ebc1deaefcb357b4181511621863`):** 食材庫 entry (in the existing pager row) + read-only pantry sheet shell on the FREE Cooking cooking screen (`isLargeCatalogEligible` and PREPARE tray screen); stage unchanged; enforcement OFF. Post-merge Deploy and E2E WebKit (run #346) green. Result: `docs/reports/TETO_LARGE-CATALOG-UX_LC-R3_Pantry-Shell_Result.md`. OD-R2-1: 12 is the design candidate (not final; decide before enforcement, R5/R6); OD-R2-2: "new" tier derives from `ownedIngredientIds` acquisition order ("recently acquired", no new save field); OD-R2-3: session-only, no save change.
- **LC-R4 (Pantry shelf filtering) — Owner-confirmed decisions** (audit: `docs/reports/TETO_LARGE-CATALOG-UX_LC-R4_Shelf-Filtering_Pre-Implementation-Audit.md`):
  - **OD-R4-1:** R4 keeps the active-category pantry (sauce step = sauce only; cheese step = cheese only; topping step = shelf filtering inside the topping category). `ShelfChips` only when the current OWNED rows hold ≥ 2 shelves ("すべて" + represented shelves, derived from OWNED rows, no counts). `shelf === null` shows under 「すべて」 only. No cross-category pantry in R4; revisit in the R5 Fresh Audit.
  - **OD-R4-2:** closing and reopening the pantry resets the shelf filter to 「すべて」; not saved, not lifted into `GameState`.
  - **OD-R4-3:** R5 separates pantry availability from pager availability; a pantry entry that disappears with the pager after hand enforcement is forbidden. R4 leaves the `dockReserve.pager` gate unchanged; final placement decided in the R5 Fresh Audit.
  - **#197 in R4:** pantry shelf filtering does not change the Builder tray's visible set, so `selectedIngredientId` is NOT cleared and `selectionAfterVisibleChange` is NOT wired in R4. #197 applies from R5, when the Builder hand visible set actually changes (separate from OD-2 picks).
  - **LC-R4 MERGED / COMPLETE (PR #306, merge commit `12725eb3461583a5349259868fe2e7163b3eacf0`; PR HEAD `ead02fb`):** pantry `ShelfChips` in a fixed slot (>= 2 represented shelves, reset to 「すべて」 on reopen, list `scrollTop` reset on filter change); production = `IngredientPantry.tsx` + `App.css` (append-only). Pre-merge CI 9/9 (WebKit 4 shards, WebKit Gate, Layout Contract Gate), mutation 52/52; post-merge Deploy #220 and E2E WebKit #348 green. Result: `docs/reports/TETO_LARGE-CATALOG-UX_LC-R4_Shelf-Filtering_Result.md`. Next: R5 — Owner Decision Review (OD-R5-1〜12) before any R5 implementation. *(Absorbed from open PR #307 by the S-0 branch, text unchanged; this "Next" is historical: R5-a … R5-e-h have landed since, see below.)*
- **LC-R5-a MERGED (PR #308, merge commit `21dc0a6`):** pantry availability (`pantryWorthwhile` / `utilityRow`) separated from the pager (OD-R5-10).
- **LC-R5-b MERGED / COMPLETE (PR #310, merge commit `b35739ad51380d621d994e46f9876a007630e360`; post-merge Deploy + WebKit PASS):** pantry search field (owned rows of the active category > 6), the three Owner-approved search-only aliases (onion 玉ねぎ / egg 卵 / mozzarella モッツァレラチーズ; `src/data/ingredientSearchAliases.ts`), the IME contract (no list update during a composition, `compositionend` applies the confirmed text), Enter / Escape / focus contract, and Mode C keyboard fit (pantry-only `visualViewport`, CSS ceiling fallback; sheet baseline = shell ceiling). Authority: R5-b PreAudit §15〜§18 (Real-Device Discovery PASSED, Mode C adopted; branch `claude/lc-r5b-pre-audit-mbinf3` @ `77482f5`). `HAND_ENFORCEMENT_ENABLED` still `false`; no pins / hand / #197 / selected strip (R5-c+), no save change. Result: `docs/reports/TETO_LARGE-CATALOG-UX_LC-R5b_Search-Keyboard-Fit_Result.md`. Real-iPhone HV of this build (Safari + standalone, IME, keyboard fit, geometry recovery): **PASS** (Owner, Preview `7bf1486`). Next: PR review / merge (Owner). Out of scope, unchanged: R5-c (pins / hand / selected strip), #197 wiring, enforcement.
- **LC-R5-c Fresh Audit (branch `claude/lc-r5c-fresh-audit`, docs / tools only, audited main `b35739a`):** `docs/reports/TETO_LARGE-CATALOG-UX_LC-R5c_Fresh-Audit.md` (measurements: `docs/reports/data/TETO_LARGE-CATALOG-UX_LC-R5c_GEOMETRY.json`). 360×640 keyboard (K=338, simulated) leaves 87px of list (1 row, 15.8px spare): a fixed 44px strip, a 24–32px compact summary or a strip replacing the subtitle all drop to 0 rows. Recommended: D (normal = fixed strip while ≥1 pin; keyboard / Mode C = no strip, tile 📌 badge only), optional subtitle merge. Verdict **B. OWNER DECISION REQUIRED** (OD-R5c-1 production exposure of pin UI vs IVP §4 dormancy; OD-R5c-2/3 UI option and its fit with OD-2 / OD-R5-5; OD-R5c-4 subtitle merge; OD-R5c-5 tile tap during keyboard → HV). No production change; R5-c not started.
  - **LC-R5-c Owner Decisions (CONFIRMED):** **OD-R5c-1** R5-c = pin foundation only; the production pin UI stays hidden and goes public together with hand behaviour when R6 enables `HAND_ENFORCEMENT_ENABLED`. **OD-R5c-2** future UI = 方式 D (strip normally; auto-hidden while the keyboard is shown; tile badge / `aria-pressed` / re-tap unpin kept). **OD-R5c-3** the keyboard-time hide is a responsive adaptation, not a user collapsible; OD-2 "never hidden" = the pin state stays reachable. **OD-R5c-4** no subtitle → title merge (R5-b header geometry kept). **OD-R5c-5** tile tap during the keyboard (close vs keep focus) decided at R6 real-device HV.
- **LC-R5-c DORMANT FOUNDATION (branch `claude/lc-r5c-dormant-pin-foundation`, no PR):** `pinEdit` (Model D pure rules), App-level session-only `HandSession`, pantry pin UI behind `handEditing = HAND_ENFORCEMENT_ENABLED` (false ⇒ production DOM byte-identical to R5-b), 方式 D CSS; #197 no-clear pinned; mutation M83〜M97. Result: `docs/reports/TETO_LARGE-CATALOG-UX_LC-R5c_Dormant-Pin-Foundation_Result.md`. Not started: R5-d (tray reads the hand + page-level #197), R6.
- **LC-R5-d Fresh Audit (branch `claude/lc-r5d-fresh-audit-2wa5cy`, docs / tools only, audited main `e14f33e`):** `docs/reports/TETO_LARGE-CATALOG-UX_LC-R5d_Fresh-Audit.md` (probe: `tools/large-catalog-ux/r5d-hand-probe.test.ts` → `docs/reports/data/TETO_LARGE-CATALOG-UX_LC-R5d_PROBE.json`). Findings: `selectWorkingSet.items` is source-ordered (the tray must be catalog-ordered or every placement / harmless pin resets the page and clears the selection); placed > capacity is evicted by current code (unreachable with tray-only placement). Recommended: pure `handTrayTransition` + render-phase derivation (App selection, tray page), flag-off = `trayHand null` = current tray code path. Verdict **B. OWNER DECISION REQUIRED** (OD-R5d-1 #197 trigger R-α vs R-β — blocks R5-d; OD-R5d-2 placed fail-safe; OD-R5d-3 overflow semantics, recommend C). No production change; R5-d not started.
  - **LC-R5-d Owner Decisions (CONFIRMED):** **OD-R5d-1** R-α: an actual tray-hand change → page 0 → keep `selectedIngredientId` only if it is on the new page 0, else clear; working-set priority selects hand *membership* only, the tray shows **catalog order**, and a priority-only reorder (same set, same catalog order) is NOT a hand change. **OD-R5d-2** placed ingredients are protected even beyond capacity (safety contract). **OD-R5d-3** Model C: placed first, only the remaining slots are pinnable, an accepted pin is always in the visible hand; the capacity-full feedback UI is R6. Capacity 9 vs 12 stays undecided (R6 real-device Human Feel Gate). Plan: `docs/reports/TETO_LARGE-CATALOG-UX_LC-R5d_Implementation-Plan.md`.
  - **LC-R5-d IMPLEMENTED (branch `claude/lc-r5d-fresh-audit-2wa5cy`, no PR):** dormant tray hand — pure `handTray` (catalog-ordered hand, page-level #197 transition, Model C pin fit), placed protection beyond capacity, App render-phase derivation, tray `handIds` (hand mode only); flag false ⇒ `trayHandIds = null` ⇒ production tray / pantry / geometry unchanged, no save change. Mutation M98〜M114 17/17 killed. Result: `docs/reports/TETO_LARGE-CATALOG-UX_LC-R5d_Dormant-Tray-Hand_Result.md`. Not started: R5-e, R6 (capacity 9 vs 12 undecided).
- **LC-R5-e Fresh Audit (branch `claude/lc-r5-e-fresh-audit-ay8yrj`, docs / tools only, audited main `eb6c32d`):** `docs/reports/TETO_LARGE-CATALOG-UX_LC-R5e_Fresh-Audit.md` (activation readiness; probe `tools/large-catalog-ux/r5e-activation-mutants.mjs`). Privacy PASS, OFF = R5-d, OD-R5d-1〜3 match current code, 9 / 12 give identical stage geometry. Findings: F-6 no committed test guards the App-level #197 clear (E6 survives; a hidden selection places a piece when it is removed), F-1 pin UI is a no-op on inactive categories (sauce / cheese always), F-3 capacity rejection is silent, ON tests mock `handCapacityFor`. Verdict **C. HARDENING REQUIRED BEFORE R6** (test-only slice R5-e-h: H-1〜H-8; M1〜M114 re-run 117/118 killed, M10b stale since R5-d — its current-line equivalent E12 is killed) + OD-R5e-1〜5. No production change; R6 not started.
  - **LC-R5-e Owner Decisions (CONFIRMED):** **OD-R5e-1** pin UI only for a category whose hand is ACTIVE (none for sauce / cheese or topping <= capacity). **OD-R5e-2** hand mode drops unpinned inventory-0 toppings from the tray (pantry keeps them at ×0); an existing pinned ×0 stays on the tray and can be unpinned. **OD-R5e-3** the capacity-rejection UI shows no capacity number (e.g. 「手元がいっぱいです。使わない食材のピンを外してね」); 9 vs 12 stays open until the R6 Human Feel Gate. **OD-R5e-4** Preview-only activation, fail-closed (production can never use the Preview override); mechanism decided in R6-a after a build / deploy audit. **OD-R5e-5** order R5-e-h → R6-a〜R6-e; re-check the R6 slice boundaries from current main after R5-e-h.
  - **LC-R5-e-h HARDENING (same branch, test / tooling / docs only, base main `d727030`):** Vitest projects `hand-on-9` / `hand-on-12` compile the REAL `handPolicy.ts` ON (fail-closed transform, no `vi.mock`); App ON suites run for both candidates; H-1 #197 side-effect gate (E6 killed), H-3 key-guard gate (E2 killed), H-4 visible-page invariant, H-5 in-step activation contract + PREPARE ownership / stock invariant, H-6 lifecycle / guided / Lunch Rush / Dinner isolation, H-7 no selection restore, H-8 M10b re-targeted. Mutation M1〜M114 118/118 killed; E1〜E12 10/12 (E4 equivalent, E5 intentionally survives: no test depends on the undecided shipped capacity). Full Vitest on main `22263bd` + branch: 279 files / 5333 passed. Verdict **A. R5-e HARDENING COMPLETE / R6 AUDIT-READY** (report §21 / §22). No production change; flag false; capacity undecided; R6 not started — next: re-check the R6 slice boundaries from current main (OD-R5e-5).
- Standing: `ingredientShelf` = membership authority, `catalogQuery` = owned / filter / search / sort engine,
  `ShelfChips` = presentation; no counts before Phase 5; **hand capacity = 12 (OD-5, 2026-10-03; the former "9 vs 12 by Human Feel" is closed)**;
  no tray family chips (OD-B1〜B5).

## Cooking Techniques 1.0 — authority (TQ-1C-0, Issue #285)

**Read first for any technique work (TQ-1C, TQ-1D and later):**
`docs/design/TETO_COOKING-TECHNIQUES_1.0_SSOT.md`. It wins over the detailed docs below.

- Recipe discovery is *what* you made; technique discovery is *how* you made it. The two are
  independent: the matcher never reads the technique ledger (INV-TQ-NB).
- Techniques are never bought or taught directly, and earn no ★ or Pitz. When a technique and a
  recipe are discovered together, the technique is revealed first, and the save happens in the
  same one REGISTER_TO_DEX transition.
- **Where discovery happens** (OD-TQ1C-3):
  - the usage path (recognising how a pizza was made) runs in Free Cooking only;
  - the recipe path (INV-TQ-1: a discovered recipe implies its techniques) runs in every FREE
    round;
  - Lunch Rush and Dinner never discover a technique.
- **Near-miss privacy** (OD-TQ1C-2): the k ≥ 2 rule exists as pure code (`nearMissPrivacy.ts`) but is **not
  wired**: production's RESULT near-miss is the single neutral line (Near/Far Neutralization), so no
  directional SAUCE_ONLY line exists, and the Owner does not revive near-miss production wiring (TQ-1D).
- **INV-TQ-4 (TQ-1D):** a technique no recipe requires is never recognised. `aussie` (TQ-1D) is the one production
  recipe that requires `no-sauce`, so the loop is live: the affordance opens at ladder step 12 (onion),
  counting only `ladderCredit` discoveries (OD-TQ1D-2).
- **DH4 privacy re-gate (contract, OD-DH4-PROD-1):** 構成 / 特徴 hints are live in production
  (DH4-PROD, #290). TQ-1D re-ran `src/logic/discovery/deductionProduction.gate.test.ts` and the DH4 privacy
  sweeps with Aussie included and passes them; the gate now pins `aussie` as the only technique recipe.
- **Merged so far:** LAD-1 `4f7443a` (#268), TQ-1A `73c8ad0` (#273), TQ-1B `bcac961` (#271) and TQ-1C. TQ-1D (Aussie,
  the technique stage and Dex section) is in its PR. The ledger `discoveredTechniqueIds` is in the save (schema v2,
  unchanged); scoring parity is pinned (225 rows + one fixture per added recipe, `aussie` included).
- **Detailed docs:** `docs/design/TETO_COOKING-TECHNIQUES_1.0_FINAL-IMPLEMENTATION-GATE.md`
  (the Owner authority record), `..._OWNER-DECISION-GATE.md` (the rules) and
  `..._TQ-1C_PRE-IMPLEMENTATION-GATE.md` (the TQ-1C wiring map and test plan).
- **Not on main:** the 172-row technique audit, its data and its generator tools stay on the
  design archive (branch `claude/cooking-techniques-design-n0qfwj`, commit `ab77b82`).

## Discovery 3.x — Contract 2.1: RESULT-based identification (implemented; Production ON)

**Authority:** `docs/decisions/TETO_ANTI-ORACLE-CONTRACT_2.1.md` (read first for any Research / identification work).
**Implementation:** PR #363, merged as `60dc604bd8f5b67ea7a1b8d4308f9a4c85d04cd9` on `main` (slices S1–S6, S5.1, Codex P2 fix).
Final verification report: `docs/reports/TETO_ANTI-ORACLE-CONTRACT-2.1_S6_Final-Verification_Result.md`.

- **Behavior.** The explicit Research Target stays; the Contract 2.0 pre-attempt picker / selection / LOCK is removed. After a
  Research attempt, the RESULT shows 「今回の試作結果」: **○** = newly learned in this attempt, **×** = newly learned not in the
  researched pizza, **✓** (used-ingredients list only) = known before the attempt. Rows run sauce → cheese → topping in the player's
  placement order. Topping cap K = 3: with 4+ unknown toppings there is no individual topping row, only
  「トッピングは一度に3種類まで調べられるよ」.
- **Known ingredients** (unlock fact + stored `ing:` facts, taken once in REGISTER_TO_DEX) are excluded from the panel, from K and
  from the Trial Notebook. The Owner decided that an ingredient made known by a Hint bought during PREPARE is also excluded.
- **Persistence.** Only ○ persists, as the existing `discoveryHintFacts[target]` `ing:<id>`. × and over-cap toppings are never saved.
  `lastResearchRows` (labelJa, rows, toppingOverCap, known snapshot) and `researchTargetValidAtStart` are session-only. **No save
  schema change, no migration.**
- **Trial Notebook.** A `RESEARCH_ROWS` feedback line in the existing `{kind, textJa}` schema (fixed public label, no truncation,
  zero judgments → null; same-combination retry replaces the line).
- **Oracle guards.** Targetless attempts and cross-recipe / NEW discoveries get no membership result. No count, distance, Near/Far
  or direct 「ソースなし」/「チーズなし」 wording. Membership is independent of the matcher outcome and cooking quality
  (ORIGINAL / AMBIGUOUS / INCOMPLETE_MATCH are identical).
- **Last stock (OD-RB-18).** The attempt that consumes the target's last stock keeps its result. Validity is snapshotted at round start
  (`researchTargetValidAtStart`), so the following retry — whose target is no longer valid at start — gets no result, while the
  research context card (#362) still carries on.
- **Flag.** `RESEARCH_IDENTIFY_ENABLED` is reused (Production default **true** since PR #366, `RESEARCH_IDENTIFY_PRODUCTION_DEFAULT = true`; dev / Preview ON; no Production opt-out). OFF = pre-Contract-2.1 behavior; rollback = set the default back to `false`.
- **Layout fix.** The Research RESULT action bar (168px) needed more bottom reserve than the shared 130px: `.result-panel--research`
  uses 176px.
- **Verification.** Owner HV and Re-HV passed on iPhone Preview; full Vitest 5927 passed / 1 skipped; Chromium 390×844 and 360×800
  green; WebKit green on the PR and on `main`; Codex latest-head clean; the P2 was fixed before merge.
- **Owner Preview HV (post-merge): PASS.** Preview `PREVIEW · PR#363 · 60dc604` (built from `main` `60dc604`), real iPhone. Confirmed:
  Research Target, trial, RESULT ○, known ingredient ✓ on the next attempt, ×-judgment for another ingredient, Trial Notebook, retry,
  known ingredients reflected in the Research header, NEW PIZZA discovery, and no stale Research result panel on the NEW PIZZA screen.
- **UX follow-up (non-blocking, not an Activation blocker):** the Trial Notebook `RESEARCH_ROWS` display works but has room to be
  more readable as a player-facing note. Tracked as a separate UX item; no change in this PR.
- **Activation Gate C (2026-10-03): READY = YES — not a flag-ON permission.** Attempt-aware simulation, economy and invariants:
  `docs/reports/TETO_CONTRACT-2.1_ACTIVATION-GATE-C_Result.md` (+ `…STAR3-FULL-REPLAY_Fresh-Authority-Audit.md`). Owner Decision: `★3-FULL replay ≤ 1`
  is not a Gate C condition (it was a direct-bake observation); ★3-FULL replay 3–8 / refill 510–890 Pitz are recorded for post-Production
  re-evaluation. The flag change was a separate step: done in PR #366.
- **Production activation (done, 2026-10-03).** PR #366 MERGED; deployed source `fbd5305fb9452e0a6d38b188dd6f3099898a7ae8`; `RESEARCH_IDENTIFY_PRODUCTION_DEFAULT = true`;
  Production Pages deploy #262 SUCCESS; **Owner Production iPhone HV = PASS, Production blocker = NONE.** The Owner HV covered the Research Target → trial →
  RESULT × / ○ → Trial Notebook → retry → prior-○ ✓ → NEW PIZZA flow. Last-stock boundary, topping > K=3, ×-not-persisted after reload and 360×800 on a real device
  were **not** repeated in the Owner HV (automated evidence only). Record, evidence split and rollback: `docs/reports/TETO_CONTRACT-2.1_PRODUCTION-POST-ACTIVATION-HV-CHECKLIST.md`.
- **Not done (separate gates):** the 53 / 172-recipe Scale Audit (Expansion Gate A / §13.1), the post-Production re-evaluation of
  ★3-FULL replay / refill cost (Gate C §12.1), and the Trial Notebook readability UX follow-up.


**Issue #373 — HOME 「レシピ発見」 routing (OD-RB-1 updated, Owner 2026-10-03).** HOME's 「レシピ発見」 now follows the
cookable Research Entries (`homeDiscoveryRoute`, built on `researchableEntryIds`): 0 → targetless Free Cook (no ○×); 1 → that
entry is the Research Target (same state as the Dex's 「このピザを研究する」); 2+ → the Dex's anonymous Research cards open and the
player picks (never auto-selected, #353). No targetless escape from HOME while a cookable entry exists. Pizza Select's
「レシピ発見へ」 and the Dex's own targetless CTAs are unchanged (candidate follow-up). No reducer / save / Hint 5.0 change.
See `docs/decisions/TETO_ANTI-ORACLE-CONTRACT_2.1.md` (OD-RB-1 更新).

**Issue #377 — Pizza Select 「レシピ発見へ」 routing (OD-RB-1 追補, Owner 2026-10-04).** Pizza Select's 「レシピ発見へ」 now uses the same
`handleStartDiscovery` / `homeDiscoveryRoute` routing as HOME (0 targetless / 1 that entry / 2+ Dex). Dex 「このピザを研究する」, #353 pin,
Dex's own targetless CTA, Hint 5.0, #378, HAND 12, save / reducer unchanged. Targetless fixtures no longer use Production UX: they start
through the in-memory test-only hook `tools/testHooksPlugin.ts` (Vitest, and the Playwright dev server with `TETO_TEST_HOOKS=1`; never
in `npm run build`). Whether a fully targetless trial stays available at Entry ≥ 1 is undecided (OD-377-3).
**#377 status: COMPLETE** (PR #383 merged `a4944e4`, deployed; Owner Production HV: Entry 0 PASS, Entry 1 / 2+ not performed, automated PASS). See `docs/reports/TETO_377_PIZZA-SELECT-ROUTING_Result.md`.

## Ingredient Icon 2.0 — Style Lock v2 (Issue #417; docs / design reference only)

**All 26 target icons are decided: 8 (v2) + 17 (this round) + `clam` kept as the existing 32x32 `clam-valve` (unchanged).** Implementation has not started. The old #418 hold is released (#418 merged via #425), but **Production code stays prohibited until #423 is complete** (2026-10-08 Owner decision); implementation starts from latest `main` after that. **Pilot A = hot-dog / sausage / feta / ricotta.** Cheese icons are SVG only in icon contexts (Tray chip / Inventory / Shop / Dex etc.); on-pizza cheese, drag preview and finished-pizza thumbnails keep the CSS physical shape (decision doc §0, §4.4).
Authority: [`docs/decisions/TETO_INGREDIENT-ICON-2.0_STYLE-LOCK-V2.md`](decisions/TETO_INGREDIENT-ICON-2.0_STYLE-LOCK-V2.md) (§1 the 8, §1b the 17 + 26-count reconciliation, §1c in-game HV items);
reference SVGs (25, named by ingredient id): `docs/design/references/ingredient-icons-2.0/`; comparison sheets / non-adopted candidates: `docs/design/candidates/ingredient-icons-2.0-remaining/`.
Existing 32x32 SVGs (`tomato-slice` / `caper-cluster` / `clam-valve`) and on-pizza cheese CSS stay unchanged.
Owner adoption (17): A = fontina, cashew-cheese, cream-cheese, catupiry, pepperoni, bacon, ham, chicken, anchovy, tuna, shrimp, salmon; B = salami, prosciutto-crudo, pork, sardine, salt-cod.
Future in-game HV items: **salami B 20px legibility** (vs pepperoni / sausage / hot-dog) and **salt-cod B vs cheeses** (feta / cream-cheese / mozzarella / ricotta). Next step: Owner opens implementation Issues (Pilot order for the 17 TBD) after #423 is complete (#418 hold already released).

## Product goal

> See the ordered/reference pizza, recreate it physically by hand, bake it, and score higher the closer/better it is made.

Making Game 2.0 target: `DOUGH → SAUCE → CHEESE → TOPPING → BAKE → FINISH → RESULT`.

Core experience principle:

> 操作 → 見た目が変わる → その状態を次工程へ持ち越す → 完成した一枚に個性として残る

Progression target:

`choose pizza → make → improve stars/BEST → unlock/discover → Lunch Rush → earn Pitz → buy ingredients → make new pizza → Dex/mastery → replay`

Primary device: smartphone vertical. Verification baseline: 390×844.

## Current roadmap issues

- This file — overall development roadmap / session handoff SSOT (content-expansion planning: Issue #780; feature sequencing / progress: Issue #465).
- Issue #32 — Reference / Recipe / Interaction consistency gate before Scoring 2.0 authority. **Complete** — Recipe correctness, Interaction Consistency Fresh Audit, and the sauce-parity/olive-oil-visibility fix (PR #45) have all landed.
- **Issue #47 — Making UX Cleanup (実機レビュー導線・見本・再挑戦・操作性改善). Complete.** Fresh Audit — see `docs/reports/TETO_ISSUE-47_MAKING-UX_Fresh-Audit.md` (audited SHA `6e554918c42fc4d8ed267b715992e5ed5cf68e4f`). Verdict: **B. READY — 3 IMPLEMENTATION SLICES**. Slice A (PR #49, Findings A/B/C/D/E/K) and Slice B (PR #50, Findings F/H) are both **merged**, Human Feel **PASS**. Slice C's own findings: I (sauce repaint vs. one-way flow) confirmed already correct, no code change needed; J (Cheese/Topping drag scope) explicitly handed to **Issue #37 M2** rather than implemented here, per Issue #47's own "don't double-implement" scope guard — this hand-off is not unfinished Issue #47 work, it is Issue #47's own decision.
- **Issue #33 — Dough Shaping. D1/D2 COMPLETE** via **PR #54** (base SHA
  `2da3949de5bd642c709ca6ba343bc57d8101d03d`, merge SHA
  `c0b93504f84adbccdc1c75567677d234f832cfb1`). Making flow is now
  `DOUGH → SAUCE → CHEESE → TOPPING → BAKE`, implemented exactly per the D0 (and revalidated D0)
  design: single-finger drag-from-center-outward radial stretch, 8-point radial shape model
  (`PizzaState.doughShape`, no Save schema change), size-only ≥75% completion threshold — see
  `docs/reports/TETO_ISSUE-33_DOUGH-D1_Result.md`. Status: **D1 functional result — PASS**; a
  **D2 Human Feel Fix** (neighbor-propagation falloff + spike suppression, replacing D1's
  two-bracketing-point-only blend) was applied after a ChatGPT review of the D1 playthrough
  found a sharp single-direction-drag spike, and ChatGPT's review of the resulting 390×844
  H.264 D2 Review Playthrough MP4 returned **Human Feel verdict: PASS** — PR #54 was merged
  after that PASS. Issue #33 D1/D2 is complete; no additional real-iPhone Human Feel
  confirmation is a required gate for D3 or for Issue #37 M2. **D3A Reversible Dough Shaping is
  MERGED via PR #65**, merge commit `ceaa78a340362d06a18700251afae9c969df96c9` on `main` — see
  `docs/reports/TETO_ISSUE-33_D3A_REVERSIBLE-DOUGH_Fresh-Audit.md` and
  `docs/reports/TETO_ISSUE-33_D3A_REVERSIBLE-DOUGH_Result.md`: `applyStretchPoint`'s D1/D2-era
  monotonic-only floor removed so a drag toward center now shrinks the touched region (the same
  touch-position-as-desired-radius model, now bidirectional, no new gesture concept); a new
  `DOUGH_SHAPE_TECHNICAL_MAX_RADIUS` (58) decoupled from the ideal/reference `DOUGH_RADIUS` (48,
  unchanged) lets a player stretch visibly past the guide ring instead of being hard-clamped at
  it; `DOUGH_SHAPE_MIN_RADIUS` (10) is the new shrink floor; spike suppression made symmetric and
  correctly scoped (a latent bug fix — see the Result report §3). No Dough scoring, no Scoring
  2.0/Pitz/Recipe reference changes (explicitly out of scope, deferred to D3B); `PizzaState.
  doughShape`'s own 8-point shape model is unchanged. 1132/1132 tests pass, typecheck/lint/build
  clean, dedicated Preview deploy + 390×844 Review Playthrough done.
- Issue #37 — parent roadmap for Making Game 2.0 physical pizza-making flow. Its own M0 gate is
  satisfied (Issue #32 P1 done); M1 (Dough Shaping, #33) D1/D2 are merged, D3A is open per the
  above. **Sauce Free Boundary (the issue's own 2026-09-18 Human Feel expansion note) MERGED via
  PR #66**, merge commit `cf6d414` on `main` — see `docs/reports/TETO_SAUCE-FREE-BOUNDARY_Result.md`:
  sauce painting now visibly exceeds the ideal target onto the dough/crust, following the actual
  (possibly D3A-distorted) dough silhouette instead of a fixed circle; no Scoring 2.0 change. Issue
  #47 Slice C's Finding J hand-off (Cheese/Topping drag scope) remains tracked under this issue's
  M2 checklist as the next open item, independent of and not blocked by this PR.
- **Issue #38 — Scoring 2.0-linked Pitz reward / Economy connection. E-P1/E-P2 MERGED via
  PR #64.** Fresh Audit — see
  `docs/reports/TETO_ISSUE-38_PITZ-REWARD_Fresh-Audit.md` (verdict **A. READY AFTER SCORING
  AUTHORITY**, since satisfied by A1/A2/A3). Implementation — see
  `docs/reports/TETO_ISSUE-38_PITZ-REWARD_Result.md`: `recipeBaseReward × qualityMultiplier`
  reward core (`src/logic/pitzReward.ts`), `Recipe.baseRewardPitz` (100 for all 7 recipes),
  FREE-only exactly-once crediting via an extended `REGISTER_TO_DEX`, a new DISCOVERED-phase
  Pitz summary (今回の獲得/基本報酬/出来栄え倍率/所持Pitz before→after), no Save schema change.
  Lunch Rush's existing per-run Pitz reward (`calculateMissionReward`) is unaffected and
  confirmed isolated (dedicated tests + Review Playthrough). 1113/1113 tests pass, typecheck/
  lint/build clean, dedicated Preview deploy + 390×844 Review Playthrough done. **Next: E-P3
  Human Feel / balance**, independent of and not blocking Issue #33 D3A.
- Save v2 / Inventory (P5, no dedicated issue number yet). Fresh Audit **done** — see
  `docs/reports/TETO_SAVE-V2_INVENTORY_Fresh-Audit.md` (audited SHA
  `2da3949de5bd642c709ca6ba343bc57d8101d03d`). Verdict: **B. READY WITH MINOR DESIGN DECISIONS**.
  **E0 (Save v2 migration) MERGED — PR #56.** See
  `docs/reports/TETO_SAVE-V2_E0_Result.md`. Does not change current priority (Issue #33 D3A and
  Sauce Free Boundary, PR #65/#66, are both merged; Issue #38 Pitz Reward E-P1/E-P2 is merged);
  tracked as prep work for when P5 becomes active. See P5 below for the recommended
  E0→E1→E2→E3 build order — **E1 (InventoryState) is next on this track.**
- Issue #39 — HOME/FREE navigation redesign + Pizza Select. PS1/PS2/PS3 **complete** (PR #40, PR #41, both merged into `main`); PS4 iPhone Human Feel **PASS**. Remaining HOME visual polish (see "Parallel / non-blocking" below) is tracked as future polish, not an Issue #39 blocker.
- **Issue #172 — Pizza Cutting Phase 4B: 全レシピCUT展開.** Implementation complete, PR OPEN. See the 2026-09-22 addendum above and `docs/reports/TETO_PIZZA-CUTTING_Phase4B_Full-Recipe-Expansion_Result.md`.

Scoring 2.0 Shadow has already been implemented and calibrated. It remains non-authoritative pending the A1 authority cutover (see below) — B1 and B2 are both now closed. **Scoring 2.0 Authority Fresh Audit** (original) — see `docs/reports/TETO_SCORING2_AUTHORITY_Fresh-Audit.md` (audited SHA `2da3949de5bd642c709ca6ba343bc57d8101d03d`, verdict at the time: **D. BLOCKED BY ANOTHER SYSTEM**, on two findings: no Bake component at all, and Reference coverage for exactly 1 of 7 recipes). **Both of those blockers are now closed** — see below.

**B1 (Bake similarity component) — MERGED.** PR #58, merge commit `f464026` on `main`, see
`docs/reports/TETO_SCORING2-B1_BAKE_Result.md`. `BakeComponentV2`
(`src/logic/scoringV2/bakeComponent.ts`) reuses `classifyBake`'s thresholds and legacy
`scorePizza`'s own symmetric nearest-edge distance formula, needs no Reference fixture (so it is
real for all 7 recipes), and is wired into `totalScore` at a rescaled Sauce:Pieces:Recipe:Bake
weight of 52:16:12:20 (ruleset `phase-4a-2-shadow-3`).

**B2 (Reference coverage for the remaining 6 recipes) — MERGED, 7/7 complete.** PR #57, merge
commit `a063068` on `main` (current HEAD as of this update), see
`docs/reports/TETO_SCORING2-B2_REFERENCE-COVERAGE_Result.md` and
`docs/reports/TETO_SCORING2-B2_PARTC2_Result.md`. `getReferencePizza` (`src/data/referencePizza.ts`)
now returns a reviewed `ReferencePizza` (sauce target + piece-group geometry) for all 7 recipes —
margherita, marinara, funghi, genovese, fugazza, bismarck, quattro-formaggi — pinned by
`scoringV2.test.ts`'s Golden Matrix (`perfect > good > poor > empty`) for every one of them.

**A1 (authority cutover) is MERGED** — PR #60, merge commit
`12666faf55ed1e479d51572f6a8e3fcfc744cf31` on `main` (merged by `perusonao`); see
`docs/reports/TETO_SCORING2-A1_AUTHORITY_Result.md` (start SHA `7d2420a9f4d38b4b2d592257b59539c87fe5b5fb`
= the Pre-Implementation Audit's own HEAD). The Pre-Implementation Fresh Audit's verdict was **B.
READY WITH MINOR DESIGN DECISION** — see
`docs/reports/TETO_SCORING2-A1_AUTHORITY_PreImplementation-Audit.md` — and that one open design
decision (§2, Option 1: give `ResultPanel` a 4th "ソース" feedback row rather than discard or fake
Sauce) has been decided and implemented as part of A1. `gameReducer.ts`'s `CONFIRM_BAKE` now
computes `state.score` via a new pure adapter, `toLegacyScoreBreakdown` (`src/logic/scoringV2/
toLegacyScoreBreakdown.ts`), from `computeScoringV2Shadow`'s result (renamed to
`computeScoringV2` by A3a, see below) — Scoring 2.0 is authoritative for
`total`/`stars`/RESULT/Dex BEST/progression/FREE/Lunch Rush, for all 7 recipes. Legacy
`scorePizza` (`src/logic/scoring.ts`) is kept callable (Option A, not deleted) but no longer feeds
`state.score` — the two authorities never coexist (confirmed with zero production call sites of
`scorePizza(` remaining, by the A3 Fresh Audit's exhaustive grep). `ScoringV2ShadowPanel`
(Preview-only debug panel, renamed to `ScoringV2DebugPanel` by A3a) is left untouched
functionally, per the audit's §4/F recommendation. **A2 Human
Review: PASS — PR #60 merged into `main`.** No Save migration was needed or made. **A3 Legacy
Cleanup Fresh Audit** — see `docs/reports/TETO_SCORING2-A3_LEGACY-CLEANUP_PreImplementation-Audit.md`
(verdict: **C. SPLIT A3** into A3a safe cleanup/rename and A3b deeper legacy retirement). **A3a
MERGED — PR #62.** See
`docs/reports/TETO_SCORING2-A3A_SAFE-RENAME_Result.md`: `computeScoringV2Shadow`→
`computeScoringV2`, `ScoringV2ShadowPanel`→`ScoringV2DebugPanel`,
`GameState.scoringV2Shadow`→`scoringV2Result`, plus stale "SHADOW ONLY" file-header/test-title
comment fixes; no deletions, no behavior change, 1089/1089 tests pass at merge time. **A3b
MERGED — PR #63.** See
`docs/reports/TETO_SCORING2-A3B_LEGACY-RETIREMENT_Result.md`: legacy `scorePizza`/
`scorePlacement` (and `src/logic/placement.ts` in full, fully orphaned once `scorePlacement` was
retired) deleted; definition and production call sites both re-confirmed at 0; the six required
shared primitives (`starsFromTotal`/`capStarsForBake`/`countUsedIngredient`/`ScoreBreakdown`/
`QualityStars`/`starLabel`) all kept in place; ~13-case `scorePizza`-dependent test surface
migrated per the A3 audit's own table (obsolete tests deleted, one rewritten, shared-primitive
tests kept); no behavior change; 1072/1072 tests pass at merge time. **A3 (A3a + A3b) is now
fully COMPLETE** — both PRs are merged into `main` (re-confirmed via fresh GitHub state), the
exact condition the A3b Result report's own "When is A3 COMPLETE?" section named.

### Recent merges

- **PR #40** — HOME navigation + functional Pizza Select. MERGED.
- **PR #41** — HOME + Pizza Select visual reproduction. MERGED. Merge SHA: `1b1ff6c69b837ff7f0da6ab3c14df7843812d8c3`.
- **PR #45** — Issue #32 sauce parity + olive-oil visibility. MERGED.
- **PR #49** — Issue #47 Slice A (Navigation/Retry/HOME, Findings A/B/C/D/E/K). MERGED.
- **PR #50** — Issue #47 Slice B (Reference UX, Findings F/H). MERGED.
- **PR #51** — Issue #33 Dough D0 revalidation (docs-only). MERGED.
- **PR #54** — Issue #33 Dough D1/D2 (radial-stretch gesture + Human Feel Fix). MERGED after
  ChatGPT's review of the D2 Review Playthrough MP4 returned Human Feel PASS. Merge SHA:
  `c0b93504f84adbccdc1c75567677d234f832cfb1`.
- **PR #56** — Save v2 / Inventory E0 migration. MERGED.
- **PR #57** — Scoring 2.0 B2 Reference coverage 7/7. MERGED.
- **PR #58** — Scoring 2.0 B1 Bake component. MERGED.
- **PR #60** — Scoring 2.0 A1 Authority Cutover. MERGED. Merge SHA:
  `12666faf55ed1e479d51572f6a8e3fcfc744cf31`. A2 Human Review PASS.
- **PR #62** — Scoring 2.0 A3a safe rename/cleanup. MERGED.
- **PR #63** — Scoring 2.0 A3b legacy retirement (`scorePizza`/`scorePlacement` deleted). MERGED.
- **PR #64** — Issue #38 Pitz Reward E-P1/E-P2 (score-based reward core + RESULT/persistence).
  MERGED. Merge commit `2a2b9b107990e0ff8b7b2c1b30e21baac181080d`.
- **PR #65** — Issue #33 D3A Reversible Dough Shaping (bidirectional stretch/shrink +
  technical-vs-ideal boundary split). MERGED. Merge commit `ceaa78a340362d06a18700251afae9c969df96c9`.
- **PR #66** — Sauce Free Boundary (sauce painting follows the actual D3A dough silhouette past
  the old fixed circle; render-only, no Scoring 2.0 change). MERGED. Merge commit `cf6d414`.

**Both Issue #33 D3A Reversible Dough Shaping (PR #65) and Sauce Free Boundary (PR #66) are now
MERGED into `main`.** See `docs/reports/TETO_ISSUE-33_D3A_REVERSIBLE-DOUGH_Result.md` and
`docs/reports/TETO_SAUCE-FREE-BOUNDARY_Result.md`. Next open, ungated tracks: Issue #38 Pitz
Reward E-P3 (Human Feel / balance), Issue #37 M2 (Cheese/Topping drag scope), Save v2 E1
(InventoryState), and D3B (Dough scoring integration, which should now build on both merged
PRs' own canonical `doughShape`/sauce boundary contracts).

## Navigation contract

HOME is the hub; do not use a redundant second FREE/Lunch Rush mode picker after 「ピザを作る」.

Target routes:

- `HOME → ピザを作る → Pizza Select → selected recipe → Making Game`
- `HOME → ランチラッシュ → Lunch Rush`
- `HOME → ピザ図鑑 → Pizza Dex`
- `HOME → ショップ → Shop`

### Pizza Select

Purpose: choose **what to make now** in FREE.

Target state semantics:

- completed recipe: name + highest stars/BEST
- unlocked but unplayed: `NEW`
- locked: `？？？` + lock

Example visual target only: マルゲリータ ⭐️⭐️⭐️⭐️⭐️ / ビスマルク 🆕 / ？？？ / ？？？.

Actual recipe availability, Bismarck data, unlock rules and References must come from current-main Fresh Audit. Never fabricate missing recipe/reference/progression data.

### Pizza Dex

Purpose: collection/record view — what has been discovered and achieved. It is distinct from Pizza Select but must reuse the same recipe/progression SSOT rather than duplicate state.

### Shop

Purpose: spend Pitz / obtain ingredients. Full functional redesign waits for Save v2 / Inventory / Economy contracts so the project does not build a decorative dead-end shop first.

## Approved visual direction

The target direction for HOME, Pizza Select, Pizza Dex and Shop is a warm rustic pizza-shop presentation: wood, brick, oven warmth, wooden signs and parchment-like cards.

Implementation rules:

- use official repository Teto/Mito/Blue assets; generated substitute dogs are not official characters
- keep text, stars, BEST, NEW, locks, counters and buttons as real HTML/CSS UI where practical rather than baking them into a single image
- adapt visual references to 390×844; do not shrink wide/four-column mockups until unreadable
- preserve touch target size, accessibility and no horizontal overflow

## Re-prioritized ordered roadmap

### P0 — HOME / FREE clarity — Issue #39

1. PS0 Fresh Audit: HOME/mode navigation, FREE recipe selection, recipe/unlock/Dex/BEST SSOT and official character assets. **Done** (merged via PR #40).
2. PS1 Navigation restructure: HOME 「ピザを作る」 → Pizza Select; HOME 「ランチラッシュ」 → Lunch Rush. **Done** (merged via PR #40).
3. PS2 Functional Pizza Select: completed / NEW / locked cards and correct selected-recipe handoff into Making Game. **Done** (merged via PR #40).
4. PS3 Visual reproduction: HOME + Pizza Select toward the approved rustic pizza-shop direction using official assets. **Done** (PR #41 — see `docs/reports/TETO_ISSUE-39_PS3_Visual-Result.md`), pending PS4 iPhone Human Feel.
5. PS4 Preview + real iPhone 390×844 Human Feel. **Done — PASS.** The user confirmed PS3 on a real iPhone at 390×844.

Issue #39's navigation/functional/visual work (PS1–PS4) is complete. Two HOME visual items remain as **non-blocking future polish** (not an Issue #39 gate, not a Human Feel failure):

- HOME's lower half has more empty space than ideal.
- Pizza thumbnail representation on cards could be strengthened further.

These are tracked under "Parallel / non-blocking" below and do not block moving on to Issue #32.

### P1 — Scoring consistency gate — Issue #32 (COMPLETE)

1. Recipe correctness Fresh Audit/pinning: missing/wrong/extra ingredient types belong to Recipe; quantity/placement belong primarily to Pieces; avoid double penalty. **Done.**
2. Interaction Consistency Fresh Audit (see `docs/reports/TETO_ISSUE-32_INTERACTION-CONSISTENCY_Fresh-Audit.md`, audited SHA `6dced18c8bc0da93276c5fd0822eafa636853201`) found golden-path sauce parity/tap-vs-drag already correct, plus two P1 defects (off-recipe sauce fallback; olive-oil heatmap visibility). **Both fixed and merged via PR #45** (see `docs/reports/TETO_ISSUE-32_SAUCE-PARITY_Result.md`). **Done.**
3. Re-calibrate only when concrete Human Feel evidence requires it; do not restart numeric coefficient tuning without a failing behavior.

### P1.5 — Making UX Cleanup — Issue #47 (COMPLETE)

Fresh Audit — see `docs/reports/TETO_ISSUE-47_MAKING-UX_Fresh-Audit.md` (audited SHA
`6e554918c42fc4d8ed267b715992e5ed5cf68e4f`). Verdict: **B. READY — 3 IMPLEMENTATION SLICES**.

1. **Slice A — Navigation/Retry/HOME** (lowest risk, no new data): HOME message-bubble z-index
   occlusion fix; Lunch Rush button flex-ratio wrap fix; remove/relabel the redundant FREE-mode
   ORDER→PREPARE gate after Pizza Select; add a same-recipe retry action + a second "別のピザを
   作る" button (今の「もう一度作る」は`excludeRecipeId`で毎回別レシピを選ぶ設計だったと判明);
   remove Shop/Pizza Dex navigation from the Making header; bump the Next CTA's touch-target
   height to match HOME's own primary CTA. **Done** (merged via PR #49 — see
   `docs/reports/TETO_ISSUE-47_SLICE-A_Result.md`). Human Feel **PASS**.
2. **Slice B — Reference UX**: a persistent mini Reference thumbnail during Making, and a
   player-facing completed-pizza reference for every playable recipe. **Done** (merged via
   PR #50 — see `docs/reports/TETO_ISSUE-47_SLICE-B_REFERENCE_Result.md`). Built as
   a deliberately separate `src/data/playerReference.ts` (generic, deterministic, generated
   purely from `Recipe.requiredIngredients`/ingredients, available for all 7 recipes) rather
   than expanding `referencePizza.ts` itself — that file remains Scoring 2.0's own
   Margherita-only authoritative target geometry, unchanged and untouched by this slice, per
   the explicit instruction not to fabricate Scoring 2.0 target coordinates. Margherita's
   existing `ReferencePreview` popover (Scoring 2.0-derived, precise bars) is unchanged and
   still used for Margherita specifically; every other recipe uses the new generic popover
   (identity + approximate placement, no numeric precision). Human Feel **PASS**.
3. **Slice C — Making controls**: sauce repaint-within-step and the one-way step guard are
   already correct (documented, no code change needed — **Done**, no PR needed). Cheese/Topping
   drag scope (today's real tray drag-and-drop is Margherita/mozzarella/basil-only; every other
   recipe/ingredient only has single-point tap/drag-release commit) is handed to **Issue #37
   M2**, which already owns this exact system — this hand-off, not an implementation, is Slice
   C's complete deliverable for Finding J.

Issue #47 is complete; Issue #33 is now the active priority (see below).

### P2 — Making Game 2.0 — Issues #33 / #37 (ACTIVE — Issue #47 Human Feel PASS gate satisfied)

1. Dough Shaping D1/D2 **COMPLETE** via **PR #54** — see
   `docs/reports/TETO_ISSUE-33_DOUGH-D1_Result.md`. D1 functional result: PASS. D2 Human Feel
   Fix (neighbor-propagation falloff + spike suppression) applied after a ChatGPT playthrough
   review; ChatGPT's review of the resulting D2 Review Playthrough MP4 returned **Human Feel
   verdict: PASS**, and PR #54 was merged after that PASS. No additional real-iPhone Human
   Feel confirmation is a required gate — item 2 below (score/visual integration, i.e. D3) and
   Issue #37 M2 may both proceed. **D3A Reversible Dough Shaping is MERGED via PR #65** — see
   `docs/reports/TETO_ISSUE-33_D3A_REVERSIBLE-DOUGH_Result.md`: the gesture is now bidirectional
   (stretch and shrink), and stretching past the ideal/reference size is now allowed (a new
   technical-only ceiling, decoupled from the ideal guide-ring target) instead of hard-clamped at
   it. No Dough scoring/Scoring 2.0/Pitz/Recipe changes — deferred to D3B, which is the next open
   step on this track (a real-device Human Feel pass confirming the gesture itself is still
   recommended before D3B per the Result report §10, but is no longer a PR-open gate).
2. Preserve exact dough/sauce/cheese/topping choices into baked visual identity; avoid hidden auto-correction.
   **Sauce Free Boundary (MERGED via PR #66)** is a first slice of this: sauce painting now
   visibly follows the actual dough silhouette past the old fixed circle instead of being
   hard-clipped to it — see `docs/reports/TETO_SAUCE-FREE-BOUNDARY_Result.md`.
3. Interactive bake judgment.
4. FINISH step for post-bake basil/finishing oil where recipes require it.
5. RESULT identity: completed pizza as visual hero + descriptive traits/Teto reaction; score/stars secondary. **Slice 1 (Completed Pizza Hero + Result Flow Foundation) implemented — PR #75, OPEN pending Human Review.** See RESULT 2.0 addendum above and `docs/reports/TETO_RESULT-2_SLICE1_Result.md`. Slice 2/3 (feedback-line translation layer, reveal sequencing, Cooking Time scaffold) remain open.

### P3 — Scoring 2.0 Authority / RESULT

Original Fresh Audit — see `docs/reports/TETO_SCORING2_AUTHORITY_Fresh-Audit.md` (audited SHA
`2da3949de5bd642c709ca6ba343bc57d8101d03d`, verdict at the time: **D. BLOCKED BY ANOTHER SYSTEM**,
on two findings: no Bake component for any recipe; Reference coverage for only 1 of 7 recipes).
**Both blockers are now closed** — see B1/B2 below. **A1 is MERGED** — see
`docs/reports/TETO_SCORING2-A1_AUTHORITY_Result.md` (the Pre-Implementation Audit's own verdict,
**B. READY WITH MINOR DESIGN DECISION**, is in
`docs/reports/TETO_SCORING2-A1_AUTHORITY_PreImplementation-Audit.md`). PR #60, merge commit
`12666faf55ed1e479d51572f6a8e3fcfc744cf31` on `main`. **A2 Human Review: PASS.**

1. Add a reviewed Bake similarity component to Scoring 2.0 (**B1** — **implemented and merged**,
   PR #58, merge commit `f464026` on `main`,
   `docs/reports/TETO_SCORING2-B1_BAKE_Result.md`; Shadow-only, real for every recipe
   regardless of B2's own Reference-coverage gate).
2. Extend Reference coverage from Margherita-only to the remaining 6 recipes (**B2** — **implemented
   and merged, 7/7 complete**, PR #57, merge commit `a063068` on `main` = current HEAD) — see
   `docs/reports/TETO_SCORING2-B2_REFERENCE-COVERAGE_Result.md` and
   `docs/reports/TETO_SCORING2-B2_PARTC2_Result.md`. `getReferencePizza` now returns a reviewed
   `ReferencePizza` for all 7 recipes (margherita, marinara, funghi, genovese, fugazza, bismarck,
   quattro-formaggi), pinned by `scoringV2.test.ts`'s Golden Matrix for every one of them.
3. **A1 authority adapter** (`gameReducer.ts` `CONFIRM_BAKE`): **IMPLEMENTED AND MERGED** — see
   `docs/reports/TETO_SCORING2-A1_AUTHORITY_Result.md`. `state.score` is now derived from
   Scoring 2.0 via the new `toLegacyScoreBreakdown` adapter for all 7 recipes/FREE/Lunch Rush;
   `ResultPanel` gained a 4th "ソース" feedback row (the design decision the Pre-Implementation
   Audit surfaced, now decided and implemented). Legacy `scorePizza` kept callable, not deleted,
   no longer authoritative (zero production call sites remain — only test files still call it).
   No Save migration needed. **PR #60, merge commit `12666faf55ed1e479d51572f6a8e3fcfc744cf31`
   on `main`. A2 Human Review: PASS.** (Update: `scorePizza`/`scorePlacement` were later fully
   deleted, not merely left non-authoritative, by A3b — see
   `docs/reports/TETO_SCORING2-A3B_LEGACY-RETIREMENT_Result.md`.)
4. Save v2 migration is **not required** for the cutover itself — Dex's `bestScore`/`bestStars`
   schema is already formula-agnostic, re-confirmed by the A1 audit and by A1's own
   save-compatibility regression tests.
5. **A2 (Human Feel / cutover verification) PASSED and PR #60 merged.** **A3** (legacy
   `scorePizza`/Shadow-panel cleanup) — Fresh Audit done, see
   `docs/reports/TETO_SCORING2-A3_LEGACY-CLEANUP_PreImplementation-Audit.md` (verdict: **C. SPLIT
   A3** into A3a safe cleanup/rename and A3b deeper legacy retirement). **Both A3a and A3b are
   now implementation-complete** — see `docs/reports/TETO_SCORING2-A3A_SAFE-RENAME_Result.md` and
   `docs/reports/TETO_SCORING2-A3B_LEGACY-RETIREMENT_Result.md`. Legacy `scorePizza`/
   `scorePlacement` are fully deleted (not merely non-authoritative) as of A3b.
6. Integrate stars / Dex BEST / progression without Recipe/Pieces/Dough/Bake/Finish double
   penalties — confirmed (again, independently, by the A1 audit, and now by A1's own regression
   suite) to need zero code changes at cutover beyond the `CONFIRM_BAKE` adapter itself
   (`dex.ts`/`missionScoring.ts`/`progression.ts` already only depend on `ScoreBreakdown`'s
   `.total`/`.stars`, not which formula produced them).
7. Score-based baked visual/sauce polish only after behavior and authority are stable.

### P4 — Pitz / Economy — Issue #38

1. Fresh Audit existing Pitz/save/shop contracts. **Done** — see
   `docs/reports/TETO_ISSUE-38_PITZ-REWARD_Fresh-Audit.md`. Verdict: **A. READY AFTER SCORING
   AUTHORITY**.
2. Deterministic score-based reward core (E-P1). **Implemented and MERGED via PR #64** — see
   `docs/reports/TETO_ISSUE-38_PITZ-REWARD_Result.md`:
   `src/logic/pitzReward.ts`'s `recipeBaseReward × qualityMultiplier = earnedPitz`, bands
   reusing `scoring.ts`'s existing star thresholds; exact balance values remain provisional
   until E-P3 playtesting. FREE-only; Lunch Rush's existing per-run reward is unchanged.
3. RESULT one-time credit + before→after Pitz display; prevent reload/re-entry double credit
   (E-P2). **Implemented and MERGED via PR #64** — see the same Result report: extends the
   existing `REGISTER_TO_DEX` atomic reducer transaction (no new action), `GameState.
   lastPitzCredit` transient snapshot feeds a new DISCOVERED-phase summary.
4. iPhone Human Feel / reward balance (E-P3). **Next open step** on this track — independent of
   and not blocking Issue #33 D3A.

Currency contract: **Pitz**. Do not introduce ¥/円 as the game currency.

### P5 — Save v2 / Inventory / Shop

Fresh Audit done — see `docs/reports/TETO_SAVE-V2_INVENTORY_Fresh-Audit.md` (audited SHA
`2da3949de5bd642c709ca6ba343bc57d8101d03d`). Verdict: **B. READY WITH MINOR DESIGN DECISIONS**.
Recommended build order (refines the scope list below, which described *what* this phase owns, not
a strict build order): **E0 Save v2 migration → E1 InventoryState → E2 atomic consumption at
CONFIRM_BAKE → E3 Shop 2.0 restock** — consumption is sequenced *before* restock because Starter
ingredients are unconditionally unlimited stock (first-pizza safety by construction), which makes
E2 a zero-visible-impact change validated against the one existing purchasable ingredient
(`onion`) before any new Shop UI risk lands.

**E0 implementation MERGED — PR #56.** See
`docs/reports/TETO_SAVE-V2_E0_Result.md` (branch `claude/teto-e0-save-v2-migration-ly42xe`).
`schemaVersion` bumped to 2, `PersistentSaveV2` adds `inventory:
Record<string, number>`; standalone `migrateV1toV2` carries every existing v1 field through
unchanged and backfills `inventory` for already-purchased (non-Starter) ingredients via
`DEFAULT_MIGRATION_RESTOCK_QTY = 4` (matches `fugazza`'s `onion` `minCount`); Starter ingredients
can never acquire finite stock semantics. No gameplay change — `inventory` is not read by any
reducer/UI yet (E1's job). Full suite 999/999 at merge time, typecheck/lint/build clean, CI
green, dedicated Preview deploy + 390×844 Review Playthrough done. Next recommended
implementation task on this track: **E1 (InventoryState)** — independent of Issue #38's Pitz
Reward, which stayed entirely inside the pre-existing `pitzBalance` field per its own Fresh
Audit's §6.

1. Safe v1→v2 migration before new persistent semantics.
2. Consumable inventory separate from permanent ingredient ownership.
3. Restock / Shop purchasing.
4. Atomic material consumption at the reviewed confirmation boundary.
5. Revenue / ingredient cost / profit foundation.
6. Lunch Rush economy integration.
7. Dough inventory/consumption only after Save v2; Practice remains non-consuming.
8. Apply the approved Shop visual direction once the purchase loop is functional.

### P6 — Replayability / Content

- Difficulty / Hint Policy: Practice, Normal, Challenge, Lunch Rush.
- Time Attack after quality/authority contracts stabilize.
- Recipe expansion toward 20 using reviewed References rather than fabricated targets.
- Content Catalog + Recipe/Ingredient Editor before large-scale expansion.
- Pizza Dex visual overhaul and expansion: undiscovered → discovered → BEST → MASTER.
- Progression 2.0 / post-Dex-completion motivation.
- Recover/normalize larger PIZZA DB-derived catalog only from verified source data.

### P7 — Character / Final Polish

- richer official Teto/Mito/Blue reactions coordinated with Making Game/RESULT traits
- final animation / sound / visual polish
- advanced mechanics only after making, scoring, economy and replay loops are stable

## Screen implementation timing

| Order | Screen | Timing |
|---|---|---|
| 1 | HOME | Issue #39 now |
| 2 | Pizza Select | Issue #39 now |
| 3 | Making Game | #32 (done) → #47 (done) → **#33 D1/D2 (COMPLETE, PR #54, Human Feel PASS)** → **#33 D3A (MERGED, PR #65)** → **Sauce Free Boundary (MERGED, PR #66)** → #37 |
| 4 | RESULT | Scoring 2.0 Authority / Making Game 2.0 → **RESULT 2.0 Slice 1 (Hero + Flow Foundation) implemented, PR #75 OPEN pending Human Review** |
| 5 | Pizza Dex | after score/BEST authority stabilizes, before broad recipe expansion |
| 6 | Lunch Rush | after Making Game 2.0 stabilizes |
| 7 | Pitz reward UI | Issue #38 E-P1/E-P2 MERGED via PR #64 |
| 8 | Shop | after Save v2 / Inventory |
| 9 | Achievements / final progression | Progression 2.0 |

## Parallel / non-blocking

- Issue #27 accessibility live-region follow-up.
- SSOT docs cleanup against fresh code truth.
- PIZZA DB source recovery/catalog normalization as separate research/data work.
- HOME visual polish (future, non-blocking, not an Issue #39 gate): reduce HOME's lower-half
  empty space; strengthen pizza thumbnail representation on Pizza Select cards.

## Non-negotiable guards

- preserve the playable making loop and reset/stale-pointer safety
- preserve save compatibility unless a separately reviewed migration is intentionally introduced
- Scoring 2.0 is now authoritative (A1 implemented and merged via PR #60, A2 Human Review
  PASSED); legacy `scorePizza` and Scoring 2.0 must never both hold authority at once
- do not silently change Dex BEST, stars, totalStars, Mission, Pitz, Shop or progression during navigation/visual-only work
- do not fabricate Reference targets, recipes, unlocks or catalog data
- player-made shape/placement should remain visibly identifiable through later steps; avoid silent normalization
- reasonable imperfection should remain viable
- official repository character assets are authoritative for Teto/Mito/Blue appearance
- smartphone vertical remains primary
- fresh repository state/tests outrank stale handoff text

## Preferred workflow

The detailed Human Verification requirements this section summarizes (applicability, viewports,
video/screenshot content and validation, Result Report format, Definition of Done) are formalized
in `docs/decisions/TETO_HUMAN-VERIFICATION-POLICY.md` — that file is the SSOT; this section stays
a summary and must not drift from it.

While Codex availability is limited:

`Fresh Audit/design → Claude Code implementation → tests/review → Preview → user iPhone Human Feel`

Use Codex for important independent reviews when available; do not block routine progress waiting for it.

Claude Code implementation tasks should generally stay around 2–3 hours where practical. Result reports belong under `docs/reports/`.

### PR CI and the WebKit Gate (Issue #201)

- `CI` (`ci.yml`): lint → full Vitest → build on every PR, unchanged. Chromium e2e projects stay
  local/manual.
- `E2E WebKit` (`e2e-webkit.yml`): `classify` → `webkit` (every `e2e/*.spec.ts` on 390×844 +
  360×800, as a 4-job matrix: each viewport × `--shard` 1/2, 2/2 — Issue #207 Phase 2A)
  → **`WebKit Gate`**. The gate passes only if every shard succeeded **and** the shard evidence
  proves every listed test ran exactly once and passed on both viewports (missing, duplicated,
  cancelled or skipped shard → FAIL). Full WebKit also runs after every merge to `main`
  (`push`), on demand (`workflow_dispatch`), and on any PR labelled `webkit-full`. WebKit is skipped only when the change is documentation-only
  (`docs/**`, `**/*.md` outside `src/`/`e2e/`/`public/`/`functions/`/`.github/`), or when only
  such files changed since a previous head whose `WebKit Gate` already succeeded on the same
  base commit (base moved → WebKit runs). Every other or
  unknown path, and any classifier error, runs WebKit. The reason is shown as a notice and in the
  job summary.
- `WebKit Gate` always reports a result and is the check to require; it fails if WebKit was
  required and did not pass. Both PR workflows cancel superseded runs per PR (`concurrency`).
- Practical rule: land runtime changes first, let WebKit pass once, then push Result Report /
  screenshot commits — those reuse the passing WebKit result instead of re-running it.
- Details, verification and rollback: `docs/reports/TETO_DEV-CI_WEBKIT-CONDITIONAL_A1A2_Result.md`
  (#201) and `docs/reports/TETO_DEV-CI_WEBKIT-PHASE2A_Result.md` (#207 Phase 2A; the WebKit CI
  script tests run in `ci.yml` via `bash scripts/ci/test-webkit-ci.sh`).

### Standard completion rule (Issue #39 PS3 onward)

A change is not "改修完了" (done) until every one of these steps has actually run, in order:

`Fresh Audit/design → implementation → focused/full tests → typecheck/lint/build → commit/push → PR → CI → dedicated Preview deployment → Preview smoke test → targeted 390×844 Review Playthrough → MP4 video output → Human Feel review → merge`

Rules for this sequence:

- Do not report a task "implementation complete" before its dedicated Preview deployment has
  finished. CI green on `perusonao/teto-pizza-game` alone is not enough, since the separate
  `perusonao/teto-pizza-game-preview` pipeline (manual `deploy-from-source.yml` + `pages.yml`
  dispatch, see the Issue #39 PS1/PS2 Preview-Gate report for the exact commands) is what the
  user actually opens on a real device. If Preview deploy genuinely cannot be completed in a
  session (e.g. sandboxed network policy blocking the dispatch itself), say so explicitly as a
  blocker rather than silently skipping the step.
- The Review Playthrough is not a fixed, always-identical script — design it each time around
  the specific review question this change needs answered (what changed, what could have
  regressed, what the user needs to actually see).
- Video: 390×844 is the primary viewport. Hold 1–3 seconds on every screen/state that matters
  for review. Prefer MP4 output (convert from the capture tool's native format if needed) for
  playback compatibility.
- Never commit a large review video into the repository. `artifacts/` (including
  `artifacts/review/`) is gitignored; deliver video directly to the user instead of committing
  it.
- **Audit-only tasks are exempt from Preview deployment and video capture** — a read-only
  Fresh Audit that changes no production code has nothing to deploy or play through.

## New-session startup checklist

1. Inspect fresh GitHub `main`, open PRs, issues and Actions state.
2. Read this file and the current execution issue (roadmap trackers: Issue #780 for content expansion, Issue #465 for feature sequencing).
3. Treat fresh GitHub state as authoritative if anything conflicts.
   Decision records are authoritative for Owner decisions; do not re-ask (`docs/decisions/TETO_SESSION-OPERATIONS_1.0.md` §8).
4. Read the latest relevant audit/result report before implementation.
5. Scoring 2.0 is now authoritative (A1 implemented and merged via PR #60; A2 Human Review
   PASSED) — do not re-open the Shadow-only question without a specific regression to justify
   it. **A3 (A3a + A3b) is fully COMPLETE and MERGED** — PR #62 (A3a) and PR #63 (A3b) are both
   merged into `main`; legacy `scorePizza`/`scorePlacement` no longer exist in the codebase in
   any form. See `docs/reports/TETO_SCORING2-A3A_SAFE-RENAME_Result.md` and
   `docs/reports/TETO_SCORING2-A3B_LEGACY-RETIREMENT_Result.md`.
6. **Issue #38 (Pitz Reward) E-P1/E-P2 is implemented and MERGED via PR #64** — see
   `docs/reports/TETO_ISSUE-38_PITZ-REWARD_Result.md`. Do not re-implement the reward core or
   re-litigate the FREE-only/Lunch-Rush-unchanged mode contract without a specific regression;
   the next open work on this track is E-P3 (Human Feel/balance).
7. **Issue #33 D3A (Reversible Dough Shaping) is MERGED via PR #65**, merge commit
   `ceaa78a340362d06a18700251afae9c969df96c9` on `main` — see
   `docs/reports/TETO_ISSUE-33_D3A_REVERSIBLE-DOUGH_Result.md`. Do not re-implement the gesture or
   re-litigate the monotonic-floor removal / technical-vs-ideal boundary split without a specific
   regression; D3B (Dough scoring integration) is the next open step on this track (a real-device
   Human Feel pass is still recommended before D3B per that PR's own Result report, but is no
   longer a PR-open gate).
8. **Sauce Free Boundary is MERGED via PR #66**, merge commit `cf6d414` on `main` — see
   `docs/reports/TETO_SAUCE-FREE-BOUNDARY_Fresh-Audit.md` and
   `docs/reports/TETO_SAUCE-FREE-BOUNDARY_Result.md`. Sauce painting can now visibly exceed
   `SAUCE_TARGET_RADIUS`/the old fixed `DOUGH_RADIUS` circle onto the dough/crust, following the
   player's actual current `doughShape` silhouette; `SAUCE_TARGET_RADIUS` itself, and every
   Scoring 2.0 Sauce component/reference fixture, are unchanged. Do not re-implement this boundary
   test or re-litigate the render-only-vs-scoring split without a specific regression.
9. Whenever priority, completion status, estimates, architecture, navigation or visual direction changes, update this file (and the relevant tracker issue as needed — #780 for content expansion, #465 for feature sequencing).
10. **PR #68 (M3A Bake Judgment) implementation is complete and READY FOR HUMAN REVIEW** — see
    `docs/reports/TETO_M3A_BAKE-JUDGMENT_Result.md`. Final head `de52b612bcd65e1990e38d0ca752b1663e4cea35`,
    Preview deployed, Review Playthrough delivered. Still OPEN/unmerged pending the user's Human
    Review — re-check fresh GitHub state before starting any further Bake-related work rather than
    assuming it stays open or has since merged.

Issue #37 remains the parent roadmap for physical pizza-making UX. Issue #39's HOME/FREE navigation work is complete. Issue #47 (Making UX Cleanup) is complete (Slice A/B merged, Human Feel PASS; Slice C's Finding J handed to Issue #37 M2). **Issue #33 (Dough Shaping) D1/D2 are COMPLETE, Human Feel PASS** (PR #54, merge SHA `c0b93504f84adbccdc1c75567677d234f832cfb1`, see `docs/reports/TETO_ISSUE-33_DOUGH-D1_Result.md`) — ChatGPT's review of the D2 Review Playthrough MP4 returned PASS and PR #54 was merged after that. **Issue #33 D3A (reversible/free-boundary shaping) is MERGED via PR #65** — see `docs/reports/TETO_ISSUE-33_D3A_REVERSIBLE-DOUGH_Result.md`. **Sauce Free Boundary is MERGED via PR #66** — see `docs/reports/TETO_SAUCE-FREE-BOUNDARY_Result.md`. Issue #37 M2 (Cheese/Topping drag scope) remains a separate, ungated Making Game 2.0 item. **Scoring 2.0 A1 Authority Cutover is MERGED** (PR #60, merge commit `12666faf55ed1e479d51572f6a8e3fcfc744cf31`, A2 Human Review PASSED) — see `docs/reports/TETO_SCORING2-A1_AUTHORITY_Result.md`; **A3 (A3a + A3b) is fully COMPLETE and MERGED** — PR #62 and PR #63 are both merged into `main` (see `docs/reports/TETO_SCORING2-A3A_SAFE-RENAME_Result.md` and `docs/reports/TETO_SCORING2-A3B_LEGACY-RETIREMENT_Result.md` — `scorePizza`/`scorePlacement` no longer exist anywhere in the codebase). **Issue #38 (Pitz Reward) E-P1/E-P2 is implemented and MERGED via PR #64** — see `docs/reports/TETO_ISSUE-38_PITZ-REWARD_Result.md`.
## 2026-10-03 addendum — LC-R6-e Production Hand activation (PR #376, MERGED `b8617ac`, COMPLETE)

HAND 12 is live in Production (`HAND_ENFORCEMENT_PRODUCTION = true`, capacity 12 per OD-5; session-only, no save / schema change). Deploy #269 success; Owner iPhone Production HV PASS after re-verification. Record (including the two earlier explained / unresolved HV observations): `docs/reports/TETO_LARGE-CATALOG-UX_LC-R6e_Production-Activation_Gate-Report.md` section 8. HV authority: owned <= 6 no 食材庫 / hand inactive; 7-12 食材庫 shown / hand inactive; >= 13 hand 12 active. Rollback = `HAND_ENFORCEMENT_PRODUCTION = false`. Follow-up candidate (not a blocker): pin affordance before the first pin (tracked as a comment on #369).
