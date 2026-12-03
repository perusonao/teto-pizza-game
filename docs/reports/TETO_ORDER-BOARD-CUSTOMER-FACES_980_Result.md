# 客の顔 v1 — Result Report（Issue #980）

Refs #980 · 前提: PR #948（顔アセット）・PR #950 / #975（注文ボード 3 枚 1 画面）

## 1. 変更の要約

- shop モードの注文ボードのカードに、注文客の **顔と名前** を表示（顔の下端に名前札を重ねる）。
- 客は **レシピ固定**。レシピ ID → 客 の対応表を `src/data/orderCustomers.ts`（`RECIPE_CUSTOMER`）にデータとして明示。
  - 各レシピの客は、そのレシピの段階までに登場済みの客（`debutStage ≦ chapter`）から選定。採用 60 レシピを網羅。
  - 整合性は `src/data/orderCustomers.test.ts` が固定（全レシピ網羅・登場段階の制約・10 人全員が担当を持つ）。
- PR #975 の `order.id` 連番による割り当て（`orderCustomerArtFor(order.id)`）は、レシピ固定（`orderCustomerArtFor(recipe.id)`）に置き換え。
- 未変更: 満足度・セーブ形式（顔はレシピから決まるので保存しない）・抽選/報酬/詰み防止ロジック・legacy モード・最初の誘導注文・注文文面（lineJa）。

## 2. レシピ → 客 の対応表（Owner 確認用・2026-12-03 人物設定に合わせて再割り当て）

キャスト（登場段階・好みの傾向）:
- **フミさん**（1 屋台・70代おばあちゃん）：あっさり系（マリナーラ、野菜）
- **ソウタ**（1 屋台・小学生）：ペパロニ、コーン系、子ども向け
- **ケンジ**（1 屋台・40代・ランニング姿・健康志向）：野菜たっぷり、あっさり系
- **タクヤ**（2 小さな店・30代前半・スーツ・仕事帰り）：ガッツリ系
- **ユイ**（2 小さな店・20代後半）：チーズ系、新作好き
- **レン**（2 小さな店・20歳・大学生）：ボリューム系、肉多め
- **ミカ**（3 人気店・30代・ママ）：バランス系、野菜も入るもの
- **アカリ**（3 人気店・20代・食べ歩きブロガー）：新作・見た目が映えるもの
- **マルコ**（4 有名店・30代・外国人観光客）：本場イタリアの王道系
- **ゲンさん**（5 伝説の店・50代・同業の料理人）：シンプルなもので真価を見る

