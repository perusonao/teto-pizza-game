# 客の顔 v1 — Result Report（Issue #980）

Refs #980 · 前提: PR #948（顔アセット）・PR #950 / #975（注文ボード 3 枚 1 画面）

## 1. 変更の要約

- shop モードの注文ボードのカードに、注文客の **顔と名前** を表示（顔の下端に名前札を重ねる）。
- 客は **レシピ固定**。レシピ ID → 客 の対応表を `src/data/orderCustomers.ts`（`RECIPE_CUSTOMER`）にデータとして明示。
  - 各レシピの客は、そのレシピの段階までに登場済みの客（`debutStage ≦ chapter`）から選定。採用 60 レシピを網羅。
  - 整合性は `src/data/orderCustomers.test.ts` が固定（全レシピ網羅・登場段階の制約・10 人全員が担当を持つ）。
- PR #975 の `order.id` 連番による割り当て（`orderCustomerArtFor(order.id)`）は、レシピ固定（`orderCustomerArtFor(recipe.id)`）に置き換え。
- 未変更: 満足度・セーブ形式（顔はレシピから決まるので保存しない）・抽選/報酬/詰み防止ロジック・legacy モード・最初の誘導注文・注文文面（lineJa）。

## 2. レシピ → 客 の対応表（Owner 確認用）

キャスト（登場段階）: フミさん・ソウタ・ケンジ（屋台）／タクヤ・ユイ・レン（小さな店）／ミカ・アカリ（人気店）／マルコ（有名店）／ゲンさん（伝説の店）

