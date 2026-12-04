# PR #875 パルミジャーノ SPRINKLE 前後比較スクリーンショット

プレビューリポジトリ（`perusonao/teto-pizza-game-preview`）の `workflow_dispatch` が権限不足（`HTTP 403`）で実行不可だったため、代替確認資料として最新 `main`（Before）と PR #875（After）を同一レシピ・同一配置条件で撮影した前後比較スクリーンショットを格納する。

## 比較対象・撮影条件
- **Before**: 最新 `main` `5e75fd0a68d38ba2626d4c213b8172020f620a95`（PR #874 PLACE 表現：`ParmigianoShavings` 固定 6 片 SVG。`egg` / `eggplant` / `mushroom` / `parmigiano` 登録済み）
- **After**: PR #875 `898e21c59f968d36506cfd2746e8b643fe1c4c9e`（`ParmigianoSprinkle` 表現：1 タップ = 1 件のままピース ID シードで 11〜12 片を広範囲に散布）
- **撮影環境**: ローカル Vite dev server + Playwright Chromium（headless、実ポインター操作）、`deviceScaleFactor: 2`、`390×844` および `360×800`
- **判断ポイント**: 配置 3 か所が輪状の同じ模様に見える問題（PR #875 の発端）が SPRINKLE により解消しているか（Before: 3 か所すべて同一 SVG・6 片×3、`uniqueMarkups=1` → After: 3 か所すべて異なるレイアウト・11〜12 片×3、`uniqueMarkups=3`）
- **対象レシピ・同一配置座標（Before / After 完全一致）**:
  1. **パルミジャーナピザ (`parmigiana-pizza`)**（赤地＝トマトソース＋モッツァレラ×2＋ナス×3＋バジル×2＋**パルミジャーノ×3**）
     - モッツァレラ: `(39, 48)`, `(61, 48)`
     - パルミジャーノ（3 か所）: `(50, 27)`, `(28, 64)`, `(72, 64)`
     - ナス: `(27, 38)`, `(73, 38)`, `(50, 75)`
     - バジル: `(43, 60)`, `(57, 60)`
     - 焼成: ジャスト中央（68%）→ 6 等分カット → RESULT
  2. **クアトロ フォルマッジ (`quattro-formaggi`)**（白／オイル地＝オリーブオイル＋モッツァレラ×2＋ゴルゴンゾーラ×2＋フォンティーナ×2＋**パルミジャーノ×3**）
     - モッツァレラ: `(39, 48)`, `(61, 48)`
     - ゴルゴンゾーラ: `(27, 38)`, `(73, 38)`
     - フォンティーナ: `(42, 72)`, `(58, 72)`
     - パルミジャーノ（3 か所）: `(50, 27)`, `(28, 64)`, `(72, 64)`
     - 焼成: ジャスト中央（75%）→ 6 等分カット → RESULT

## 並置比較ボード（Before vs After）
| ファイル | レシピ | Viewport | 内容 |
|---|---|---|---|
| `compare_parmigiana_390x844.png` | パルミジャーナピザ | `390×844` | 配置後全体・ピザ拡大・結果画面の Before/After 並置 |
| `compare_parmigiana_360x800.png` | パルミジャーナピザ | `360×800` | 配置後全体・ピザ拡大・結果画面の Before/After 並置 |
| `compare_quattro-formaggi_390x844.png` | クアトロ フォルマッジ | `390×844` | 配置後全体・ピザ拡大・結果画面の Before/After 並置 |
| `compare_quattro-formaggi_360x800.png` | クアトロ フォルマッジ | `360×800` | 配置後全体・ピザ拡大・結果画面の Before/After 並置 |

## 個別キャプチャ一覧（`before/`・`after/`）
| レシピ | Viewport | 状態 | Before (`main 5e75fd0a`) | After (`PR #875 898e21c5`) | DOM 検証 |
|---|---|---|---|---|---|
| パルミジャーナピザ | `390×844` | 配置後（全体） | `before/parmigiana_390x844_placed.png` | `after/parmigiana_390x844_placed.png` | Before: 3 件 `[6,6,6]` `unique=1` → After: 3 件 `[12,12,11]` `unique=3` |
| パルミジャーナピザ | `390×844` | 配置後（拡大） | `before/parmigiana_390x844_closeup.png` | `after/parmigiana_390x844_closeup.png` | `.pizza-stage` 要素キャプチャ（2x DPR） |
| パルミジャーナピザ | `390×844` | 結果画面 | `before/parmigiana_390x844_result.png` | `after/parmigiana_390x844_result.png` | ジャスト焼成＋6 カット後の RESULT |
| パルミジャーナピザ | `360×800` | 配置後（全体） | `before/parmigiana_360x800_placed.png` | `after/parmigiana_360x800_placed.png` | Before: 3 件 `[6,6,6]` `unique=1` → After: 3 件 `[12,12,11]` `unique=3` |
| パルミジャーナピザ | `360×800` | 配置後（拡大） | `before/parmigiana_360x800_closeup.png` | `after/parmigiana_360x800_closeup.png` | `.pizza-stage` 要素キャプチャ（2x DPR） |
| パルミジャーナピザ | `360×800` | 結果画面 | `before/parmigiana_360x800_result.png` | `after/parmigiana_360x800_result.png` | ジャスト焼成＋6 カット後の RESULT |
| クアトロ フォルマッジ | `390×844` | 配置後（全体） | `before/quattro-formaggi_390x844_placed.png` | `after/quattro-formaggi_390x844_placed.png` | Before: 3 件 `[6,6,6]` `unique=1` → After: 3 件 `[12,11,12]` `unique=3` |
| クアトロ フォルマッジ | `390×844` | 配置後（拡大） | `before/quattro-formaggi_390x844_closeup.png` | `after/quattro-formaggi_390x844_closeup.png` | `.pizza-stage` 要素キャプチャ（2x DPR） |
| クアトロ フォルマッジ | `390×844` | 結果画面 | `before/quattro-formaggi_390x844_result.png` | `after/quattro-formaggi_390x844_result.png` | ジャスト焼成＋6 カット後の RESULT |
| クアトロ フォルマッジ | `360×800` | 配置後（全体） | `before/quattro-formaggi_360x800_placed.png` | `after/quattro-formaggi_360x800_placed.png` | Before: 3 件 `[6,6,6]` `unique=1` → After: 3 件 `[12,11,12]` `unique=3` |
| クアトロ フォルマッジ | `360×800` | 配置後（拡大） | `before/quattro-formaggi_360x800_closeup.png` | `after/quattro-formaggi_360x800_closeup.png` | `.pizza-stage` 要素キャプチャ（2x DPR） |
| クアトロ フォルマッジ | `360×800` | 結果画面 | `before/quattro-formaggi_360x800_result.png` | `after/quattro-formaggi_360x800_result.png` | ジャスト焼成＋6 カット後の RESULT |