| 段階 | レシピID | レシピ名 | 客 | 変更（2026-12-03 再割り当て） |
|---|---|---|---|---|
| 1 屋台 | `margherita` | マルゲリータ | フミさん | — |
| 1 屋台 | `marinara` | マリナーラ | フミさん | — |
| 1 屋台 | `funghi` | フンギ | ケンジ | 変更（フミさん → ケンジ） |
| 1 屋台 | `bismarck` | ビスマルク | ソウタ | 変更（ケンジ → ソウタ） |
| 1 屋台 | `breakfast-pizza` | ブレックファストピザ | ソウタ | — |
| 1 屋台 | `pepperoni` | ペパロニ | ソウタ | — |
| 1 屋台 | `salsiccia` | サルシッチャ | ソウタ | 変更（ケンジ → ソウタ） |
| 1 屋台 | `bambino` | バンビーノ | ソウタ | — |
| 1 屋台 | `hawaiian` | ハワイアンピザ | ソウタ | — |
| 1 屋台 | `melanzane-pizza` | メランザーネピザ | ケンジ | 変更（フミさん → ケンジ） |
| 1 屋台 | `parmigiana-pizza` | パルミジャーナピザ | フミさん | — |
| 1 屋台 | `fugazza` | フガッサ | ケンジ | — |
| 2 小さな店 | `napoletana` | ナポリ | フミさん | 変更（タクヤ → フミさん） |
| 2 小さな店 | `tonno-e-cipolla` | トンノ・エ・チポッラ | ケンジ | 変更（タクヤ → ケンジ） |
| 2 小さな店 | `genovese` | ジェノベーゼ | ユイ | — |
| 2 小さな店 | `capricciosa` | カプリチョーザ | タクヤ | — |
| 2 小さな店 | `meat-lovers` | ミートラヴァーズ | レン | 変更（ケンジ → レン） |
| 2 小さな店 | `pizza-portuguesa` | ピッツァ・ポルトゲーザ | レン | — |
| 2 小さな店 | `aussie` | オージーピザ | レン | — |
| 2 小さな店 | `brazilian-calabresa` | ブラジリアン・カラブレーザ | タクヤ | 変更（レン → タクヤ） |
| 2 小さな店 | `grandma-pizza` | グランマピザ | フミさん | — |
| 2 小さな店 | `pizza-bianca` | ピッツァ・ビアンカ | フミさん | 変更（ユイ → フミさん） |
| 2 小さな店 | `quattro-formaggi` | クアトロ フォルマッジ | ユイ | — |
| 2 小さな店 | `pesto-caprese` | ペストカプレーゼピザ | ユイ | — |
| 3 人気店 | `spinach-artichoke-pizza` | スピナッチアーティチョークピザ | ミカ | — |
| 3 人気店 | `full-english-pizza` | フルイングリッシュピザ | タクヤ | 変更（アカリ → タクヤ） |
| 3 人気店 | `pesto-pollo` | ペストポッロピザ | ミカ | 変更（ケンジ → ミカ） |
| 3 人気店 | `pesto-gamberi` | ペストガンベリピザ | ミカ | — |
| 3 人気店 | `puttanesca-pizza` | プッタネスカ | フミさん | 変更（タクヤ → フミさん） |
| 3 人気店 | `vongole` | ヴォンゴレピザ | ケンジ | 変更（タクヤ → ケンジ） |
| 3 人気店 | `chilean-napolitana` | チリアン・ナポリターナ | アカリ | — |
| 3 人気店 | `new-haven-apizza` | ニューヘイブンアピッツァ | アカリ | — |
| 3 人気店 | `pesto-vegetariana` | ペストベジタリアーナピザ | ミカ | — |
| 3 人気店 | `ratatouille-pizza` | ラタトゥイユピザ | ケンジ | 変更（ミカ → ケンジ） |
| 3 人気店 | `prosciutto-funghi` | プロシュットフンギ | ミカ | 変更（ユイ → ミカ） |
| 3 人気店 | `veggie-supreme-pizza` | ベジースプリームピザ | ケンジ | 変更（ミカ → ケンジ） |
| 4 有名店 | `flammkuchen` | タルトフランベ | ユイ | 変更（アカリ → ユイ） |
| 4 有名店 | `sichuan-eggplant-pizza` | 四川風ナスピザ | アカリ | 変更（レン → アカリ） |
| 4 有名店 | `curry-pizza-japan` | カレーピザ | ソウタ | — |
| 4 有名店 | `cuban-pizza` | キューバンピザ | レン | — |
| 4 有名店 | `california-style-pizza` | カリフォルニアスタイルピザ | ミカ | — |
| 4 有名店 | `shirasu-pizza` | しらすピザ | フミさん | — |
| 4 有名店 | `yuzu-shrimp-pizza` | 柚子えびピザ | ユイ | — |
| 4 有名店 | `boscaiola` | ボスカイオーラ | マルコ | — |
| 4 有名店 | `pescatore` | ペスカトーレ | マルコ | — |
| 4 有名店 | `frutti-di-mare` | フルッティディマーレ | マルコ | — |
| 4 有名店 | `peking-duck-pizza` | 北京ダックピザ | アカリ | — |
| 4 有名店 | `thai-chicken-pizza` | タイチキンピザ | アカリ | — |
| 5 伝説の店 | `diavola-pizza` | ディアボラ | マルコ | 変更（レン → マルコ） |
| 5 伝説の店 | `porcini-pizza` | ポルチーニ茸のピザ | ゲンさん | — |
| 5 伝説の店 | `goulash-pizza` | グヤーシュピザ | タクヤ | 変更（ゲンさん → タクヤ） |
| 5 伝説の店 | `baingan-bharta-pizza` | バインガンバルタピザ | ミカ | 変更（アカリ → ミカ） |
| 5 伝説の店 | `pesto-burrata-pizza` | ペスト・ブッラータピザ | ゲンさん | 変更（マルコ → ゲンさん） |
| 5 伝説の店 | `pesto-noci-pizza` | ペスト・ノーチピザ | ゲンさん | 変更（ミカ → ゲンさん） |
| 5 伝説の店 | `buffalo-chicken` | バッファローチキンピザ | レン | — |
| 5 伝説の店 | `speck-e-brie` | スペックエブリー | ゲンさん | — |
| 5 伝説の店 | `apple-cinnamon-dessert` | アップルシナモンデザートピザ | ユイ | 変更（ソウタ → ユイ） |
| 5 伝説の店 | `peruvian-aji-amarillo` | ペルーアヒアマリージョピザ | アカリ | — |
| 5 伝説の店 | `south-african-boerewors` | 南アフリカボアヴォースピザ | タクヤ | 変更（ケンジ → タクヤ） |
| 5 伝説の店 | `ikura-salmon-pizza` | いくらとサーモンのピザ | アカリ | 変更（ゲンさん → アカリ） |

