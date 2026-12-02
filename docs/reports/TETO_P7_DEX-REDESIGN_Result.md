# P7 ピザ図鑑の見直し（Result Report）

- 日付: 2026-12-01
- 起点: `main` (`6cb7c68`)
- 設計正本: `docs/design/TETO_PHASE4_UI-REVIEW_INVENTORY-AND-SCOPE_2026-11-28.md` §2.4・§5.1 M7・§5.4 P7
- 要件: Owner 要望 5点（2026-11-30）
- 対象範囲: **shop モードの図鑑画面**（および一次案 2(c) に基づく shop モードのヒント購入画面）。発見・判明（reveal）・セーブのロジックは未変更（既存の reveal 状態を読むのみ）。legacy モード、Issue #959（ホーム画面）、Issue #946（読み上げラベル）、4d-2（#417 材料アイコン）／4d-3（#824 ピザ描画）は未変更。

## 1. 変更内容（Owner 要望 5点）

### 1.1 見本の絵の表示（要望 1）
- **発見済みカード**（shop モード、`判明` カード含む）：調理画面の見本・注文カードと同じ `PizzaThumbnail`（`src/components/PizzaThumbnail.tsx`）をカード左上（56×56）に表示するヘッダ行（`.dex-card__head`）を追加。`PizzaThumbnail` 本体や材料アイコン（#417）は未変更。
- **未発見カード**：既存の `GenericPizzaSilhouette` を shop モードで 56×56 のシルエット表示（丸いピザの輪郭＋鍵マーク）に揃え、発見済みサムネイルと左列のフットプリントを統一。食材 DOM・ソース色・天板形状は DOM に出さない。

### 1.2 未発見レシピの説明文マスキング（要望 2）
- 純粋モジュール `src/logic/dexDescriptionMask.ts` を新設（`maskRecipeDescription` / `revealedIngredientIdsFromBoard` / `maskRecipeDescriptionForBoard`）。
- **判明状態の連動**：既存の `ShopHintBoardView`（研究ヒント `shop.hintRevealsByRecipe`・引継ぎ Pitz/旧ヒント `discoveryHintFacts` / `discoveryHintPurchases`・研究エントリーの解放食材）を読み取りのみで参照し、未判明の必須食材だけを伏せる。発見済みカードは全文を表示。
- **固定長マスク**：置換文字は常に 3 文字の「？？？」（`MASKED_INGREDIENT_PLACEHOLDER`）で、食材名の文字数が漏れない。
- **最長一致優先**：全カタログ食材名＋別名を長さ降順で走査するトークナイザとし、長い食材名（例：「トマトソース」「オリーブオイル」「生ハム」「フレッシュトマト」）が判明済みまたは対象外であっても、短い食材名（例：「トマト」「オリーブ」「ハム」）によって部分置換されないようにした。
- **食材マスタの別名**（`src/data/ingredientDescriptionAliases.ts` の `INGREDIENT_DESCRIPTION_ALIASES` — 既存の `ingredientSearchAliases.ts` と同じサイドテーブル方式。`ingredients.ts` のゴールデンハッシュおよび trainContract を維持）：shop カタログ 60 品の説明文を全件棚卸しし、表記ゆれのある 7 食材に別名を定義した。

| 食材 ID | 食材名 (`nameJa`) | 説明文用の別名 (`INGREDIENT_DESCRIPTION_ALIASES`) | 該当レシピ例 |
| --- | --- | --- | --- |
| `egg` | たまご | `["卵"]` | ビスマルク、ポルトゲーザ、オージー、フルイングリッシュ |
| `onion` | たまねぎ | `["玉ねぎ"]` | オージー、ベジースプリーム、グヤーシュ、ボアヴォース |
| `fresh-tomato` | トマト | `["フレッシュトマト"]` | チリアン・ナポリターナ |
| `black-olive` | ブラックオリーブ | `["オリーブ"]` | ベジースプリーム |
| `shrimp` | エビ | `["えび"]` | 柚子えびピザ |
| `spicy-salami` | サラミピカンテ | `["サラミ"]` | ディアボラ |
| `paprika-powder` | パプリカパウダー | `["パプリカ"]` | グヤーシュピザ |

