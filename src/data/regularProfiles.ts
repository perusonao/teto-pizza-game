/**
 * 常連 1.0 PR-3 — 常連ごとの文面（docs/design/TETO_REGULARS-SYSTEM_1.0_DESIGN_2026-12-06.md §4.1）。
 *
 * 表示専用のデータ。進行・報酬・抽選のロジックはこの表を読まない（数値は ../state/regularsTuning.ts）。
 * 口調はすべて優しく、てっちゃん・常連のどちらも荒い言い回し（「〜ぞ」の連呼など）は使わない。
 * 文面は PR 本文に一覧を載せて Owner が確認する（客の顔 v1 と同じ運用）。
 *
 * - `requestLinesJa`: こだわり注文（リクエスト）のカードの注文文。`{pizza}` にピザ名が入る。条件（★・時間）は条件行に出るので、文面には数字を入れない。
 * - `reactionLinesJa`: 結果画面のひとこと。★1〜2 = low、★3 = mid、★4〜5 = high。
 * - `milestoneLinesJa`: 節目 1〜4 に届いたときのひとこと（添字 = 節目 − 1）。
 */
import type { OrderCustomerKey } from "./orderCustomers";

export interface RegularProfile {
  readonly key: OrderCustomerKey;
  readonly requestLinesJa: readonly string[];
  readonly reactionLinesJa: { readonly low: readonly string[]; readonly mid: readonly string[]; readonly high: readonly string[] };
  readonly milestoneLinesJa: readonly [string, string, string, string];
}

/** 結果画面のひとことの帯（★1〜2 / ★3 / ★4〜5）。 */
export type RegularReactionTone = "low" | "mid" | "high";

export function reactionToneForStars(stars: number): RegularReactionTone {
  if (stars >= 4) return "high";
  if (stars <= 2) return "low";
  return "mid";
}

