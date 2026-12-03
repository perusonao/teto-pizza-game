# Issue #967 + #900（メニュー開発：入口で目標レシピと判明済みヒントを表示・研究対象の選択導線）— Result Report

- 日付: 2026-12-03
- Issue: #967 / 関連 #900
- ベース `main`: `4f1aff4`（PR #990 マージ後）
- ブランチ: `feat/issue-967-menu-dev-target-card`
- 参考モック: `docs/ui-review-2026-12-02/development-screen-mock.jpg`（リポジトリ上では JPEG の base64 テキストとして格納されていたため、ローカルの作業領域で base64 デコードして参照。リポジトリ内ファイル自体は未変更）
- 対象: shop モデル（本番デフォルト）のメニュー開発 PREPARE 画面上部の目標カード常設・研究対象選択モーダルおよび対象切替導線のみ。
  - **結果画面（`ResultPanel.tsx` / `ResultDiscovery.css` 等、Issue #956 PR-3 で作業中）には未接触。**
  - **発見判定ロジック・研究ポイント計算ロジック・セーブ形式（`teto-pizza-save-v1`）・legacy モード（`?progression=legacy`）は未変更。**

---

## 1. 変更内容

| 観点 | 変更前（`4f1aff4`） | 変更後（本 PR） |
|---|---|---|
| 試作画面上部の目標表示（Issue #967） | 初期状態やヒント未解放時は上部に何も表示されず、判明済みヒントがある場合も 1 行の細い帯（`ShopHintStrip`）のみ。目標シルエット（`？？？`）や研究ポイント残量が見えなかった | PREPARE 画面上部にコンパクトな目標カード（`MenuDevTargetCard`）を常設。目標レシピのシルエット（`？？？`）、開発中ラベル（`開発中のレシピ：？？？` / `？？？ピザ（マッシュルーム）` 等）、判明済み条件チップ（例：`生地：まる型`・`ソース：トマトソース`・`マッシュルーム`）、研究ポイント残量（`研究ポイント N`）を一覧表示 |
| 研究対象の未選択防止と選択導線（Issue #900） | 複数候補時は図鑑全体（`DexOverlay`）へ遷移し、図鑑内の「メニュー開発へ」やリトライ等から未選択のまま試作に入って ○× フィードバックが出ない経路が残っていた | 試作可能な研究対象が 1 件以上ある状態で有効な対象が未選択の場合、入口で専用の「開発するレシピを選ぼう」モーダル（`ResearchTargetPicker`）を必須表示し、選択するまで試作を開始できない構造とした（`ホームへ戻る` で中断可能）。複数候補時は目標カード右上の `変更` ボタンからいつでも対象切替が可能（`SELECT_RESEARCH_TARGET`） |
| 1 画面収まり原則（スクロールなし） | 上部に広い余白が空いていた | 目標カード高さをコンパクトに抑え（390×844 約 94px / 360×800 約 86px / 低画面 `@media (max-height: 700px)` 約 74px）、条件チップを横 1 行スクロール化することで、DOUGH〜TOPPING（ファミリー行＋2 行トレイ＋ページャの最大構成含む）すべてで 1 画面収まり（縦横スクロール 0、ピザ径縮小なし）を維持 |

### 変更ファイル

- `src/state/menuDevTargetView.ts`（新規） — shop モデル用メニュー開発の目標カード・選択モーダル用純粋ビューモデル（`menuDevTargetView` / `menuDevConditionChips`）。既存権威の読み取り専用投影のみで、未発見レシピ名・ID・件数を DOM に出さない。
- `src/components/MenuDevTargetCard.tsx`（新規） — 目標カード（`MenuDevTargetCard`）・目標シルエット SVG（`MenuDevSilhouette`）・対象選択モーダル（`ResearchTargetPicker`）。判明済みチップ領域に既存の `data-testid="shop-hint-strip"` を維持。
- `src/state/gameReducer.ts` — PREPARE 中の研究対象選択／切替アクション `SELECT_RESEARCH_TARGET` を追加（`isValidResearchTarget` で再検証、ディナー中は `DINNER_BLOCKED_ACTIONS` でブロック、発見判定・研究ポイント計算には無干渉）。
- `src/screens/GameScreen.tsx` — shop モデルの PREPARE 上部に `MenuDevTargetCard` を常設し、`ResearchTargetPicker` を `inert` 対象外にマウント（開閉状態を時計一時停止へ通知）。結果画面には未接触。
- `src/App.tsx` — shop モデルの入口（ホーム・ピザ選択・図鑑の「メニュー開発へ」・「次のピザを研究する」・図鑑「ヒントを見る」）で対象選択をバイパスしないよう配線し、`SELECT_RESEARCH_TARGET` と時計一時停止を接続（legacy モードの挙動は完全維持）。
- `src/App.css` — `.dev-target-card*` / `.research-picker*` スタイルおよび `<= 375px`・`max-height: 700px` 向け調整を追加。
- テスト追加・更新:
  - `src/state/menuDevTargetView.test.ts`（新規・7 tests）
  - `src/components/MenuDevTargetCard.test.tsx`（新規・4 tests）
  - `e2e/menu-dev-target-967.spec.ts`（新規・390×844 / 360×800 計 8 tests）
  - `e2e/issue-956-pr2-new-menu-result.spec.ts` — 2 候補時のメニュー開発入口で `ResearchTargetPicker` から対象を選ぶように更新

---

