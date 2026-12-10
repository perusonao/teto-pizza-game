# Issue #944 試作フィードバックの拡張 — 詳細設計

2026-12-10。**設計のみ（実装なし・コード変更なし）**。起点は `main` の `4e374d4`（#1120 merge 後）。

Status: **初稿・Owner 判断待ち**。§7 の未確定点（F-1〜F-9）が決まるまで、Contract に触れる実装（§6 の Phase 2 以降）は始めない。

| 項目 | 内容 |
|---|---|
| 入力 | Issue #944 本文（2026-11-30 Owner 検討）、依頼文の確定方針（下記 §0.2） |
| 正本として読んだ文書 | `docs/decisions/TETO_ANTI-ORACLE-CONTRACT_2.1.md`（以下 Contract 2.1）、`docs/design/TETO_SCORING-3.0_DESIGN-DRAFT_2026-12-06.md`（以下 Scoring 3.0）、`docs/design/TETO_ISSUE-956_MENU-DEV-RESULT-UI_DESIGN_2026-12-03.md`（以下 #956 設計）、`docs/design/TETO_SHOP-GROWTH-RESTRUCTURE_PHASE0-1_DESIGN_2026-11-25.md` §4 3c・3d と §6（研究ポイント・ヒント購入）、`docs/design/TETO_FIN-E2_LATE-AXIS_DESIGN.md`（後のせの識別軸）、`docs/reports/TETO_DISCOVERY-3_NEAR-FAR_NEUTRALIZATION_PHASE1_Result.md`・`docs/reports/TETO_DISCOVERY-3_PR-1_Oracle-Neutralization_Result.md`（ニアミスの中立化） |
| 読んだコード | `src/logic/discovery/{matcher,signature,nearMiss,researchResultRows,researchResultFeedback}.ts`、`src/state/{resultNearMiss,originalResultCopy,executionAdvice,panShapeNotice,searNotice,menuDevTargetView}.ts`、`src/logic/progression/{shopHints,researchPoints}.ts`、`src/data/{discoveryCatalog,freeCookFinishGate,menuCatalog}.ts`、`src/state/finishEngine.ts`、`src/components/{ResultPanel,ShopHintBoard}.tsx` |
| 重複確認（2026-12-10） | open PR に #944 の設計・実装は無い。関連：#941（炙りの完成条件化、open）、#967（メニュー開発の目標カード、closed）、#900（研究対象未選択、closed）、#956（結果画面、PR-1〜4 merge 済み） |

## 0. 前提と範囲

### 0.1 この設計が解く問題

メニュー開発（自由調理・研究）で、プレイヤーが**材料はそろえたのに発見できない**とき、今の画面からは
「材料が足りないのか」「作り方（焼いた後にのせる・天板で焼く・炙る など）が違うのか」が区別できない（Issue #944「情報ゼロの壁」）。
同じ型の壁として、**まだ判定していないトッピングを 4 種以上のせると ○× が 1 つも出ない**問題（プレイ検証セッション 13 の所見）がある。

### 0.2 確定済みの方針（依頼文・Issue #944。本書では動かさない）

1. **発見条件は完全一致のまま**（識別軸すべての一致＋Completion Gate）。matcher・Completion Gate・Scoring は変えない。
2. **判明システムは研究ポイント制（ヒント購入）**。「どの軸がどう違うか」を名指しで教えるのはヒントの役割。
3. **フィードバックは正解を直接教えず、近さの手がかりを段階的に出す**。
4. Issue #944 のスコープ外：発見条件の変更、具体的な軸名の開示、研究ヒントの価格変更。

### 0.3 用語

| 用語 | 意味 |
|---|---|
| 研究対象 `T` | プレイヤーが選んだ匿名の研究エントリー（「？？？ピザ B（たまねぎ）」）。Contract 2.1 §2 と同じ |
| 識別軸 | matcher が比べる軸（§1.1）。材料側（材料の集合・ソース）と作り方側（生地の種類・天板・焼いた後・下ごしらえ） |
| 作り方の軸 | 識別軸のうち材料の集合とソース以外。本書では `dough`／`pan`／`late`／`prep` の 4 つ（§1.1） |
| 試作の結果 | 未発見（ORIGINAL／AMBIGUOUS／INCOMPLETE_MATCH）のときの結果画面。#956 設計の S2 |
| 近さの手がかり | 正解の中身（どの材料・どの軸・どの値）を言わずに、どこを見直せばよいかの層だけを示す表示 |

