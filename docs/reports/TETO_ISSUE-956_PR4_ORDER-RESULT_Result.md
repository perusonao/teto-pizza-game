# Issue #956 PR-4 注文の結果画面 — Result

2026-12-05。起点は `main` の `a1fb30e`。設計書 `docs/design/TETO_ISSUE-956_MENU-DEV-RESULT-UI_DESIGN_2026-12-03.md`（PR #985）の §6・§7.1・§3.5・§4.2 と、Owner 決定 O-2 / O-8 / O-10（Issue #956 コメント 7364073609）に沿う。先行の PR-1（#986 内訳パネル部品）・PR-2（#987 NEW MENU）・PR-3（#988 未発見・判明）のパターンを注文側に適用した。

## 変更

対象は `ResultPanel` の注文分岐（`!freeCook`：注文・練習・legacy の通常結果）だけ。採点・報酬・保存のロジックは変えていない（表示のみ）。

上から：完成ピザ → てっちゃんの一言 → ★と総合点 → チップ1行（評判／Pitz／条件／研究）→ 焼き加減と調理時間 → NEW BEST!（更新時）→ 出来事スロット（昇格時のみ）→ **点数の内訳パネル（常時表示）** → 固定のボタン列。

| 項目 | 内容 | 根拠 |
| --- | --- | --- |
| 内訳パネル常時表示 | PR-1 の `ScoreBreakdownPanel` をそのまま使う。行はビルダーの「総合」節（ソース → 具材の数 → 並べ方 → 焼き、#176 の軸の順）。Scoring 2.0 の間は成分点（0〜100）を分母なしで出し、見出し横に「各 100 点満点」。量の注記はパネルの最下行 | O-8、O-10、§6.1・§6.2 |
| モーダル | 「📊 点数の内訳」リンクを廃止し、パネル右上の「📊 くわしく」で開く。モーダルからは「総合」節を外す（id で絞るだけ）。閉じるとフォーカスは開いたボタンへ戻る | §6.1 |
| 練習ボタン | 「練習でもう一度つくる／メニューから選んで練習する」→「🔁 同じピザを練習／📋 ほかのピザを練習」。注文の結果は「🧾 次の注文へ」1段目＋練習2つを横並び2段目（3段 → 2段）。各ボタンの動作は従来どおり | O-2（案 X）、§7.1 |
| 練習の結果 | 次の注文がないため、S1 と同じ「主＋副」の縦2段（「🔁 同じピザを練習」主／「📋 ほかのピザを練習」副） | §7.2 の2ボタン形にそろえた |
| 昇格 | 3項目の詳細リストをメイン画面から外し、出来事スロット1行「🎉 一人前（小さな店）に昇格！ 新メニュー 11品・入荷 9品・メニュー追加 1品 ›」にする。タップでモーダルの「お店」節（従来と同じ文言の3項目）。新しい材料が入荷したときは、従来の「🛒 お店へ」を同じ行の右に残す（モーダルにお店ボタンがないため、導線を減らさない） | §3.5（S1・S3 と同じ表記） |
| 昇格なしの入荷 | legacy の発見ラダーでだけ起きる。従来の通知（「🆕 新しい材料が入荷：…」＋「🛒 お店へ」）をそのまま残した | 変更不要 |
| ピザの大きさ | 余った高さはピザの拡大に回す（ボタン列の上の空白 ≦ 96px）。出来事スロットなしは画面の高さに応じて最大 250px（64vw まで）、ありは 196px（従来値）。短い画面では縮む | §4.2 |
| スタイル | 新規 `src/components/ResultService.css`（`App.css` はホットファイルのため触らない）。全セレクタを `.result-panel.result-panel--service` に限定 | PR-2/3 と同じ方針 |

### 状態の区別（S1 / S2 / S3 と注文）

注文側の結果画面は S1 開発成功・S2 未発見・S3 判明のどの画面も使わない（それらはメニュー開発＝`freeCook` だけ）。新しい単体テストで次を固定した：