export const REGULAR_PROFILES: Readonly<Record<OrderCustomerKey, RegularProfile>> = Object.freeze({
  fumi: {
    key: "fumi",
    requestLinesJa: [
      "今日はゆっくり、{pizza}をいただきたいわ。丁寧に作ってもらえる？",
      "{pizza}が食べたい気分なの。とびきりのをお願いできるかしら。",
      "ここの{pizza}が好きでね。今日は特別においしく焼いてほしいの。",
    ],
    reactionLinesJa: {
      low: ["今日はちょっと惜しかったわね。また楽しみにしているわ。", "大丈夫よ、また食べに来るわね。"],
      mid: ["うん、おいしかったわ。ごちそうさま。", "いつもの味ね。ほっとするわ。"],
      high: ["やっぱりここのピザは格別ね。とてもおいしかったわ。", "すてきな焼き上がり。心まで温まったわ。"],
    },
    milestoneLinesJa: [
      "すっかり、このお店の顔なじみになったわね。",
      "ここはもう、わたしの行きつけよ。これからもよろしくね。",
      "あなたのピザがあると、毎日が楽しいわ。",
      "あなたの一番のファンよ。ずっと応援しているわ。",
    ],
  },
  sota: {
    key: "sota",
    requestLinesJa: [
      "{pizza}、食べたいな！ とびきりおいしいの、お願いします！",
      "きょうは{pizza}がいいな。じょうずに焼いてくれる？",
      "{pizza}をたのみたいんだ。がんばって作ってね！",
    ],
    reactionLinesJa: {
      low: ["ちょっとざんねんだったけど、また食べたいな。", "つぎも楽しみにしてるね。"],
      mid: ["おいしかったよ！ ありがとう。", "うん、おなかいっぱい！"],
      high: ["すっごくおいしかった！ また来るね！", "いちばんおいしいかも！ ありがとう！"],
    },
    milestoneLinesJa: [
      "ぼく、このお店がだいすきになってきたよ！",
      "ここに来るのが、まい日の楽しみなんだ。",
      "おともだちにも、ここのピザを教えたんだよ。",
      "ぼく、ずっとずっと、このお店のファンだよ！",
    ],
  },
  kenji: {
    key: "kenji",
    requestLinesJa: [
      "今日は{pizza}をお願いしたいな。ていねいに作ってもらえると嬉しいよ。",
      "{pizza}をいただけるかな。体にやさしい一枚を楽しみにしているよ。",
      "{pizza}で一息つきたいんだ。おいしく焼いてもらえるかな。",
    ],
    reactionLinesJa: {
      low: ["今日は少し惜しかったね。次も楽しみにしているよ。", "また来るよ。気にしないでね。"],
      mid: ["おいしかったよ。ごちそうさま。", "うん、安心する味だね。"],
      high: ["素晴らしい仕上がりだったよ。元気が出たな。", "野菜の味がよく生きていたね。大満足だよ。"],
    },
    milestoneLinesJa: [
      "気づけば、すっかり通い慣れたよ。",
      "ここのピザは、僕の習慣になってきたな。",
      "ここに来ると、心が整うんだ。ありがとう。",
      "このお店は、僕にとって特別な場所だよ。",
    ],
  },
  takuya: {
    key: "takuya",
    requestLinesJa: [
      "仕事帰りに{pizza}が食べたくてさ。おいしく焼いてもらえるかな。",
      "今日は{pizza}をお願いしたいな。しっかり食べて明日もがんばるよ。",
      "{pizza}をお願いできる？ とっておきの一枚を楽しみにしてるよ。",
    ],
    reactionLinesJa: {
      low: ["今日はちょっと惜しかったかな。また寄らせてもらうよ。", "また来るよ。ごちそうさま。"],
      mid: ["おいしかった。ごちそうさま、助かったよ。", "いつもありがとう。しっかり食べられたよ。"],
      high: ["最高だったよ！ 疲れが吹き飛んだな。", "これだよ、これ。本当においしかった。"],
    },
    milestoneLinesJa: [
      "最近、ここに寄るのが楽しみになってきたよ。",
      "もう常連って言ってもいいかな。よろしくね。",
      "ここのピザがあるから、仕事もがんばれるよ。",
      "このお店は、僕の一番の安らぎの場所だよ。",
    ],
  },
  yui: {
    key: "yui",
    requestLinesJa: [
      "今日は特別な日なの。最高の{pizza}をお願いできる？",
      "{pizza}が食べたいな。チーズたっぷり、おいしく焼いてね。",
      "{pizza}をお願いします。あなたの焼くピザ、楽しみにしてたの。",
    ],
    reactionLinesJa: {
      low: ["今日はちょっと惜しかったね。でも次も楽しみにしてるよ。", "また来るね。応援してる。"],
      mid: ["おいしかったよ。ごちそうさま。", "うん、いい感じ。ありがとう。"],
      high: ["すっごくおいしい！ 感動しちゃった。", "最高の一枚だったよ。ありがとう！"],
    },
    milestoneLinesJa: [
      "このお店、すっかりお気に入りになっちゃった。",
      "ここに来ると、新しい発見があって楽しいの。",
      "友だちにも、ここのピザをおすすめしているよ。",
      "このお店の大ファンだよ。ずっと応援するね。",
    ],
  },
  ren: {
    key: "ren",
    requestLinesJa: [
      "{pizza}をお願いしたいです。しっかり食べごたえのある一枚を楽しみにしています。",
      "今日は{pizza}にします。おいしく焼いていただけると嬉しいです。",
      "{pizza}をいただけますか。とっておきの出来を期待しています。",
    ],
    reactionLinesJa: {
      low: ["少し惜しかったですね。また来ますので、よろしくお願いします。", "次を楽しみにしています。"],
      mid: ["おいしかったです。ごちそうさまでした。", "満足です。ありがとうございます。"],
      high: ["とてもおいしかったです。大満足でした。", "素晴らしい出来でした。また来ます。"],
    },
    milestoneLinesJa: [
      "ここに来るのが、楽しみになってきました。",
      "すっかり通い慣れました。これからもお願いします。",
      "ここのピザは、僕の元気のもとです。",
      "このお店のファンとして、ずっと応援しています。",
    ],
  },
  mika: {
    key: "mika",
    requestLinesJa: [
      "今日は{pizza}をお願いしたいの。バランスよく仕上げてもらえると嬉しいな。",
      "{pizza}をいただけますか。丁寧な一枚を楽しみにしています。",
      "{pizza}が食べたい気分なんです。おいしく焼いてくださいね。",
    ],
    reactionLinesJa: {
      low: ["今日は少し惜しかったですね。また伺います。", "次もまた楽しみにしています。"],
      mid: ["おいしくいただきました。ごちそうさま。", "ほっとする味でした。ありがとうございます。"],
      high: ["味のバランスが素晴らしかったです。感動しました。", "とても幸せな時間でした。ありがとうございます。"],
    },
    milestoneLinesJa: [
      "すっかりこのお店のことが気に入りました。",
      "ここへ来ると、心がほっとするんです。",
      "このお店のピザは、私の自慢のお気に入りです。",
      "このお店の大ファンです。いつまでも応援しています。",
    ],
  },
  akari: {
    key: "akari",
    requestLinesJa: [
      "{pizza}をお願いしたいな。見た目もきれいに仕上げてもらえると嬉しい。",
      "今日は{pizza}にしよう。とっておきの一枚を楽しみにしてるね。",
      "{pizza}を食べたいな。写真に撮りたくなるくらい素敵に焼いてね。",
    ],
    reactionLinesJa: {
      low: ["今日はちょっと惜しかったね。でも次も楽しみにしてる。", "また来るね。ごちそうさま。"],
      mid: ["おいしかったよ。ありがとう。", "うん、いい感じだったよ。"],
      high: ["見た目も味も最高！ 写真いっぱい撮っちゃった。", "すっごく素敵な一枚だったよ。ありがとう！"],
    },
    milestoneLinesJa: [
      "このお店、すっかりお気に入りになったよ。",
      "ここのピザを見ると、いつも嬉しくなるの。",
      "みんなに、ここのピザを紹介してるんだ。",
      "このお店の大ファン！ これからもずっと応援するね。",
    ],
  },
  marco: {
    key: "marco",
    requestLinesJa: [
      "{pizza}をお願いできますか。本場の味に負けない一枚を楽しみにしています。",
      "今日は{pizza}をいただきたい。心をこめて焼いてもらえると嬉しいです。",
      "{pizza}をお願いします。あなたの腕前を、また味わわせてください。",
    ],
    reactionLinesJa: {
      low: ["今日は少し惜しかったですね。また伺います。", "また次を楽しみにしていますよ。"],
      mid: ["おいしくいただきました。ごちそうさま。", "良い味でした。ありがとう。"],
      high: ["素晴らしい。故郷を思い出す味でした。", "ブラボー、見事な一枚でした。ありがとう。"],
    },
    milestoneLinesJa: [
      "この街で、通いたいお店が見つかりました。",
      "ここへ来ると、故郷の食卓を思い出します。",
      "あなたの腕前を、心から尊敬していますよ。",
      "このお店の大ファンです。ずっと見守らせてください。",
    ],
  },
  gen: {
    key: "gen",
    requestLinesJa: [
      "{pizza}を一枚いただけるかな。シンプルな中に、あなたの心が見えるのを楽しみにしているよ。",
      "今日は{pizza}にしよう。ゆっくり味わわせてもらうよ。",
      "{pizza}をお願いしたい。いつものあなたの味を、頼むよ。",
    ],
    reactionLinesJa: {
      low: ["今日は少し惜しかったね。また来るよ。", "焦らなくていいよ。また楽しみにしているね。"],
      mid: ["うん、おいしかった。ごちそうさま。", "良い味だったよ。ありがとう。"],
      high: ["見事だね。素材の味がよく生きていたよ。", "素晴らしい一枚だった。心からありがとう。"],
    },
    milestoneLinesJa: [
      "ここの味が、気に入ってきたよ。",
      "通うほどに、良さが分かるお店だね。",
      "あなたのピザには、いつも誠実さを感じるよ。",
      "このお店は、私の一番のお気に入りだよ。",
    ],
  },
} satisfies Record<OrderCustomerKey, RegularProfile>);

