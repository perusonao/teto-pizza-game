# Issue #1134 UIアイコン（絵文字）→ 専用 SVG 置換 — 進捗記録

関連 Issue: [#1134](https://github.com/perusonao/teto-pizza-game/issues/1134)
パイロット・初回棚卸し: `docs/reports/TETO_UI-ICON-EMOJI_1134_Pilot_Result.md`
最終更新: 2026-12-23（41スライス目） / 基準 `origin/main`: `2973636`

> 並行作業（42スライス目・小さいバグ修正等）とのファイル競合を避けるため、この共有進捗ファイルは **41スライス目側** で更新している。

## 1. 直近スライス進捗（30〜41スライス目）

| スライス | 対象グループ | 状態 / PR | 主な変更ファイル（競合回避用メモ） |
|---|---|---|---|
| 30 | 結果画面の研究 ○× チップ記号（`circle` / `cross`） | Merged (#1338) | `ResultPanel.tsx`, `UiIcon.tsx`, `App.css`, e2e 等 |
| 31 | 1つ戻すボタンの記号 `↩︎`（`undo`） | Merged (#1339) | `GameScreen.tsx`, `UiIcon.tsx`, `App.css` 等 |
| 32 | 素材トレイのページャー・スクロールキュー `◀ / ▶ / ▼` | Merged (#1340) | `IngredientTray.tsx`, `UiIcon.tsx`, `App.css` 等 |
| 33 | 点数の内訳パネルの軸アイコン `🍅 / 🫓 / 🍕 / ▦ / 🔥` | Merged (#1341) | `ScoreBreakdownPanel.tsx`, `UiIcon.tsx` 等 |
| 34 | メニュー開発ターゲットカードの条件チップ `🫓 / 🚫 / 🔥 / 🔢` | Merged (#1342) | `MenuDevTargetCard.tsx`, `menuDevTargetView.ts`, `UiIcon.tsx` 等 |
| 35 | 戻るボタンの左矢印 `←`（`arrowLeft`） | Merged (#1343) | `ShopOverlay.tsx`, `TrialNotebookSheet.tsx`, `DinnerMissionScreen.tsx`, `PizzaSelectScreen.tsx` 等 |
| 36 | ナビゲーション・進行ボタンの右矢印 `→`（`arrowRight`） | Merged (#1344) | `DinnerGameUi.tsx`, `MenuDevTargetCard.tsx`, `DinnerMissionScreen.tsx`, `GameScreen.tsx` 等 |
| 37 | 遷移バナー・イベントスロットの右シェブロン `›`（`disclosureRight`） | Merged (#1345) | `HomeScreen.tsx`, `ResultPanel.tsx`, `UiIcon.tsx`, `App.css` 等 |
| 38 | 新材料入荷通知の `🆕`（`newBadge`） | Merged (#1346) | `IconText.tsx`, `UiIcon.tsx`, `MissionResultOverlay.tsx`, `ResultPanel.tsx` 等 |
| 39 | 注文ボード常連リクエスト条件行の `⭐ / ♥`（`star` / `heart`） | Open Draft (#1347) | `IconText.tsx`, `OrderBoardScreen.tsx`, `UiIcon.test.tsx`, `regularsBookUi.test.tsx` |
| 40 | 開発用パネル見出しの `🧪 / ✂`（`flask` / `scissors`） | Open Draft (#1350) | `RegularsDebugPanel.tsx`, `AdvancedOrdersDebugPanel.tsx`, `CutDebugPanel.tsx`, `SauceMetricsPanel.tsx` + 各テスト |
| **41** | **本編購入モーダル自動案内バナーの `⭐ / 🎉`（`star` / `sparkle`、`IconText` 経由）** | **Open Draft (#1351)** | **`src/components/PurchaseSheet.tsx`, `src/components/PurchaseSheet.test.tsx`, `docs/reports/TETO_UI-ICON-EMOJI_1134_Progress.md`** |

## 2. 41スライス目の確定対象範囲（作業範囲限定）

- 対象: 本編購入モーダル（`PurchaseSheet`）の自動案内バナー（`data-testid="purchase-sheet-auto"`）で直接描画されていた OS 絵文字 `⭐`（`purchase.auto.reputation`）・`🎉`（`purchase.auto.conditions`）を既存の `<IconText />` 経由へ置き換え、専用 `UiIcon` SVG（`star` / `sparkle`, `size="text"`, `aria-hidden="true"`）で描画する。
- 変更ファイル（限定）:
  - `src/components/PurchaseSheet.tsx`
  - `src/components/PurchaseSheet.test.tsx`
  - `docs/reports/TETO_UI-ICON-EMOJI_1134_Progress.md`
- 競合回避確認:
  - `UiIcon.tsx` / `IconText.tsx` / `UiIcon.test.tsx` / `OrderBoardScreen.tsx`（PR #1347）に一切触れない。
  - `RegularsDebugPanel.tsx` / `AdvancedOrdersDebugPanel.tsx` / `CutDebugPanel.tsx` / `SauceMetricsPanel.tsx`（PR #1350）に一切触れない。
  - `src/App.css` / `src/screens/HomeScreen.tsx` / `src/components/HintSheet.tsx` / `src/screens/GameScreen.tsx` / `src/components/ResultPanel.tsx` にも一切触れない。
- 検証結果（ローカル）:
  - 型チェック: `npx tsc --noEmit` — OK（0 errors）
  - Lint: `npm run lint`（`oxlint`）— OK（0 errors、変更ファイル警告 0）
  - ビルド: `npm run build`（`tsc -b && vite build`）— OK
  - 関連 unit tests: 13 ファイル 276 件全 pass（`PurchaseSheet.test.tsx` 14、`App.purchase.test.tsx` 3、`UiIcon.test.tsx` 71、`uiIconSourceLeak.test.ts` 1、`uiIconTapTargets.test.ts` 9、`i18n.test.ts` 114、`src/state/purchase/*` + `purchasePreview.test.ts` 64）
  - 未完了（残作業）: 390×844 Before/After スクリーンショットおよび Human Verification 動画（Playwright ブラウザ未導入環境のため Draft PR 上で待機）

## 3. 次スライス（42スライス目以降）の未置換候補一覧

### 優先度高（ユーザー向け UI・既存 `UiIcon` / `IconText` のみで完結・#1347/#1350 と非重複）
1. **ヒントシート「研究するピザを選ぶ」ボタンの `🔎` → `IconText`（`search`）**
   - 箇所: `src/components/HintSheet.tsx` L213（`{CHOOSE_RESEARCH_COPY.button}` = `"\u{1F50E} 研究するピザを選ぶ"`）
   - 同ファイル L177 / L208 / L219 は既に `<IconText>` 経由だが L213 のみ直接出力で残存。
   - 対象ファイル候補: `src/components/HintSheet.tsx`, `src/components/HintSheet.test.tsx`
2. **ホーム画面ランチラッシュ無効ヒント文の `🔒 / 🛒` → `IconText`（`lock` / `cart`）**
   - 箇所: `src/screens/HomeScreen.tsx` L313（`home.lunchRush.locked`）・L316（`home.lunchRush.noStock`）
   - ランチラッシュ画面（`LunchRushScreen.tsx` L155）の同文は既に `<IconText>` 化済み。Issue #1134 コメント項目 6 の据え置き対象だったため、変更時は `HomeScreen.discovery.test.tsx` / `HomeScreen.ctaLayout.test.tsx` も確認すること。

### 優先度中（開発・Preview 専用パネルの残存分）
3. **`ScoringV2DebugPanel` 見出しの `🧪` → `UiIcon`（`flask`）**
   - 箇所: `src/components/ScoringV2DebugPanel.tsx` L76（PR #1350 で残った開発パネル 1 件）
   - 対象ファイル候補: `src/components/ScoringV2DebugPanel.tsx`, `src/components/ScoringV2DebugPanel.test.tsx`
4. **devtools State Editor 内の警告・エラー・並替アイコン**
   - `src/devtools/ReviewPanel.tsx` L47 / L98 / L103 / L106 / L108（`⚠` / `⛔` → 既存 `warning` / `ban`）
   - `src/devtools/IngredientsPanel.tsx` L73 / L76（`↑` / `↓` — `arrowDown` 追加が必要）
5. **`SauceMetricsPanel` トグル記号 `▴ / ▾`**
   - 箇所: `src/components/SauceMetricsPanel.tsx` L112（PR #1350 マージ後に着手すること）

### 方針確認・新規 SVG 追加・対象外（#1347 マージ後 or Owner 判断待ち）
- **文頭感情系絵文字 `🤏` / `👀`**: `src/i18n/ja/result.ts` L25, `src/i18n/ja/hintCopy.ts` L30-33（Issue #1134 コメント項目 3・新規 SVG + `IconText.tsx` 変更が必要）
- **前後比較・遷移表現の `→`（文言・数値変化）**: `TrialNotebookSheet.tsx` L77, `ResultPanel.tsx` L1784/L1921, `OrderBoardScreen.tsx` L335, `rankUpView.ts` L168/L170, `resultBreakdownSections.ts` L274/L358, `shopPromotion.ts` L17/L21, `shopScale.ts` L14, `smallPanels.ts` L37/L39
- **文章中・Canvas・SNS シェアの `★ / ☆`**: `scoring.ts`, `renderShareCard.ts`, `snsShare.ts`, `dinnerView.ts`, `roundNoticeCopy.ts`, `src/i18n/ja/*.ts`
- **食材系統シンボル（Issue #1134 対象外）**: `src/data/familyDisplay.ts` L26-32（`🥩` / `🌊` / `🥬` / `🪴` / `🧂` / `🍇` / `✨`）

## 4. 50スライス目（2026-12-25、基準 `origin/main` `c0bcfff`）

§3 の候補 1〜4 は 42〜45 スライス目で、文頭の `🤏` は 46 スライス目で対応済み。

### 置換
- HOME「注文を受ける」ボタン末尾の `▸`（`src/App.css` の `::after`）→ 既存 `UiIcon` `disclosureRight`（`aria-hidden`、「研究ヒント」行などと同じ形）。新規 SVG なし。
- Before/After: `docs/reports/screenshots/ui-icons-home-order-chevron-1134/`（390×844 / 360×800）。

### 残存の棚卸し（`src/` の文字列リテラル・JSX テキスト・CSS `content` を走査し、描画先を確認）
- **画面に出る生の絵文字は見つからなかった。** 絵文字を含む文言の描画先は `IconText` 経由、`aria-label` に使う文言に絵文字はない。
- `👀`（`hintCopy.nearMiss.close`）は `IconText` の表に無いが、本番の `resultNearMiss` はこの文を返さない（`legacyResultNearMiss` はテスト・シミュレータ専用）。置換していない。
- `TrialNotebookSheet` の `entry.feedback.textJa` は `IconText` を通らないが、現在保存される文（研究 ○× の行）に絵文字はない。
- `.result-panel__details-summary` の `▾ / ▴`: `ResultPanel` の最後の分岐にあり、通常のプレイで到達する経路は確認できていないため未変更。
- 開発用パネルの `▴ / ▾`（`SauceMetricsPanel`）・`↑ / ↓`（`IngredientsPanel`）: 本番に出ないため未変更。
- `★ ☆ ✓ ✗ ✕ → × ＋ −`: 文章中の文字記号。Issue コメント項目 1 の Owner 判断待ち。
- 系統記号（`familyDisplay.ts`）・食材の絵文字: 画面未描画、または対象外。

## 5. 51スライス目（2026-12-26、基準 `origin/main` `49d4f8f`）

- 50スライス目（#1379）マージ後の現行 `main` に対して `src/`（TS/TSX/CSS）・`src/i18n/ja/`・`index.html` の全数棚卸しを再実施。
- **結論: 置換対象となる生の絵文字 UI アイコンは 0 件（コード変更なし）。**
- ユーザー向け絵文字文言はすべて `<IconText>` 経由または `<UiIcon>` 直接描画済み。未描画・対象外・Owner 判断待ち項目の内訳は `docs/reports/TETO_UI-ICONS_1134_SLICE51_FINAL-AUDIT_Result.md` に記録して終了。