担当数（計 60 品、目安 4〜8 品）: フミさん 8 / ソウタ 7 / ケンジ 7 / タクヤ 5 / ユイ 6 / レン 5 / ミカ 7 / アカリ 7 / マルコ 4 / ゲンさん 4
（前回比: フミさん 7→8 / ソウタ 6→7 / ケンジ 6→7 / タクヤ 5→5 / ユイ 6→6 / レン 7→5 / ミカ 7→7 / アカリ 8→7 / マルコ 4→4 / ゲンさん 4→4）

### 2026-12-03 再割り当ての主な変更点（計 26 品変更）

- **ケンジ（野菜たっぷり・あっさり系／健康志向）**: 肉・卵・ボリューム系の 5 品（`bismarck` / `salsiccia` / `meat-lovers` / `pesto-pollo` / `south-african-boerewors`）をすべて外し、野菜・きのこ・チーズなしのあっさり系 6 品（`funghi` / `melanzane-pizza` / `tonno-e-cipolla` / `vongole` / `ratatouille-pizza` / `veggie-supreme-pizza`）＋継続の `fugazza` の計 7 品に統一。
- **タクヤ（ガッツリ系・段階 2 以降）**: イタリア定番・魚介あっさり系の 4 品（`napoletana` / `tonno-e-cipolla` / `puttanesca-pizza` / `vongole`）を外し、段階 2 以降の肉・ボリューム系 4 品（`brazilian-calabresa` / `full-english-pizza` / `goulash-pizza` / `south-african-boerewors`）＋継続の `capricciosa` の計 5 品へ寄せた。
- **レン（ボリューム系・肉多め）**: 肉なしの `sichuan-eggplant-pizza` とイタリア王道 `diavola-pizza` を外し、`meat-lovers` を受け持つ肉・ボリューム特化の 5 品に整理（`brazilian-calabresa` はタクヤと分担）。
- **マルコ（本場イタリアの王道系・段階 4 以降）**: 段階 5 の王道 `diavola-pizza` をマルコへ寄せ、段階 4 の 3 品と合わせて王道イタリア 4 品に統一。
- **ゲンさん（シンプルなもので真価を見る・段階 5）**: 牛肉シチュー系の `goulash-pizza` と華やかな `ikura-salmon-pizza` を外し、素材勝負のシンプル 4 品（`porcini-pizza` / `speck-e-brie` / `pesto-burrata-pizza` / `pesto-noci-pizza`）に統一。
- **フミさん・ユイ・ミカ・アカリ・ソウタ**: チーズなしの `pizza-bianca` をユイ→フミさんへ、フロマージュブラン使用の `flammkuchen` とクリームチーズ使用の `apple-cinnamon-dessert` をユイへ、肉＋野菜バランスの `pesto-pollo` / `prosciutto-funghi` / `baingan-bharta-pizza` をミカへ、見た目映えの `ikura-salmon-pizza` と創作の `sichuan-eggplant-pizza` をアカリへそれぞれ調整。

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
（※ スクリーンショットおよび HV 動画は 2026-12-03 の対応表再割り当て前に撮影。UI・レイアウト変更はなく、データのみ更新。READY 3 枚の顔・名前（ケンジ / フミさん / フミさん）は再割り当て後も同一、後半段階の 3 枚は再割り当て後に フミさん / レン / アカリ となる）。

## 4. テスト

- 2026-12-03 再割り当て後のローカル確認:
  - Vitest: `src/data/orderCustomers.test.ts`（5）/ `src/screens/orderCustomerArt.test.ts`（2）/ `src/components/orderBoardUi.test.tsx`（19）— PASS
  - `oxlint`（変更ファイル）0 warnings / `tsc -b` PASS
- 初回 PR 作成時確認: Playwright `e2e/order-board.spec.ts`（iphone-390x844 / iphone-360x800、24）— PASS（`fugazza` / `marinara` / `margherita` の割り当ては維持）
- 全量テストは PR の CI に委ねる。