## 1. 現状の棚卸し（`main` `4e374d4` のコードで確認）

### 1.1 発見の判定に使う軸（識別軸）

`signatureOfPizza`（`src/logic/discovery/signature.ts`）が観測し、`matchDiscovery`（`matcher.ts`）が JSON 一致で比べる。

| 軸 | 何を見るか | 観測 | レシピ側の要求（`discoveryIdentityOf`） | 採用 60 品で要求するレシピ |
|---|---|---|---|---|
| 材料の集合 `ingredientSet` | 置いた材料の**種類**（個数は見ない＝presence-only） | OBSERVED | `requiredIngredients` の id | 全 60 品 |
| ソース `sauceBase` | 使ったソースの種類（0 種＝ソースなし） | OBSERVED | ソース材料 | 全 60 品（ソースなしは `aussie` など） |
| 生地の種類 `dough` | `standard` 以外の生地（ピンサ等） | OBSERVED | `doughKind` | **0 品**（`pinsa-romana` は不採用） |
| 天板 `pan` | 天板（しかく型）で焼いたか | OBSERVED | `panShape: "square"` | **1 品**：`grandma-pizza` |
| 焼いた後 `late` | 仕上げ（FINISH）で置いたピースの材料 | OBSERVED | `applicationPhase: "POST_BAKE"` | **2 品**：`ikura-salmon-pizza`、`yuzu-shrimp-pizza`（全 116 品では 20 品、Issue #944） |
| 下ごしらえ `prep` | 炙った材料（炙りの窓の中） | OBSERVED | `searTarget`（#941） | **1 品**：`salsiccia` |
| その他 7 軸（`layerOrder` ほか） | — | 未対応 | 要求するレシピは一致不能 | 0 品 |

数えた方法：`src/data/menuCatalog.ts` の 60 id と、`recipes.ts`／`lateCatalog.ts` の `applicationPhase: "POST_BAKE"`・`panShape: "square"`・`doughKind`・`searTarget` の宣言（コメント中の語は除外して確認）。

**Issue 本文との差（訂正）**：Issue は「食材セット（と個数・ソース・生地）が一致しているのに identity で不一致」と書くが、**個数は識別軸ではない**
（presence-only。個数は Completion Gate の「各 1 個以上」と、注文の採点の個数軸だけが見る）。本書のニアミス条件は個数を含めない案を推奨する（§7 F-3）。

発見の成立：識別軸がすべて一致（UNIQUE_MATCH）し、かつそのレシピの Completion Gate を通ること。一致したのに Gate で落ちたときは
`INCOMPLETE_MATCH`（`discoveryRegistration.ts` だけが作る）で、画面上は ORIGINAL と同じ扱い（Discovery 3.0 PR-1）。

### 1.2 試作の結果に今出ているもの（メニュー開発・未発見）

| # | 表示 | 出る条件 | 何から作るか | 正解を読むか | 根拠 |
|---|---|---|---|---|---|
| A | 見出し「図鑑にはまだ載っていないピザ！」 | ORIGINAL／AMBIGUOUS／INCOMPLETE_MATCH | 結果の種別（3 種で同一文） | 読まない | `originalResultCopy.ts`、OD-P2-1 |
| B | **研究の ○×**（ソース全件・チーズ全件・未判定トッピング 3 種まで） | 研究対象 `T` あり | `canonical(T)` と使った材料 | **読む**（所属だけ） | Contract 2.1 §3、`researchResultRows.ts` |
| B' | 「トッピングは一度に3種類まで調べられるよ」（トッピングの ○× なし） | 未判定トッピングが 4 種以上 | 自分のピザと既知だけ | 読まない | OD-RB-5、`RESEARCH_TOPPING_CAP_COPY` |
| C | 中立の 1 行「🧪 別の組み合わせも試してみよう！」 | **研究対象なし**の未発見（研究対象ありのときは出さない：`ResultPanel.tsx` 315 行） | 結果の種別だけ | 読まない | Near/Far 中立化 Phase 1 |
| D | 実行アドバイス「ソースが少なめかも…」 | ソースが共通の下限未満 | 自分のピザだけ | 読まない | `executionAdvice.ts`、OD-D3-23 |
| E | 天板の注記「材料だけでなく、生地の形や調理法も見直してみよう。」 | **天板で焼いた**ピザ | 自分のピザだけ | 読まない | `panShapeNotice.ts`（Square Dough F3） |
| F | 炙りの注記（未炙り／浅い／強すぎ／調理法） | 炙れる材料（ソーセージ）を**使った**ピザ | 自分のピザだけ | 読まない | `searNotice.ts`（#941） |
| G | 同じ試作の注記「試作#n と同じ組み合わせ」 | 試作ノートに同じ組み合わせがある | 自分の試作履歴 | 読まない | OD-P3-19 |
| H | 焼き加減の 5 段階バッジ | メニュー開発の全回 | 共通の窓 `FREE_COOK_BAKE_TARGET` | 読まない | #520 |
| I | 研究ポイント `🔬 研究 +N` | 結果が出た試作 | 試作の段階 | 読まない（点数も読まない） | `researchPoints.ts`（3c） |
| J | 試作ノートの記録 | 未発見・焼き失敗 | B の開示行だけ（`RESEARCH_ROWS`） | B と同じ | Contract 2.1 §7 |