/** 1 人あたりのリクエスト文面の数（全員そろえる。`regularProfiles.test.ts` が固定する）。 */
export const REQUEST_LINE_COUNT = 3;

export function regularProfileFor(key: OrderCustomerKey): RegularProfile {
  return REGULAR_PROFILES[key];
}

/** リクエストの注文文（`line` は保存された文面の番号。文面の数で割った余りを使う）。 */
export function requestLineFor(key: OrderCustomerKey, line: number, pizzaNameJa: string): string {
  const lines = REGULAR_PROFILES[key].requestLinesJa;
  const i = Number.isFinite(line) ? Math.abs(Math.trunc(line)) % lines.length : 0;
  return lines[i].replaceAll("{pizza}", pizzaNameJa);
}

/** 結果画面のひとこと。同じ★の帯でも、提供回数で文面を巡回させる（乱数を使わず、再描画で変わらない）。 */
export function reactionLineFor(key: OrderCustomerKey, stars: number, served: number): string {
  const lines = REGULAR_PROFILES[key].reactionLinesJa[reactionToneForStars(stars)];
  const i = Number.isFinite(served) ? Math.abs(Math.trunc(served)) % lines.length : 0;
  return lines[i];
}

/** 節目 `level`（1..4）に届いたときのひとこと。 */
export function milestoneLineFor(key: OrderCustomerKey, level: number): string {
  const lines = REGULAR_PROFILES[key].milestoneLinesJa;
  return lines[Math.min(lines.length, Math.max(1, Math.trunc(level))) - 1];
}
