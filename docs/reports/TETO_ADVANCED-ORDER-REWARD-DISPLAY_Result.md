# Result Report — 注文ボード上級注文カードの報酬表示（上級ボーナス明記）

## 1. 概要

注文ボードの上級注文カード（記憶注文／焼き上級）で、報酬欄が普通の注文と同じ `報酬 約 100 Pitz` のみになっていた問題を修正しました。

- **原因**: `OrderBoardScreen.tsx` の `[data-testid="order-card-reward"]` が基本報酬の見込み額（`card.rewardEstimatePitz`）だけを表示しており、上級注文時の★3以上ボーナス（段階係数込み `+40〜+90 Pitz`〜）を報酬欄に出していなかった。
- **修正内容**:
  - `src/i18n/ja/advancedOrders.ts`: `advancedOrders.rewardBonus`（`＋上級ボーナス {min}〜{max}（★{minStars}以上）`）を追加。
  - `src/state/advancedOrdersView.ts`: `advancedMaxBonusPitz` / `advancedRewardBonusJa` を追加し、`AdvancedCardView.rewardBonusJa` として段階係数込みの最小〜最大ボーナスを算出（計算式は `evaluateAdvancedCredit` と同一）。
  - `src/screens/OrderBoardScreen.tsx`: 上級注文カード（`adv !== null`）の報酬欄に `<span className="board-order-card__reward-bonus" data-testid="order-card-reward-bonus">` を表示。「普通に作る」で普通注文に戻した際・常連リクエスト時・フラグ OFF 時は非表示。
  - `src/App.css`: `.board-order-card__reward-bonus` を上級カード色（`#3f4f9f`）で 2 行目のコンパクトな補助行として配置。CTA ボタン高（44px / 38px）の範囲内に収まるため、カード高さ増分 0px で 1 画面収まりを維持。
- **非対象（変更なし）**: 採点・評判・Pitz 計算・セーブ形式（`teto-pizza-save-v1`）は未変更。

## 2. テスト・検証結果

- `npx vitest run src/state/advancedOrdersView.test.ts src/screens/OrderBoardScreen.advancedOrders.test.tsx src/components/orderBoardUi.test.tsx src/i18n/i18n.test.ts` — PASS
- `npm run lint` — 0 errors
- `npm run build` (`tsc -b && vite build`) — PASS
- `e2e/advanced-orders-pr3.spec.ts` — 390×844 / 360×800 / 375×667 で `order-card-reward-bonus` 表示・1画面収まり・「普通に作る」後の非表示を追加（CI WebKit 全シャードで確認）

## 3. Before / After スクリーンショット

保存先: `docs/reports/screenshots/advanced-order-reward-display/`

| Viewport | Before | After | 1画面収まり（scrollX / scrollY / lastCardBottom） |
|---|---|---|---|
| 390×844 | `before-390x844.png` | `after-390x844.png` | 0 / 0 / 798px（rankBarTop 806px・変化 0px） |
| 360×800 | `before-360x800.png` | `after-360x800.png` | 0 / 0 / 760px（rankBarTop 766px・変化 0px） |
| 375×667 | `before-375x667.png` | `after-375x667.png` | 0 / 0 / 630.5px（rankBarTop 635px・変化 0px） |

## Human Verification Videos

| Video | Viewport | Duration | Size | Verification |
|---|---|---:|---:|---|
| `advanced-order-reward-display-390x844.webm` | 390×844 | ~14s | 1.9 MB | PASS |

- Codec: VP8 / WebM（環境内に `ffmpeg` / `ffprobe` 未導入のため Playwright 生成の WebM をそのまま提出。`TETO_HUMAN-VERIFICATION-POLICY.md` §5 準拠）
- Download: セッション内直接提出（`artifacts/review/advanced-order-reward-display-390x844.webm`、リポジトリ未コミット）

Video Verification: PASS

### この動画で確認できること

- ホーム画面から注文ボードを開いたとき、記憶注文（段階1・マルゲリータ）の報酬欄に `報酬 約 100 Pitz` と `＋上級ボーナス 40〜90（★3以上）` が表示され、通常の 2 枚（`報酬 約 100 Pitz` のみ）と一目で区別できること
- 3 枚のカードと下部のランク進捗バーが 390×844 の 1 画面内にスクロールなしで収まっていること
- 「普通に作る」を押すと通常注文へ戻り、報酬欄の `＋上級ボーナス 40〜90（★3以上）` が消えて `報酬 約 100 Pitz` のみになること
- 焼き上級（段階2・ナポレターナ）では段階係数が反映された `報酬 約 110 Pitz` + `＋上級ボーナス 44〜99（★3以上）` が表示されること
