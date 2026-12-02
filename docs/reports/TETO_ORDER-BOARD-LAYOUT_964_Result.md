# Issue #964 注文ボード：下半分の空白と報酬文の折り返しの改善 — Result Report

- 日付: 2026-12-02
- Issue: #964
- ベース `main`: `2adde81`（`docs/ui-review-2026-12-02/order-board-mock.jpg` 追加後）
- 参照設計・モック:
  - 既存仕様正本: `docs/design/TETO_ORDER-BOARD_1.0_DESIGN_2026-11-29.md`
  - 客アセット導入元: PR #948（`src/assets/characters/customer-*.webp` 10 人分）
  - 改善イメージモック: `docs/ui-review-2026-12-02/order-board-mock.jpg`（方向性の参考。数値・文言は既存仕様を正）
- 対象範囲: shop モードの注文ボード表示レイアウトと報酬表記のみ。進行・報酬計算・注文抽選・詰み防止・セーブ形式（`teto-pizza-save-v1` / `orderBoard`）・legacy モード・特別注文・ランチラッシュは未変更。

---

## 1. 変更内容

| 箇所 | 変更前（`2adde81`） | 変更後（本 PR） |
|---|---|---|
| 全体の画面配分 | `.board-order-card` が内容高固定（`141〜206px`）で画面上半分に寄る（3 枚 READY 時に下部空白 `295px` @390×844 / `232px` @360×800） | `.order-board__cards` 内で 3 枚が `flex: 1 0 auto`（`max-height` 上限つきで 1〜2 枚時の過伸長を防止）で縦に広がり、下部ランクバーと合わせて画面全体を使う構成へ。スクロールなし（`overflowY: 0`）を維持 |
| 画面下部の情報 | 大きな空白のみ | 下端に `OrderBoardRankBar`（`次のランクまで あと N`・進捗バー・`⭐ 現在称号 → 次称号`、最高ランク時は `最高ランク`・`匠`）を追加（既存の `shopReputationStatus(state.shop)` を読み取りのみで表示） |
| カードヘッダー・セリフ | ピザサムネイル（48px）の右にピザ名・称号・セリフを密集表示 | 上段にピザサムネイル（50px / 360 幅は 42px）＋縦積みの「ピザ名」「称号のメニュー」、中段に丸型のお客さん顔アイコン（38px / 360 幅は 32px）＋セリフ行へ分離 |
| 客の顔アイコン | 未表示 | PR #948 で追加済みの公式 10 人アセット（`src/assets/characters/customer-*.webp`）を、新設の純粋表示ヘルパー `src/screens/orderCustomerArt.ts` で `order.id`（`board-<seq>`）から決定的に割り当て（セーブ・ロジック不変） |
| 報酬文 | `🪙 報酬の見込み 約 100 Pitz（出来栄えで増減）` がボタン横で 2 行に折り返し窮屈 | `🪙 報酬 約 100 Pitz` に整理＋`white-space: nowrap` で 390×844・360×800 ともに 1 行に収まる表記・レイアウトへ改善 |
| 背景・トーン | 横線入りのノート調背景 | 淡いクリーム色の滑らかな地（`--teto-ground-cream` ベース）へ整え、PR #961 ホーム画面とトーンを統一。ヘッダーの注文アクセント帯（`--teto-action-order`）は維持 |

### 変更ファイル

- `src/screens/orderCustomerArt.ts`（新規） — PR #948 の客 10 人アセット（`akari` / `yui` / `sota` / `marco` / `mika` / `kenji` / `fumi` / `ren` / `takuya` / `gen`）を `order.id` から決定的に返す表示専用ヘルパー
- `src/screens/orderCustomerArt.test.ts`（新規） — 10 人アセット網羅・`board-1..10` 非重複・決定性のユニットテスト
- `src/screens/OrderBoardScreen.tsx` — カード構成（ピザ見本＋縦積み見出し、お客さん顔＋セリフ、1 行報酬表記）と下部ランク進捗バー（`shopStatus?: ShopReputationStatus | null`）を追加
- `src/App.tsx` — `OrderBoardScreen` へ既存の `shopStatus={SHOP_MODEL_ACTIVE ? shopReputationStatus(state.shop) : null}` を受け渡し（ロジック変更なし）
- `src/App.css` — 注文ボード専用クラス（`.order-board-*` / `.board-order-card*`）のレイアウト・1 行報酬・下部ランクバー・`360×800` 向けレスポンシブ調整（調理画面の `.order-card` には一切触れない）
- `src/components/orderBoardUi.test.tsx` — 1 行報酬表記・客アセット 3 枚重複なし・下部ランク進捗バー（通常／最高ランク／未指定非表示）のテストを追加
- `e2e/order-board.spec.ts` — 390×844・360×800 での 1 画面収まり（下部ランクバー含む）、下部空白解消（3 枚目下端とランクバー上端の余白 `<= 24px`）、報酬文 1 行維持、客画像ロード確認の回帰検証を追加