## Human Verification Videos

| Video | Viewport | Duration | Size | Verification |
|---|---|---:|---:|---|
| `teto-order-board-customer-faces-980_390x844.mp4` | 390×844 | 29.5s | 637,315 B | PASS |

Download: セッション内直接提出（`artifacts/review/` 配下、リポジトリ未コミット）。Codec: H.264（ffprobe 確認済み）。

Video Verification: PASS

この動画で確認すること（再割り当て前撮影・レイアウト変化なし）:
- 注文ボードの 3 枚それぞれに顔と名前（ケンジ / フミさん / フミさん）が出て、3 枚がスクロールなしで 1 画面に収まる
- リロードして開き直しても、同じレシピには同じ客が出る（レシピ固定）
- 「この注文を作る」で従来どおり調理（生地）画面に進む（回帰なし）
- 後半段階のボード（撮影時は フミさん / ケンジ / ゲンさん、再割り当て後は フミさん / レン / アカリ）でも顔と名前が出て 3 枚が 1 画面に収まる

## 5. 論点（Owner 判断待ち）

1. **対応表の再割り当てで判断に迷った箇所（Owner 決定 2026-12-03 反映後）**:
   - **段階 1 の肉・卵系（`salsiccia`・`bismarck` → ソウタ）**: ケンジ（健康志向）から外したが、ガッツリ系のタクヤ・レンは段階 2 登場で担当不可のため、段階 1 の 3 人（フミさん・ソウタ・ケンジ）の中でソーセージ／とろ〜り卵に親和性が高いソウタへ寄せた。
   - **マルコ登場前（段階 2〜3）の本場イタリア系（`napoletana`・`puttanesca-pizza` → フミさん）**: マルコは段階 4 登場で担当不可のため、タクヤ（ガッツリ系）から外し、チーズなし・素朴な塩味としてフミさんへ割り当てた（アンチョビ・にんにくの強い `puttanesca-pizza` をケンジやミカへ移す案もあり）。
   - **段階 5 のゲンさん／マルコ／アカリの振り分け（`pesto-burrata-pizza`・`pesto-noci-pizza` → ゲンさん、`ikura-salmon-pizza` → アカリ）**: ゲンさんは段階 5 登場のため段階 5 の 12 品からのみ 4 品を選ぶ制約がある。シンプルな 4 素材構成で素材・組み立ての真価を見る 4 品（`porcini-pizza` / `speck-e-brie` / `pesto-burrata-pizza` / `pesto-noci-pizza`）をゲンさんとし、「ぷちぷち華やか」な `ikura-salmon-pizza` は見た目映えのアカリへ移した（`pesto-burrata-pizza` を本場イタリア系のマルコにし、`ikura-salmon-pizza` をゲンさんに戻す案もあり）。
   - **`apple-cinnamon-dessert`（段階 5 → ユイ）**: クリームチーズ＋りんごシナモンの新作スイーツとしてソウタからユイ（チーズ系・新作好き）へ変更（甘い子ども向けとしてソウタ維持、または見た目映えのアカリへ移す案もあり）。
   - **`capricciosa`（段階 2 → タクヤ）**: ハム入り具だくさんとしてタクヤ維持（バランス系でもあるがミカは段階 3 登場のため担当不可）。
2. **同じ客が 2 枚に並ぶことがある**: レシピ固定のため、例えば margherita と marinara が同時に出ると両方フミさん。
   従来（#975）は `order.id` 連番で 3 枚が別人になっていた。並びの重複を避けるかは別判断（抽選ロジックに触れるため本PRでは未対応）。
3. **話者と合わない文面**: margherita の「…おすすめを教えて、**てっちゃん**！」はミトの呼び方で、フミさんの台詞としては不自然。
   他に「たまねぎが仕入れられたんだって！」（fugazza）など店側の事情を知っている口調がある。Issue に従い lineJa は未変更。
4. **既存のわずかなはみ出し（main と同値）**: 390×844 で meat-lovers のような重いカード（セリフ 3 行＋不足 4 件＋所持金不足＋条件）が出ると
   ボードが 3px スクロール可能になる。本PRの変更前後で同値のため本PRでは触れていない。
5. **アセット不足**: なし（10 人分すべて `src/assets/characters/customer-*.webp` に存在）。
6. **名前札の大きさ**: 縦に伸ばさないため 9.5px（360×800 系は 9px）の小さめの札で顔の下端に重ねている。可読性に不満があれば、カード全体の詰めとセットで再検討。
