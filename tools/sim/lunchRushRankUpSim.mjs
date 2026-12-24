#!/usr/bin/env node
// 達人（rank 5）条件「ランチラッシュ 1 回 N 枚」の緩和案シミュレーション。
// Owner 決定（2026-12-24）: 8 → 5 枚を採用（rankUpTuning.ts）。8 は変更前の値として比較に残している。
// 使い方: node tools/sim/lunchRushRankUpSim.mjs   （決定的。seed 固定）
//
// 前提（コードで確認済み）: 1 回 = 180 秒（src/mission/lunchRush.ts DEFAULT_MISSION_DURATION_SECONDS）。焼きは 3 秒（src/logic/bakeProgress.ts）。
// 1 ランの枚数 = 180 秒で提供できた枚数。1 枚の所要 = 生地〜完成の手作業。実プレイの所要の計測値は repo に無いため、
// 「平均 μ 秒/枚」を振って感度を見る（観測: 発見 36/60 のプレイヤーの最高記録 3 枚 → 約 60 秒/枚）。
// 1 枚の所要はレシピの具材数（ランチラッシュ対象 25 種、平均 6.52 ピース）に比例する成分 + 一定成分の合成で、対数正規ばらつき（CV 0.35）。
// ラン間の調子差（CV 0.15）と、ランを重ねるごとの上達（1 ランあたり g 短縮、下限 floor）を入れる。
function mulberry32(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const rnd = mulberry32(20261224);
const gauss = () => Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(2 * Math.PI * rnd());
const PIECES = [3,4,5,5,5,5,6,6,7,7,7,7,7,7,7,7,7,7,8,8,8,9,9,10,10]; // 分布の近似（min3 p25 5 median7 p75 7 max10, mean≈6.5）
const MEAN_PIECES = PIECES.reduce((a, b) => a + b, 0) / PIECES.length;
const DURATION = 180;
const FIXED_SHARE = 0.5; // 所要の半分は具材数に依らない（生地・ソース・工程送り・焼き 3 秒・提供）

function runServed(mu, learn) {
  const runMu = mu * learn * Math.exp(0.15 * gauss() - 0.011);
  let t = 0, n = 0;
  for (;;) {
    const pieces = PIECES[Math.floor(rnd() * PIECES.length)];
    const scale = FIXED_SHARE + (1 - FIXED_SHARE) * (pieces / MEAN_PIECES);
    const dur = runMu * scale * Math.exp(0.35 * gauss() - 0.061);
    t += dur;
    if (t > DURATION) return n;
    n += 1;
  }
}

// 1 人 = 初期 μ（秒/枚）から出発し、ラン毎に learn（毎ラン g 短縮、下限 floor × μ）。maxRuns までのランの枚数列を返す。
function playerRuns(mu0, g, floor, maxRuns) {
  const xs = [];
  for (let i = 0; i < maxRuns; i++) xs.push(runServed(mu0, Math.max(floor, Math.pow(1 - g, i))));
  return xs;
}

const MUS = [30, 40, 50, 60, 75];
const THRESHOLDS = [8, 6, 5, 4];
const CUM = [15, 20, 30];
const TRIALS = 4000, MAXRUNS = 40;

function stats(mu0, g, floor) {
  const firstHit = Object.fromEntries(THRESHOLDS.map((k) => [k, []]));
  const cumHit = Object.fromEntries(CUM.map((k) => [k, []]));
  const p1 = Object.fromEntries(THRESHOLDS.map((k) => [k, 0]));
  for (let i = 0; i < TRIALS; i++) {
    const xs = playerRuns(mu0, g, floor, MAXRUNS);
    for (const k of THRESHOLDS) { const j = xs.findIndex((x) => x >= k); firstHit[k].push(j < 0 ? Infinity : j + 1); if (xs[0] >= k) p1[k]++; }
    let s = 0; const cum = {}; xs.forEach((x, j) => { s += x; for (const k of CUM) if (cum[k] === undefined && s >= k) cum[k] = j + 1; });
    for (const k of CUM) cumHit[k].push(cum[k] ?? Infinity);
  }
  const med = (a) => { const b = [...a].sort((x, y) => x - y); const m = b[Math.floor(b.length / 2)]; return m === Infinity ? `>${MAXRUNS}` : String(m); };
  const p90 = (a) => { const b = [...a].sort((x, y) => x - y); const m = b[Math.floor(b.length * 0.9)]; return m === Infinity ? `>${MAXRUNS}` : String(m); };
  const frac = (a, lim) => ((a.filter((x) => x <= lim).length / a.length) * 100).toFixed(0) + "%";
  return { firstHit, cumHit, p1, frac, med, p90 };
}

function table(title, g, floor) {
  console.log(`\n### ${title}（上達: 1 ラン毎 ${(g * 100).toFixed(0)}% 短縮、下限 ${(floor * 100).toFixed(0)}%）`);
  console.log("\n条件に初めて届くまでのラン数（中央値 / p90）と、10 ラン以内に届く割合");
  console.log("| 初期 μ（秒/枚） | " + THRESHOLDS.map((k) => `1回${k}枚`).join(" | ") + " | " + CUM.map((k) => `累計${k}枚`).join(" | ") + " |");
  console.log("|---|" + "---|".repeat(THRESHOLDS.length + CUM.length));
  for (const mu of MUS) {
    const s = stats(mu, g, floor);
    console.log(`| ${mu} | ` + THRESHOLDS.map((k) => `${s.med(s.firstHit[k])} / ${s.p90(s.firstHit[k])}（${s.frac(s.firstHit[k], 10)}）`).join(" | ") + " | " + CUM.map((k) => `${s.med(s.cumHit[k])} / ${s.p90(s.cumHit[k])}（${s.frac(s.cumHit[k], 10)}）`).join(" | ") + " |");
  }
}

console.log("# ランチラッシュ条件シミュレーション（180 秒 / 1 回、seed 固定、各 " + TRIALS + " 人）");
console.log("\n## 参考: 必要な平均所要（180 ÷ 枚数、提供・切替を含む）");
for (const k of [8, 6, 5, 4]) console.log(`- ${k} 枚: ${(DURATION / k).toFixed(1)} 秒/枚`);
table("上達なし（最悪ケース: 腕が変わらない）", 0, 1);
table("上達あり（標準）", 0.04, 0.6);
