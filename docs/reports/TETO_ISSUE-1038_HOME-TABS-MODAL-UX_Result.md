# Issue #1038: ホーム下部タブの画面遷移化 & モーダル閉じづらさ改善 — Result

- 対象 Issue: [#1038](https://github.com/perusonao/teto-pizza-game/issues/1038)「ホーム画面の下部タブ（通知・市場・設定）が画面遷移せずモーダルで開く問題と、モーダルの閉じづらさの改善」（Owner 方針決定済み）
- ブランチ: `feat/1038-home-tabs-modal-ux`
- 状態: **Draft PR・未 merge**（マージ判断は Owner。Production・共有 Preview は未変更）
- セーブ互換性: `teto-pizza-save-v1`・保存データ構造・採点／評判／Pitz 計算・レシピ／食材 ID は無変更

## 1. 実装内容（順序どおりに実施）

### (1) 下部タブ（通知・市場・設定）の本物の画面遷移化
- `src/state/appNavigation.ts` を新設し、画面（`HOME | CHANGELOG | SHOP | SETTINGS | ORDER_BOARD | DINNER | PIZZA_SELECT | GAME`）・モーダル（`DEX | INVENTORY | RANKING | ...`）・`ShopReturnTarget`・History API 同期状態（`TetoHistoryState`）を純粋モジュールとして切り出した。
- `src/App.tsx`:
  - ショップモデル（本番有効）では、`通知`・`市場`・`設定`を `globalOverlay` モーダルではなく全画面タブ遷移（`screen === "CHANGELOG" | "SHOP" | "SETTINGS"`）に変更。
  - HOME 中央の `市場` ボタン（`home-action-shop`）も下部タブの `市場` とまったく同じ市場画面へ遷移する。
  - `window.history.pushState` / `replaceState` / `popstate` により、URL を書き換えずにブラウザ／iPhone Safari の「戻る」操作でタブ・サブ画面・モーダルを自然に戻れるようにした。進行中ラウンドからの戻る操作には既存の離脱確認ダイアログ（`LeaveHomeConfirmDialog` / `DinnerAbandonDialog`）で誤離脱を保護する。
  - レガシーモード（`?progression=legacy`）は従来のモーダル経路を維持し、既存 E2E との互換を保った。
- `src/screens/HomeTabBar.tsx` / `src/screens/HomeScreen.tsx` / `src/App.css`:
  - `activeTab`（`HOME | CHANGELOG | SHOP | SETTINGS`）を追加し、選択中タブへ `aria-current="page"`・温かみのあるハイライト背景・上部インジケーターバーを付与して視覚的に判別できるようにした。
  - `.tab-screen`（固定ヘッダー＋内部スクロール領域＋下部タブバー固定）を定義し、通知・設定の余白をコンパクト化して 1 画面内にすっきり収めつつ、390×844 / 360×800 / 375×667 で下部タブやボタンが隠れないレイアウトにした。
- `src/components/ChangelogOverlay.tsx` / `ShopOverlay.tsx` / `SettingsOverlay.tsx`:
  - `variant?: "modal" | "screen"` と `tabBar` を追加。市場画面の上に在庫モーダルが開いている間は、背後の市場画面に `aria-hidden="true"` を付与してアクセシビリティツリー上の重複を防いだ。

### (2) 注文の不足食材から市場を開く導線の維持
- `注文ボード` → `お店で買う`（`openShopForOrder`）で市場画面を開く際、対象食材の強調表示（`shop-order-need` バナー、先頭ソート、`注文に必要` バッジ）を維持した。
- 市場ヘッダー左上に `← 注文へ戻る`（`data-testid="shop-return-button"`）を表示し、購入後に 1 タップ（またはブラウザ戻る）で元の注文ボードへそのまま戻れるようにした。図鑑・特別注文等から市場を開いた場合も同様の戻り導線を保持する。

### (3) 残る通常モーダルの閉じやすさ改善
- `src/components/ModalSheet.tsx`（`ModalCloseButton`）・`src/components/modalDismiss.ts`（`isBackdropTap` / `useModalEscape`）を新設。
- ピザ図鑑（`DexOverlay`）・ランチラッシュ導入（`MissionIntroOverlay`）・持っている材料（`InventoryOverlay`）・週間ランキング（`WeeklyRankingOverlay`）・点数の内訳（`ScoreBreakdownModal`）・ヒント（`HintSheet`）・見本（`ReferencePreview` / `PlayerReferencePreview`）・任意選択時の研究ターゲット選択（`MenuDevTargetCard`）に以下を統一導入：
  - 44×44 の円形 `×` 閉じるボタン（アクセシブル名 `閉じる` を維持）
  - 背景タップで閉じる・`Escape` キーで閉じる
  - ヘッダー固定配置（`.dex-overlay__header` を `flex: 0 0 auto; position: sticky; top: 0`、スクロール領域は `.dex-overlay__body` のみ、かつ `padding-top: 0` により図鑑の sticky ランクタブとの隙間なし）

### (4) 確認ダイアログの構造的区別
- データリセット確認・退避データ削除確認（`SettingsOverlay`）、進行中ラウンドのホーム離脱確認（`LeaveHomeConfirmDialog`）、特別注文中断確認（`DinnerAbandonDialog`）、未完了記録破棄確認（`HeldJournalDiscardDialog`）、必須時の研究ターゲット選択（`MenuDevTargetCard` `mandatory=true`）を `data-modal-kind="confirm"`・`role="alertdialog"`・`aria-modal="true"` として通常情報シート（`data-modal-kind="info"`）から明確に分離した。
- 確認ダイアログには `×` ボタンを置かず、背景タップでは閉じず、明示ボタン（`キャンセル` 等）のみで操作する設計を維持した。

## 2. 受け入れ条件の検証結果

| 受け入れ条件 | 検証結果 | 根拠 |
|---|---|---|
| 選択中のタブが視覚的に分かる | **PASS** | `aria-current="page"` + `.home-tab-bar__tab--current`（背景ハイライト＋上部インジケーターバー）。After スクリーンショット 01〜04 および動画で確認 |
| ブラウザ／iPhone の戻る操作で自然に戻れる | **PASS** | `appNavigation.test.ts`、`App.issue1038.test.tsx`、`e2e/issue-1038-home-tabs-modal-ux.spec.ts`（`page.goBack()`）、動画内でのタブ・注文・モーダル往復で確認（※iPhone 実機スワイプ戻りは Owner HV 待ち） |
| 図鑑をスクロールしても閉じる操作が見える | **PASS** | `after-06-dex-scrolled-390x844.png` および E2E（`scrollTop = 500` 後も 44×44 `×` ボタンの座標・可視性を検証）で確認 |
| 390×844 / 360×800 / 375×667 で下部ボタンが隠れない | **PASS** | E2E で 3 解像度すべてのタブ画面・下部タブバーの viewport 内収まりと横スクロール無しを検証、3 解像度のスクリーンショットを目視検収 |
| 1 画面に情報をおさめる基本思想に沿う | **PASS** | HOME・通知・設定をスクロール不要で 1 画面に収め、市場・図鑑はヘッダー／タブバー固定＋内部リストのみスクロール |

## 3. 自動テスト結果

- `npm run lint`: **PASS**（0 errors、既存 warnings 25 件のまま増加なし）
- `npm run build` (`tsc -b && vite build`): **PASS**
- Vitest:
  - `src/state/appNavigation.test.ts` (5), `src/App.issue1038.test.tsx` (5), `src/App.homeTabBar.p5.test.tsx` (11), `src/App.globalOverlayShellSizing.test.tsx` (6), `src/App.inventoryOverlay.test.tsx` (10), `src/App.cookingTimingBackground.test.tsx` (12), `src/App.test.tsx`, `src/components/SettingsOverlay.test.tsx` (14), `src/components/ShopOverlay.test.tsx` (152), `src/components/WeeklyRankingOverlay.test.tsx` (22): **全件 PASS**
  - `src/components/HintSheet.hint5.test.tsx` (15): 全 15 件のアサーション **PASS**（※当 VM の CPU 速度により全 60 レシピ走査テスト 1 件が 5.46s かかるため `--testTimeout=15000` で確認。テストファイル自体の緩和・変更はなし）
- Playwright E2E（ローカル Chromium）:
  - `e2e/issue-1038-home-tabs-modal-ux.spec.ts`, `e2e/home-one-screen-p5.spec.ts`, `e2e/order-board.spec.ts`, `e2e/ui-color-foundation.spec.ts`, `e2e/dex-p7.spec.ts`, `e2e/changelog.spec.ts`（`iphone-390x844` & `iphone-360x800`）: **68/68 PASS**
  - `e2e/save-protection-pr2.spec.ts`, `e2e/settings-dev-editor-link.spec.ts`, `e2e/home-leave-confirm-939.spec.ts`, `e2e/lunch-rush-result-ranking-phase4.spec.ts`, `e2e/viewport-1screen.spec.ts`（`iphone-390x844`）: **PASS**
  - `e2e/inventory-modal-stable-bounds.spec.ts`（`iphone-390x844` 内 4 viewport: 390×844 / 360×800 / 390×664 / 360×640）: **4/4 PASS**
  - `e2e/layout-contract.spec.ts`（`layout-chromium`）: **12/12 PASS**

## 4. Before / After スクリーンショット

保存先: `docs/reports/screenshots/issue-1038-home-tabs-modal-ux/`

| 対象 | Before（390×844） | After | 主な変化 |
|---|---|---|---|
| HOME | `before-01-home-390x844.png` | `after-01-home-390x844.png` | 選択中「ホーム」タブの視認性強化（背景ハイライト＋上部インジケーターバー） |
| 通知 | `before-02-changelog-390x844.png` | `after-02-changelog-390x844.png` | モーダルシートから下部タブ付きの全画面遷移へ変更（「通知」タブ選択表示） |
| 市場 | `before-03-shop-390x844.png` | `after-03-shop-390x844.png` | モーダルシートから下部タブ付きの全画面遷移へ変更（「市場」タブ選択表示） |
| 設定 | `before-04-settings-390x844.png` | `after-04-settings-390x844.png` | モーダルシートから下部タブ付きの全画面遷移へ変更（「設定」タブ選択表示・1画面収容） |
| 注文不足 → 市場 | — | `after-05-order-shop-highlight-390x844.png` | 不足食材の強調バナー・先頭配置・`注文に必要` バッジ＋ヘッダー左上の `← 注文へ戻る` |
| ピザ図鑑（スクロール後） | `before-05-dex-scrolled-390x844.png` | `after-06-dex-scrolled-390x844.png` | 44×44 円形 `×` ボタンを固定ヘッダーに配置し、スクロール後も隙間なく常時表示 |
| ランチラッシュ導入 | `before-06-lunch-rush-390x844.png` | `after-07-lunch-rush-390x844.png` | 右上に 44×44 円形 `×` ボタン追加、背景タップでも閉じる |
| 設定・確認ダイアログ | — | `after-08-settings-confirm-390x844.png` | `×` なし・背景タップで閉じない確認ダイアログとして情報シートと構造区別 |
| 375×667（短画面） | — | `after-09-home-375x667.png`, `after-10-shop-375x667.png` | HOME・市場ともに下部ボタン・タブバーが隠れず収まる |
| 360×800（狭幅画面） | — | `after-11-home-360x800.png`, `after-12-shop-360x800.png` | HOME・市場ともに横はみ出しなく下部タブバーが視認可能 |

## Human Verification Videos

| Video | Viewport | Duration | Size | Verification |
|---|---|---:|---:|---|
| `issue-1038-home-tabs-modal-ux-390x844.mp4` | 390×844 | 37.1s | 1.04 MB | PASS |

- Codec: H.264 High (`avc1`, `yuv420p`, 25fps, `390×844`, `faststart`)
- Download: セッション内直接提出（リポジトリには未 commit。gitignore 済み `artifacts/review/issue-1038-home-tabs-modal-ux-390x844.mp4` およびセッション成果物ディレクトリに配置）

Video Verification: PASS

この動画で確認できること:
- HOME → 下部タブ（通知 → 市場 → 設定）の本物の画面遷移と、選択中タブの視覚的ハイライト切り替え
- 設定画面の「ゲームデータをリセット」確認ダイアログで背景タップしても閉じず、「キャンセル」でのみ閉じる挙動
- ブラウザ「戻る」操作による 設定 → 市場 → 通知 → ホーム の自然なステップバック
- HOME 中央の「市場」ボタンから下部タブと同じ市場画面へ遷移し、戻る操作で HOME に戻ること
- 注文ボードの不足食材（「お店で買う」）→ 市場画面での不足食材強調表示 → 購入 → `← 注文へ戻る` で元の注文ボードへ戻る一連の導線
- ピザ図鑑モーダルを下方向へスクロールしても上部の `×` 閉じるボタンが固定表示されたままであること、および背景タップで閉じること
- ランチラッシュ導入モーダルの `×` ボタン表示および背景タップで HOME に戻ること

## 5. 未完了タスク・次の手順
- GitHub Actions CI（build / lint / unit / layout-chromium / WebKit 390×844・360×800）および Codex 自動レビューの確認
- Owner による iPhone 実機（Safari のエッジスワイプ戻る含む）での Human Verification およびマージ判断
