# Issue #855 Vitest shard weight remeasurement — Result Report

Date: 2026-11-30

Base: branch created from `main` `35eac357b19c4a2eb2df4b0cab391177ded94797`; synchronized with `main` `2895bec8` after PR #932 merged

Branch: `codex/855-shard-weight-remeasure`

## Scope and constraints

This change refreshes only the Vitest shard duration snapshot and its test/tooling support. It does not change application code, test bodies, assertions, test selection, skips, retries, or timeout values. The three-shard CI topology and `Vitest Gate` are unchanged. Vitest's CI-local worker cap changes from the 4-vCPU runner's computed 3 forks to 2 forks after the balanced shards still reproduced CPU-contention timeouts.

The relevant files are:

- `tools/durationShardSequencer.ts`: duration weights, three-shard affinities, and LPT partitioning.
- `scripts/ci/test-vitest-shards.mjs`: exact-union, affinity, contention-sensitive placement, and estimated-spread checks.
- `scripts/ci/vitest-duration-report.mjs`: log parser and drift report for future refreshes.
- `vitest.config.ts`: CI-only two-worker cap; developer machines retain the existing dynamic cap.

## Measurement method

Two complete three-shard GitHub Actions samples were used. Both ran the production command on `ubuntu-24.04` / Node 22:

```sh
npx vitest run --shard <1|2|3>/3
```

1. PR #932 CI run [46230811935](https://github.com/perusonao/teto-pizza-game/actions/runs/46230811935), head `0cb8c7172766d1c50fa465b33dffddf2e09f2763`, supplied the initial remeasurement. Its two failures were 5,000 ms timeouts in `gameReducer.dinner.test.ts` and `HintSheet.hint5.test.tsx`, not assertion failures.
2. The first PR #933 unit/build run [46238079764](https://github.com/perusonao/teto-pizza-game/actions/runs/46238079764) supplied the final calibration snapshot. Applying the first sample's weights exposed a remaining affinity problem: shard 3 co-located `researchAttempt.sim.sweepFull`, `researchAttempt.sim`, `gameReducer.selectableHint`, and `gameReducer.hint5`; the latter two each timed out one 60,000 ms test. This same-run evidence is the reason for the final affinity change below.
3. PR #933 validation run [46321302431](https://github.com/perusonao/teto-pizza-game/actions/runs/46321302431) tested equal estimated shard totals but still ran 3 forks per 4-vCPU runner. Shards 2 and 3 passed; shard 1 timed out only `gameReducer.selectableHint` while it began alongside `replayAudit` and another CPU-heavy suite. This isolated concurrency, rather than remaining total-weight skew, as the final failure mode and motivated the CI-only two-worker cap.

The measurement is the per-file duration printed by Vitest's normal reporter, for example `src/example.test.ts (...) 5445ms`. The final snapshot records every suite measured at 5,000 ms or above in run 46238079764, plus every previously weighted suite even when its new value was below 5,000 ms. The explicit table therefore grows from 12 to 36 files. It is one concurrent CI sample, so the values are scheduling estimates, not stable isolated benchmarks. The added parser accepts multiple run logs and uses the per-path median when more than one sample is supplied.

## Existing weights refreshed

All values are seconds. “Before” is the 12-entry snapshot that preceded this work; “after” is run 46238079764.

| suite | before | after | change |
| --- | ---: | ---: | ---: |
| `src/state/gameReducer.selectableHint.test.ts` | 57.214 | 84.756 | +48.1% |
| `src/state/gameReducer.deductionHint.test.ts` | 22.317 | 23.863 | +6.9% |
| `src/state/gameReducer.hint5.test.ts` | 33.000 | 74.505 | +125.8% |
| `src/components/HintSheet.hint5.test.tsx` | 5.255 | 6.819 | +29.8% |
| `src/components/HintSheet.test.tsx` | 21.624 | 22.986 | +6.3% |
| `src/logic/researchAttempt.sim.test.ts` | 434.368 | 510.079 | +17.4% |
| `src/logic/researchAttempt.sim.mainOne.test.ts` | 414.760 | 423.073 | +2.0% |
| `src/logic/researchAttempt.sim.sweepFull.test.ts` | 696.940 | 868.705 | +24.6% |
| `src/logic/researchAttempt.sim.sweepOne.test.ts` | 663.689 | 662.766 | -0.1% |
| `src/logic/researchAttempt.replayAudit.test.ts` | 627.676 | 637.093 | +1.5% |
| `src/logic/hint5Economy.sim.test.ts` | 6.694 | 5.426 | -18.9% |
| `src/logic/discoveryHintEconomy.sim.test.ts` | 74.638 | 73.470 | -1.6% |

The two largest stale entries were `gameReducer.hint5` (+125.8%) and `gameReducer.selectableHint` (+48.1%). Both were on the failed shard in the first PR #933 run.