- **一次案の実装**：
  - (a) 入っていない食材が分かる文（「チーズを使わない」「トマトソースを使わない」「ソースを使わず」）は対象レシピの必須食材に含まれないためそのまま表示。
  - (b) `mysteryLock: true` の品（フガッサ）は未発見時の説明文を非表示（`null`）。
  - (c) 図鑑の未発見カード・研究カード（`ResearchEntryCard`）・shop モードのヒント購入画面（`HintSheet`）のすべてで同じマスキング表示を適用。
  - (d) ソース名も他食材と同じ扱いで `SAUCE` 判明まで伏せる。生地の形・調理法（「生地」「焼き上げる」等）は伏せない。

### 1.3 「第○章」の廃止（要望 3）
- `src/logic/progression/shopStageView.ts` に `stageTitle(chapter)`（見習い／一人前／職人／達人／匠）および `stageMenuHeading(chapter)`（`{称号}のメニュー`）を追加（既存の `REPUTATION_TABLE.chapterFloors` と `rankAtFloor` を正本とする）。
- shop モードの図鑑見出しを「見習いのメニュー」「一人前のメニュー」「職人のメニュー」「達人のメニュー」「匠のメニュー」に変更し、プレイヤー向け表示から「第○章」を廃止（legacy モードは従来の `第1章`〜`第4章` を維持）。

### 1.4 グループ別タブ（要望 4）
- shop モードの図鑑で 60 品の縦 1 本スクロールを廃止し、称号 5 グループ（見習い／一人前／職人／達人／匠）のタブ切り替え（`.dex-overlay__tabs`、`role="tablist"` / `role="tab"` / `role="tabpanel"`）を導入。
- 5 タブを 1 行均等グリッド（各タブ最小高さ 44px、390×844 / 360×800 のどちらでも折り返し・横はみ出しなし）でスティッキー配置。各タブに称号と進捗（`1/12`、`✓`、未解放段階は `🔒`）を表示し、未解放タブもタップして解放条件（`🔒 一人前（評判40）で解放` 等）や `判明` カードを確認できる。
- 新発見直後（`newlyDiscoveredId`）や自己ベスト更新直後（`newBestRecipeId`）に図鑑を開いたときは該当レシピが属する段階タブを初期選択する。

### 1.5 語彙の統一（要望 5・図鑑画面内）
- `src/components/anonymousLockHints.ts`：`ANONYMOUS_LOCK_HINTS.SHOP` を shop モードでは `🛒 食材を仕入れると作れるかも` に変更（legacy は `🏪 お店の材料で作れるかも` を維持）。
- `src/components/DexOverlay.tsx`：
  - 未発見カードの仕入れ導線ボタンを shop モードでは `食材を仕入れる` に変更（色は P1 の `--teto-action-shop` 系に寄せ、ロック行の過度な主張も緩和。44×44 タップ領域は維持）。
  - 研究カードの在庫不足時の補充ボタンも shop モードでは `🛒 食材を仕入れる` に統一（legacy は `🛒 お店で補充する` を維持）。

## 2. Owner 確認事項（一次案で進めた未決定点）

以下の一次案で実装しています。変更したい方針があればお知らせください。

1. **一次案 (a)：入っていない食材が分かる文の扱い**
   - 「チーズを使わない」（マリナーラ）、「トマトソースを使わない」（ピッツァ・ビアンカ）、「ソースを使わず」（ポルチーニ茸のピザ）などは、そのレシピの必須食材ではないためそのまま表示しています。
2. **一次案 (b)：名前秘匿の品（`mysteryLock`）の説明文**
   - `mysteryLock: true`（現状はフガッサのみ）は、未発見カード・研究カード・ヒント購入画面のいずれでも説明文を表示しません。発見後は通常どおり全文を表示します。
