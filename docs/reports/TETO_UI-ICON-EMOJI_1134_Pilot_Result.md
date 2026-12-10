# Issue #1134 UIアイコン（絵文字）→ 専用SVGアイコン — パイロット結果 / 棚卸し

Status: パイロット（ホーム画面のみ）。全画面展開は Owner が見た目を確認してから指示する。

## 1. 棚卸し（`src` 配下、テストファイル除く。`\u{…}` エスケープ表記も含めて検出）

### 1-1. UI アイコンとして使われている絵文字・記号（60種）

| 絵文字 | 件数 | 主な使用箇所（ファイル×件数） | 用途 | 状態 |
|---|---|---|---|---|
| ★ | 26 | `components/ResultPanel.tsx`×5, `state/dinnerView.ts`×5, `App.css`×3, `components/DexOverlay.tsx`×2, `screens/OrderBoardScreen.tsx`×2 … | 評価星（文字） | 未着手|
| ✓ | 19 | `App.css`×5, `components/DexOverlay.tsx`×3, `components/SearLayer.tsx`×2, `components/MakingStepTabs.tsx`×1, `components/DinnerGameUi.tsx`×1 … | 達成チェック | 未着手|
| 🛒 | 18 | `components/ShopOverlay.tsx`×2, `components/ResultPanel.tsx`×2, `screens/PizzaSelectScreen.tsx`×2, `components/MissionResultOverlay.tsx`×1, `components/HintSheet.tsx`×1 … | 市場・買い物導線・材料不足ヒント | HOME置換済（パイロット）|
| 🍕 | 15 | `screens/DinnerMissionScreen.tsx`×3, `components/DexOverlay.tsx`×2, `components/ScoreBreakdownPanel.tsx`×1, `components/ShopOverlay.tsx`×1, `components/MissionHud.tsx`×1 … | タイトル／見出し・ピザ数の装飾 | HOME置換済（パイロット）|
| ⭐ | 12 | `components/ResultPanel.tsx`×6, `screens/OrderBoardScreen.tsx`×2, `components/ResultSummaryParts.tsx`×1, `components/MissionResultOverlay.tsx`×1, `components/DexOverlay.tsx`×1 … | 評判・星評価ラベル | HOME置換済（パイロット）|
| 📖 | 11 | `components/ResultPanel.tsx`×9, `App.css`×1, `logic/discovery/postDiscoveryPrimary.ts`×1 | 図鑑／ノート系の導線 | 未着手|
| 🏠 | 11 | `components/MissionResultOverlay.tsx`×2, `screens/GameScreen.tsx`×2, `components/DinnerGameUi.tsx`×1, `components/ShopPromotionDialogs.tsx`×1, `screens/HomeScreen.tsx`×1 … | ホームへ戻る導線 | HOME置換済（パイロット）|
| 🎨 | 10 | `components/anonymousLockHints.ts`×2, `screens/PizzaSelectScreen.tsx`×2, `screens/GameScreen.tsx`×2, `App.css`×1, `components/ShopOverlay.tsx`×1 … | メニュー開発（自由調理） | HOME置換済（パイロット）|
| 🔎 | 10 | `components/openPoolCopy.ts`×2, `components/ResultPanel.tsx`×2, `components/DexOverlay.tsx`×2, `logic/discovery/postDiscoveryPrimary.ts`×2, `components/TrialNotebookSheet.tsx`×1 … | 研究・検索系の導線 | 未着手|
| 🔥 | 9 | `components/SearLayer.tsx`×2, `App.css`×1, `components/ScoreBreakdownPanel.tsx`×1, `components/ResultSummaryParts.tsx`×1, `components/BakeOverlay.tsx`×1 … | 焼き（BAKE）／焼き加減 | 未着手|
| 🧺 | 9 | `components/ResultPanel.tsx`×6, `components/ShopOverlay.tsx`×1, `components/ShopPromotionDialogs.tsx`×1, `components/InventoryOverlay.tsx`×1 | 在庫・かご | 未着手|
| 🏆 | 9 | `components/MissionResultOverlay.tsx`×2, `components/MenuDevTargetCard.tsx`×2, `components/HintSheet.tsx`×1, `components/WeeklyRewardDialog.tsx`×1, `components/WeeklyRankingOverlay.tsx`×1 … | ランキング／達成 | 未着手|
| 💡 | 8 | `components/ResultPanel.tsx`×2, `screens/OrderBoardScreen.tsx`×2, `App.css`×1, `components/HintSheet.tsx`×1, `components/MenuDevTargetCard.tsx`×1 … | ヒント | 未着手|
| ⏱ | 8 | `components/DinnerGameUi.tsx`×2, `components/ResultPanel.tsx`×2, `App.css`×1, `components/ResultSummaryParts.tsx`×1, `components/MissionHud.tsx`×1 … | ランチラッシュ／タイマー | HOME置換済（パイロット）|
| 🔒 | 8 | `components/DexOverlay.tsx`×3, `components/AnonymousLockFrame.tsx`×1, `components/ShopLockedSection.tsx`×1, `screens/HomeScreen.tsx`×1, `screens/DinnerMissionScreen.tsx`×1 … | ロック表示 | 未着手|
| 🧪 | 8 | `components/ResultPanel.tsx`×4, `components/ScoringV2DebugPanel.tsx`×1, `components/SauceMetricsPanel.tsx`×1, `components/MenuDevTargetCard.tsx`×1, `state/resultNearMiss.ts`×1 | 試作・研究 | 未着手|
| 🎉 | 8 | `components/ResultPanel.tsx`×5, `components/DinnerGameUi.tsx`×1, `components/ShopPromotionDialogs.tsx`×1, `state/rankUpView.ts`×1 | お祝い（ランクアップ等） | 未着手|
| 📓 | 7 | `components/ResultPanel.tsx`×2, `components/openPoolCopy.ts`×1, `components/trialNotebookCopy.ts`×1, `components/HintSheet.tsx`×1, `components/researchUxCopy.ts`×1 … | 試作ノート | 未着手|
| 🪙 | 7 | `components/ShopOverlay.tsx`×2, `components/MissionResultOverlay.tsx`×2, `screens/OrderBoardScreen.tsx`×2, `screens/GameScreen.tsx`×1 | Pitz（通貨）表示 | HOME置換済（パイロット）|
| 🍳 | 7 | `components/ResultPanel.tsx`×2, `components/ShopOverlay.tsx`×1, `components/TechniqueReveal.tsx`×1, `components/CookingPrepLayer.tsx`×1, `components/DexOverlay.tsx`×1 … | 調理 | 未着手|
| ✨ | 7 | `components/ResultPanel.tsx`×4, `components/ShopHintBoard.tsx`×1, `data/familyDisplay.ts`×1, `screens/DinnerMissionScreen.tsx`×1 | 装飾・新規 | 未着手|
| 📦 | 6 | `components/MenuDevTargetCard.tsx`×3, `components/ShopOverlay.tsx`×2, `components/HintSheet.tsx`×1 | 在庫・箱 | 未着手|
| 🌙 | 5 | `screens/DinnerMissionScreen.tsx`×3, `components/DinnerGameUi.tsx`×2 | 特別注文（ディナー） | HOME置換済（パイロット）|
| 🔬 | 5 | `components/ResultPanel.tsx`×3, `components/ResearchPointsNote.tsx`×1, `components/DexOverlay.tsx`×1 | 研究ポイント | HOME置換済（パイロット）|
| ⚠ | 5 | `devtools/ReviewPanel.tsx`×3, `components/MissionShortagePanel.tsx`×1, `screens/DinnerMissionScreen.tsx`×1 | 警告 | 未着手|
| 🍅 | 4 | `data/ingredients.ts`×3, `components/ScoreBreakdownPanel.tsx`×1 | (食材) トマト系グリフ | 未着手|
| ☆ | 4 | `components/ResultSummaryParts.tsx`×1, `components/ResultPanel.tsx`×1, `components/MissionServePanel.tsx`×1, `logic/scoring.ts`×1 | 評価星（空） | 未着手|
| 🧾 | 4 | `components/ResultPanel.tsx`×2, `components/ShopOverlay.tsx`×1, `screens/OrderBoardScreen.tsx`×1 | 注文を受ける／注文票 | HOME置換済（パイロット）|
| 🎯 | 4 | `components/ResultPanel.tsx`×2, `components/MissionResultOverlay.tsx`×1, `screens/OrderBoardScreen.tsx`×1 | 目標 | 未着手|
| 📋 | 4 | `components/ResultPanel.tsx`×1, `components/ShopPromotionDialogs.tsx`×1, `components/researchBoardCopy.ts`×1, `screens/OrderBoardScreen.tsx`×1 | メニュー（図鑑）・注文票の見出し | HOME置換済（パイロット）|
| 🌟 | 4 | `components/ResultPanel.tsx`×4 | 星・達成 | 未着手|
| 🔍 | 3 | `components/ResultPanel.tsx`×2, `components/DinnerGameUi.tsx`×1 | 検索 | 未着手|
| ⏰ | 3 | `screens/OrderBoardScreen.tsx`×2, `components/DinnerGameUi.tsx`×1 | 時間 | 未着手|
| 🧑 | 3 | `components/ResultPanel.tsx`×2, `screens/PizzaSelectScreen.tsx`×1 | 客／人 | 未着手|
| ✂ | 3 | `components/ResultPanel.tsx`×1, `components/CutDebugPanel.tsx`×1, `components/MissionServePanel.tsx`×1 | カット（CUT） | 未着手|
| 🏪 | 3 | `screens/PizzaSelectScreen.tsx`×2, `components/DexOverlay.tsx`×1 | お店 | 未着手|
| 🤏 | 3 | `state/resultNearMiss.ts`×3 | 惜しい（near-miss） | 未着手|
| 📊 | 2 | `components/ScoreBreakdownPanel.tsx`×1, `components/ResultSummaryParts.tsx`×1 | スコア内訳 | 未着手|
| ✅ | 2 | `components/ResultSummaryParts.tsx`×1, `screens/DinnerMissionScreen.tsx`×1 | 完了 | 未着手|
| 📐 | 2 | `components/ReferencePreview.tsx`×1, `components/PlayerReferencePreview.tsx`×1 | 見本比較 | 未着手|
| 🔁 | 2 | `components/TrialNotebookSheet.tsx`×1, `components/ResultPanel.tsx`×1 | やり直し | 未着手|
| ⚙ | 2 | `components/SettingsOverlay.tsx`×2 | 設定 | HOME置換済（パイロット）|
| 💨 | 2 | `components/PizzaStage.tsx`×2 | 焼き演出 | 未着手|
| ✗ | 2 | `components/researchBoardCopy.ts`×1, `screens/OrderBoardScreen.tsx`×1 | 不一致 | 未着手|
| 📣 | 2 | `components/ChangelogOverlay.tsx`×2 | お知らせ | 未着手|
| 🚫 | 2 | `components/MissionServePanel.tsx`×1, `state/menuDevTargetView.ts`×1 | 不可表示 | 未着手|
| ⛔ | 2 | `devtools/ReviewPanel.tsx`×2 | dev: 禁止 | 未着手|
| 💧 | 1 | `components/ResultSummaryParts.tsx`×1 | 水分 | 未着手|
| ➡ | 1 | `components/ResultSummaryParts.tsx`×1 | 矢印 | 未着手|
| 🔜 | 1 | `components/ShopOverlay.tsx`×1 | 近日 | 未着手|
| 🥇 | 1 | `components/weeklyRanking.ts`×1 | 順位1 | 未着手|
| 🥈 | 1 | `components/weeklyRanking.ts`×1 | 順位2 | 未着手|
| 🥉 | 1 | `components/weeklyRanking.ts`×1 | 順位3 | 未着手|
| ✔ | 1 | `components/DinnerGameUi.tsx`×1 | チェック | 未着手|
| ✕ | 1 | `components/PizzaStage.tsx`×1 | 閉じる/取消 | 未着手|
| 🆕 | 1 | `state/materialEntitlement.ts`×1 | — | 未着手|
| 🫓 | 1 | `state/menuDevTargetView.ts`×1 | — | 未着手|
| 🔢 | 1 | `state/menuDevTargetView.ts`×1 | — | 未着手|
| 👀 | 1 | `state/resultNearMiss.ts`×1 | — | 未着手|
| ☐ | 1 | `screens/HomeScreen.tsx`×1 | — | 未着手|

