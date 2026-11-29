#!/usr/bin/env node
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import { DURATION_SHARD_3_AFFINITY, partitionDurationShards } from "../../tools/durationShardSequencer.ts";
import { CI_MAX_WORKERS } from "../../vitest.config.ts";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const vitestCli = resolve(root, "node_modules/vitest/vitest.mjs");
const listed = spawnSync(process.execPath, [vitestCli, "list", "--filesOnly", "--no-color"], {
  cwd: root,
  encoding: "utf8",
  stdio: ["ignore", "pipe", "inherit"],
});
if (listed.error) {
  console.error(`FAIL could not start Vitest collection: ${listed.error.message}`);
  process.exit(1);
}
if (listed.status !== 0) process.exit(listed.status ?? 1);

const specs = listed.stdout
  .split(/\r?\n/)
  .map((line) => line.match(/^\[([^\]]+)]\s+(.+)$/))
  .filter(Boolean)
  .map((match) => {
    const project = match[1];
    const path = match[2].replaceAll("\\", "/");
    return { id: `${project}:${path}`, path, value: { project, path } };
  });

const fail = (message) => {
  console.error(`FAIL ${message}`);
  process.exitCode = 1;
};

if (CI_MAX_WORKERS !== 2) fail(`CI worker cap ${CI_MAX_WORKERS} no longer protects contention-sensitive suites`);
if (specs.length === 0) fail("Vitest collected no specs");
const sourceIds = new Set(specs.map((spec) => spec.id));
if (sourceIds.size !== specs.length) fail(`Vitest list contains ${specs.length - sourceIds.size} duplicate spec identity/identities`);

const shards = partitionDurationShards(specs, 3);
const assigned = shards.flatMap((shard, shardIndex) => shard.items.map((item) => ({ ...item, shard: shardIndex + 1 })));
const counts = new Map();
for (const item of assigned) counts.set(item.id, (counts.get(item.id) ?? 0) + 1);

const missing = specs.filter((spec) => !counts.has(spec.id));
const duplicates = [...counts].filter(([, count]) => count !== 1);
const unexpected = assigned.filter((item) => !sourceIds.has(item.id));
if (missing.length) fail(`${missing.length} spec(s) missing from the shard union: ${missing.slice(0, 5).map((x) => x.id).join(", ")}`);
if (duplicates.length) fail(`${duplicates.length} spec(s) assigned more than once: ${duplicates.slice(0, 5).map(([id, count]) => `${id}=${count}`).join(", ")}`);
if (unexpected.length) fail(`${unexpected.length} unexpected spec(s) appeared in the shard union`);
if (assigned.length !== specs.length) fail(`union cardinality ${assigned.length} differs from collected cardinality ${specs.length}`);

const sixtySecondSensitive = [
  "src/state/gameReducer.selectableHint.test.ts",
  "src/state/gameReducer.deductionHint.test.ts",
  "src/state/gameReducer.hint5.test.ts",
];
const defaultTimeoutSensitive = [
  "src/state/gameReducer.dinner.test.ts",
  "src/components/HintSheet.hint5.test.tsx",
];
const contentionSensitive = [...sixtySecondSensitive, ...defaultTimeoutSensitive];
const placement = new Map(contentionSensitive.map((path) => [path, assigned.find((item) => item.path === path)?.shard]));
for (const [path, shard] of placement) if (!shard) fail(`contention-sensitive file was not collected: ${path}`);
if (new Set(defaultTimeoutSensitive.map((path) => placement.get(path))).size !== 2) fail("the two 5-second suites share a shard");
if (new Set(sixtySecondSensitive.map((path) => placement.get(path))).size !== 3) fail("the three 60-second suites are not distributed one per shard");

const longSimulationOrReplay = [
  "src/logic/researchAttempt.replayAudit.test.ts",
  "src/logic/researchAttempt.sim.test.ts",
  "src/logic/researchAttempt.sim.mainOne.test.ts",
  "src/logic/researchAttempt.sim.sweepFull.test.ts",
  "src/logic/researchAttempt.sim.sweepOne.test.ts",
];
for (const path of longSimulationOrReplay) if (!assigned.some((item) => item.path === path)) fail(`long simulation/replay was not collected: ${path}`);
for (const path of sixtySecondSensitive) {
  const shard = placement.get(path);
  const orderedPaths = shards[shard - 1].items.map((item) => item.path);
  const longBefore = orderedPaths.slice(0, orderedPaths.indexOf(path)).filter((item) => longSimulationOrReplay.includes(item)).length;
  if (longBefore < 1) fail(`${path} is not scheduled after a long simulation/replay suite on shard ${shard}`);
}

for (const [path, expectedShard] of Object.entries(DURATION_SHARD_3_AFFINITY)) {
  const actualShard = assigned.find((item) => item.path === path)?.shard;
  if (!actualShard) fail(`affinity-pinned file was not collected: ${path}`);
  else if (actualShard !== expectedShard) fail(`affinity-pinned file moved: ${path} expected shard ${expectedShard}, got ${actualShard}`);
}

const estimated = shards.map((shard) => shard.estimatedMs);
const estimatedSpread = Math.max(...estimated) - Math.min(...estimated);
if (estimatedSpread > 2_000) fail(`estimated shard spread ${(estimatedSpread / 1_000).toFixed(1)} s exceeds the 2.0 s guard`);

for (const [index, shard] of shards.entries()) {
  const heavy = shard.items.filter((item) => contentionSensitive.includes(item.path)).map((item) => item.path);
  console.log(`shard ${index + 1}: ${shard.items.length} specs, estimated ${(shard.estimatedMs / 1000).toFixed(1)} s`);
  console.log(`  contention-sensitive: ${heavy.join(", ") || "(none)"}`);
}
if (!process.exitCode) console.log(`PASS shard union is exactly the ${specs.length}-spec Vitest collection (no duplicates, no omissions)`);