| 段階 | レシピID | レシピ名 | 客 |
|---|---|---|---|
| 1 屋台 | `margherita` | マルゲリータ | フミさん |
| 1 屋台 | `marinara` | マリナーラ | フミさん |
| 1 屋台 | `funghi` | フンギ | フミさん |
| 1 屋台 | `bismarck` | ビスマルク | ケンジ |
| 1 屋台 | `breakfast-pizza` | ブレックファストピザ | ソウタ |
| 1 屋台 | `pepperoni` | ペパロニ | ソウタ |
| 1 屋台 | `salsiccia` | サルシッチャ | ケンジ |
| 1 屋台 | `bambino` | バンビーノ | ソウタ |
| 1 屋台 | `hawaiian` | ハワイアンピザ | ソウタ |
| 1 屋台 | `melanzane-pizza` | メランザーネピザ | フミさん |
| 1 屋台 | `parmigiana-pizza` | パルミジャーナピザ | フミさん |
| 1 屋台 | `fugazza` | フガッサ | ケンジ |
| 2 小さな店 | `napoletana` | ナポリ | タクヤ |
| 2 小さな店 | `tonno-e-cipolla` | トンノ・エ・チポッラ | タクヤ |
| 2 小さな店 | `genovese` | ジェノベーゼ | ユイ |
| 2 小さな店 | `capricciosa` | カプリチョーザ | タクヤ |
| 2 小さな店 | `meat-lovers` | ミートラヴァーズ | ケンジ |
| 2 小さな店 | `pizza-portuguesa` | ピッツァ・ポルトゲーザ | レン |
| 2 小さな店 | `aussie` | オージーピザ | レン |
| 2 小さな店 | `brazilian-calabresa` | ブラジリアン・カラブレーザ | レン |
| 2 小さな店 | `grandma-pizza` | グランマピザ | フミさん |
| 2 小さな店 | `pizza-bianca` | ピッツァ・ビアンカ | ユイ |
| 2 小さな店 | `quattro-formaggi` | クアトロ フォルマッジ | ユイ |
| 2 小さな店 | `pesto-caprese` | ペストカプレーゼピザ | ユイ |
| 3 人気店 | `spinach-artichoke-pizza` | スピナッチアーティチョークピザ | ミカ |
| 3 人気店 | `full-english-pizza` | フルイングリッシュピザ | アカリ |
| 3 人気店 | `pesto-pollo` | ペストポッロピザ | ケンジ |
| 3 人気店 | `pesto-gamberi` | ペストガンベリピザ | ミカ |
| 3 人気店 | `puttanesca-pizza` | プッタネスカ | タクヤ |
| 3 人気店 | `vongole` | ヴォンゴレピザ | タクヤ |
| 3 人気店 | `chilean-napolitana` | チリアン・ナポリターナ | アカリ |
| 3 人気店 | `new-haven-apizza` | ニューヘイブンアピッツァ | アカリ |
| 3 人気店 | `pesto-vegetariana` | ペストベジタリアーナピザ | ミカ |
| 3 人気店 | `ratatouille-pizza` | ラタトゥイユピザ | ミカ |
| 3 人気店 | `prosciutto-funghi` | プロシュットフンギ | ユイ |
| 3 人気店 | `veggie-supreme-pizza` | ベジースプリームピザ | ミカ |
| 4 有名店 | `flammkuchen` | タルトフランベ | アカリ |
| 4 有名店 | `sichuan-eggplant-pizza` | 四川風ナスピザ | レン |
| 4 有名店 | `curry-pizza-japan` | カレーピザ | ソウタ |
| 4 有名店 | `cuban-pizza` | キューバンピザ | レン |
| 4 有名店 | `california-style-pizza` | カリフォルニアスタイルピザ | ミカ |
| 4 有名店 | `shirasu-pizza` | しらすピザ | フミさん |
| 4 有名店 | `yuzu-shrimp-pizza` | 柚子えびピザ | ユイ |
| 4 有名店 | `boscaiola` | ボスカイオーラ | マルコ |
| 4 有名店 | `pescatore` | ペスカトーレ | マルコ |
| 4 有名店 | `frutti-di-mare` | フルッティディマーレ | マルコ |
| 4 有名店 | `peking-duck-pizza` | 北京ダックピザ | アカリ |
| 4 有名店 | `thai-chicken-pizza` | タイチキンピザ | アカリ |
| 5 伝説の店 | `diavola-pizza` | ディアボラ | レン |
| 5 伝説の店 | `porcini-pizza` | ポルチーニ茸のピザ | ゲンさん |
| 5 伝説の店 | `goulash-pizza` | グヤーシュピザ | ゲンさん |
| 5 伝説の店 | `baingan-bharta-pizza` | バインガンバルタピザ | アカリ |
| 5 伝説の店 | `pesto-burrata-pizza` | ペスト・ブッラータピザ | マルコ |
| 5 伝説の店 | `pesto-noci-pizza` | ペスト・ノーチピザ | ミカ |
| 5 伝説の店 | `buffalo-chicken` | バッファローチキンピザ | レン |
| 5 伝説の店 | `speck-e-brie` | スペックエブリー | ゲンさん |
| 5 伝説の店 | `apple-cinnamon-dessert` | アップルシナモンデザートピザ | ソウタ |
| 5 伝説の店 | `peruvian-aji-amarillo` | ペルーアヒアマリージョピザ | アカリ |
| 5 伝説の店 | `south-african-boerewors` | 南アフリカボアヴォースピザ | ケンジ |
| 5 伝説の店 | `ikura-salmon-pizza` | いくらとサーモンのピザ | ゲンさん |

担当数: フミさん 7 / ソウタ 6 / ケンジ 6 / タクヤ 5 / ユイ 6 / レン 7 / ミカ 7 / アカリ 8 / マルコ 4 / ゲンさん 4

## 3. レイアウト確認（3 枚が 1 画面に収まること）

名前札は `position: absolute` で顔の下端に重ねており、**行の高さ・幅に影響しない**（顔の箱は従来どおり 38px / 32px）。
Playwright（Chromium）で同一セーブ・同一ボードを main と本ブランチで計測し、カードの高さ・顔の行の高さ・セリフの行数が **全ケースで main と 1px も変わらない** ことを確認した。

| Viewport | ケース | main: overflowY | 本PR: overflowY | カード高さ (main → 本PR) | 3 枚とも画面内 |
|---|---|---:|---:|---|---|
| 390×844 | READY 3 枚（fugazza / marinara / margherita） | 0 | 0 | 235/235/213 → 235/235/213 | ✅ |
| 390×844 | 条件 3 件＋不足 2 件（funghi / bismarck / margherita） | 0 | 0 | 242/220/220 → 242/220/220 | ✅ |
| 360×800 | READY 3 枚 | 0 | 0 | 230/215/215 → 230/215/215 | ✅ |
| 360×800 | 条件 3 件＋不足 2 件 | 0 | 0 | 230/215/215 → 230/215/215 | ✅ |
| 360×800 | 後半段階（margherita / meat-lovers / ikura-salmon-pizza、不足多数） | 0 | 0 | 207/230/228 → 207/230/228 | ✅ |
| 390×844 | 後半段階（同上） | 3 | 3 | 212/252/237 → 212/252/237 | ✅（※） |

