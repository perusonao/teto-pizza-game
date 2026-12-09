# B案 Phase 5 — legacy 撤去 完了報告（PR-5：ドキュメント）

- 作成日：2026-12-09
- 位置付け：[撤去リスト](../design/TETO_SHOP-GROWTH_PHASE5_LEGACY-REMOVAL-LIST_2026-12-03.md)（正本）§8 の 5「ドキュメント」の成果物。Epic [#901](https://github.com/perusonao/teto-pizza-game/issues/901)
- 変更範囲：文書のみ（コード・テスト・データ無変更）
- 基準：`main` の `b388a7ca`（PR-4 #1105 マージ直後）
- 追記：2026-12-09 PR-5（[#1108](https://github.com/perusonao/teto-pizza-game/pull/1108)、squash `8390b9c4`）マージ後に、Owner 判断 K11・K12 の決定（[K11](https://github.com/perusonao/teto-pizza-game/issues/901#issuecomment-7543175310)・[K12](https://github.com/perusonao/teto-pizza-game/issues/901#issuecomment-7543182560)）を反映

## 1. 結果

shop 進行モデルが唯一のモデルになりました。実行時の進行モデル切替、`LEGACY_PROGRESSION`、`?progression=` の読み取り、legacy 専用の HOME・生地 UI・状態・ロジック・テストは撤去済みです。保存キー `teto-pizza-save-v1`（Preview は `teto-pizza-preview-save-v1`）、リポジトリ名・URL、保存スキーマは変えていません。

## 2. 撤去 PR の一覧

| 区分 | PR | マージ | 内容 |
|---|---|---|---|
| PR-1 | [#1010](https://github.com/perusonao/teto-pizza-game/pull/1010) | 2026-12-05 `a1fb30ef` | テスト基盤を shop へ付け替え（e2e 起動ヘルパー、train-kit E2E テンプレート〔K10〕、legacy 固定 9 ファイルの解除） |
| PR-2a | [#1029](https://github.com/perusonao/teto-pizza-game/pull/1029) | 2026-12-06 `43ef24f2` | 実行時の進行モデル切替の撤去（K1 = a、K2 = a、K3 = a、K4 = b）。**この PR の直前の `main`（`bb2f77ba`）が、切替が実行時に生きていた最後の状態** |
| Q11 書き換え | [#1048](https://github.com/perusonao/teto-pizza-game/pull/1048)・[#1054](https://github.com/perusonao/teto-pizza-game/pull/1054)・[#1064](https://github.com/perusonao/teto-pizza-game/pull/1064)・[#1068](https://github.com/perusonao/teto-pizza-game/pull/1068)・[#1076](https://github.com/perusonao/teto-pizza-game/pull/1076)・[#1082](https://github.com/perusonao/teto-pizza-game/pull/1082) | 2026-12-06〜07 | legacy 固定テストの書き換え・削除（Owner 承認済みの一覧に従う） |
| PR-2b | [#1065](https://github.com/perusonao/teto-pizza-game/pull/1065) | 2026-12-08 `3a9e22dc` | `LEGACY_PROGRESSION`・モデル ID・`?progression=`・`shopCopy`・`DOUGH2_ACTIVE` などの畳み込みと削除。詳細は [PR-2b 下書き記録](TETO_PHASE5_PR-2b_DRAFT_Result.md) |
| PR-3 | [#1097](https://github.com/perusonao/teto-pizza-game/pull/1097) | 2026-12-09 `4d13a0a7` | legacy 専用の状態・ロジックの撤去（3-1〜3-10）。DEV State Editor は shop の入荷判定へ全面移行（K8 の範囲決定 A）、★プリセット・発見数インスペクタ・経済シミュレーションなどを削除 |
| PR-4 | [#1105](https://github.com/perusonao/teto-pizza-game/pull/1105) | 2026-12-09 `b388a7ca` | legacy 専用の画面・導線の撤去：旧 HOME（2-1〜2-3）、未使用の `recipeCardState`／`buildRecipeSections`（2-12）、旧生地 UI と放射ストレッチ（2-7）、`src/logic/pan/` の 4 モジュール、DOUGH ヒントの発生源（K6 = a） |
| PR-5 | [#1108](https://github.com/perusonao/teto-pizza-game/pull/1108) | 2026-12-09 `8390b9c4` | ドキュメント（§5-5）。本書の初版 |

撤去リスト §2 の 2-4〜2-6・2-8〜2-11 と §5-1・§5-2（`shopCopy` の畳み込み）は、PR-2b・PR-3 の範囲で完了しています（`shopCopy`／`SHOP_COPY_ACTIVE`／`isShop` への参照はありません）。

## 3. Owner 決定の反映状況

| K | 決定 | 反映 |
|---|---|---|
| K1 | (a) 実行時の退避をやめ、完備の保証は CI ゲートで担保 | PR-2a。`reputationTable.gate.test.ts` |
| K2 | (a) Preview／DEV の選択キーは放置（読まず、消さない） | PR-2a |
| K3 | (a) `activeProgressionModel()`／`ProgressionModel` は残し `SHOP_PROGRESSION` を返す | PR-2a・PR-2b |
| K4 | (b) legacy 起点の R8 ジャーナルは保留（`held: "unresolvable"`）にして既存の破棄導線へ。Phase 4 設計 §0-6 を本件に限り置換 | PR-2a・PR-2b |
| K5 | (a) `legacyRecipeChapter` は名前を変えて残す | PR-3（`ladderTierChapter`） |
| K6 | (a) DOUGH ヒントの発生源を shop の文にする。旧文は表示時差し替えを互換として残す | PR-4 |
| K7 | Pitz ヒント購入は撤去、旧購入記録の読み取りは残す | PR-3 |
| K8 | 開発・HV 用ツールは削除ベース。2026-12-09 の範囲決定 A：DEV State Editor 本体は shop の入荷判定へ全面移行 | PR-3 |
| K9 | (a) データ（`ladderCredit`・`starGates`・`LATE_ENTITLEMENT_FLOORS`・`DISCOVERY_LADDER`）は残し、legacy の読み手だけ消す | PR-3 |
| K10 | train-kit E2E テンプレートと e2e 起動ヘルパーを shop へ付け替え | PR-1 |
| K14 | (a) 採用外レシピのデータは残し、テストは「shop では開発できない」検証へ | Q11 書き換え |
| K11 | 受け入れる。Phase 4 の「既定定数を legacy に戻す revert」は消滅し、今後戻す場合は撤去 PR 自体の revert とする。撤去前の最後のコミットは `bb2f77ba`（[#901](https://github.com/perusonao/teto-pizza-game/issues/901#issuecomment-7543175310)、2026-12-09） | 本書 §6 |
| K12 | shop でも出る legacy 前提の文言（撤去リスト §5-3 の 6 か所）は別 Issue で「発見→メニュー開発」「市場」「称号」の既定方針に統一する（[#901](https://github.com/perusonao/teto-pizza-game/issues/901#issuecomment-7543182560)、2026-12-09） | [#1109](https://github.com/perusonao/teto-pizza-game/issues/1109)（未着手、HV 対象）。PR-5 には含めない |

## 4. 現在の状態（開発者向け）

- 本番・Preview・DEV のすべてが shop。`?progression=legacy` を含むどの入力でも shop で起動し、選択キーを読み書きしない（`e2e-production/progression-startup.spec.ts`、`progressionModel.noSwitch.test.ts`）。
- `activeProgressionModel()` は `SHOP_PROGRESSION` を返すだけ（K3）。入荷判定は `resolveShopModelEntitlement`、材料は評判と段階（`REPUTATION_TABLE.chapterFloors = [0, 40, 110, 210, 340]`）で開く。
- ヒントは研究ポイントで購入する（`PURCHASE_SHOP_HINT`）。旧 Pitz 購入記録（`discoveryHintPurchases`／`discoveryHintFacts`）は読み取り専用で保持し、shop のヒント盤が判明済みとして扱う。
- DEV State Editor（`?dev=state`、Preview／DEV 限定）は shop の評判（`shopProgress`）を編集する。
- テスト基盤：e2e の既定起動は shop。`e2e/support/legacyStartupSave.ts` は「切替前の legacy セーブを shop が読む」ケース（§7-A の A1）の入力データであり、legacy モードの起動ではない。

## 5. 保存データの互換（§7-A）

保存キー・スキーマ・項目は変えていません。確認は次のテスト・e2e が担います。

| ケース | 確認 |
|---|---|
| A1 切替前の legacy セーブ | `e2e-production/progression-startup.spec.ts`（評判 0 の shop HOME、図鑑・Pitz・在庫が保持され `shopProgress` は書かれない） |
| A2 shop セーブ | `persistence.shopProgress.test.ts` ほか |
| A3 購入済みヒント | `shopHints.test.ts`、`shopProgress.hints3d.test.ts` |
| A4 特別注文の記録 | `dinnerSettlement.test.ts`、`save-dinner-records-dm4-2.spec.ts` |
| A5 R8 ジャーナル | `pendingRound.modeSwitch.test.ts`、`r8-pending-round.spec.ts`、`held-journal-discard.spec.ts`（K4 = b） |
| A6・A7 旧形式・保存キー | `persistence.compat*.test.ts`、`save-forward-compat-3-4b.spec.ts`、`progression-startup.spec.ts` |

## 6. ロールバック（K11）

Phase 4 設計 §6 の「既定定数を legacy に戻す revert」は使えません。実行時に legacy へ戻す仕組みはなく、戻すには撤去 PR 群の revert が必要で、legacy は shop 側の保存項目（評判・研究ポイント・注文ボードなど）を読めません。不具合は前進修正で対処し、それでも戻す場合は撤去 PR 自体の revert とします。

**Owner 決定（K11、2026-12-09、[#901](https://github.com/perusonao/teto-pizza-game/issues/901#issuecomment-7543175310)）：ロールバック手段の消滅を受け入れる。** 撤去前の最後のコミット（切替が実行時に生きていた最後の `main`）は `bb2f77ba`（`bb2f77baedbb60d658b473e640f5810121883865`、2026-12-06、PR-2a #1029 の直前。PR-2a のマージコミット `43ef24f2` の親）として記録します。

## 7. 残っているもの（Phase 5 の後続候補）

Owner 判断を待たずに「残した」ものと、その理由です。いずれも本番の挙動には影響しません。

| 項目 | 内容 | 扱い |
|---|---|---|
| 未使用 CSS | `.app-header--shop-sign`、`.home-footer*`、`.home-hero__bubble`、`.home-hero__cast`、`.home-hero__oven-glow`、`.home-menu__card--shop`、`.home-select-link` など、旧 HOME 用のスタイル | **別 PR で整理**（Owner 判断 2026-12-09）。レイアウト契約への影響確認が必要 |
| K12 の文言 | §5-3 の 6 か所（HintSheet の「ホームのお店」・図鑑コンプリート文言、hintSteps の発見表記、roundNoticeCopy の破棄文、resultBreakdownSections の既定ラベル「初回発見ボーナス」、pizzaSelect／recipeChapters の章名） | **別 Issue [#1109](https://github.com/perusonao/teto-pizza-game/issues/1109) で統一**（Owner 決定 2026-12-09）。表示が変わるため HV 対象 |
| 旧ヒント系モジュール | `hint5Ladder`・`deduction*`・`hintPurchase`・`selectableHint` など `src/logic/discovery/` の純関数。K7 で「モジュール単位で残置／削除を確定」とされた分 | 参照が残る分は別途精査 |
| `resolveHint5PreviewDecision` | `src/preview/hint5PreviewOptIn.ts` の未使用の判定 | 別途整理候補 |
| 8 点シェイプ関数 | `applyStretchPoint` など `src/logic/doughShape.ts`（本番の読み手なし、テストが使用） | 別途整理候補 |
| `legacyLadderEntitlement` | `src/logic/testSupport/legacyLadderEntitlement.ts`（旧入荷判定。約 45 のテストが使うテスト用の足場） | 別途整理候補 |
| コード内コメント | 旧モデルを前提に書かれたコメントが `src/` に残っている（`grep -rn -i legacy src` で確認。進行モデルと無関係な "legacy" も多い） | 動作に影響しない。コード変更を伴うため本 PR では扱わない |

## 8. ドキュメントの更新（§5-5）

| # | 対象 | 対応 |
|---|---|---|
| 5-5a | `docs/PROJECT_HANDOFF.md` | Phase 5 完了の addendum を追加（撤去範囲、`?progression=legacy` の終了、ロールバック手段の変化）。過去の addendum は書き換えていない |
| 5-5b | Phase 4 切替設計 | 冒頭に注記（切替・ロールバックの終了、K4 による §0-6 の置換）。本文は記録として維持 |
| 5-5c | R4 読み替え表 | 冒頭に注記（「legacy 限定」の撤去済み、K9 の決定） |
| 5-5d | Phase 0–1 設計 §6 Q11 | 一覧表と承認の記録先を追記 |
| 5-5e | Dough Shaping 2.0 S1S2 Result | 2-7 の実施結果を追記 |
| 5-5f | train-kit | テンプレートは PR-1 で shop 前提に移行済み。`tools/train-kit/README.md` に legacy 前提の記述はない（確認済み）。変更なし |
| 5-5g | `CLAUDE.md`・`AGENTS.md`・`README.md`・HV ポリシー | 変更不要（確認済み） |
| 5-5h・5-5i | `src/data/changelog.ts`・過去の Result Report | 書き換えない（当時の記録）。Phase 5 は表示上の変更がないため新しい告知も不要 |
| — | 撤去リスト本体 | 状態欄を更新（K10 完了、K11・K12 未決、PR 一覧への参照） |

## 9. Human Verification

本書の変更は文書のみで、UI 差分はありません。Phase 5 の撤去 PR 群に見た目の変更はありません。見た目が変わるのは K12 の文言統一（[#1109](https://github.com/perusonao/teto-pizza-game/issues/1109)）で、その PR が HV 対象になります。