## Newly recorded suites

| suite | measured seconds |
| --- | ---: |
| `src/logic/discovery/deductionGuard.gate.test.ts` | 175.664 |
| `src/logic/discovery/deductionProduction.gate.test.ts` | 122.755 |
| `src/data/staged/stagedWhatIf.research.test.ts` | 48.302 |
| `src/components/DexOverlay.discovery.test.tsx` | 34.785 |
| `src/screens/PizzaSelectScreen.test.tsx` | 34.229 |
| `src/components/ShopOverlay.test.tsx` | 25.879 |
| `src/logic/discovery/hint5Production.gate.test.ts` | 21.954 |
| `src/state/resultNearMiss.p2.test.ts` | 18.993 |
| `src/logic/w1Reachability.test.ts` | 15.952 |
| `src/App.test.tsx` | 14.934 |
| `src/logic/discovery/deductionGuard.timing.test.ts` | 14.782 |
| `src/logic/cheesePool.test.ts` | 12.147 |
| `src/components/DexOverlay.hint.test.tsx` | 10.505 |
| `src/App.cookingTimingBackground.test.tsx` | 8.140 |
| `src/dev/DiscoveryProgressionInspector.test.tsx` | 6.992 |
| `src/App.hintSheet.test.tsx` | 6.349 |
| `src/components/DexOverlay.silhouette.test.tsx` | 6.152 |
| `src/state/finalizeRound.test.ts` | 5.777 |
| `src/data/expansionBatch22.test.ts` | 5.471 |
| `src/preview/lcHandPreview.bundle.gate.test.ts` | 5.242 |
| `src/data/staged/stagedWhatIf.research19.test.ts` | 4.822 |
| `src/devtools/StateEditor.test.tsx` | 3.882 |
| `src/data/expansionBatch23b.test.ts` | 3.718 |
| `src/state/gameReducer.dinner.test.ts` | 2.896 |

The last four entries are retained below the 5-second threshold because they had already entered the table in the initial PR #932 calibration; retaining them makes future drift visible instead of silently dropping them.

## Affinity rebalance

The initial PR #933 layout placed two very long simulations and two 60-second contention-sensitive reducer suites on shard 3. The next layout equalized total weights but placed all three 60-second suites on shard 1; run 46321302431 showed that three simultaneously active CPU-heavy forks could still starve `gameReducer.selectableHint`. The final seed distributes the 60-second suites one per shard:

| shard | pinned long simulations / replay | contention-sensitive suites |
| --- | --- | --- |
| 1 | `replayAudit` | `gameReducer.selectableHint`, `gameReducer.dinner` |
| 2 | `sweepOne`, `mainOne` | `gameReducer.hint5`, `HintSheet.hint5` |
| 3 | `sweepFull`, `researchAttempt.sim` | `gameReducer.deductionHint` |

The two 5,000 ms suites (`gameReducer.dinner` and `HintSheet.hint5`) remain on different shards. The CI worker cap is 2, so a 60-second suite placed after two pinned simulations cannot begin until one simulation has completed; no suite can again start beside two CPU-heavy forks as it did in both failed PR #933 layouts. Developer machines retain the existing dynamic worker count because the cap is conditional on `CI`.

The union check now also fails if the CI worker cap changes from 2, if an affinity-pinned file is missing or moves, if either 5-second suite shares a shard with the other, if the three 60-second suites are not one per shard or are ordered before every long simulation/replay, or if the estimated spread exceeds 2 seconds.

## Shard totals outlook

Per-file duration sums can exceed wall time because Vitest uses multiple workers. They are useful as the LPT scheduling cost; they are not a promise of elapsed CI time.

### Observed with the old snapshot (PR #932)

| shard | timed files | sum of file durations | Vitest wall time | result |
| --- | ---: | ---: | ---: | --- |
| 1/3 | 193 | 1694.410 s | 1017.91 s | failed: 2 timeouts |
| 2/3 | 174 | 1541.471 s | 800.76 s | passed |
| 3/3 | 356 | 1189.305 s | 957.17 s | passed |

The old committed estimates were almost equal at 1257.299 / 1257.143 / 1257.733 seconds, but the missing and stale weights hid a 505.105-second spread in the measured file-duration sums.

### Observed in the first PR #933 calibration run

| shard | sum of file durations | Vitest wall time | result |
| --- | ---: | ---: | --- |
| 1/3 | 1136.326 s | 814.33 s | passed |
| 2/3 | 1399.179 s | 804.41 s | passed |
| 3/3 | 1704.951 s | 1081.88 s | failed: 2 timeouts |

The first weight refresh improved the model but its affinity seed still created a 568.625-second measured spread. Shard 3's failures were `gameReducer.selectableHint` (84.756 s file duration) and `gameReducer.hint5` (74.505 s), co-located with the 868.705-second `sweepFull` and 510.079-second `researchAttempt.sim` suites.