点数（★・総合点・内訳）はメニュー開発では出さない（Scoring 3.0 §5、O-11・O-12）。

### 1.3 結果画面の外にある手がかり

| 経路 | 中身 | 根拠 |
|---|---|---|
| ヒント購入（研究ポイント） | 対象レシピごとに 生地の形（SHAPE）／調理法（METHOD：ふつうに焼く・特別な生地＋「焼いた後 N 種」）／ソース（なしも）／材料 1 枠ずつ（「焼いた後」の印つき）／個数の目安（COUNT） | `shopHints.ts`（3d） |
| 判明情報の表示 | 買ったヒントをヒント画面・図鑑・調理画面上端の目標カード（チップ）に出す | `menuDevTargetView.ts`（#967） |
| 仕上げの工程 | メニュー開発では**仕上げ（FINISH）タブが常にある**（`FREE_COOK_FINISH_PRODUCTION = true`）。何を置くかは教えない | `freeCookFinishGate.ts`、`finishFreeCook.ts` |
| 調理法（技法）の図鑑 | 後のせ等の技法は、実際にやって発見した後にだけ名前が出る | Cooking Techniques 1.0、FIN-E2 D-2・D-4 |

### 1.4 棚卸しから分かる穴

| # | 穴 | 影響するレシピ（採用 60 品） |
|---|---|---|
| H-1 | 材料が `canonical(T)` と完全に同じでも、作り方の軸が違えば ORIGINAL になり、B の ○× は「全部 ○」に見えるだけ。**「全部 ○ なのに発見されない」の理由（材料の不足か、作り方か、Gate か）を区別する手段が無料の経路に無い**（Contract 2.1 INV-D3 が意図して隠している） | `late` 2 品・`pan` 1 品・`prep` 1 品 |
| H-2 | E・F は「その軸を**使った**とき」にしか出ない。正解が天板・炙りなのに使っていないプレイヤーには何も出ない（F はソーセージを使えば出るので、`salsiccia` は半分ふさがっている） | `grandma-pizza`（E が出ない向き）、`ikura-salmon-pizza`・`yuzu-shrimp-pizza`（後のせには注記そのものが無い） |
| H-3 | 未判定トッピングが 4 種以上だと B' の 1 行だけで、どれが ○ かが 1 つも分からない（材料側の「情報ゼロの壁」） | 全レシピ（トッピングの多いレシピほど起きやすい） |
| H-4 | **調理法（METHOD）ヒントは炙り（`prep`）を教えない**。`shopHints.ts` の説明「全部買えば matcher が比べる答え（材料・ソース・天板・生地・焼いた後）に届く」に `prep` が無い（#941 が後から足した軸） | `salsiccia` |
| H-5 | 研究対象が無い試作（C だけが出る）では B が出ないので、H-1〜H-3 はさらに見えない | 研究対象を選ばない試作 |

H-4 は #944 の範囲（フィードバック）の外だが、ヒントで全部わかるという判明システムの前提が崩れている事実なので、§5・§7 F-9 に記録する。