## 2. Before / After スクリーンショット（390×844・360×800）

保存先: `docs/reports/screenshots/menu-dev-target-967/`

| シナリオ | 390×844 Before / After | 360×800 Before / After |
|---|---|---|
| 初期セーブ（図鑑 0・DOUGH 入口） | [Before](screenshots/menu-dev-target-967/before-fresh-dough-390x844.png) / [After](screenshots/menu-dev-target-967/after-fresh-dough-390x844.png) | [Before](screenshots/menu-dev-target-967/before-fresh-dough-360x800.png) / [After](screenshots/menu-dev-target-967/after-fresh-dough-360x800.png) |
| 単一対象＋ヒント判明済み（`funghi`・RP 3） | [Before](screenshots/menu-dev-target-967/before-single-hints-dough-390x844.png) / [After](screenshots/menu-dev-target-967/after-single-hints-dough-390x844.png) | [Before](screenshots/menu-dev-target-967/before-single-hints-dough-360x800.png) / [After](screenshots/menu-dev-target-967/after-single-hints-dough-360x800.png) |
| 複数研究対象・入口選択モーダル（Issue #900） | [Before](screenshots/menu-dev-target-967/before-multi-entry-390x844.png) / [After Picker](screenshots/menu-dev-target-967/after-multi-entry-picker-390x844.png) / [After Picked](screenshots/menu-dev-target-967/after-multi-entry-picked-390x844.png) | [Before](screenshots/menu-dev-target-967/before-multi-entry-360x800.png) / [After Picker](screenshots/menu-dev-target-967/after-multi-entry-picker-360x800.png) / [After Picked](screenshots/menu-dev-target-967/after-multi-entry-picked-360x800.png) |
| 多数食材 TOPPING（ファミリー行＋2 行＋ページャ） | [Before](screenshots/menu-dev-target-967/before-topping-heavy-390x844.png) / [After](screenshots/menu-dev-target-967/after-topping-heavy-390x844.png) | [Before](screenshots/menu-dev-target-967/before-topping-heavy-360x800.png) / [After](screenshots/menu-dev-target-967/after-topping-heavy-360x800.png) |

---

## 3. テスト結果（ローカル対象テスト、全量・WebKit シャードは PR の CI に委任）

- `npm run lint` (`oxlint`): PASS（0 errors、新規警告 0）
- `npm run build` (`tsc -b && vite build`): PASS
- Vitest（対象 13 files / **218 tests ALL PASS**）:
  - 新規・メニュー開発目標 / 対象選択: `menuDevTargetView.test.ts` (7), `MenuDevTargetCard.test.tsx` (4)
  - 既存研究導線・shop ヒント／ポイント・legacy 互換: `GameScreen.researchContext.test.tsx` (14), `shopModelUi.phase3d.test.tsx` (9), `homeDiscoveryRoute.test.ts` (6), `gameReducer.researchTarget.test.ts` (24), `discoveryHint.researchChoice.test.tsx` (19), `App.homeDiscovery.test.tsx` (5), `App.pizzaSelectRouting.test.tsx` (7), `gameReducer.shopHints3d.test.ts` (8), `gameReducer.shopResearchPoints3c.test.ts` (17)
  - セーブ互換性・非ネタバレ: `persistence.test.ts` (85), `oracleNeutralization.test.tsx` (13)
- Playwright E2E（`iphone-390x844` + `iphone-360x800`）:
  - `e2e/menu-dev-target-967.spec.ts`（8/8 ALL PASS）
  - `e2e/shop-hints-3d.spec.ts`（6/6 ALL PASS）
  - `e2e/shop-research-points-3c.spec.ts`（8/8 ALL PASS）
  - `e2e/issue-956-pr2-new-menu-result.spec.ts`（4/4 ALL PASS）
  - `e2e/shop-dinner-3e.spec.ts`（390×844 8/8 ALL PASS）

---

## Human Verification Videos

| Video | Viewport | Duration | Size | Verification |
|---|---|---:|---:|---|
| `teto-menu-dev-target-967-picker_390x844.webm` | 390×844 | 9.76s | 349 KB | PASS |
| `teto-menu-dev-target-967-flow_390x844.webm` | 390×844 | 20.32s | 656 KB | PASS |

- Download: セッション内生成済み（リポジトリ未コミット：`artifacts/review/teto-menu-dev-target-967-picker_390x844.webm`、`artifacts/review/teto-menu-dev-target-967-flow_390x844.webm`）。Playwright 同梱 `ffmpeg` に `libx264` / MP4 muxer が含まれないため WebM / VP8（`yuv420p`, `390×844`, `25 fps`）のまま保持（`TETO_HUMAN-VERIFICATION-POLICY.md` §5 準拠）。

Video Verification: PASS

### この動画で確認できる観点

- 複数研究対象がある状態でホームから「メニュー開発」を開くと、専用の「開発するレシピを選ぼう」モーダルが入口で表示され、対象を選ぶまで試作へ進めないこと（Issue #900）
- 対象カードを選ぶと試作画面上部に目標カード（シルエット `？？？`・匿名ラベル・判明済み条件チップ・研究ポイント残量・`変更` ボタン）が表示され、`変更` から別対象へスムーズに切り替えられること（Issue #967）
- 多数食材所持時の DOUGH → SAUCE → CHEESE → TOPPING（ファミリー行＋2 行トレイ＋ページャ）全工程で、目標カードを常設したまま 1 画面に収まりスクロールが発生しないこと
