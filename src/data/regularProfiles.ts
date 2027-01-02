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
 * - `storyLinesJa`: 常連帳の「おはなし」の 5 場面（添字 0 = はじめまして、1〜4 = 節目 1〜4）。常連の物語案（Owner 決定 2027-01-02）。
 * - `memoryRecipeId`: その常連の「思い出のピザ」。担当レシピ（../state/regulars.ts の `recipeIds`）の 1 枚で、`regularProfiles.test.ts` が固定する。
 * - `memoryEpilogueJa`: 大ファンに届き、思い出のピザがメニューにあるときに読める締めのひとこと。
 */
import type { OrderCustomerKey } from "./orderCustomers";
import type { RecipeId } from "./recipes";

export interface RegularProfile {
  readonly key: OrderCustomerKey;
  readonly requestLinesJa: readonly string[];
  readonly reactionLinesJa: { readonly low: readonly string[]; readonly mid: readonly string[]; readonly high: readonly string[] };
  readonly milestoneLinesJa: readonly [string, string, string, string];
  /** 「おはなし」の 5 場面（0 = はじめまして、1〜4 = 節目 1〜4）。 */
  readonly storyLinesJa: readonly [string, string, string, string, string];
  /** 思い出のピザ（担当レシピの 1 枚）。 */
  readonly memoryRecipeId: RecipeId;
  /** 思い出のピザのあとの締めのひとこと。 */
  readonly memoryEpilogueJa: string;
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
    storyLinesJa: [
      "いい匂いにつられちゃったわ。小さなお店ね、すてき。",
      "これ、孫のハナ。遠くの町に住んでいてね、なかなか会えないの。",
      "ハナが小さいころ、四角い天板で一緒にピザを焼いたの。にんにくのいい香りがしてね。",
      "ハナが夏休みに来るんですって。あの四角いピザ、もう一度食べさせてあげたいわ。",
      "あなたなら、あの味を焼けそうな気がするの。楽しみにしているわ。",
    ],
    memoryRecipeId: "grandma-pizza",
    memoryEpilogueJa: "ハナとふたりで来たわ。あのころと同じ味だって、ハナが笑ったの。",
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
    storyLinesJa: [
      "ここのピザ、いいにおい！ おこづかいで買えるかな。",
      "きょうはひとりで来たよ！ 道、ちゃんとおぼえたんだ。",
      "自由研究、ピザにしたんだ。コーンとハムがのってるやつ、なんて名前？",
      "クラスで発表したよ。てっちゃんの屋台のこと、みんなに話したんだ！",
      "ぼく、大きくなったらピザ屋さんになる。さいしょのお客さんは、てっちゃんね！",
    ],
    memoryRecipeId: "bambino",
    memoryEpilogueJa: "バンビーノって「小さな子」って意味なんだって。ぼくのピザだね！",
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
    storyLinesJa: [
      "走ったあとは、野菜のピザが一番だね。",
      "実は、初めてフルマラソンに申し込んだんだ。少し緊張しているよ。",
      "ゴールしたら食べるピザを決めているんだ。学生のころ、陸上部の仲間と食べたツナとたまねぎの一枚。",
      "来週が大会なんだ。ここのピザで、最後の力をためていくよ。",
      "完走したよ！ あとは、約束のピザを食べるだけだ。",
    ],
    memoryRecipeId: "tonno-e-cipolla",
    memoryEpilogueJa: "これだよ、この味。陸上部の仲間にも、今度ここを教えるよ。",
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
    storyLinesJa: [
      "仕事帰りに、いい匂いがしてさ。この街のお店、まだよく知らないんだ。",
      "ひとり暮らしだと、夕飯がつい適当になっちゃってね。ここがあると助かるよ。",
      "母さんのピザは、冷蔵庫にあるものを全部のせてたんだ。きのこもハムも。",
      "大きな企画を任されたんだ。うまくいったら、母さんに電話しようと思って。",
      "企画、通ったよ！ 今度、母さんがこっちに来るんだ。ここに連れてきたいな。",
    ],
    memoryRecipeId: "capricciosa",
    memoryEpilogueJa: "母さんが「うちのより上手」だって。ちょっと悔しそうだったよ。",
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
    storyLinesJa: [
      "新しいお店を見つけると、入らずにいられないの。チーズ、好き？",
      "週末にチーズの教室に通ってるんだ。今度、検定を受けてみようかなって。",
      "4種類のチーズを1枚で食べ比べられたら、最高の勉強になるのにな。",
      "検定、来月なの。ここで食べるチーズの味、全部覚えていくね。",
      "受かったよ！ お祝いは、やっぱりここのピザがいいな。",
    ],
    memoryRecipeId: "quattro-formaggi",
    memoryEpilogueJa: "4つのチーズ、ちゃんと全部わかったよ。先生にも自慢しちゃう。",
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
    storyLinesJa: [
      "部活の帰りです。お腹がぺこぺこで、がっつり食べたいです。",
      "今日は部の仲間を連れてきました。みんな、ここが気に入ったみたいです。",
      "試合に負けた日でも、ここに来ると元気が出ます。次は勝ちます。",
      "キャプテンになりました。勝ったら、ベーコンもハムもペパロニものったピザで祝う約束です。",
      "勝ちました！ 約束どおり、みんなで来ました。",
    ],
    memoryRecipeId: "meat-lovers",
    memoryEpilogueJa: "卒業しても通います。後輩たちにも、ここを教えておきます。",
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
    storyLinesJa: [
      "保育園のお迎えの前に、少しだけひと休みです。",
      "うちの子、野菜をよけて食べるんです。どうしたら好きになってくれるかしら。",
      "ほうれん草も、クリームチーズでとろっとしていたら食べてくれるかもしれません。",
      "今日は子どもも一緒です。ピザなら食べるって、張り切っていて。",
      "あの子、ほうれん草を「おいしい」って言ったんです。びっくりしました。",
    ],
    memoryRecipeId: "spinach-artichoke-pizza",
    memoryEpilogueJa: "今度は家でも、一緒にピザを作ってみようと思います。",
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
    storyLinesJa: [
      "食べ歩きのブログを書いてるの。今日は取材…のつもりだったんだけど。",
      "記事、まだ書いてないんだ。もう少し通ってから書きたくて。",
      "旅先で食べた、あさりとにんにくの白いピザが忘れられないの。焦げ目がきれいでね。",
      "読者に「あのお店はどこ？」って聞かれるんだ。でも、まだ内緒。",
      "やっと記事にしたよ。「ひとりじめしたかったお店」ってタイトルで。",
    ],
    memoryRecipeId: "new-haven-apizza",
    memoryEpilogueJa: "旅先のあの味より、こっちのほうが好きかも。写真、また撮らせてね。",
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
    storyLinesJa: [
      "旅行で来ました。日本語、少しだけ勉強しました。",
      "本当は一週間の旅でした。でも、この街が気に入りました。",
      "ふるさとは海の町です。漁師の父が、魚介のピザをよく焼いてくれました。",
      "旅の予定を、もう少し延ばしました。理由は…ここのピザです。",
      "国に帰る日が決まりました。最後に、父の味を思い出させてください。",
    ],
    memoryRecipeId: "pescatore",
    memoryEpilogueJa: "父に写真を送ったら「いい店を見つけたな」と。また来年、来ます。",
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
    storyLinesJa: [
      "ひと口目で、作る人の丁寧さが分かるね。",
      "私も、駅の向こうで小さな料理店をやっているんだ。同業者だよ。",
      "若いころ、修業先で最初に任されたのが、きのことにんにくだけの一皿でね。",
      "店を息子に任せようと思っていてね。何を伝えればいいのか、考えているんだ。",
      "息子を連れてきたよ。あなたのピザを食べさせたくてね。",
    ],
    memoryRecipeId: "porcini-pizza",
    memoryEpilogueJa: "シンプルな一枚ほど、ごまかしがきかない。息子もよく分かったようだよ。",
  },
} satisfies Record<OrderCustomerKey, RegularProfile>);

/** 「おはなし」の場面の数（はじめまして＋節目 4 つ）。 */
export const STORY_LINE_COUNT = 5;

/** 「おはなし」の場面の数（はじめまして＋節目 4 つ）。 */
export const STORY_LINE_COUNT = 5;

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
