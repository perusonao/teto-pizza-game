# 焼き中の色変化の連続化と針の切れの修正（Issue #1026 発見 A / B）

前提の調査: `TETO_BAKE-TIMING_ISSUE-1026_Result.md`。判定・窓幅・ジャスト帯・スコア・焼き時間は**変更していない**。

## 1. 原因と修正

**A.** ピザ全体の `filter`・縁の色・ソース層の `filter` が `pizza-dough--raw/perfect/burnt` クラスで切り替わっていた。
旧クラスの値を heat = 0 / 1 / 2 の基準点にし、その間を線形補間する連続値（`bakeTintVars`、生地の色と同じ形）を
CSS 変数で渡す。新しく決めた見た目の値はない。クラス名はテストの目印として残した。クラスの `transition: 0.4s` は、
毎フレーム値が変わると針より遅れるため外した。

**B.** `overflow: hidden` をゲージ本体からゾーン層へ移した。針の位置の計算は変えていない。

## 2. 見た目が変わる点（実機で確認してほしい）

色が位置だけで決まるため、**窓の中でも端に近いほど生寄り／焦げ寄りに見える**（以前は窓の中は一律の「適正」の色）。
生地の色・チーズ・具材・焦げ斑点は以前からこの形で、今回ソースと全体フィルタがそろった。
特に窓の終了側（マルゲリータで針 88 前後）は、以前は赤いままだったソースが暗くなる。
取り出し後（CUT・RESULT）の見た目も同じ値を使う。窓の中心で取り出した場合は以前と同じ。
強さを変える場合は `src/logic/bakeVisual.ts` の基準点（`BAKE_TINT_NUMBERS`）を調整する。

## 3. 実測（390×844、Chromium、マルゲリータ 窓 50–90）

ピザ領域の平均画素差（1 フレーム ≒ 0.53pt ごと、CSS アニメーション停止）:

| クラスが切り替わるフレーム | Before | After | After の周囲のフレーム |
|---|---:|---:|---:|
| 窓の開始 | 8.04 | 1.11 | 0.98–1.30 |
| 窓の終了 | 24.79 | 5.08 | 4.68–5.82 |

| | 画像 |
|---|---|
| 開始の直前・直後 | ![](screenshots/bake-color-continuity-1026/color-window-start.png) |
| 終了の直前・直後 | ![](screenshots/bake-color-continuity-1026/color-window-end.png) |
| 位置 100 の針（4倍） | ![](screenshots/bake-color-continuity-1026/needle-at-100.png) |

画面全体は `screenshots/bake-color-continuity-1026/{before,after}-*-390x844.png`。

## 4. テスト

- 追加: `bakeTintVars` の基準点と連続性、`PizzaStage` の窓の開始・終了、`App.css` に固定値の切り替えが戻らないこと、
  針が 26px のまま描かれること（e2e）。
- `__golden__/sauceRender.singleSource.json` は焼き中の 4 件を再生成した。差分は `.pizza-dough` の `style` 属性だけで、
  それを外した HTML は旧ハッシュと一致することを確認した。
- 全 vitest・Playwright の結果は PR 本文を参照。

## 5. 対象外・未確認

- 具材ごとの SVG の段階的な色替え（ハム・ベーコンなど、heat 0.25 / 0.65 / 1.25 ほか）は変えていない。
  判定の窓とは無関係の固定値だが、段階的に切り替わる点は残る。
- 実機（iPhone Safari）の見た目と、毎フレームの filter 更新の負荷は未確認。

## Human Verification Videos

| Video | Viewport | Duration | Size | Verification |
|---|---|---:|---:|---|
| hv-bake-color-1026.mp4（H.264） | 390×844 | 38.4 s | 0.72 MB | PASS |

Download: セッション内で直接提出（repository には commit しない）。Chromium の画面フレームを取り込んで作成。

確認すること: ①焼き中の色が途中で切り替わらない ②適正で取り出した後の CUT / RESULT の色 ③右端まで焼いた焦げと針 ④失敗画面。

Video Verification: PASS
