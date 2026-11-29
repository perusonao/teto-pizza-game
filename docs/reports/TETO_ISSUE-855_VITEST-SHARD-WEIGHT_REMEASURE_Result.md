# Issue #855 Vitest shard weight remeasurement — Result Report

Date: 2026-11-29  
Base: `main` `35eac357b19c4a2eb2df4b0cab391177ded94797`  
Branch: `codex/855-shard-weight-remeasure`

## Scope and constraints

This change refreshes only the Vitest shard duration snapshot and its test/tooling support. It does not change application code, test bodies, assertions, test selection, skips, retries, or timeout values. The three-shard CI topology and `Vitest Gate` are unchanged.

The relevant files are:

- `tools/durationShardSequencer.ts`: duration weights, three-shard affinities, and LPT partitioning.
- `scripts/ci/test-vitest-shards.mjs`: exact-union, affinity, contention-sensitive placement, and estimated-spread checks.
- `scripts/ci/vitest-duration-report.mjs`: new log parser and drift report for future refreshes.

## Measurement method

Source: PR #932 CI run [46230811935](https://github.com/perusonao/teto-pizza-game/actions/runs/46230811935), head `0cb8c7172766d1c50fa465b33dffddf2e09f2763`, on `ubuntu-24.04` / Node 22.

Each of the three jobs ran the production command:

```sh
npx vitest run --shard <1|2|3>/3
```

The measurement is the per-file duration printed by Vitest's normal reporter, for example `src/example.test.ts (...) 5445ms`. This is the same data shape used for the original PR #905 snapshot. The three logs contain an exact 726-spec union and 723 per-file timing lines. Three collected identities did not print a per-file timing line; they retain the 1,000 ms fallback.

The snapshot records every suite measured at 5,000 ms or above, plus every previously weighted suite even when its new value is below 5,000 ms. This grows the explicit table from 12 to 33 files. It is one concurrent CI sample, so the values are scheduling estimates, not stable benchmarks. The new parser uses the median when logs from multiple runs are supplied.

The run's two failures were both 5,000 ms timeouts, not assertion failures:

- `src/state/gameReducer.dinner.test.ts`: file 5.445 s; seeded random-play test timed out.
- `src/components/HintSheet.hint5.test.tsx`: file 12.392 s; all-target disclosure-boundary test timed out.

## Existing weights refreshed

All values are seconds.

| suite | before | after | change |
| --- | ---: | ---: | ---: |
| `src/state/gameReducer.selectableHint.test.ts` | 57.214 | 57.281 | +0.1% |
| `src/state/gameReducer.deductionHint.test.ts` | 22.317 | 23.242 | +4.1% |
| `src/state/gameReducer.hint5.test.ts` | 33.000 | 49.795 | +50.9% |
| `src/components/HintSheet.hint5.test.tsx` | 5.255 | 12.392 | +135.8% |
| `src/components/HintSheet.test.tsx` | 21.624 | 22.569 | +4.4% |
| `src/logic/researchAttempt.sim.test.ts` | 434.368 | 544.295 | +25.3% |
| `src/logic/researchAttempt.sim.mainOne.test.ts` | 414.760 | 445.220 | +7.3% |
| `src/logic/researchAttempt.sim.sweepFull.test.ts` | 696.940 | 692.697 | -0.6% |
| `src/logic/researchAttempt.sim.sweepOne.test.ts` | 663.689 | 710.285 | +7.0% |
| `src/logic/researchAttempt.replayAudit.test.ts` | 627.676 | 831.095 | +32.4% |
| `src/logic/hint5Economy.sim.test.ts` | 6.694 | 4.588 | -31.5% |
| `src/logic/discoveryHintEconomy.sim.test.ts` | 74.638 | 58.670 | -21.4% |

The largest stale values were `HintSheet.hint5` (+136%), `gameReducer.hint5` (+51%), `replayAudit` (+32%), and `researchAttempt.sim` (+25%).

## Newly recorded suites