注: 「HOME置換済」は **ホーム画面の該当箇所のみ** 置換。同じ絵文字が他画面（結果・図鑑・市場など）に残っている件数は、上表の件数／箇所のとおり未着手。
ホームに残る絵文字は `🔒`（ランチラッシュ未解放ヒント）と `🛒`（材料不足ヒント）の本文テキスト内の2箇所のみ（依頼のホーム対象外のため据え置き）。

### 1-2. 対象外：食材・ピザの見た目そのもの（120種、`src/data/ingredients.ts` `lateCatalog.ts` `familyDisplay.ts` `staged/*`）

食材グリフ／ファミリー表示のため Issue #1134 の対象外（依頼どおり）:
🧀 🍃 🦐 🥬 🪴 🌿 🍄 🌱 🍍 🫑 🌶 🟫 🔶 🔺 🍶 🪶 🥩 🌊 🧂 🍇 🫒 🧄 🥚 🧅 🌭 🔴 🐟 🐠 🥓 🍖 ⚫ 🟢 🦪 🌽 🍆 🥔 🍗 ☘ 🥒 🥜 🌰 🍥 🟤 🥗 🍋 🍣 🐡 🫘 🌴 🥫 🐖 🥦 🟩 🎏 🍢 🥑 🍀 🐑 🍠 🍂 ⚪ 🥛 🫙 🌾 🍛 🐄 🟧 🌯 🟡 🍈 🪵 🐚 🧴 🍪 🍑 🍦 🌼 🐝 🧆 🌕 🦬 🍎 🟨 🥭 🥝 🥄 🦆 🍒 🐙 🟪 🪸 🟠 🍯 🍚 🥣 🟥 🫗 🫛 🦀 🧈 🍏 🪷 🪻 🍊 🥕 🫐 🌻 🌹 🏺 🍌 🍫 🧁 🥠 🍡 🧡 🥢 🫀 💚 🎋 🤍

