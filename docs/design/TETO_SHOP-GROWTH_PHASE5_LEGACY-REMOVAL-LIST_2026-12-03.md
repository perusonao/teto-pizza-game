# B案 Phase 5 — legacy 撤去リスト（コードレベル）

- 状態：**調査中（作成途中）**。調査とリスト作成のみ。コードの削除・変更は行っていない。
- 調査基準：`main` の `f88d8eb`（2026-12-03）。行番号・シンボルはこのコミットに固定。
- 関連：[Epic #901](https://github.com/perusonao/teto-pizza-game/issues/901)、[Phase 0–1 設計 §6 Q11](TETO_SHOP-GROWTH-RESTRUCTURE_PHASE0-1_DESIGN_2026-11-25.md)、[Phase 4 切替設計](TETO_SHOP-GROWTH_PHASE4_SWITCH_DESIGN_2026-11-28.md)、[R4 読み替え表](TETO_SHOP-GROWTH_R4_DISCOVERY-DEPENDENCY_READTHROUGH_2026-11-26.md)
- 撤去カテゴリ（Owner 承認済み）：①進行モデル切替の仕組み ②legacy 専用の画面・導線 ③legacy 専用の状態・進行ロジック ④legacy 専用のテスト・フィクスチャ ⑤legacy 前提の文言・ドキュメント
- 残すもの：shop と共有するコード（結果画面・モーダル基盤など）、共有レコード（図鑑の発見記録、購入済みヒント、在庫、Pitz、特別注文（Dinner）の記録）
- 不変事項：セーブキー `teto-pizza-save-v1`、リポジトリ名・URL

## 0. 再開手順（作業が途中で止まった場合）

1. 下の「進捗」表で未完了の節を確認する。
2. 調査基準コミット `f88d8eb` と現在の `main` の差分（`git diff f88d8eb origin/main --stat -- src e2e`）を確認し、記載済みの行番号がずれていれば更新する。
3. 未完了の節から調査を続け、節ごとにコミットする。

### 進捗

| 節 | 状態 |
|---|---|
| §1 ① 切替の仕組み | 未着手 |
| §2 ② legacy 専用の画面・導線 | 未着手 |
| §3 ③ legacy 専用の状態・進行ロジック | 未着手 |
| §4 ④ legacy 専用のテスト・フィクスチャ | 未着手 |
| §5 ⑤ 文言・ドキュメント | 未着手 |
| §6 要確認 | 未着手 |
| §7 共通のデグレ確認（セーブ互換を含む） | 未着手 |