---

## 2. 仕様との矛盾・論点リスト（Owner 判断待ち）

モック画像（`docs/ui-review-2026-12-02/order-board-mock.jpg`）と既存仕様で食い違いがある箇所は、**既存仕様を優先して実装**し、以下のとおり論点として整理した。

| # | 論点 | 本 PR の実装（既存仕様優先） | モック画像側の表現 | 補足・判断ポイント |
|---|---|---|---|---|
| 1 | 報酬文の「（出来栄えで増減）」注記 | カードは `🪙 報酬 約 100 Pitz` の 1 行表示（Issue #964 要件「報酬文は 1 行に収まる表記へ」および既存テストの `約 100 Pitz` に整合） | `🪙 報酬 約100 Pitz`（`の見込み` と `（出来栄えで増減）` を省略） | 設計書 §4.3 にある「（出来栄えで増減）」をカード上から外してよいか。残す場合はリード文への 1 箇所集約などの代替案あり |
| 2 | 常備材料の在庫表記 | 設計書 §2.1 どおり、常備材料は `✓ 材料名` のみ表示（有限材料のみ `在庫N` / `不足 ×N` をピル内に表示） | 常備材料（トマトソース・モッツァレラ・バジル）にも `在庫9` を表示、また `在庫N` をピル外に配置 | 既存仕様（常備材料は無制限）を正として維持 |
| 3 | 下部ランクバーの右端表記および配置要否 | 既存 `shopRank.ts` の日本語称号（`⭐ 駆け出し → 一人前` 等、最高ランクは `⭐ 匠`）を表示 | `☆ Rank 3 → Rank 4`（英語表記） | 英語 `Rank N` ではなく日本語称号で統一した。また注文ボード下部にランク進捗バーを置く構成自体を確定仕様とするか要確認 |
| 4 | 客の顔アイコンの割当ルール | PR #948 の 10 人アセットを `order.id`（`board-N` 連番 mod 10）から決定的に表示（セーブ・ロジック未変更） | 各カードのセリフ左に丸い客アイコンを表示 | 今後、客の名前表示・セリフと客の紐付け・セーブへの `customerId` 保存を行うかは別タスクで判断が必要 |
| 5 | 序盤の報酬が 3 枚とも約 100 Pitz で横並びになる点 | 未変更（ロジック・報酬計算は変更禁止の制約を遵守） | モック上も 3 枚とも `約100 Pitz` | Issue #964 の現状 3 点目に記載あり。序盤から報酬差を付ける場合はロジック側の別 Issue として検討が必要 |
| 6 | ピザアイコンの表示 | 既存の `PizzaThumbnail`（レシピ固有の見た目）を維持して拡大表示 | 3 枚とも同一の汎用ピザイラスト | 既存仕様どおりレシピ固有の `PizzaThumbnail` を維持 |

> 補足：`docs/ui-review-2026-12-02/order-board-mock.jpg` はリポジトリ上に Base64 テキスト形式で格納されていたため、参照時に一時領域へデコードして画像内容を確認した（リポジトリ内ファイルは未変更）。

---

## 3. 1 画面収まり・空白解消・報酬 1 行化の実測（Chromium）

`.order-board__body` の `scrollHeight / clientHeight`、水平オーバーフロー、3 枚のカード高、3 枚目下端と下部端（After はランクバー上端）の余白、報酬テキストの推定行数を測定（単位：px）。

| 状態 | ビューポート | シナリオ | `scrollH / clientH` (`overflowY`) | `overflowX` | カード高（3 枚） | 下部余白 | ランクバー高 | 報酬行数 |
|---|---|---|---:|---:|---|---:|---:|---|
| Before | 390×844 | 3 枚 READY | 788 / 788 (`0`) | `0` | 161 / 141 / 141 | **295** | — | **2 / 2 / 2** |
| **After** | **390×844** | **3 枚 READY** | **746 / 746 (`0`)** | **`0`** | **235 / 235 / 213** | **10** | **42** | **1 / 1 / 1** |
| Before | 390×844 | 条件 3＋不足 2 | 788 / 788 (`0`) | `0` | 206 / 186 / 182 | **164** | — | **2 / 2 / 2** |
| **After** | **390×844** | **条件 3＋不足 2** | **746 / 746 (`0`)** | **`0`** | **242 / 220 / 220** | **10** | **42** | **1 / 1 / 1** |
| Before | 360×800 | 3 枚 READY | 744 / 744 (`0`) | `0` | 161 / 161 / 141 | **232** | — | **2 / 2 / 2** |
| **After** | **360×800** | **3 枚 READY** | **706 / 706 (`0`)** | **`0`** | **230 / 215 / 215** | **6** | **38** | **1 / 1 / 1** |
| Before | 360×800 | 条件 3＋不足 2 | 744 / 744 (`0`) | `0` | 206 / 186 / 182 | **120** | — | **2 / 2 / 2** |
| **After** | **360×800** | **条件 3＋不足 2** | **706 / 706 (`0`)** | **`0`** | **230 / 215 / 215** | **6** | **38** | **1 / 1 / 1** |