（`🧀` `🍅` など食材グリフと同じ字が UI 側にも出る箇所は 1-1 に別行で現れる。`✨`／`🍅` の `data/` 側は食材・ファミリー表示で対象外。）

### 1-3. 文字記号（★ ☆ ✓ ✗ ✕ ✔ ➡ ⚠）
評価・チェックの文字記号。絵文字フォント依存の度合いが低いため、今回のパイロットでは扱わず、全展開時に方針を Owner と決める。

## 2. パイロット実装（ホームのみ）

- 追加: `src/components/UiIcon.tsx`（SVGコンポーネント15種: pizza / star / coin / menu / flag / microscope / receipt / palette / cart / stopwatch / moon / home / bell / bag / gear）。
- 輪郭は茶系（`#6b4426`、丸いjoin/cap、線幅1.5統一）、塗りは暖色基調、水彩の「にじみ」は低不透明度のハイライトで表現。
- 表示ボックスは用途ごとに固定: ボタン・タブ内 **24×24px**（`.ui-icon--button`）、ステータス行・タイトル **20×20px**（`.ui-icon--status`）。`vertical-align: middle` + `line-height: 0` でテキストとの上下ずれを抑える。
- アイコンは装飾（`aria-hidden`）。アクセシブルネームは隣接テキストのラベルから得る。`aria-label` は元々すべてテキスト由来で、絵文字に依存している箇所はホーム内に無かった（確認済み）。
- 置換箇所: タイトル🍕 / 評判⭐ / Pitz🪙 / メニュー📋 / 称号🚩 / 研究🔬 / 注文を受ける🧾 / メニュー開発🎨 / 市場🛒 / ランチラッシュ⏱ / 特別注文🌙 / 下部タブ🏠🔔🛍⚙。
- 既存の絵文字用 `font-size` ルール（`.home-status__icon` 等）は据え置き（SVGには影響しない）。全展開時にまとめて整理する。
- 変更していないもの: ゲームロジック・セーブ・スコア・他画面。

## 3. スクリーンショット（`docs/reports/screenshots/ui-icons-pilot-1134/`）

| | 置き換え前 | 置き換え後 |
|---|---|---|
| 390×844 | `before-home-390x844.png` | `after-home-390x844.png` |
| 360×800 | `before-home-360x800.png` | `after-home-360x800.png` |

撮影条件: Chromium（Playwright）・deviceScaleFactor 2・「メニュー開発済み」セーブ（Pitz 731）。Linux の Chromium は Noto Color Emoji で描画するため、
「置き換え前」は iOS の Apple Color Emoji とは見た目が異なる。ヒーローのてっちゃん画像は起動ごとにランダムなので前後でポーズが違う（今回の変更とは無関係）。