| suite | measured seconds |
| --- | ---: |
| `src/logic/discovery/deductionGuard.gate.test.ts` | 219.251 |
| `src/logic/discovery/deductionProduction.gate.test.ts` | 212.606 |
| `src/data/staged/stagedWhatIf.research.test.ts` | 58.034 |
| `src/components/DexOverlay.discovery.test.tsx` | 35.902 |
| `src/screens/PizzaSelectScreen.test.tsx` | 34.424 |
| `src/components/ShopOverlay.test.tsx` | 23.514 |
| `src/state/resultNearMiss.p2.test.ts` | 18.949 |
| `src/logic/discovery/hint5Production.gate.test.ts` | 13.930 |
| `src/logic/w1Reachability.test.ts` | 13.533 |
| `src/App.test.tsx` | 12.529 |
| `src/dev/DiscoveryProgressionInspector.test.tsx` | 11.971 |
| `src/logic/cheesePool.test.ts` | 11.234 |
| `src/logic/discovery/deductionGuard.timing.test.ts` | 8.647 |
| `src/App.cookingTimingBackground.test.tsx` | 8.486 |
| `src/data/staged/stagedWhatIf.research19.test.ts` | 7.781 |
| `src/components/DexOverlay.hint.test.tsx` | 6.904 |
| `src/devtools/StateEditor.test.tsx` | 6.903 |
| `src/data/expansionBatch23b.test.ts` | 6.242 |
| `src/App.hintSheet.test.tsx` | 5.462 |
| `src/state/gameReducer.dinner.test.ts` | 5.445 |
| `src/data/expansionBatch22.test.ts` | 5.214 |

The two discovery gates were previously treated as 1 second each although this run measured 219.3 and 212.6 seconds. The seven unweighted suites over 20 seconds identified in PR #907 are now explicitly represented (the current `resultNearMiss.p2` sample was 18.949 seconds).

## Affinity rebalance

The old affinity paired the now-heaviest `replayAudit` (831.1 s) with `researchAttempt.sim` (544.3 s) on shard 1. The refreshed seed separates that pair and uses the measured five-suite packing:

| shard | pinned long simulations / replay | contention-sensitive suites |
| --- | --- | --- |
| 1 | `replayAudit` | `gameReducer.dinner`, `gameReducer.deductionHint` |
| 2 | `sweepOne`, `mainOne` | `HintSheet.hint5`, `discoveryHintEconomy` |
| 3 | `sweepFull`, `researchAttempt.sim` | `gameReducer.selectableHint`, `gameReducer.hint5` |

The two 5,000 ms timeout failures from PR #932 are therefore on different shards. The union check now also fails if an affinity-pinned file is missing or moves, if more than two of the five contention-sensitive suites land together, or if the estimated spread exceeds 2 seconds.

## Shard totals outlook

Per-file duration sums can exceed wall time because Vitest uses multiple workers. They are useful as the LPT scheduling cost; they are not a promise of elapsed CI time.

### Observed with the old snapshot (PR #932)

| shard | timed files | sum of file durations | Vitest wall time | result |
| --- | ---: | ---: | ---: | --- |
| 1/3 | 193 | 1694.410 s | 1017.91 s | failed: 2 timeouts |
| 2/3 | 174 | 1541.471 s | 800.76 s | passed |
| 3/3 | 356 | 1189.305 s | 957.17 s | passed |

The old committed estimates were almost equal at 1257.299 / 1257.143 / 1257.733 seconds, but the missing and stale weights hid a 505.105-second spread in the measured file-duration sums.

### Replay of the same 723 timing lines with the refreshed snapshot

| shard | assigned timed files | modeled measured sum |
| --- | ---: | ---: |
| 1/3 | 241 | 1480.281 s |
| 2/3 | 242 | 1482.493 s |
| 3/3 | 240 | 1462.412 s |

The modeled spread is 20.081 seconds (about 1.4% of the mean), down from 505.105 seconds. This is a deterministic replay, not a substitute for the PR's own CI.

On the branch's current 726-spec local collection, the production partitioner reports 242 / 243 / 241 specs and estimated loads of 1624.1 / 1624.5 / 1623.5 seconds (1.0-second spread), with an exact 726/726 union.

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
- `node scripts/ci/test-vitest-shards.mjs`: PASS, exact 726/726 union; estimated spread 1.0 s; contention-sensitive suites distributed 2 / 1 / 2.
- `npm run lint`: PASS with pre-existing warnings only; no warning in the changed files.
- `npm run build`: PASS (`tsc -b` and Vite production build).
- `git diff --check`: PASS.
- Full CI: pending on the Draft PR at report creation time; the PR is not to be merged without Owner approval.