- 注文（`freeCook=false`）に `discovery: NEW_DISCOVERY` や `identifiedAwaiting` が渡っても注文画面のまま（`.result-panel--discovery/--s2/--identified/--known` なし、「NEW MENU」「判明」「新メニューとして開発しました」なし）。
- メニュー開発の S1（NEW_DISCOVERY）→ NEW MENU 画面、S2（一致なし）→ 試作の結果画面、S3（段階到達前の完全一致）→ 判明画面。どれも注文画面・練習ボタンを出さない。
- E2E（実ブラウザ）でも、注文・練習・昇格の各結果でメニュー開発の画面クラスと文言が出ないことを確認。

### main で見つかった既存の問題（この PR で解消）

昇格つきの注文の結果（評判 39 → 一人前、メニュー追加あり）は、`main` で `.game-screen` が **390×844 で 80px、360×800 で 124px はみ出していた**（「📊 点数の内訳」がボタン列の下に隠れる）。出来事スロットへの集約で 0 になった（下表）。

## 実測（Chromium、ローカル dev サーバー、`e2e/issue-956-pr4-order-result.spec.ts`）

`overflow` は `.game-screen` の `scrollHeight - clientHeight`、`docOverflow` はページ自体。「中身の下端」はパネル内の固定ボタン列以外の子の下端。

| 画面 | viewport | before overflow | after overflow | docOverflow | 中身の下端 | ボタン列の上端 | 空白 | パネル高さ |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 注文 | 390×844 | 0 | 0 | 0 | 634 | 726 | 92 | 134 |
| 注文（条件達成／未達） | 390×844 | 0 | 0 | 0 | 634 | 726 | 92 | 134 |
| 練習 | 390×844 | 0 | 0 | 0 | 627 | 722 | 95 | 134 |
| 注文＋昇格 | 390×844 | **80** | 0 | 0 | 631 | 726 | 95 | 134 |
| 注文 | 360×800 | 0 | 0 | 0 | 600 | 682 | 82 | 130 |
| 注文（条件達成／未達） | 360×800 | 0 | 0 | 0 | 600 | 682 | 82 | 130 |
| 練習 | 360×800 | 0 | 0 | 0 | 593 | 678 | 85 | 130 |
| 注文＋昇格 | 360×800 | **124** | 0 | 0 | 627 | 682 | 55 | 130 |

全状態で：横はみ出し 0、ピザの上端 ≦ 60、中身の下端 ≦ ボタン列の上端 − 8、空白 ≦ 96、チップ1行、パネル内スクロールなし、パネル ≦ 172px、ボタンの高さ ≧ 44px、出来事スロット ≦ 48px（2行）。before の空白は注文 182px（390）／138px（360）だった。

360×800 の昇格行は2行で切れる（「…・メ…」）。全文はタップ先のモーダルの「お店」節にある（§3.5 の「最大2行」に従った）。

## スクリーンショット（`docs/reports/screenshots/issue-956-pr4-order-result/`）

同じセーブ（`?progression=shop`、マルゲリータの注文。昇格は評判 39＋判明済みのトンノ・エ・チポッラ）でローカル Chromium で実際に調理した。セリフと調理時間は撮影ごとに変わる。