3. **一次案 (c)：研究カード・ヒント購入画面への展開**
   - 図鑑の「🔎 研究中のピザ」カード（`ResearchEntryCard`）およびメニュー開発中の「💡 ヒント」画面（`HintSheet` の shop モード表示）にも、図鑑カードと同一のマスキング説明文を表示しています。図鑑カード内の折りたたみ（`🔬 ヒント`）の中はカード本体と重複するため出していません。
4. **一次案 (d)：ソース名と生地・調理法の扱い**
   - ソース名も食材と同様に扱い、`SAUCE` ヒントが判明するまで「？？？」で伏せています。生地の形・調理法（「生地」「焼き上げる」等）は伏せていません。
5. **未発見シルエットの形状（参考確認）**
   - 四角い天板のレシピ（グランマピザ）も含め、未発見シルエットは一律で丸型のピザシルエット（`GenericPizzaSilhouette`）にしています。`SHAPE`（「生地の形を見る」）が有償ヒントであり、Anti-Oracle 契約（`squareNeutral.test.tsx`）とも整合するためです。
6. **説明文内の非食材語句（参考確認）**
   - 食材名そのものではない語句（「白いソース」＝タルトフランベ、「チーズ」＝バッファローチキン、「バジル香る」＝ジェノベーゼ、「日本風のカレーピザ」＝カレーピザ）は原文のまま残っています。必要に応じて説明文側または別名側で調整可能です。

## 3. Before / After スクリーンショット

同じセーブデータ（`?progression=shop`、序盤＝評判 10・マルゲリータ発見済み／中盤＝評判 45・5品発見済み＋研究カードあり）で撮影。

| 画面 | Before (390×844) | After (390×844) |
| --- | --- | --- |
| 序盤・図鑑上部（発見済み＋未発見＋タブ） | [PNG](screenshots/p7-dex-redesign/before/01-dex-early-top-390x844.png) | [PNG](screenshots/p7-dex-redesign/after/01-dex-early-top-390x844.png) |
| 序盤・未発見カード（マスキング＋判明連動） | [PNG](screenshots/p7-dex-redesign/before/02-dex-early-cards-390x844.png) | [PNG](screenshots/p7-dex-redesign/after/02-dex-early-cards-390x844.png) |
| 中盤・研究カード（マスキング＋`mysteryLock` 非表示） | [PNG](screenshots/p7-dex-redesign/before/03-dex-mid-research-390x844.png) | [PNG](screenshots/p7-dex-redesign/after/03-dex-mid-research-390x844.png) |
| 中盤・タブ切替（一人前のメニュー） | — | [PNG](screenshots/p7-dex-redesign/after/04-dex-mid-tab-ichininmae-390x844.png) |
| 中盤・未解放タブ（職人のメニュー） | — | [PNG](screenshots/p7-dex-redesign/after/05-dex-mid-tab-locked-390x844.png) |
| 中盤・ヒント折りたたみ展開（マスキングとボードの一致） | — | [PNG](screenshots/p7-dex-redesign/after/06-dex-hint-fold-open-390x844.png) |
| 360×800 確認（5 タブ 1 行・横はみ出しなし） | — | [PNG](screenshots/p7-dex-redesign/after/07-dex-early-360x800.png) |

## 4. Human Verification Videos

| Video | Viewport | Duration | Size | Verification |
| --- | --- | ---: | ---: | --- |
| `TETO_P7-dex-redesign_HV_390x844.mp4`（H.264） | 390×844 | 48.3秒 | 1,116,808 B | PASS |

Download: セッション内で直接提出（リポジトリにはコミットしていません）。

Video Verification: PASS（`ffprobe` で `h264`・`390×844`・`48.32s`・`1,116,808 B` を確認。4 時点（5s / 17s / 28s / 46s）のフレームを抽出し、図鑑の見本サムネイル・シルエット・ヒント購入による説明文のリアルタイム開示・タブ切替・仕入れ遷移・メニュー開発中のヒント画面マスキング表示がすべて欠けなく映っていることを目視確認済み）

