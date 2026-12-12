#!/usr/bin/env node
/**
 * 上級注文 1.0 PR-5 (docs/design/TETO_ADVANCED-ORDERS_1.0_DESIGN_2026-12-11.md §6.4 / §6.5-5): a rough Monte Carlo of how often the advanced
 * orders appear and what they give. NOT an authority: the numbers are Owner decisions (§13); this only reports what they do. It loads the
 * production TS modules (`MENU_CATALOG`, the reputation table, the constants in `advancedOrdersTuning.ts`, and the real
 * `drawAdvancedForNewOrders` / `evaluateAdvancedCredit`) through Vite's SSR loader and changes nothing. Paste its output into a PR that changes a value.
 *
 * Assumptions (the design's §6.4): the player starts at 一人前 (reputation 40) and the stage follows the reputation (`chapterFloors`), every
 * recipe of an open stage is on the menu (no stock waits); the board holds 3 distinct menu recipes; each served slot is refilled with a uniformly
 * drawn recipe not on the board and the advanced draw runs on that new order (the production rules: 25 % chance, at most 1 on the board, kind by
 * weight, the stage unlock). The player takes an advanced card when there is one (`--pick-advanced`, default 1: the §6.4 assumption), otherwise a
 * uniformly random card; with `--downgrade P` an advanced card is turned into a normal order with probability P before cooking (no bonus then).
 * Stars follow the profile below (an advanced order follows the one-step-harder profile; the 標準 row is the design's 5/15/45/27/8). Reputation per order
 * is the production table (`perOrderGain`) plus the advanced bonus reputation. Condition bonuses, regulars, requests and special orders are not simulated.
 *
 * Usage: node tools/sim/advanced-orders-sim.mjs [--runs N] [--seed S] [--orders N] [--downgrade P] [--pick-advanced 0|1]
 */
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const arg = (name, fallback) => {
  const i = process.argv.indexOf(name);
  return i > -1 ? Number(process.argv[i + 1]) : fallback;
};
const RUNS = arg("--runs", 300);
const SEED = arg("--seed", 20261213);
const HORIZON = arg("--orders", 100);
const DOWNGRADE = arg("--downgrade", 0);
const PICK_ADVANCED = arg("--pick-advanced", 1) !== 0;
const START_REPUTATION = 40;

const PROFILES = [
  { name: "標準", normal: [0.02, 0.08, 0.4, 0.35, 0.15], advanced: [0.05, 0.15, 0.45, 0.27, 0.08] },
  { name: "苦手", normal: [0.1, 0.3, 0.5, 0.1, 0.0], advanced: [0.2, 0.4, 0.35, 0.05, 0.0] },
  { name: "上手", normal: [0.0, 0.02, 0.18, 0.4, 0.4], advanced: [0.02, 0.08, 0.3, 0.35, 0.25] },
];