※ 既存の論点（本PRの変更とは無関係、main でも同値）: meat-lovers（セリフ 3 行＋不足 4 件＋「あと N Pitz たりません」＋条件）のカードは
内容がカードの `max-height: 252px` をわずかに超え（scrollHeight 255）、ボード本体が 3px スクロール可能になる。§5-4 参照。

確認方法（再現手順）:
- 自動: `npx playwright test e2e/order-board.spec.ts --project=iphone-390x844 --project=iphone-360x800`
  （既存の「all three cards and their actions fit in the first viewport…」「Issue #964: 3 ready cards fill the screen…」に、
  各カードの名前札が画面内にあることと名前の一致を追加）。
- 手動: 上表のセーブを localStorage `teto-pizza-save-v1` に入れ `?progression=shop` → 「注文を受ける」。

Before / After: `docs/reports/screenshots/order-board-customer-faces-980/{before,after}/<viewport>-<ready|conditions|late>.png`

## 4. テスト

- Vitest: `src/data/orderCustomers.test.ts`（5）/ `src/screens/orderCustomerArt.test.ts`（2）/ `src/components/orderBoardUi.test.tsx`（19）— PASS
- Playwright: `e2e/order-board.spec.ts`（iphone-390x844 / iphone-360x800、24）— PASS
- `oxlint`（変更ファイル）0 warnings / `tsc -b` PASS
- 全量テストは PR の CI に委ねる。

## Human Verification Videos

| Video | Viewport | Duration | Size | Verification |
|---|---|---:|---:|---|
| `teto-order-board-customer-faces-980_390x844.mp4` | 390×844 | 29.5s | 637,315 B | PASS |

Download: セッション内直接提出（`artifacts/review/` 配下、リポジトリ未コミット）。Codec: H.264（ffprobe 確認済み）。

Video Verification: PASS

この動画で確認すること:
- 注文ボードの 3 枚それぞれに顔と名前（ケンジ / フミさん / フミさん）が出て、3 枚がスクロールなしで 1 画面に収まる
- リロードして開き直しても、同じレシピには同じ客が出る（レシピ固定）
- 「この注文を作る」で従来どおり調理（生地）画面に進む（回帰なし）
- 後半段階のボード（フミさん / ケンジ / ゲンさん）でも顔と名前が出て 3 枚が 1 画面に収まる

## 5. 論点（Owner 判断待ち）

1. **好みの傾向の根拠**: 検討メモ（リポジトリ外）は本セッションから参照できず、Issue 本文にも各人の好みの記載が無かったため、
   各人の「好みの傾向」（`ORDER_CUSTOMERS[].tasteJa`）は **顔アセットの見た目と名前から推定した暫定値** で割り当てている。
   メモの表と食い違う場合は `src/data/orderCustomers.ts` の `tasteJa` と `RECIPE_CUSTOMER` を差し替えるだけで済む（テストは段階制約・網羅のみ固定）。
2. **同じ客が 2 枚に並ぶことがある**: レシピ固定のため、例えば margherita と marinara が同時に出ると両方フミさん。
   従来（#975）は `order.id` 連番で 3 枚が別人になっていた。並びの重複を避けるかは別判断（抽選ロジックに触れるため本PRでは未対応）。
3. **話者と合わない文面**: margherita の「…おすすめを教えて、**てっちゃん**！」はミトの呼び方で、フミさんの台詞としては不自然。
   他に「たまねぎが仕入れられたんだって！」（fugazza）など店側の事情を知っている口調がある。Issue に従い lineJa は未変更。
4. **既存のわずかなはみ出し（main と同値）**: 390×844 で meat-lovers のような重いカード（セリフ 3 行＋不足 4 件＋所持金不足＋条件）が出ると
   ボードが 3px スクロール可能になる。本PRの変更前後で同値のため本PRでは触れていない。
5. **アセット不足**: なし（10 人分すべて `src/assets/characters/customer-*.webp` に存在）。
6. **名前札の大きさ**: 縦に伸ばさないため 9.5px（360×800 系は 9px）の小さめの札で顔の下端に重ねている。可読性に不満があれば、カード全体の詰めとセットで再検討。
