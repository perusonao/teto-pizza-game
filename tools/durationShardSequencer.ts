import { relative } from "node:path";
import { BaseSequencer, type TestSpecification, type Vitest } from "vitest/node";

/**
 * Approximate isolated wall-clock cost, in milliseconds.
 *
 * Snapshot source: median of the three-shard Ubuntu logs from successful CI
 * runs 47146273719, 47160611480, 47160742262, 47160875054, and 47161639722.
 * Values are rounded to the nearest second. The table retains previously
 * weighted suites and includes newly measured suites at or above five seconds. `scripts/ci/vitest-duration-report.mjs`
 * parses the same reporter lines and compares a future run with this snapshot.
 *
 * Exact values need not be perfect: LPT only needs the large files to be
 * recognisable instead of treating every file as equal. Unknown files get a
 * small, non-zero weight and remain evenly spread.
 */
export const DURATION_WEIGHTS_MS: Readonly<Record<string, number>> = Object.freeze({
  "src/logic/researchAttempt.sim.sweepFull.test.ts": 735_000,
  "src/logic/researchAttempt.sim.sweepOne.test.ts": 806_000,
  "src/logic/researchAttempt.replayAudit.test.ts": 645_000,
  "src/logic/researchAttempt.sim.test.ts": 425_000,
  "src/logic/researchAttempt.sim.mainOne.test.ts": 481_000,
  "src/logic/discovery/deductionGuard.gate.test.ts": 200_000,
  "src/logic/discovery/deductionProduction.gate.test.ts": 103_000,
  "src/state/gameReducer.selectableHint.test.ts": 47_000,
  "src/state/gameReducer.hint5.test.ts": 45_000,
  "src/logic/discoveryHintEconomy.sim.test.ts": 55_000,
  "src/data/staged/stagedWhatIf.research.test.ts": 45_000,
  "src/components/DexOverlay.discovery.test.tsx": 28_000,
  "src/screens/PizzaSelectScreen.test.tsx": 32_000,
  "src/components/ShopOverlay.test.tsx": 18_000,
  "src/state/gameReducer.deductionHint.test.ts": 22_000,
  "src/components/HintSheet.test.tsx": 24_000,
  "src/logic/discovery/hint5Production.gate.test.ts": 11_000,
  "src/state/resultNearMiss.p2.test.ts": 15_000,
  "src/logic/w1Reachability.test.ts": 11_000,
  "src/App.test.tsx": 11_000,
  "src/logic/discovery/deductionGuard.timing.test.ts": 6_000,
  "src/logic/cheesePool.test.ts": 9_000,
  "src/components/DexOverlay.hint.test.tsx": 6_000,
  "src/App.cookingTimingBackground.test.tsx": 8_000,
  "src/dev/DiscoveryProgressionInspector.test.tsx": 6_000,
  "src/components/HintSheet.hint5.test.tsx": 6_000,
  "src/App.hintSheet.test.tsx": 5_000,
  "src/components/DexOverlay.silhouette.test.tsx": 3_000,
  "src/state/finalizeRound.test.ts": 3_000,
  "src/data/expansionBatch22.test.ts": 4_000,
  "src/logic/hint5Economy.sim.test.ts": 4_000,
  "src/preview/lcHandPreview.bundle.gate.test.ts": 5_000,
  "src/data/staged/stagedWhatIf.research19.test.ts": 4_000,
  "src/devtools/StateEditor.test.tsx": 3_000,
  "src/data/expansionBatch23b.test.ts": 3_000,
  "src/state/gameReducer.dinner.test.ts": 2_000,
  "src/logic/dough2/doughModel.test.ts": 7_000,
});

export const DEFAULT_SPEC_WEIGHT_MS = 1_000;

/**
 * The measured hot files need an affinity as well as a weight. Pure LPT can
 * still put multiple long-running simulations on one shard because they
 * overlap under Vitest's worker pool. The five simulation/replay suites seed
 * the bins from the measured 2026-11-29 wall-time behaviour. Each 60-second
 * suite is assigned to a different shard, and the two 5-second suites are kept
 * apart. With CI's two-worker cap, a 60-second suite on a two-simulation shard
 * cannot start until one simulation has completed. All remaining specs are
 * placed by LPT. It applies only to the CI's three-shard topology; other shard
 * counts use unpinned LPT.
 */
export const DURATION_SHARD_3_AFFINITY: Readonly<Record<string, 1 | 2 | 3>> = Object.freeze({
  "src/logic/researchAttempt.replayAudit.test.ts": 1,
  "src/state/gameReducer.selectableHint.test.ts": 1,
  "src/state/gameReducer.dinner.test.ts": 1,
  "src/logic/researchAttempt.sim.mainOne.test.ts": 2,
  "src/logic/researchAttempt.sim.sweepOne.test.ts": 2,
  "src/state/gameReducer.hint5.test.ts": 2,
  "src/components/HintSheet.hint5.test.tsx": 2,
  "src/logic/researchAttempt.sim.sweepFull.test.ts": 3,
  "src/logic/researchAttempt.sim.test.ts": 3,
  "src/state/gameReducer.deductionHint.test.ts": 3,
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

  async sort(specs: TestSpecification[]): Promise<TestSpecification[]> {
    const ordered = await super.sort(specs);
    if (!process.env.CI || this.ctx.config.shard?.count !== 3) return ordered;

    // Vitest falls back to file size on a fresh runner. A small source file can
    // contain a long simulation, leaving a worker running after its peer is idle.
    // Prioritize the measured long-running suites within their Node project.
    const root = this.ctx.config.root;
    const priority = new Map<TestSpecification, number>();
    for (const spec of ordered) {
      if (spec.project.name !== "node") continue;
      const weight = durationWeight(relative(root, spec.moduleId));
      if (weight >= 300_000) priority.set(spec, weight);
    }

    const longSuites = [...priority.keys()].sort((a, b) => priority.get(b)! - priority.get(a)!);
    const otherNodeSuites = ordered.filter((spec) => spec.project.name === "node" && !priority.has(spec));
    const nodeSuites = [...longSuites, ...otherNodeSuites].values();
    return ordered.map((spec) => spec.project.name === "node" ? nodeSuites.next().value! : spec);
  }
}