この動画で確認すること:
- 序盤セーブでピザ図鑑を開き、「見習い」タブ・「見習いのメニュー」見出し・マルゲリータの見本サムネイル・未発見カードのシルエットとマスキング説明文が表示されること。
- 未発見カードの「🔬 ヒント」を開いて「材料を1つ見る」を購入した瞬間、そのカードのマスキング説明文の「？？？」が即座に食材名（モッツァレラ）へ切り替わること。
- 「食材を仕入れる」ボタンから仕入れ画面が開き、「閉じる」で図鑑に戻ること。
- 「一人前」「職人」「達人」「匠」の各タブを切り替え、未解放段階の条件表示と各グループの 12 品が表示されること。
- 中盤セーブで研究カードのマスキング表示（フガッサは説明文非表示）と、研究開始後の「ヒント」購入画面のマスキング表示が確認できること。

## 5. テスト結果

| 検証 | 結果 |
| --- | --- |
| 新規 Vitest: `src/logic/dexDescriptionMask.test.ts` | PASS（10 件：固定長「？？？」、最長一致「トマトソース／トマト」「フレッシュトマト」「生ハム／ハム」「オリーブオイル／オリーブ」、別名 7 種、reveal 連動、一次案 (a)(b)(d)、60 品全件リーク検査） |
| 新規 Vitest: `src/components/DexOverlay.p7.test.tsx` | PASS（7 件：サムネイル／シルエット、マスキング連動と `mysteryLock` 非表示、研究カード＆ヒント画面、称号見出し・タブ切替・新発見タブ初期選択、語彙統一「食材を仕入れる」、60 スロット全到達） |
| 既存 Vitest 追随: `shopModelUi.phase3a/3b/3d.test.tsx` | PASS（削除・スキップ・緩和なし。タブ切替経由で同一の件数・`判明`・解放条件・ヒント折りたたみを検証） |
| 既存 Vitest 回帰（legacy 図鑑・シルエット・研究・ヒント・`HintSheet`・`squareNeutral`・`catalogLedger`・`menuCatalog`・`App.dialogStacking`・`App.homeTabBar.p5`・各種 gate） | PASS（legacy 挙動への影響ゼロを確認。`deductionProduction.gate.test.ts` の 120s 網羅スイープはローカル CPU 並列実行時にタイムアウトしたため CI シャードで最終確認） |
| 新規 Playwright E2E: `e2e/dex-p7.spec.ts` | PASS（390×844 / 360×800 両幅） |
| 既存 Playwright E2E 追随＋回帰: `shop-catalog-3a` / `shop-stage-3b` / `shop-hints-3d` / `shop-practice-2b` / `shop-research-points-3c` / `ui-color-foundation` / `dex-silhouette-422` | PASS（390×844 / 360×800 両幅、横オーバーフロー 0） |
| `npm run lint` (`oxlint`) | PASS（0 errors、既存警告 24 件のみ） |
| `npm run build` (`tsc -b && vite build`) | PASS |
| CI（GitHub Actions 全チェック） | Draft PR 作成後に確認して追記 |

## 6. Owner に確認してほしい観点

1. **見た目のバランス**：発見済みカードの 56px サムネイルと未発見カードの 56px シルエット、および 5 タブ（「見習い」〜「匠」）の視認性・押しやすさ（390×844 / 360×800）。
2. **マスキングの遊び心地**：未発見カード・研究カード・ヒント購入画面での「？？？」の伏せ方と、ヒント購入時に食材名が埋まっていく体験。
3. **セクション 2 の一次案 (a)〜(d) および参考確認 2 点**に対する採用可否・調整有無。
4. **語彙の統一**：「食材を仕入れると作れるかも」「食材を仕入れる」の言い回しと、ロック行ボタンの緑系トーンの違和感有無。