| 画面 | Before 390×844 | After 390×844 | Before 360×800 | After 360×800 |
| --- | --- | --- | --- | --- |
| 注文 | [PNG](screenshots/issue-956-pr4-order-result/before/01-order-390x844.png) | [PNG](screenshots/issue-956-pr4-order-result/after/01-order-390x844.png) | [PNG](screenshots/issue-956-pr4-order-result/before/01-order-360x800.png) | [PNG](screenshots/issue-956-pr4-order-result/after/01-order-360x800.png) |
| 注文・内訳モーダル | — | [PNG](screenshots/issue-956-pr4-order-result/after/01-order-modal-390x844.png) | — | [PNG](screenshots/issue-956-pr4-order-result/after/01-order-modal-360x800.png) |
| 条件達成 | [PNG](screenshots/issue-956-pr4-order-result/before/02-order-condition-met-390x844.png) | [PNG](screenshots/issue-956-pr4-order-result/after/02-order-condition-met-390x844.png) | [PNG](screenshots/issue-956-pr4-order-result/before/02-order-condition-met-360x800.png) | [PNG](screenshots/issue-956-pr4-order-result/after/02-order-condition-met-360x800.png) |
| 条件未達 | [PNG](screenshots/issue-956-pr4-order-result/before/02-order-condition-missed-390x844.png) | [PNG](screenshots/issue-956-pr4-order-result/after/02-order-condition-missed-390x844.png) | [PNG](screenshots/issue-956-pr4-order-result/before/02-order-condition-missed-360x800.png) | [PNG](screenshots/issue-956-pr4-order-result/after/02-order-condition-missed-360x800.png) |
| 練習 | [PNG](screenshots/issue-956-pr4-order-result/before/03-practice-390x844.png) | [PNG](screenshots/issue-956-pr4-order-result/after/03-practice-390x844.png) | [PNG](screenshots/issue-956-pr4-order-result/before/03-practice-360x800.png) | [PNG](screenshots/issue-956-pr4-order-result/after/03-practice-360x800.png) |
| 注文＋昇格 | [PNG](screenshots/issue-956-pr4-order-result/before/04-order-promotion-390x844.png) | [PNG](screenshots/issue-956-pr4-order-result/after/04-order-promotion-390x844.png) | [PNG](screenshots/issue-956-pr4-order-result/before/04-order-promotion-360x800.png) | [PNG](screenshots/issue-956-pr4-order-result/after/04-order-promotion-360x800.png) |
| 昇格・お店節 | — | [PNG](screenshots/issue-956-pr4-order-result/after/04-order-promotion-modal-390x844.png) | — | [PNG](screenshots/issue-956-pr4-order-result/after/04-order-promotion-modal-360x800.png) |

撮り直し：`HV_SCREENSHOT_DIR=<dir> npx playwright test e2e/issue-956-pr4-order-result.spec.ts --project=iphone-390x844 --project=iphone-360x800`（before は `main` で `HV_BEFORE=1` を付ける）。

## 検証

| 検証 | 結果 |
| --- | --- |
| 新規 Vitest `src/components/ResultPanel.order956.test.tsx` | 17 件 PASS（パネルの行・順序・値がビルダーと一致・分母なし、くわしく → 総合なしのモーダル・フォーカス復帰、ソースなしは3行、量の注記、練習のパネル、ボタンの文言・並び・クラス・ハンドラ、昇格の1行・お店節・お店へ、練習で昇格なし、S1/S2/S3 と注文の区別、入荷通知の据え置き） |
| 新規 Playwright `e2e/issue-956-pr4-order-result.spec.ts` | Chromium 390×844・360×800 で 10 件 PASS（注文・条件達成・条件未達・練習・昇格。上の実測をすべて assert） |
| 既存 Vitest の追随 | `ResultPanel.test.tsx` / `ResultPanel.p10.test.tsx` / `orderBoardUi.test.tsx` / `shopModelUi.phase2a/2b/3b.test.tsx` / `App.test.tsx`。モーダルを開く操作を「くわしく」へ、総合の確認をパネルへ、昇格の詳細をモーダルの「お店」節へ移した。値・文言の確認はそのまま（削除・skip・緩和なし）。変わったのは仕様で変えた文言（練習ボタン、「…に昇格！」）だけ |
| 既存 Playwright の追随 | `result-1screen-2.0` / `result-detail-bar-overlap-423` / `order-board` / `completion-gate-partial-quantity` / `finished-pizza-visual-2.0` / `timing-transparency` / `viewport-1screen` / `shop-practice-2b` / `shop-service-orders-2a` / `shop-stage-3b` / `home-hero-stage-p4`、`e2e/support/resultBreakdown.ts`。#423 の契約（入口がボタン列に隠れない、モーダルは画面内でスクロール、開閉を繰り返してもボタンが押せる、キーボードでモーダル外に出ない）は入口を「くわしく」に替えて同じ内容で確認。`name: "もう一度つくる"` は Playwright の部分一致で旧「練習でもう一度つくる」に当たっていたので新ラベルへ。両幅 133 件 PASS（3 件は各 spec の幅ガードで skip） |
| メニュー開発の結果の回帰 | `issue-956-pr2` / `pr3` / `known-failed` / `issue-995`（短い画面）/ `shop-research-points-3c` / `progression2-p3-3-onboarding` / `dynamic-cooking-steps` / `shop-catalog-3a` / `result-scale-514`：両幅 70 件 PASS |
| `layout-contract`（layout-chromium） | 12 件 PASS |
| typecheck（`tsc -b`）/ lint（oxlint） | PASS |
| WebKit・フル Vitest | CI で判定（このコンテナに WebKit が無い） |
| 観測した不安定 | `order-board.spec.ts` の ★3 条件テストで、1 回だけ調理ヘルパーの結果が ★3 にならず失敗（`the helper's margherita is ★3`）。同じ head の再実行では両幅とも PASS。採点・調理の操作は本 PR で触っていない |

