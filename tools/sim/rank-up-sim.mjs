#!/usr/bin/env node
/**
 * Issue #1002 PR-A (docs/design/TETO_RANK-UP-CONDITIONS_1.0_DESIGN_2026-12-09.md §7.2 / §7.4-4): a rough Monte Carlo of how many
 * normal orders it takes to reach each rank under the rank-up table. NOT an authority: the numbers are Owner decisions; this only
 * reports what they cost. Loads the production TS modules (`MENU_CATALOG`, `REPUTATION_TABLE`, `SHOP_RANKS`,
 * `RANK_UP_REQUIREMENTS`) through Vite's SSR loader; changes nothing.
 *
 * Assumptions (the design's §7.2): the stages follow the SAVED rank; every recipe of an open stage is on the menu (no menu
 * development, no stock waits); the board offers 3 distinct menu recipes and the player picks one uniformly; stars 1..5 at
 * 2 / 8 / 40 / 35 / 15 %; a condition is attached 40 % of the time and met at ★3 or more (+1 reputation); Pitz, special orders,
 * the Lunch Rush and key pizzas are taken as met (only the order-count axis is measured). Regulars: on hold (not simulated; the
 * rows are not implemented -- see ../../src/logic/progression/rankUpTuning.ts).
 *
 * Usage: node tools/sim/rank-up-sim.mjs [--runs N] [--seed S]
 */
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const arg = (name, fallback) => {
  const i = process.argv.indexOf(name);
  return i > -1 ? Number(process.argv[i + 1]) : fallback;
};
const RUNS = arg("--runs", 400);
let seed = arg("--seed", 20261209) >>> 0;
const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;

const STAR_WEIGHTS = [0.02, 0.08, 0.4, 0.35, 0.15];
const CONDITION_RATE = 0.4;
const CONDITION_BONUS = 1;
const MAX_ORDERS = 2000;

const server = await createServer({ root, logLevel: "error", server: { middlewareMode: true }, appType: "custom" });
try {
  const { MENU_CATALOG } = await server.ssrLoadModule(resolve(root, "src/data/menuCatalog.ts"));
  const { REPUTATION_TABLE } = await server.ssrLoadModule(resolve(root, "src/logic/progression/reputationTable.ts"));
  const { SHOP_RANKS } = await server.ssrLoadModule(resolve(root, "src/logic/progression/shopRank.ts"));
  const { RANK_UP_REQUIREMENTS } = await server.ssrLoadModule(resolve(root, "src/logic/progression/rankUpTuning.ts"));
  const { chapterForReputation } = await server.ssrLoadModule(resolve(root, "src/logic/progression/shopProgression.ts"));

  const floors = REPUTATION_TABLE.chapterFloors;
  const gain = REPUTATION_TABLE.perOrderGain;
  const floorOf = (level) => SHOP_RANKS.find((r) => r.level === level).floor;
  const chapterOfRank = (level) => chapterForReputation(floorOf(level), floors);
  const stars = () => {
    let x = rnd();
    for (let i = 0; i < STAR_WEIGHTS.length; i += 1) if ((x -= STAR_WEIGHTS[i]) < 0) return i + 1;
    return 5;
  };

  /** reached[rank] = orders at which the rank was reached; also when the reputation / the kinds alone were. */
  const results = { 3: [], 4: [], 5: [], 6: [] };
  const repOnly = { 3: [], 4: [], 5: [], 6: [] };
  const kindsOnly = { 4: [], 6: [] };
  for (let run = 0; run < RUNS; run += 1) {
    let rank = 1; // 見習い; 駆け出し comes with the reputation alone (M-12)
    let reputation = 0;
    const served = new Set();
    const repSeen = {};
    const kindsSeen = {};
    for (let orders = 1; orders <= MAX_ORDERS && rank < 6; orders += 1) {
      const chapter = chapterOfRank(rank);
      const menu = MENU_CATALOG.filter((e) => e.chapter <= chapter).map((e) => e.recipeId);
      const board = [];
      while (board.length < Math.min(3, menu.length)) {
        const pick = menu[Math.floor(rnd() * menu.length)];
        if (!board.includes(pick)) board.push(pick);
      }
      const recipe = board[Math.floor(rnd() * board.length)];
      const s = stars();
      reputation += gain[s - 1];
      if (rnd() < CONDITION_RATE && s >= 3) reputation += CONDITION_BONUS;
      served.add(recipe);
      if (rank === 1 && reputation >= floorOf(2)) rank = 2;
      // Promote as often as the table allows (one rank per expansion; the fee and the other axes taken as met).
      for (;;) {
        const target = rank + 1;
        const req = RANK_UP_REQUIREMENTS[target];
        if (!req) break;
        const repOk = reputation >= floorOf(target);
        const kindsOk = req.servedKinds === undefined || served.size >= req.servedKinds;
        if (repOk && repSeen[target] === undefined) repSeen[target] = orders;
        if (kindsOk && req.servedKinds !== undefined && kindsSeen[target] === undefined) kindsSeen[target] = orders;
        if (!(repOk && kindsOk)) break;
        rank = target;
        results[target].push(orders);
      }
    }
    for (const t of Object.keys(repOnly)) if (repSeen[t] !== undefined) repOnly[t].push(repSeen[t]);
    for (const t of Object.keys(kindsOnly)) if (kindsSeen[t] !== undefined) kindsOnly[t].push(kindsSeen[t]);
  }

  const q = (arr, p) => {
    if (arr.length === 0) return "—";
    const s = [...arr].sort((a, b) => a - b);
    return s[Math.min(s.length - 1, Math.floor(p * s.length))];
  };
  const titles = { 3: "一人前", 4: "職人", 5: "達人", 6: "匠" };
  const row = (label, data) => `| ${label} | ${[3, 4, 5, 6].map((t) => (data[t] ? `${q(data[t], 0.5)}（${q(data[t], 0.9)}）` : "—")).join(" | ")} |`;
  console.log(`rank-up-sim: ${RUNS} runs, seed ${arg("--seed", 20261209)} (regulars: on hold, not simulated)`);
  console.log("");
  console.log(`| 注文数 中央値（p90） | ${[3, 4, 5, 6].map((t) => titles[t]).join(" | ")} |`);
  console.log("|---|---:|---:|---:|---:|");
  console.log(row("到達", results));
  console.log(row("うち評判の下限に届く", repOnly));
  console.log(row("うち注文の種類が届く", kindsOnly));
} finally {
  await server.close();
}
