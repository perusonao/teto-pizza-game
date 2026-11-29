import { relative } from "node:path";
import { BaseSequencer, type TestSpecification, type Vitest } from "vitest/node";

/**
 * Approximate isolated wall-clock cost, in milliseconds.
 *
 * Snapshot source: PR #933 CI run 46238079764 (2026-11-29), all three Ubuntu
 * Vitest shard job logs. It is the calibration run after the initial PR #932
 * measurement exposed the stale table. The table records every suite at or
 * above 5,000 ms, plus the previously weighted suites so drift remains visible
 * even when one drops below that threshold. `scripts/ci/vitest-duration-report.mjs`
 * parses the same reporter lines and compares a future run with this snapshot.
 *
 * Exact values need not be perfect: LPT only needs the large files to be
 * recognisable instead of treating every file as equal. Unknown files get a
 * small, non-zero weight and remain evenly spread.
 */
export const DURATION_WEIGHTS_MS: Readonly<Record<string, number>> = Object.freeze({
  "src/logic/researchAttempt.sim.sweepFull.test.ts": 868_705,
  "src/logic/researchAttempt.sim.sweepOne.test.ts": 662_766,
  "src/logic/researchAttempt.replayAudit.test.ts": 637_093,
  "src/logic/researchAttempt.sim.test.ts": 510_079,
  "src/logic/researchAttempt.sim.mainOne.test.ts": 423_073,
  "src/logic/discovery/deductionGuard.gate.test.ts": 175_664,
  "src/logic/discovery/deductionProduction.gate.test.ts": 122_755,
  "src/state/gameReducer.selectableHint.test.ts": 84_756,
  "src/state/gameReducer.hint5.test.ts": 74_505,
  "src/logic/discoveryHintEconomy.sim.test.ts": 73_470,
  "src/data/staged/stagedWhatIf.research.test.ts": 48_302,
  "src/components/DexOverlay.discovery.test.tsx": 34_785,
  "src/screens/PizzaSelectScreen.test.tsx": 34_229,
  "src/components/ShopOverlay.test.tsx": 25_879,
  "src/state/gameReducer.deductionHint.test.ts": 23_863,
  "src/components/HintSheet.test.tsx": 22_986,
  "src/logic/discovery/hint5Production.gate.test.ts": 21_954,
  "src/state/resultNearMiss.p2.test.ts": 18_993,
  "src/logic/w1Reachability.test.ts": 15_952,
  "src/App.test.tsx": 14_934,
  "src/logic/discovery/deductionGuard.timing.test.ts": 14_782,
  "src/logic/cheesePool.test.ts": 12_147,
  "src/components/DexOverlay.hint.test.tsx": 10_505,
  "src/App.cookingTimingBackground.test.tsx": 8_140,
  "src/dev/DiscoveryProgressionInspector.test.tsx": 6_992,
  "src/components/HintSheet.hint5.test.tsx": 6_819,
  "src/App.hintSheet.test.tsx": 6_349,
  "src/components/DexOverlay.silhouette.test.tsx": 6_152,
  "src/state/finalizeRound.test.ts": 5_777,
  "src/data/expansionBatch22.test.ts": 5_471,
  "src/logic/hint5Economy.sim.test.ts": 5_426,
  "src/preview/lcHandPreview.bundle.gate.test.ts": 5_242,
  "src/data/staged/stagedWhatIf.research19.test.ts": 4_822,
  "src/devtools/StateEditor.test.tsx": 3_882,
  "src/data/expansionBatch23b.test.ts": 3_718,
  "src/state/gameReducer.dinner.test.ts": 2_896,
});

export const DEFAULT_SPEC_WEIGHT_MS = 1_000;

/**
 * The measured hot files need an affinity as well as a weight. Pure LPT can
 * still put multiple long-running simulations on one shard because they
 * overlap under Vitest's worker pool. The five simulation/replay suites seed
 * the bins from the measured 2026-11-29 wall-time behaviour. The 60-second Hint
 * suites stay with only one long replay suite, while the two 5-second suites
 * are separated and scheduled behind non-timeout work. All remaining specs are
 * placed by LPT. It applies only to the CI's three-shard topology; other shard
 * counts use unpinned LPT.
 */
export const DURATION_SHARD_3_AFFINITY: Readonly<Record<string, 1 | 2 | 3>> = Object.freeze({
  "src/logic/researchAttempt.replayAudit.test.ts": 1,
  "src/state/gameReducer.selectableHint.test.ts": 1,
  "src/logic/discoveryHintEconomy.sim.test.ts": 1,
  "src/state/gameReducer.hint5.test.ts": 1,
  "src/state/gameReducer.deductionHint.test.ts": 1,
  "src/state/gameReducer.dinner.test.ts": 1,
  "src/logic/researchAttempt.sim.mainOne.test.ts": 2,
  "src/logic/researchAttempt.sim.sweepOne.test.ts": 2,
  "src/data/staged/stagedWhatIf.research.test.ts": 2,
  "src/components/HintSheet.hint5.test.tsx": 2,
  "src/logic/researchAttempt.sim.sweepFull.test.ts": 3,
  "src/logic/researchAttempt.sim.test.ts": 3,
});

export interface DurationShardItem<T> {
  id: string;
  path: string;
  value: T;
}

export interface DurationShard<T> {
  items: DurationShardItem<T>[];
  estimatedMs: number;
}

const normalise = (path: string): string => path.replaceAll("\\", "/").replace(/^\.\//, "");

export function durationWeight(path: string): number {
  return DURATION_WEIGHTS_MS[normalise(path)] ?? DEFAULT_SPEC_WEIGHT_MS;
}

/** Deterministic LPT partition: largest estimated job goes to the lightest shard. */
export function partitionDurationShards<T>(items: readonly DurationShardItem<T>[], count: number): DurationShard<T>[] {
  if (!Number.isInteger(count) || count < 1) throw new Error(`duration shard count must be a positive integer, got ${count}`);

  const shards = Array.from({ length: count }, (): DurationShard<T> => ({ items: [], estimatedMs: 0 }));
  const ordered = [...items].sort((a, b) => durationWeight(b.path) - durationWeight(a.path) || a.id.localeCompare(b.id));

  const unpinned: DurationShardItem<T>[] = [];
  for (const item of ordered) {
    const affinity = count === 3 ? DURATION_SHARD_3_AFFINITY[normalise(item.path)] : undefined;
    if (!affinity) {
      unpinned.push(item);
      continue;
    }
    const shard = shards[affinity - 1];
    shard.items.push(item);
    shard.estimatedMs += durationWeight(item.path);
  }

  for (const item of unpinned) {
    const target = shards.reduce((best, shard, index) => {
      if (shard.estimatedMs < shards[best].estimatedMs) return index;
      return best;
    }, 0);
    shards[target].items.push(item);
    shards[target].estimatedMs += durationWeight(item.path);
  }
  return shards;
}

export default class DurationShardSequencer extends BaseSequencer {
  constructor(ctx: Vitest) {
    super(ctx);
  }

  async shard(specs: TestSpecification[]): Promise<TestSpecification[]> {
    const { index, count } = this.ctx.config.shard!;
    const root = this.ctx.config.root;
    const items = specs.map((spec) => {
      const path = normalise(relative(root, spec.moduleId));
      return { id: `${spec.project.name}:${path}`, path, value: spec };
    });
    return partitionDurationShards(items, count)[index - 1].items.map((item) => item.value);
  }
}