- 390×844・360×800 の両方、かつ通常状態（3 枚 READY）と最重状態（3 枚すべて条件付き＋2 枚不足）の双方で、`overflowY = 0` / `overflowX = 0`（スクロールなし）、下部空白の解消（下部パディング 6〜10px のみ）、報酬文の 1 行収まりを確認した。

---

## 4. テスト結果

- `npm run lint`: PASS（0 errors、変更箇所に新規警告なし）
- `npm run build`（`tsc -b && vite build`）: PASS（`customer-*.webp` 10 枚すべてバンドル確認済み）
- Vitest（注文ボード関連 6 ファイル）:
  - `src/screens/orderCustomerArt.test.ts`（2 tests）: PASS
  - `src/components/orderBoardUi.test.tsx`（18 tests）: PASS
  - `src/state/orderBoard.test.ts`（22 tests）: PASS
  - `src/state/gameReducer.orderBoard.test.ts`（17 tests）: PASS
  - `src/state/gameReducer.orderBoard.legacy.test.ts`（2 tests）: PASS
  - `src/state/persistence.orderBoard.test.ts`（13 tests）: PASS
- Playwright E2E（ローカル Chromium、`iphone-390x844` + `iphone-360x800` 両ビューポート）:
  - `e2e/order-board.spec.ts`: PASS（新規追加の Issue #964 回帰テスト含む全件 PASS）
  - `e2e/shop-service-orders-2a.spec.ts`: PASS
  - `e2e/ui-color-foundation.spec.ts`: PASS（注文ボードヘッダーの `--teto-action-order` 配色含む）

---

## 5. スクリーンショット（Before / After）

保存先: `docs/reports/screenshots/order-board-964/`

| 区分 | ファイル | 内容 |
|---|---|---|
| Before (390×844) | `before-ready-390x844.png` / `before-conditions-shortages-390x844.png` | 改修前（`2adde81`）。下半分に 164〜295px の空白、報酬文が 2 行に折り返し |
| After (390×844) | `after-ready-390x844.png` / `after-conditions-shortages-390x844.png` | 改修後。3 枚＋下部ランクバーで 1 画面全体を活用、客顔表示、報酬文 1 行 |
| Before (360×800) | `before-ready-360x800.png` / `before-conditions-shortages-360x800.png` | 改修前（`2adde81`）。下部空白 120〜232px、報酬文 2 行折り返し |
| After (360×800) | `after-ready-360x800.png` / `after-conditions-shortages-360x800.png` | 改修後。スクロールなし 1 画面収まり、下部空白解消、報酬文 1 行 |

---

## Human Verification Videos

| Video | Viewport | Duration | Size | Verification |
|---|---|---:|---:|---|
| `teto-order-board-964_390x844.mp4` | 390×844 | 30.6s | 735 KB | PASS |

Download: セッション内直接提出（リポジトリにはコミットしない。`artifacts/review/teto-order-board-964_390x844.mp4`）。codec H.264（`libx264` / `yuv420p`）、本番ビルドの `vite preview`（Chromium）で撮影。

Video Verification: PASS（`ffprobe` で `h264` / `390×844` / `30.56s` / `752,802 bytes` を確認し、コンタクトシートを抽出してホーム → 注文ボード（3 枚 READY） → 条件＋不足ボード → ショップ仕入れ → 注文ボード復帰（READY 化） → 調理開始 → ホーム復帰まで全シーンを目視検証済み）

### この動画で確認してほしい観点

- 3 枚すべて READY の盤面で、下半分の空白が解消され 3 枚のカード＋下部ランク進捗バーが 1 画面（スクロールなし）にバランスよく収まっていること
- 条件付き＋不足ありの盤面でも 3 枚すべてとボタン・下部ランク進捗バーがスクロールなしで 1 画面に収まっていること
- 報酬文「🪙 報酬 約 100 Pitz」がボタン際で折り返さず、全カードで 1 行に収まっていること
- 各カードにお客さんの顔アイコン（PR #948 公式 10 人アセット）が表示され、ショップでの仕入れ往復後も同じ注文の顔が維持されること
- 「🛒 お店で買う」→ 仕入れ → ボード復帰 → 「🍕 この注文を作る」→ 調理開始の既存導線に回帰がないこと
- §2 の「仕様との矛盾・論点リスト」6 点について今後の方針判断