### Replay of run 46238079764 with the second affinity

| shard | assigned timed files | modeled measured sum | partitioner's estimated load |
| --- | ---: | ---: | ---: |
| 1/3 | 270 | 1413.448 s | 1563.813 s |
| 2/3 | 266 | 1397.003 s | 1563.266 s |
| 3/3 | 187 | 1430.005 s | 1563.784 s |

This deterministic replay reduced the measured-sum spread to 33.002 seconds (2.3% of the mean); the estimated-load spread was 0.547 seconds. Run 46321302431 then showed why balanced totals alone were insufficient: with 3 workers, shard 1 still started three CPU-heavy forks together.

### Observed with the second affinity (PR #933 run 46321302431)

| shard | job duration | result |
| --- | ---: | --- |
| 1/3 | 20m 18s | failed: `gameReducer.selectableHint` 60,000 ms timeout |
| 2/3 | 15m 47s | passed |
| 3/3 | 16m 48s | passed |

The suite that failed on shard 1 had already failed on shard 3 in run 46238079764. Moving it away from the two-simulation shard changed the location but did not remove three-fork CPU contention, so the final change controls both placement and concurrency.

### Final outlook with one 60-second suite per shard and 2 CI workers

| shard | current specs | estimated file-duration sum | two-worker critical-path floor |
| --- | ---: | ---: | ---: |
| 1/3 | 282 | 1565.1 s | 782.6 s |
| 2/3 | 279 | 1564.1 s | 782.1 s |
| 3/3 | 165 | 1564.6 s | 868.7 s (`sweepFull`) |

The current 726-spec collection has a 1.0-second estimated-sum spread and an exact 726/726 union. The critical-path floor is `max(total / 2, largest file)` and excludes startup/reporter overhead; it is an outlook, not a wall-time guarantee. The important contention change is that at most two test forks run at once, while the three shard jobs still run in parallel.

Final implementation run [46324119502](https://github.com/perusonao/teto-pizza-game/actions/runs/46324119502), head `7288e7af`, validated the outlook without relaxing any timeout:

| shard | job duration | result |
| --- | ---: | --- |
| 1/3 | 17m 12s | passed |
| 2/3 | 14m 10s | passed |
| 3/3 | 17m 10s | passed |

`build` and `Vitest Gate` also passed. The previously failing `gameReducer.selectableHint`, `gameReducer.hint5`, `gameReducer.deductionHint`, `gameReducer.dinner`, and `HintSheet.hint5` suites all completed under their unchanged timeout policies.

## Future refresh / drift check

Download all job logs from a recent complete CI run and pass them to the new parser:

```sh
gh run view RUN_ID --repo perusonao/teto-pizza-game --log > /tmp/vitest-run.log
npm ci
npm run test:shard-durations -- /tmp/vitest-run.log
```

Useful modes:

```sh
# Exit non-zero for a newly unweighted >=5 s suite, >=25% / >=5 s drift, or a missing weighted suite.
npm run test:shard-durations -- --check /tmp/vitest-run.log

# Emit the measured rows in the TypeScript object-literal format used by the sequencer.
npm run test:shard-durations -- --typescript /tmp/vitest-run.log

# Multiple logs are accepted; the report uses the per-path median.
npm run test:shard-durations -- /tmp/run-a.log /tmp/run-b.log /tmp/run-c.log
```

This is intentionally an on-demand maintenance tool. It does not change the CI topology or add network-dependent CI work.

## Verification

- `node scripts/ci/vitest-duration-report.mjs --self-test`: PASS.
- `CI=true node scripts/ci/test-vitest-shards.mjs`: PASS, exact 726/726 union; estimated loads 1565.1 / 1564.1 / 1564.6 seconds; both 5-second suites separated; three 60-second suites distributed one per shard; CI worker cap asserted as 2.
- `CI=true npx vitest run <five timeout-sensitive suites>`: PASS, 5 files / 184 tests in 77.45 seconds with the CI worker cap.
- `npm run lint`: PASS with pre-existing warnings only; no warning in the changed files.
- `npm run build`: PASS (`tsc -b` and Vite production build).
- `git diff --check`: PASS.
- Final unit/build run [46324119502](https://github.com/perusonao/teto-pizza-game/actions/runs/46324119502) at implementation head `7288e7af`: PASS, including build, all three Vitest shards, and Vitest Gate.
- Final WebKit run [46324119511](https://github.com/perusonao/teto-pizza-game/actions/runs/46324119511) at implementation head `7288e7af`: PASS, including all six shards, layout-chromium, Layout Contract Gate, and WebKit Gate.
- Full implementation CI: GREEN. The PR remains Draft and is not to be merged without Owner approval.
