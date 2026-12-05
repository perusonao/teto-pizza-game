# Scoring 3.0 設計たたき台（2026-12-06 Owner 決定の反映）

Status: **設計たたき台（Owner レビュー待ち）**。実装なし・コード変更なし。数値はすべて案で、§8「Owner 確認事項」で決まるまで確定扱いしない。
この文書の「推奨」は助言であり、Owner Decision ではない。Owner の決定は Issue #176 のコメント（2026-11-26 確定分・2026-12-06 決定分）が正。

| 項目 | 値 |
|---|---|
| 起点 `main` | `a1fb30e`（#1010 merge 後） |
| 入力 | Issue #176 本文とコメント（2026-11-26 確定分、2026-12-06 決定 5 件）、Issue #1026（焼きのタイミング幅）、`docs/reports/TETO_GAMEPLAY-UX_SCORING-3.0_Fresh-Audit.md`、`docs/design/TETO_PIZZA-CUTTING_1.0.md`、`docs/design/TETO_DOUGH-SHAPING-2.0_DESIGN.md` §9、`docs/design/TETO_ISSUE-956_MENU-DEV-RESULT-UI_DESIGN_2026-12-03.md` §5 |
| 読んだコード | `src/logic/scoringV2/**`、`src/logic/doughShape.ts`、`src/logic/doughFeedback.ts`、`src/logic/dough2/doughModel.ts`・`dough2Params.ts`・`dough2Readout.ts`、`src/logic/bake.ts`、`src/logic/cut/evaluation.ts`、`src/logic/pitzReward.ts`、`src/logic/scoring.ts`、`src/logic/progression/serviceQuality.ts`・`researchPoints.ts`、`src/state/gameReducer.ts`（`REGISTER_TO_DEX`） |
| 入手できなかった入力 | #176 が参照するプロジェクト文書 `scoring-redesign-draft-2026-11-25.md` はリポジトリに無い。個数軸・レイアウト軸の細かい式は同文書が正で、本書の該当箇所（§3.3・§3.4）は #176 コメントの要約から組み立てた仮の式（§8 の O-14） |
| 重複確認 | 2026-12-06 時点の open PR に Scoring 3.0 の設計・実装は無い。関連：#1028（#956 PR-4 注文の結果画面、表示のみ）、#1029（Phase 5 PR-2a）、#935（生地の試作、採点なし） |

## 0. 要約

1. **5 軸 100 点**：生地／ソース量／個数／レイアウト／焼き。配分は 2 案（§2）。
   - **案 A（工程均等）**：生地 20／ソース量 20／個数 20／レイアウト 20／焼き 20
   - **案 B（ソース重め維持・推奨）**：生地 15／ソース量 25／個数 20／レイアウト 20／焼き 20
2. **チーズは独立軸にしない**。チーズはすでに全種が `scatter`（ピース）なので、個数軸・レイアウト軸の「材料グループ」の 1 つとして自然に入る。重なりの扱いだけチーズ用の規則を足す（§3.5）。
3. **生地軸**は、保存済みの 8 点 `DoughShape` から「大きさと目標の差」と「形のバランス（半径のばらつき）」の 2 つで作る（§3.1）。実測で、8 点のばらつきは生地画面の「丸さ」（72 本の輪郭）とほぼ同じ値を返すことを確認した。
4. **焼き軸**は窓の中だけの山型（窓の外は従来どおり失敗）。窓の端 70 点・ジャスト帯で 100 点の台形を推奨（§3.6）。幅の数値は #1026 で決まる仮置き。
5. **カットは減点方式**：上限 −10、内訳は「大きさの不ぞろい −5／切り残し −2／ピース数違い −2／中心ずれ −1」、小さな誤差は減点しない許容幅つき（§4）。
6. **メニュー開発は無点数**：★・総合点・内訳の数字・NEW BEST を出さない。点数を読んでいた Pitz の出来栄え倍率・手際ボーナス・図鑑の ★／BEST の扱いを決める必要がある（§5）。評判（開発ボーナス）と研究ポイントは点数を読んでいないので変わらない。

（以下、§1 以降は節目ごとに追記する。）