## Human Verification Videos

| Video | Viewport | Duration | Size | Verification |
| --- | --- | ---: | ---: | --- |
| `TETO_ISSUE-956-PR4_order-result_HV_390x844.mp4`（H.264） | 390×844 | 74.0 秒 | 1,943,799 B | PASS |

Download: セッション内で直接提出（リポジトリには入れない）。

Video Verification: PASS（ffprobe で h264・390×844・74.0 秒を確認。5 時点のフレームを取り出し、注文の結果・ピザ選択・練習の調理・昇格の結果が映っていることを確認）

この動画で確認すること：

- 注文：ボードから注文を作り、結果画面で ピザ → セリフ → ★と点 → チップ → 焼き加減・調理時間 → NEW BEST! → 点数の内訳パネル（4軸バー）→「次の注文へ」＋「同じピザを練習／ほかのピザを練習」が、スクロールなしに並ぶ。
- 「📊 くわしく」でモーダル（カット・報酬。総合はない）を開き、Esc で閉じる。「📋 ほかのピザを練習」でピザ選択へ。
- 条件つきの注文（★3 達成）：チップ1行に「🎯 条件達成」。
- 練習：「🔁 同じピザを練習」から作り直し、「練習なので、Pitz・評判は入りません」と内訳パネル、ボタンは「同じピザを練習」（主）／「ほかのピザを練習」（副）。
- 昇格：評判 39 から注文で一人前へ。「🎉 一人前（小さな店）に昇格！ 新メニュー…」の1行と横の「🛒 お店へ」。行をタップするとモーダルの「お店」節に、開いたもの（新メニュー・入荷・メニュー追加とボーナス）が従来の文言で並ぶ。

## Owner 確認ポイント（実装で選んだもの）

設計書と O-1〜O-10 で決まっていない細部を、次のように実装した。変える場合は指示があれば直す。

1. 練習の結果（次の注文なし）のボタンは横並びにせず、S1 と同じ主＋副の縦2段にした（横並びにするとボタン列の上に 96px を超える空白ができ、§4.2 を満たすにはピザをさらに大きくする必要があるため）。
2. 昇格の行は S1・S3 と同じ「…に昇格！」表記にした（従来の注文画面は「…に昇格しました！」）。
3. 昇格で材料が入荷したとき、「🛒 お店へ」を昇格の行の右に残した（S1 は主ボタン「新しい食材を見る」が担う導線。注文側にはそれがないため）。

## 範囲外

- Scoring 3.0 の表示（`n / 配点`、カットボーナス行）は PR-5（#176 の採点 PR の後）。本 PR はパネルを 2.0 の暫定表示（§6.2）で配線しただけで、PR-5 はビルダーの「総合」節の差し替えだけで済む。
- 特別注文（Dinner）の結果、ランチラッシュの総まとめ、失敗（FAILED）カードの配置は変えていない（FAILED の注文カードは練習ボタンの文言だけ O-2 に追随）。
- HOME・ピザ図鑑の「メニューから選んで練習する」は結果画面ではないため変えていない。
