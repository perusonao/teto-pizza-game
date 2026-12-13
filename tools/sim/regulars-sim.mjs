#!/usr/bin/env node
/**
 * 常連 1.0 PR-4 (docs/design/TETO_REGULARS-SYSTEM_1.0_DESIGN_2026-12-06.md §6.3 / §6.6-4): a rough Monte Carlo of what the regulars cost and
 * give. NOT an authority: the numbers are Owner decisions (§8); this only reports what they do. Loads the production TS modules (`MENU_CATALOG`,
 * `RECIPE_CUSTOMER` via `REGULARS`, the constants in `regularsTuning.ts`, and the real `applyRegularService`) through Vite's SSR loader; changes nothing.
 *
 * Assumptions (the design's §6.3): the player's stage follows the reputation (`chapterFloors`) and every recipe of an open stage is on the menu
 * (no stock waits, no menu development); the board holds 3 distinct menu recipes and the player picks one uniformly; the served slot is refilled
 * with a uniformly drawn recipe not on the board; stars 1..5 follow the profile below; a condition is attached 40 % of the time and met at ★3+
 * (+1 reputation); a request is rolled once per refill (20 %, only when none is on the board and the global gap has passed), goes to the
 * eligible regular (milestone >= 1, own cool-down over, a recipe of theirs on the menu and not on the board) with the fewest milestones, and is met at ★4+.
 * Reputation per order is the production table (`perOrderGain`); menu development, special orders, the Lunch Rush and declines are not simulated
 * (declines change nothing but which card is picked). The satisfaction / milestone / request settlement is the production `applyRegularService`.
 *
 * PR-5 (§6.6-4): `--request-chance P` / `--condition-rate P` override the request chance per refill (default: the production constant) and the
 * condition attach rate (default 0.4) for a what-if; a last table reports the requests per 100 orders (標準, regulars on). The earlier tables are unchanged.
 *
 * Usage: node tools/sim/regulars-sim.mjs [--runs N] [--seed S] [--orders N] [--request-chance P] [--condition-rate P]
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
const SEED = arg("--seed", 20261212);
const HORIZON = arg("--orders", 400);
const MAX_TO_TAKUMI = 3000;
const REQUEST_CHANCE_OVERRIDE = arg("--request-chance", Number.NaN);

const PROFILES = [
  { name: "標準", weights: [0.02, 0.08, 0.4, 0.35, 0.15] },
  { name: "苦手", weights: [0.1, 0.3, 0.5, 0.1, 0.0] },
  { name: "上手", weights: [0.0, 0.02, 0.18, 0.4, 0.4] },
];
const CONDITION_RATE = arg("--condition-rate", 0.4);
const CONDITION_BONUS = 1;
const TAKUMI_REPUTATION = 340;

const server = await createServer({ root, logLevel: "error", server: { middlewareMode: true }, appType: "custom" });
try {
  const load = (p) => server.ssrLoadModule(resolve(root, p));
  const { MENU_CATALOG } = await load("src/data/menuCatalog.ts");
  const { REPUTATION_TABLE } = await load("src/logic/progression/reputationTable.ts");
  const { chapterForReputation } = await load("src/logic/progression/shopProgression.ts");
  const { REGULARS, applyRegularService } = await load("src/state/regulars.ts");
  const tuning = await load("src/state/regularsTuning.ts");
  const REQUEST_CHANCE = Number.isFinite(REQUEST_CHANCE_OVERRIDE) ? REQUEST_CHANCE_OVERRIDE : tuning.REQUEST_CHANCE_PER_REFILL;
  const { EMPTY_REGULARS_SAVE } = await load("src/state/save/regularsSave.ts");

  const floors = REPUTATION_TABLE.chapterFloors;
  const gain = REPUTATION_TABLE.perOrderGain;
  const chapterOf = new Map(MENU_CATALOG.map((e) => [e.recipeId, e.chapter]));

  function simulate(profile, withRegulars, seed) {
    let s = seed >>> 0;
    const rnd = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
    const stars = () => {
      let x = rnd();
      for (let i = 0; i < profile.weights.length; i += 1) if ((x -= profile.weights[i]) < 0) return i + 1;
      return 5;
    };
    let reputation = 0;
    let bonusReputation = 0;
    const requestStats = { met: 0, reputation: 0, pitz: 0, within: 0 };
    let state = EMPTY_REGULARS_SAVE;
    let seq = 1;
    let board = [];
    const menuOf = () => {
      const stage = chapterForReputation(reputation, floors);
      return MENU_CATALOG.filter((e) => e.chapter <= stage).map((e) => e.recipeId);
    };
    const drawInto = (slotIndex) => {
      const menu = menuOf();
      const onBoard = new Set(board.map((c) => c?.recipeId));
      const free = menu.filter((r) => !onBoard.has(r));
      const recipeId = free[Math.floor(rnd() * free.length)];
      const order = { id: `board-${seq++}`, recipeId, request: false };
      board[slotIndex] = order;
      // 常連リクエスト: refill 1 回につき 1 回だけ抽選（§6.4）。
      if (withRegulars && !state.requests.length && state.boardServed >= state.reqGapAt && rnd() < REQUEST_CHANCE) {
        const onB = new Set(board.map((c) => c?.recipeId));
        const cands = REGULARS.map((r) => ({ r, rec: state.byCustomer[r.key] }))
          .filter(({ r, rec }) => rec && rec.ms.some((m) => m >= tuning.REQUEST_UNLOCK_MILESTONE) && rec.reqAt <= state.boardServed)
          .map(({ r, rec }) => ({ key: r.key, ms: rec.ms.length, recipes: r.recipeIds.filter((id) => menu.includes(id) && !onB.has(id)) }))
          .filter((c) => c.recipes.length > 0);
        if (cands.length > 0) {
          const fewest = Math.min(...cands.map((c) => c.ms));
          const pool = cands.filter((c) => c.ms === fewest);
          const pick = pool[Math.floor(rnd() * pool.length)];
          order.recipeId = pick.recipes[Math.floor(rnd() * pick.recipes.length)];
          order.request = true;
          state = { ...state, requests: [{ kind: "KODAWARI", id: `rq-${seq}`, customer: pick.key, orderId: order.id, line: 0 }] };
        }
      }
    };
    for (let i = 0; i < 3; i += 1) drawInto(i);

      const reachedAt = {}; // key -> { level: serves }
    let takumiAt = null;
    const bigFanAt = {};
    // Runs to the horizon, and on past it only until 匠 is reached (so every run reports its 匠 order count).
    for (let orders = 1; orders <= MAX_TO_TAKUMI; orders += 1) {
      if (orders > HORIZON && takumiAt !== null) break;
      const slot = Math.floor(rnd() * 3);
      const card = board[slot];
      const st = stars();
      let conditionMet;
      if (card.request) conditionMet = st >= 4;
      else conditionMet = rnd() < CONDITION_RATE && st >= 3;
      reputation += gain[st - 1] + (conditionMet && !card.request ? CONDITION_BONUS : 0);
      if (withRegulars) {
        const recipeStage = chapterOf.get(card.recipeId) ?? 1;
        const out = applyRegularService(state, { orderId: card.id, recipeId: card.recipeId, recipeStage, stars: st, conditionMet });
        state = out.state;
        if (out.credit?.request) {
          if (orders <= HORIZON) {
            requestStats.within += 1;
            if (out.credit.request.met) requestStats.met += 1;
            requestStats.reputation += out.credit.request.reputation;
            requestStats.pitz += out.credit.request.pitz;
          }
        }
        if (out.credit) {
          reputation += out.credit.reputationTotal;
          bonusReputation += out.credit.reputationTotal;
          const key = out.credit.customerKey;
          const count = state.byCustomer[key].served;
          for (const m of out.credit.milestones) {
            (reachedAt[key] ??= {})[m.level] = count;
            if (m.level === 4 && bigFanAt[key] === undefined) bigFanAt[key] = orders;
          }
        }
      }
      if (takumiAt === null && reputation >= TAKUMI_REPUTATION) takumiAt = { orders, bonusReputation };
      board[slot] = null;
      drawInto(slot);
    }
    return { takumiAt, reachedAt, bigFanAt, requestStats };
  }

  const median = (arr) => {
    if (arr.length === 0) return null;
    const a = [...arr].sort((x, y) => x - y);
    return a[Math.floor(a.length / 2)];
  };
  const fmt = (v) => (v === null || v === undefined ? "—" : String(v));

  console.log(`regulars-sim: ${RUNS} runs, seed ${SEED}, horizon ${HORIZON} orders`);
  console.log("");
  console.log("| プレイヤー像（★1〜★5 の比率） | 「匠」（評判 340）までの注文数（中央値）: 常連あり | 常連なし | 早まった注文数 | その時点の節目・依頼ボーナス評判（中央値） |");
  console.log("|---|---:|---:|---:|---:|");
  let standardRuns = [];
  for (const p of PROFILES) {
    const withR = [];
    const without = [];
    for (let run = 0; run < RUNS; run += 1) {
      const a = simulate(p, true, SEED + run * 7919);
      const b = simulate(p, false, SEED + run * 7919 + 1);
      if (a.takumiAt) withR.push(a);
      if (b.takumiAt) without.push(b);
      if (p.name === "標準") standardRuns.push(a);
    }
    const mw = median(withR.map((r) => r.takumiAt.orders));
    const mo = median(without.map((r) => r.takumiAt.orders));
    console.log(
      `| ${p.name}（${p.weights.map((w) => Math.round(w * 100)).join("/")}%） | ${fmt(mw)} | ${fmt(mo)} | ${mw !== null && mo !== null ? mo - mw : "—"} | ${fmt(median(withR.map((r) => r.takumiAt.bonusReputation)))} |`,
    );
  }

  console.log("");
  console.log("| 常連の節目到達（標準。その常連の注文を何回提供したか・中央値） | " + tuning.MILESTONES.map((m) => m.nameJa).join(" | ") + " |");
  console.log("|---|" + tuning.MILESTONES.map(() => "---:").join("|") + "|");
  const perLevel = tuning.MILESTONES.map((m) => []);
  for (const r of standardRuns) for (const byLevel of Object.values(r.reachedAt)) for (const m of tuning.MILESTONES) if (byLevel[m.level] !== undefined) perLevel[m.level - 1].push(byLevel[m.level]);
  console.log("| 提供回数 | " + perLevel.map((a) => fmt(median(a))).join(" | ") + " |");

  console.log("");
  console.log(`| ${HORIZON} 注文の時点で「大ファン」に届く割合（標準） | ` + REGULARS.map((r) => r.nameJa).join(" | ") + " |");
  console.log("|---|" + REGULARS.map(() => "---:").join("|") + "|");
  console.log(
    "| 割合 | " +
      REGULARS.map((r) => `${Math.round((standardRuns.filter((x) => x.bigFanAt[r.key] !== undefined && x.bigFanAt[r.key] <= HORIZON).length / standardRuns.length) * 100)}%`).join(" | ") +
      " |",
  );

  // PR-5 (§6.6-4): the requests (標準, regulars on), per 100 orders of the horizon.
  const per100 = (v) => Math.round(((v * 100) / HORIZON / Math.max(1, standardRuns.length)) * 10) / 10;
  const sum = (f) => standardRuns.reduce((a, r) => a + f(r.requestStats), 0);
  const within = sum((q) => q.within);
  console.log("");
  console.log(`| リクエスト（標準・regulars あり。発生の確率 ${REQUEST_CHANCE}・条件の付与率 ${CONDITION_RATE}） | 提供 | 成功 | 成功率 | 成功の評判 | 成功の Pitz |`);
  console.log("|---|---:|---:|---:|---:|---:|");
  console.log(
    `| 100 注文あたり | ${per100(within)} | ${per100(sum((q) => q.met))} | ${within > 0 ? Math.round((sum((q) => q.met) / within) * 100) : 0}% | +${per100(sum((q) => q.reputation))} | +${per100(sum((q) => q.pitz))} |`,
  );
} finally {
  await server.close();
}
