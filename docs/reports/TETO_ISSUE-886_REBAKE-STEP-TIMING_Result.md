# Issue #886: 工程ごとの秒数（開発用）と、練習モードの焼き直し — Result

Refs #886（Issue は閉じない）。調査記録: `TETO_ISSUE-886_TEMPO-RETRY-COST_Investigation.md`（#1372）の案 H と案 A2。

## 変更

### 工程ごとの秒数（開発用）
- `?debug=1` を付けた DEV / Preview ビルドだけ、結果画面の下に「工程ごとの秒数（開発用）」を出す（0.1 秒単位、焼く前の合計）。失敗した焼きの結果にも出る。
- 本番ビルドには出ない。計測（`cookingTiming`）は変えていない。
- ランチラッシュは計測自体がないため出ない。
- 補足: 本番の「点数の内訳」には、以前から注文の結果に工程ごとの時間（分:秒）が載っている。これは変えていない（調査記録はこの点に触れていなかった）。

### 練習モードの焼き直し
- 練習（`PRACTICE`: ピザを自分で選んだ回、「同じピザを練習」）で、焼き（生焼け・焦げ）だけが原因の失敗に「もう一度焼く」を出す。回数の制限はない。
- 具材の不足など、焼き以外の失敗理由があるときは出さない。
- 通常注文・特別注文（注文ボード・上級）・ランチラッシュ・ディナー・メニュー開発は対象外で、判定と報酬は変えていない。
- 焼き直しで在庫は二重に消費しない（同じピザは 1 回分）。練習でも、市場で買った具材は 1 回目の焼きで消費される。
- 焼き直して成功した練習は、これまでの練習と同じく図鑑に記録される（★・BEST を含む）。Pitz・評判はなし。

## 検証
- unit: `src/state/gameReducer.rebake.test.ts`、`src/components/StepTimingDebugPanel.test.tsx`
- e2e（Chromium 390×844 / 360×800）: `e2e/practice-rebake-886.spec.ts`、`cut-skip-failed-bake`、`result-1screen-2.0`
- 未確認: WebKit（CI で確認）、実機、Preview 環境

## スクリーンショット（390×844、`screenshots/issue-886-rebake-timing/`）
| 場面 | Before | After |
|---|---|---|
| 注文の焼き失敗（変化なし） | `before-1-order-failed.png` | `after-1-order-failed.png` |
| 練習の焼き失敗 | `before-2-practice-failed.png` | `after-2-practice-failed.png` |
| `?debug=1` の秒数表示 | — | `after-3-debug-step-timing.png` |

## Human Verification Videos
| Video | Viewport | Duration | Size | Verification |
|---|---|---:|---:|---|
| `issue-886-practice-rebake-390x844.mp4`（H.264） | 390×844 | 26.8s | 516KB | PASS |

Download: セッション内で直接提出（repository には入れない）。開発サーバーで自動操作して録画（Preview ではない）。

確認する点: 注文の失敗に「もう一度焼く」がない／練習の失敗にある／焼き直すと生地からではなく焼きから始まる／成功後は Pitz・評判なし。

Video Verification: PASS