const server = await createServer({ root, logLevel: "error", server: { middlewareMode: true }, appType: "custom" });
try {
  const load = (p) => server.ssrLoadModule(resolve(root, p));
  const { MENU_CATALOG } = await load("src/data/menuCatalog.ts");
  const { REPUTATION_TABLE } = await load("src/logic/progression/reputationTable.ts");
  const { chapterForReputation } = await load("src/logic/progression/shopProgression.ts");
  const adv = await load("src/state/advancedOrders.ts");
  const tuning = await load("src/state/advancedOrdersTuning.ts");
  const { EMPTY_ADVANCED_ORDERS_SAVE } = await load("src/state/save/advancedOrdersSave.ts");

  const floors = REPUTATION_TABLE.chapterFloors;
  const gain = REPUTATION_TABLE.perOrderGain;
  const chapterOf = new Map(MENU_CATALOG.map((e) => [e.recipeId, e.chapter]));

  function simulate(profile, seed) {
    let s = seed >>> 0;
    const rnd = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
    const stars = (weights) => {
      let x = rnd();
      for (let i = 0; i < weights.length; i += 1) if ((x -= weights[i]) < 0) return i + 1;
      return 5;
    };
    let reputation = START_REPUTATION;
    let state = EMPTY_ADVANCED_ORDERS_SAVE;
    let seq = 1;
    let board = { orders: [], nextSeq: 1 };
    const menuOf = () => {
      const stage = chapterForReputation(reputation, floors);
      return MENU_CATALOG.filter((e) => e.chapter <= stage).map((e) => e.recipeId);
    };
    const refill = (replaceId) => {
      const menu = menuOf();
      const onBoard = new Set(board.orders.filter((o) => o.id !== replaceId).map((o) => o.recipeId));
      const free = menu.filter((r) => !onBoard.has(r));
      const recipeId = free[Math.floor(rnd() * free.length)];
      const order = { id: `board-${seq++}`, recipeId, condition: null };
      const orders = board.orders.filter((o) => o.id !== replaceId).concat(order);
      const before = board;
      board = { orders, nextSeq: seq };
      const drawn = adv.drawAdvancedForNewOrders({
        state: adv.pruneOrphanAdvancedMarks(state, orders.map((o) => o.id)),
        board,
        newOrderIds: adv.newOrderIdsOf(before, board),
        excludedOrderIds: [],
        playerStage: chapterForReputation(reputation, floors),
        rng: rnd,
      });
      state = drawn.state;
      board = drawn.board;
    };
    for (let i = 0; i < 3; i += 1) refill(null);
    const out = { served: 0, advServed: 0, advMet: 0, bonusRep: 0, bonusPitz: 0, byKind: { MEMORY: 0, BAKE: 0 }, downgraded: 0 };
    for (let n = 0; n < HORIZON; n += 1) {
      const marked = board.orders.find((o) => adv.advancedKindForOrder(state, o.id) !== null);
      let card = PICK_ADVANCED && marked ? marked : board.orders[Math.floor(rnd() * board.orders.length)];
      let kind = adv.advancedKindForOrder(state, card.id);
      if (kind !== null && rnd() < DOWNGRADE) {
        state = adv.downgradeAdvancedOrder(state, card.id).state;
        out.downgraded += 1;
        kind = null;
      }
      const st = stars(kind === null ? profile.normal : profile.advanced);
      reputation += gain[st - 1];
      out.served += 1;
      if (kind !== null) {
        const credit = adv.evaluateAdvancedCredit({ kind, stars: st, recipeStage: chapterOf.get(card.recipeId) ?? 1 });
        out.advServed += 1;
        out.byKind[kind] += 1;
        if (credit.met) out.advMet += 1;
        out.bonusRep += credit.reputation;
        out.bonusPitz += credit.bonusPitz;
        reputation += credit.reputation;
        state = adv.settleAdvancedServe(state, { active: { orderId: card.id, kind }, stars: st, recipeStage: chapterOf.get(card.recipeId) ?? 1 }).state;
      }
      refill(card.id);
    }
    return out;
  }

  const mean = (arr) => arr.reduce((a, b) => a + b, 0) / Math.max(1, arr.length);
  const f1 = (v) => (Math.round(v * 10) / 10).toString();
  const per100 = (v) => (v * 100) / HORIZON;

  console.log(`advanced-orders-sim: ${RUNS} runs, seed ${SEED}, ${HORIZON} orders from 一人前 (reputation ${START_REPUTATION}), downgrade ${DOWNGRADE}, pick-advanced ${PICK_ADVANCED ? 1 : 0}`);
  console.log(`定数: 確率 ${tuning.ADVANCED_CHANCE_PER_NEW_ORDER}・上限 ${tuning.ADVANCED_MAX_ON_BOARD}・重み ${JSON.stringify(tuning.ADVANCED_KIND_WEIGHTS)}・達成 ★${tuning.ADVANCED_MET_MIN_STARS}+・Pitz ${JSON.stringify(tuning.ADVANCED_BONUS_PITZ_BY_STARS)}・評判 ${JSON.stringify(tuning.ADVANCED_BONUS_REPUTATION_BY_STARS)}`);
  console.log("");
  console.log("| プレイヤー像（上級の★は 1 段厳しい想定） | 上級の提供（100 注文あたり） | 記憶 / 焼き | 達成（★3+） | 上級の評判 | 上級の Pitz | 普通に戻した |");
  console.log("|---|---:|---:|---:|---:|---:|---:|");
  for (const p of PROFILES) {
    const runs = [];
    for (let r = 0; r < RUNS; r += 1) runs.push(simulate(p, SEED + r * 7919));
    console.log(
      `| ${p.name} | ${f1(per100(mean(runs.map((x) => x.advServed))))} | ${f1(per100(mean(runs.map((x) => x.byKind.MEMORY))))} / ${f1(per100(mean(runs.map((x) => x.byKind.BAKE))))} | ${f1(per100(mean(runs.map((x) => x.advMet))))} | +${f1(per100(mean(runs.map((x) => x.bonusRep))))} | +${f1(per100(mean(runs.map((x) => x.bonusPitz))))} | ${f1(per100(mean(runs.map((x) => x.downgraded))))} |`,
    );
  }
  console.log("");
  console.log("設計書 §6.4 の見込み（標準・100 注文あたり）: 上級 約 20〜25 件・達成 約 16〜20 件・評判 約 +25・Pitz 約 +1,000〜1,300（× 段階係数）");
} finally {
  await server.close();
}
